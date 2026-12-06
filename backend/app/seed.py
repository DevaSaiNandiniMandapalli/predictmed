"""Synthetic, de-identified demo data. Run: python -m app.seed"""
import os
import random
import secrets
from datetime import date, timedelta

from sqlalchemy import select

from .db import Base, SessionLocal, engine
from .engine import ensure_stages, run_workflow
from .models import DatasetSource, LabRecord, ModelRegistryEntry, Patient, Review, User, Workflow
from .security import hash_password

random.seed(20260201)

ROLE_ACCOUNTS = [
    ("admin@predictmed.health", "Admin User", "admin"),
    ("reviewer@predictmed.health", "Dr. Nila Raman", "reviewer"),
    ("analyst@predictmed.health", "Arun Kumar", "analyst"),
    ("viewer@predictmed.health", "Viewer Account", "viewer"),
    # Restricted account for evaluators: data entry and workflow runs, no user
    # administration, no audit log, and no clinical decisions.
    ("demo@predictmed.health", "Evaluation Demo", "analyst"),
]


def demo_password() -> str:
    """Seed password: SEED_DEMO_PASSWORD, else a fixed development-only default.

    A freshly seeded production database gets a random password printed once to the
    deployment log, so no published credential works anywhere real.
    """
    configured = os.getenv("SEED_DEMO_PASSWORD")
    if configured:
        return configured
    if os.getenv("ENVIRONMENT", "development") == "production":
        generated = secrets.token_urlsafe(18)
        print(f"Generated seed password (shown once, store it now): {generated}")
        return generated
    return "PredictMed#2026"


SEED_PASSWORD = demo_password()
USERS = [(email, name, role, SEED_PASSWORD) for email, name, role in ROLE_ACCOUNTS]

PATIENT_SPECS = [
    ("PT-1042", "female", 1968, 9, -3.4, "umol/L", 2),
    ("PT-1043", "male", 1959, 7, -5.1, "mg/dL", 1),
    ("PT-1044", "female", 1975, 5, -1.2, "umol/L", 0),
    ("PT-1045", "male", 1962, 4, 2.1, "umol/L", 0),
    ("PT-1046", "female", 1981, 3, -0.4, "mg/dL", 0),
    ("PT-1047", "male", 1954, 12, -3.3, "umol/L", 1),
    ("PT-1048", "female", 1990, 2, 1.5, "umol/L", 0),
    ("PT-1049", "male", 1971, 6, -2.6, "mg/dL", 1),
    ("PT-1050", "unknown", 1966, 8, -4.2, "umol/L", 0),
    ("PT-1051", "female", 1984, 4, -0.9, "umol/L", 1),
    ("PT-1052", "male", 1949, 10, -2.9, "mg/dL", 0),
    ("PT-1053", "female", 1978, 0, 0.0, "umol/L", 0),
]


def egfr_for(base: float, index: int, slope: float) -> float:
    jitter = random.uniform(-1.2, 1.2)
    return round(max(3.0, min(150.0, base + slope * index + jitter)), 1)


# Synthetic inverse curve: interpolated serum creatinine (mg/dL) for an eGFR value.
CREATININE_CURVE = [
    (3.0, 10.6), (5.0, 9.1), (10.0, 6.9), (15.0, 5.3), (20.0, 4.2),
    (30.0, 3.0), (45.0, 1.95), (60.0, 1.38), (75.0, 1.08), (90.0, 0.9),
]


def creatinine_for(egfr: float, unit: str) -> float:
    """Map an eGFR value to a plausible creatinine, interpolated from the curve.

    Interpolation avoids the flat, capped creatinine plateau a reciprocal formula
    produces at very low eGFR, which otherwise looks like missing data in charts.
    """
    points = CREATININE_CURVE
    mg_dl = points[-1][1]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if egfr <= x1:
            span = x1 - x0
            ratio = 0.0 if span == 0 else (max(egfr, x0) - x0) / span
            mg_dl = y0 + (y1 - y0) * ratio
            break
    mg_dl = max(0.45, min(12.0, mg_dl)) * random.uniform(0.97, 1.03)
    if unit == "mg/dL":
        return round(mg_dl, 2)
    return round(mg_dl * 88.4, 1)


def seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.scalar(select(User).limit(1)):
            print("Seed skipped: data already present")
            # Long-lived databases still gain the evaluator account on redeploy.
            demo = db.scalar(select(User).where(User.email == "demo@predictmed.health"))
            if not demo:
                db.add(User(email="demo@predictmed.health", full_name="Evaluation Demo",
                            role="analyst", password_hash=hash_password(SEED_PASSWORD)))
                db.commit()
                print("Added the restricted evaluator account demo@predictmed.health")
            return

        users = {}
        for email, name, role, password in USERS:
            user = User(email=email, full_name=name, role=role, password_hash=hash_password(password))
            db.add(user)
            users[role] = user
        db.commit()

        patients = []
        for idx, (code, sex, birth_year, count, slope, unit, archived) in enumerate(PATIENT_SPECS):
            patient = Patient(patient_code=code, sex=sex, birth_year=birth_year,
                              status="archived" if archived and idx % 2 else "active",
                              created_by=users["analyst"].id,
                              notes=None if idx % 3 else "Synthetic demo record for POC validation.")
            db.add(patient)
            patients.append((patient, count, slope, unit))
        db.commit()

        today = date.today()
        for patient, count, slope, unit in patients:
            base = random.uniform(28, 82)
            start = today - timedelta(days=120 * max(count, 1))
            for i in range(count):
                observed = start + timedelta(days=int(i * (150 + random.uniform(-20, 40))))
                if observed > today:
                    continue
                egfr = egfr_for(base, i, slope)
                db.add(LabRecord(patient_id=patient.id, observation_date=observed, egfr=egfr,
                                 creatinine=creatinine_for(egfr, unit), creatinine_unit=unit,
                                 source_ref="synthetic-lab-feed", created_by=users["analyst"].id))
        db.commit()

        db.add(ModelRegistryEntry(name="ckd-deterioration-gradient-boost", version="0.3.0",
                                  status="candidate", target="12-month CKD deterioration",
                                  notes="Trained offline on research data only; not validated and "
                                        "not registered for inference."))
        db.add(ModelRegistryEntry(name="ckd-deterioration-baseline", version="0.1.0",
                                  status="rejected", target="12-month CKD deterioration",
                                  notes="Insufficient label quality; retained for audit trail."))
        db.add(DatasetSource(name="Synthetic longitudinal renal panel",
                             provider="PREDICTMED internal (synthetic)", access_status="available",
                             target_approved=False, reviewed_at=today,
                             findings="Synthetic values only; suitable for UI and workflow testing, "
                                      "never for model training or clinical claims."))
        db.add(DatasetSource(name="MIMIC-IV (credentialed access)",
                             provider="PhysioNet", access_status="not_requested",
                             target_approved=False, reviewed_at=today,
                             findings="Requires credentialed access and a data use agreement; "
                                      "renal panels available but labels differ from the target."))
        db.add(DatasetSource(name="eICU-CRD", provider="PhysioNet",
                             access_status="blocked", target_approved=False, reviewed_at=today,
                             findings="Access request pending; no deterioration outcome label."))
        db.commit()

        reviewer = users["reviewer"]
        analyst = users["analyst"]
        plan = [(0, "approved"), (1, "returned"), (2, "approved"), (5, None), (6, None), (11, None)]
        for order, (patient_idx, decision) in enumerate(plan):
            patient = patients[patient_idx][0]
            wf = Workflow(patient_id=patient.id, created_by=analyst.id)
            db.add(wf)
            db.commit()
            ensure_stages(db, wf)
            wf = run_workflow(db, wf, actor_id=analyst.id)
            if decision and wf.status == "needs_review":
                db.add(Review(workflow_id=wf.id, reviewer_id=reviewer.id, decision=decision,
                              comments=("Evidence reviewed and accepted for documentation."
                                        if decision == "approved"
                                        else "Please re-check the observation interval before resubmission."),
                              evidence_fingerprint=wf.evidence_fingerprint))
                wf.status = "completed" if decision == "approved" else "needs_review"
                db.commit()

        # A cancelled and a blocked example for the state-machine screens.
        wf = Workflow(patient_id=patients[3][0].id, created_by=analyst.id, status="cancelled",
                      error="Cancelled by user", finished_at=today)
        db.add(wf)
        db.commit()
        ensure_stages(db, wf)
        wf = Workflow(patient_id=patients[11][0].id, created_by=analyst.id, date_from=today,
                      date_to=today)
        db.add(wf)
        db.commit()
        ensure_stages(db, wf)
        run_workflow(db, wf, actor_id=analyst.id)
        print("Seed complete")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
