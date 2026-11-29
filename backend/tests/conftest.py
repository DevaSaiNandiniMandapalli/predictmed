import os
import sys
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite:///./test_predictmed.db"
os.chdir(Path(__file__).resolve().parent.parent)
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from fastapi.testclient import TestClient

from app.db import Base, SessionLocal, engine
from app.main import app
from app.models import LabRecord, Patient, User
from app.security import hash_password

PASSWORD = "TestPassword#2026"


@pytest.fixture()
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    for email, name, role in [
        ("admin@predictmed.health", "Admin", "admin"),
        ("reviewer@predictmed.health", "Reviewer", "reviewer"),
        ("analyst@predictmed.health", "Analyst", "analyst"),
        ("viewer@predictmed.health", "Viewer", "viewer"),
    ]:
        session.add(User(email=email, full_name=name, role=role,
                         password_hash=hash_password(PASSWORD)))
    session.commit()
    yield session
    session.close()


@pytest.fixture()
def client(db):
    with TestClient(app) as c:
        yield c


def login(client: TestClient, email: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert res.status_code == 200, res.text
    return res.json()["csrf_token"]


def _role_client(db, email):
    # Each role gets its own cookie jar; sharing one client would overwrite the session.
    with TestClient(app) as c:
        yield {"client": c, "csrf": login(c, email)}


@pytest.fixture()
def admin(db):
    yield from _role_client(db, "admin@predictmed.health")


@pytest.fixture()
def analyst(db):
    yield from _role_client(db, "analyst@predictmed.health")


@pytest.fixture()
def reviewer(db):
    yield from _role_client(db, "reviewer@predictmed.health")


def make_patient(session, code="PT-9001", with_labs=True):
    patient = Patient(patient_code=code, sex="female", birth_year=1970)
    session.add(patient)
    session.commit()
    if with_labs:
        from datetime import date, timedelta
        start = date.today() - timedelta(days=400)
        for i, egfr in enumerate([72.0, 66.5, 61.2]):
            session.add(LabRecord(patient_id=patient.id, observation_date=start + timedelta(days=150 * i),
                                  egfr=egfr, creatinine=110.0, creatinine_unit="umol/L",
                                  source_ref="unit-test"))
        session.commit()
    return patient
