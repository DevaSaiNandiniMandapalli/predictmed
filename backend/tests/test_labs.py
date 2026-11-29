from tests.conftest import make_patient


def test_labs_view_is_newest_first_and_paginated(analyst, db):
    make_patient(db, "PT-6001")
    res = analyst["client"].get("/api/labs?page_size=2")
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["total"] == 3 and body["pages"] == 2 and len(body["items"]) == 2
    dates = [item["observation_date"] for item in body["items"]]
    assert dates == sorted(dates, reverse=True)
    assert {item["patient_code"] for item in body["items"]} == {"PT-6001"}


def test_labs_filter_by_unit_and_patient_code(analyst, db):
    make_patient(db, "PT-6002")
    client = analyst["client"]
    assert client.get("/api/labs?unit=umol/L&search=6002").json()["total"] == 3
    assert client.get("/api/labs?unit=mg/dL&search=6002").json()["total"] == 0
    assert client.get("/api/labs?search=9999").json()["total"] == 0


def test_labs_rejects_unknown_unit(analyst):
    assert analyst["client"].get("/api/labs?unit=mmol/L").status_code == 422


def test_labs_requires_authentication(client):
    assert client.get("/api/labs").status_code == 401
