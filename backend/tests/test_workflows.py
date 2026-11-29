from datetime import date

from tests.conftest import make_patient


def _create(client, csrf, patient_id, **extra):
    payload = {"patient_id": patient_id, "run_now": True, **extra}
    return client.post("/api/workflows", headers={"X-CSRF-Token": csrf}, json=payload)


def test_workflow_runs_all_eight_stages(analyst, db):
    patient = make_patient(db, "PT-8001")
    res = _create(analyst["client"], analyst["csrf"], patient.id)
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["status"] == "needs_review"
    assert len(data["stages"]) == 8
    assert all(s["status"] == "completed" for s in data["stages"])
    assert data["evidence_fingerprint"]
    summary = data["stages"][5]["output"]
    assert summary["provider"] == "deterministic"
    assert summary["external_ai_used"] is False


def test_cannot_run_twice_while_awaiting_review(analyst, db):
    patient = make_patient(db, "PT-8002")
    wf = _create(analyst["client"], analyst["csrf"], patient.id).json()
    res = analyst["client"].post(f"/api/workflows/{wf['id']}/run",
                                 headers={"X-CSRF-Token": analyst["csrf"]})
    assert res.status_code == 409


def test_missing_labs_blocks_workflow(analyst, db):
    patient = make_patient(db, "PT-8003", with_labs=False)
    data = _create(analyst["client"], analyst["csrf"], patient.id).json()
    assert data["status"] == "blocked"
    assert data["stages"][2]["status"] == "blocked"


def test_cancel_and_retry(analyst, db):
    patient = make_patient(db, "PT-8004")
    wf = _create(analyst["client"], analyst["csrf"], patient.id, run_now=False).json()
    assert wf["status"] == "created"
    res = analyst["client"].post(f"/api/workflows/{wf['id']}/cancel",
                                 headers={"X-CSRF-Token": analyst["csrf"]})
    assert res.status_code == 200 and res.json()["status"] == "cancelled"
    retry = analyst["client"].post(f"/api/workflows/{wf['id']}/run",
                                   headers={"X-CSRF-Token": analyst["csrf"]})
    assert retry.status_code == 200 and retry.json()["status"] == "needs_review"


def test_reviewer_cannot_execute_workflows(reviewer, db):
    patient = make_patient(db, "PT-8005")
    assert _create(reviewer["client"], reviewer["csrf"], patient.id).status_code == 403


def test_reviewer_cannot_create_patients(reviewer):
    res = reviewer["client"].post("/api/patients", headers={"X-CSRF-Token": reviewer["csrf"]},
                                  json={"patient_code": "PT-8010", "sex": "male", "birth_year": 1970})
    assert res.status_code == 403


def test_viewer_cannot_execute_workflows(client, db):
    from tests.conftest import login
    token = login(client, "viewer@predictmed.health")
    patient = make_patient(db, "PT-8006")
    assert _create(client, token, patient.id).status_code == 403


def test_approve_completes_and_return_needs_comment(analyst, reviewer, db):
    patient = make_patient(db, "PT-8007")
    wf = _create(analyst["client"], analyst["csrf"], patient.id).json()
    bad = reviewer["client"].post(f"/api/reviews/{wf['id']}",
                                  headers={"X-CSRF-Token": reviewer["csrf"]},
                                  json={"decision": "returned", "comments": "  "})
    assert bad.status_code == 422
    ok = reviewer["client"].post(f"/api/reviews/{wf['id']}",
                                 headers={"X-CSRF-Token": reviewer["csrf"]},
                                 json={"decision": "approved", "comments": "Verified"})
    assert ok.status_code == 200
    assert ok.json()["workflow"]["status"] == "completed"
    again = reviewer["client"].post(f"/api/reviews/{wf['id']}",
                                    headers={"X-CSRF-Token": reviewer["csrf"]},
                                    json={"decision": "returned", "comments": "late"})
    assert again.status_code == 409


def test_analyst_cannot_submit_reviews(analyst, db):
    patient = make_patient(db, "PT-8008")
    wf = _create(analyst["client"], analyst["csrf"], patient.id).json()
    res = analyst["client"].post(f"/api/reviews/{wf['id']}",
                                 headers={"X-CSRF-Token": analyst["csrf"]},
                                 json={"decision": "approved", "comments": "self-review"})
    assert res.status_code == 403


def test_evidence_drift_is_detected(analyst, reviewer, db):
    patient = make_patient(db, "PT-8009")
    wf = _create(analyst["client"], analyst["csrf"], patient.id).json()
    assert analyst["client"].get(f"/api/workflows/{wf['id']}").json()["evidence_changed"] is False
    res = analyst["client"].post(f"/api/patients/{patient.id}/labs",
                                 headers={"X-CSRF-Token": analyst["csrf"]},
                                 json={"observation_date": date.today().isoformat(), "egfr": 44,
                                       "creatinine": 170, "creatinine_unit": "umol/L",
                                       "source_ref": "late-arrival"})
    assert res.status_code == 201
    detail = analyst["client"].get(f"/api/workflows/{wf['id']}").json()
    assert detail["evidence_changed"] is True
    workspace = reviewer["client"].get(f"/api/reviews/{wf['id']}").json()
    assert workspace["evidence_changed"] is True


def test_workflow_audit_trail(analyst, admin, db):
    patient = make_patient(db, "PT-8011")
    _create(analyst["client"], analyst["csrf"], patient.id)
    logs = admin["client"].get("/api/audit?action=workflow").json()
    actions = {row["action"] for row in logs["items"]}
    assert {"workflow.created", "workflow.executed"} <= actions
