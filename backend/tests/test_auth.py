from tests.conftest import PASSWORD, login


def test_login_sets_session_and_csrf_cookies(client):
    token = login(client, "admin@predictmed.health")
    assert token
    assert client.cookies.get("pm_session")
    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["role"] == "admin"


def test_bad_password_is_rejected(client):
    res = client.post("/api/auth/login", json={"email": "admin@predictmed.health", "password": "wrongpassword"})
    assert res.status_code == 401
    assert client.cookies.get("pm_session") is None


def test_unauthenticated_access_is_401(client):
    assert client.get("/api/patients").status_code == 401
    assert client.get("/api/dashboard").status_code == 401


def test_mutation_without_csrf_header_is_rejected(analyst):
    res = analyst["client"].post("/api/patients", json={
        "patient_code": "PT-7001", "sex": "male", "birth_year": 1980})
    assert res.status_code == 403


def test_viewer_cannot_create_patient(client):
    token = login(client, "viewer@predictmed.health")
    res = client.post("/api/patients", headers={"X-CSRF-Token": token},
                      json={"patient_code": "PT-7002", "sex": "male", "birth_year": 1980})
    assert res.status_code == 403


def test_viewer_cannot_read_audit_logs(client):
    login(client, "viewer@predictmed.health")
    assert client.get("/api/audit").status_code == 403


def test_logout_invalidates_session(admin):
    res = admin["client"].post("/api/auth/logout", headers={"X-CSRF-Token": admin["csrf"]})
    assert res.status_code == 200
    assert admin["client"].get("/api/auth/me").status_code == 401


def test_password_is_argon2id(db):
    from app.models import User
    user = db.query(User).filter_by(email="admin@predictmed.health").one()
    assert user.password_hash.startswith("$argon2id$")
    assert PASSWORD not in user.password_hash
