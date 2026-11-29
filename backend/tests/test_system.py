from tests.conftest import make_patient


def test_health_is_public_and_reports_database(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"]["connected"] is True
    assert "password" not in str(body).lower()


def test_dashboard_reflects_real_data(analyst, db):
    make_patient(db, "PT-6001")
    body = analyst["client"].get("/api/dashboard").json()
    assert body["patients"]["total"] == 1
    assert body["laboratory"]["records"] == 3
    assert body["data_quality"]["average_score"] is not None
    assert body["readiness"]["approved_models"] == 0


def test_readiness_is_blocked_without_model(analyst):
    body = analyst["client"].get("/api/readiness").json()
    assert body["status"] == "blocked"
    assert body["prediction_available"] is False
    assert body["blockers"]
    assert any(f["status"] == "missing" for f in body["feature_schema"]["features"])


def test_review_stats_and_queue(analyst, reviewer, db):
    patient = make_patient(db, "PT-6002")
    wf = analyst["client"].post("/api/workflows", headers={"X-CSRF-Token": analyst["csrf"]},
                                json={"patient_id": patient.id, "run_now": True}).json()
    stats = reviewer["client"].get("/api/reviews/stats").json()
    assert stats["pending"] == 1
    queue = reviewer["client"].get("/api/reviews?status=pending&search=6002").json()
    assert queue["total"] == 1
    assert queue["items"][0]["id"] == wf["id"]
    workspace = reviewer["client"].get(f"/api/reviews/{wf['id']}").json()
    assert workspace["can_review"] is True
    assert workspace["explanation"]["model_explainability"]["status"] == "blocked"
    assert workspace["patient"]["patient_code"] == "PT-6002"


def test_unknown_route_and_entity_are_404(analyst):
    assert analyst["client"].get("/api/patients/99999").status_code == 404
    assert analyst["client"].get("/api/workflows/99999").status_code == 404
