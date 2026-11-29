from datetime import date, timedelta

from tests.conftest import make_patient


def test_create_and_list_patient(analyst):
    res = analyst["client"].post("/api/patients", headers={"X-CSRF-Token": analyst["csrf"]},
                                 json={"patient_code": "pt-5001", "sex": "male", "birth_year": 1975})
    assert res.status_code == 201, res.text
    assert res.json()["patient_code"] == "PT-5001"
    listing = analyst["client"].get("/api/patients?search=5001")
    assert listing.json()["total"] == 1


def test_duplicate_patient_code_conflicts(analyst):
    payload = {"patient_code": "PT-5002", "sex": "male", "birth_year": 1975}
    assert analyst["client"].post("/api/patients", headers={"X-CSRF-Token": analyst["csrf"]},
                                  json=payload).status_code == 201
    assert analyst["client"].post("/api/patients", headers={"X-CSRF-Token": analyst["csrf"]},
                                  json=payload).status_code == 409


def test_invalid_patient_payload(analyst):
    res = analyst["client"].post("/api/patients", headers={"X-CSRF-Token": analyst["csrf"]},
                                 json={"patient_code": "x", "sex": "male", "birth_year": 1800})
    assert res.status_code == 422


def test_lab_creation_requires_a_value(analyst, db):
    patient = make_patient(db, "PT-5003", with_labs=False)
    res = analyst["client"].post(f"/api/patients/{patient.id}/labs",
                                 headers={"X-CSRF-Token": analyst["csrf"]},
                                 json={"observation_date": date.today().isoformat()})
    assert res.status_code == 422


def test_future_lab_date_rejected(analyst, db):
    patient = make_patient(db, "PT-5004", with_labs=False)
    res = analyst["client"].post(f"/api/patients/{patient.id}/labs",
                                 headers={"X-CSRF-Token": analyst["csrf"]},
                                 json={"observation_date": (date.today() + timedelta(days=5)).isoformat(),
                                       "egfr": 60})
    assert res.status_code == 422


def test_trends_and_explanation_are_source_linked(analyst, db):
    patient = make_patient(db, "PT-5005")
    trends = analyst["client"].get(f"/api/patients/{patient.id}/trends").json()
    assert trends["observation_count"] == 3
    assert trends["latest"]["value"] == 61.2
    assert trends["absolute_change"] == -5.3
    assert trends["creatinine_series"]["umol/L"]
    explanation = analyst["client"].get(f"/api/patients/{patient.id}/explanation").json()
    assert explanation["model_explainability"]["status"] == "blocked"
    assert explanation["calculation_steps"]
    assert explanation["measured"][0]["source_ref"] == "unit-test"


def test_import_detects_duplicates(analyst, db):
    patient = make_patient(db, "PT-5006", with_labs=False)
    day = date.today().isoformat()
    rows = [{"observation_date": day, "egfr": 58.0, "creatinine": 120.0, "creatinine_unit": "umol/L"},
            {"observation_date": day, "egfr": 58.0, "creatinine": 120.0, "creatinine_unit": "umol/L"}]
    preview = analyst["client"].post(f"/api/patients/{patient.id}/labs/import",
                                     headers={"X-CSRF-Token": analyst["csrf"]},
                                     json={"rows": rows, "source_ref": "csv-test", "dry_run": True}).json()
    assert preview["accepted"] == 1 and len(preview["duplicates"]) == 1
    result = analyst["client"].post(f"/api/patients/{patient.id}/labs/import",
                                    headers={"X-CSRF-Token": analyst["csrf"]},
                                    json={"rows": rows, "source_ref": "csv-test"}).json()
    assert result["imported"] == 1
    again = analyst["client"].post(f"/api/patients/{patient.id}/labs/import",
                                   headers={"X-CSRF-Token": analyst["csrf"]},
                                   json={"rows": rows, "source_ref": "csv-test"}).json()
    assert again["imported"] == 0 and len(again["duplicates"]) == 2


def test_mixed_creatinine_units_are_not_converted(analyst, db):
    patient = make_patient(db, "PT-5007", with_labs=False)
    for day, unit in [(date.today() - timedelta(days=200), "umol/L"),
                      (date.today() - timedelta(days=100), "mg/dL")]:
        analyst["client"].post(f"/api/patients/{patient.id}/labs",
                               headers={"X-CSRF-Token": analyst["csrf"]},
                               json={"observation_date": day.isoformat(), "egfr": 55,
                                     "creatinine": 110, "creatinine_unit": unit,
                                     "source_ref": f"src-{unit}"})
    trends = analyst["client"].get(f"/api/patients/{patient.id}/trends").json()
    assert set(trends["creatinine_series"].keys()) == {"umol/L", "mg/dL"}
    codes = [w["code"] for w in trends["data_quality"]["warnings"]]
    assert "mixed_creatinine_units" in codes


def test_patient_detail_carries_provenance_fields(analyst, db):
    patient = make_patient(db, "PT-5008", with_labs=True)
    body = analyst["client"].get(f"/api/patients/{patient.id}").json()
    assert body["source_references"], "detail view must expose source provenance"
    source = body["source_references"][0]
    assert source["observation_count"] >= 1
    assert source["first_date"] <= source["last_date"]
    assert body["evidence_fingerprint"]
    assert body["reproducibility"]["inputs"] == body["record_count"]
    assert isinstance(body["limitations"], list)


def test_patient_list_omits_lab_payload(analyst, db):
    patient = make_patient(db, "PT-5009", with_labs=True)
    listing = analyst["client"].get("/api/patients?search=5009").json()
    row = next(item for item in listing["items"] if item["id"] == patient.id)
    assert "labs" not in row and "source_references" not in row


def test_data_quality_reports_missing_fields(analyst, db):
    patient = make_patient(db, "PT-5010", with_labs=False)
    analyst["client"].post(f"/api/patients/{patient.id}/labs",
                           headers={"X-CSRF-Token": analyst["csrf"]},
                           json={"observation_date": (date.today() - timedelta(days=30)).isoformat(),
                                 "creatinine": 110, "creatinine_unit": "umol/L", "source_ref": "panel-a"})
    quality = analyst["client"].get(f"/api/patients/{patient.id}/trends").json()["data_quality"]
    assert quality["missing_fields"] == ["eGFR"]
