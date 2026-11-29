from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..analytics import build_explanation, compute_trends
from ..db import get_db
from ..models import LabRecord, Patient, User, Workflow
from ..schemas import LabCreate, LabImportRequest, PatientCreate, PatientUpdate
from ..security import audit, can_write_labs, csrf_protect, get_current_user
from ..serializers import lab_public, patient_public, workflow_public

router = APIRouter(prefix="/api/patients", tags=["patients"])


def _patient_or_404(db: Session, patient_id: int) -> Patient:
    patient = db.get(Patient, patient_id)
    if not patient:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Patient not found")
    return patient


@router.get("")
def list_patients(
    search: str | None = None,
    status_filter: str = Query("all", alias="status", pattern="^(all|active|archived)$"),
    sort: str = Query("code", pattern="^(code|created|records|egfr)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    db: Session = Depends(get_db), _: User = Depends(get_current_user),
):
    stmt = select(Patient)
    if search:
        stmt = stmt.where(func.lower(Patient.patient_code).contains(search.strip().lower()))
    if status_filter != "all":
        stmt = stmt.where(Patient.status == status_filter)
    patients = list(db.scalars(stmt).all())

    def sort_key(p: Patient):
        if sort == "created":
            return (p.created_at.isoformat() if p.created_at else "", p.patient_code)
        if sort == "records":
            return (-len(p.labs), p.patient_code)
        if sort == "egfr":
            trends = compute_trends(p)
            latest = trends["latest"]["value"] if trends["latest"] else float("inf")
            return (latest, p.patient_code)
        return (p.patient_code,)

    patients.sort(key=sort_key)
    total = len(patients)
    start = (page - 1) * page_size
    return {
        "items": [patient_public(p) for p in patients[start:start + page_size]],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, -(-total // page_size)),
    }


@router.post("", status_code=201)
def create_patient(payload: PatientCreate, request: Request, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user), _: None = Depends(csrf_protect)):
    if not can_write_labs(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot register patients")
    if db.scalar(select(Patient).where(Patient.patient_code == payload.patient_code)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Patient code already exists")
    patient = Patient(patient_code=payload.patient_code, sex=payload.sex,
                      birth_year=payload.birth_year, notes=payload.notes, created_by=user.id)
    db.add(patient)
    db.commit()
    audit(db, request, user, "patient.created", "patient", patient.id, {"patient_code": patient.patient_code})
    return patient_public(patient)


@router.get("/{patient_id}")
def get_patient(patient_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return patient_public(_patient_or_404(db, patient_id), include_labs=True)


@router.patch("/{patient_id}")
def update_patient(patient_id: int, payload: PatientUpdate, request: Request,
                   db: Session = Depends(get_db), user: User = Depends(get_current_user),
                   _: None = Depends(csrf_protect)):
    if not can_write_labs(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot modify patients")
    patient = _patient_or_404(db, patient_id)
    if payload.status is not None:
        patient.status = payload.status
    if payload.notes is not None:
        patient.notes = payload.notes
    db.commit()
    audit(db, request, user, "patient.updated", "patient", patient.id, payload.model_dump(mode="json"))
    return patient_public(patient)


@router.get("/{patient_id}/labs")
def list_labs(patient_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    patient = _patient_or_404(db, patient_id)
    return {"items": [lab_public(r) for r in sorted(patient.labs, key=lambda r: r.observation_date)]}


@router.post("/{patient_id}/labs", status_code=201)
def add_lab(patient_id: int, payload: LabCreate, request: Request, db: Session = Depends(get_db),
            user: User = Depends(get_current_user), _: None = Depends(csrf_protect)):
    if not can_write_labs(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot add laboratory records")
    patient = _patient_or_404(db, patient_id)
    if payload.egfr is None and payload.creatinine is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Provide an eGFR or creatinine value")
    exists = db.scalar(select(LabRecord).where(
        LabRecord.patient_id == patient.id,
        LabRecord.observation_date == payload.observation_date,
        LabRecord.source_ref == payload.source_ref,
    ))
    if exists:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "A record with this date and source already exists for the patient")
    row = LabRecord(patient_id=patient.id, created_by=user.id, **payload.model_dump())
    db.add(row)
    db.commit()
    audit(db, request, user, "lab.created", "lab_record", row.id,
          {"patient_code": patient.patient_code, "date": row.observation_date.isoformat()})
    return lab_public(row)


@router.post("/{patient_id}/labs/import")
def import_labs(patient_id: int, payload: LabImportRequest, request: Request,
                db: Session = Depends(get_db), user: User = Depends(get_current_user),
                _: None = Depends(csrf_protect)):
    if not can_write_labs(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot import laboratory records")
    patient = _patient_or_404(db, patient_id)

    existing = {(r.observation_date, r.source_ref) for r in patient.labs}
    seen: set[tuple[date, str]] = set()
    accepted, duplicates, invalid = [], [], []
    for index, row in enumerate(payload.rows):
        key = (row.observation_date, payload.source_ref)
        if row.egfr is None and row.creatinine is None:
            invalid.append({"row": index + 1, "reason": "No eGFR or creatinine value"})
            continue
        if key in existing or key in seen:
            duplicates.append({"row": index + 1, "date": row.observation_date.isoformat()})
            continue
        seen.add(key)
        accepted.append(row)

    if payload.dry_run:
        return {"dry_run": True, "accepted": len(accepted), "duplicates": duplicates,
                "invalid": invalid, "total": len(payload.rows)}

    for row in accepted:
        db.add(LabRecord(patient_id=patient.id, created_by=user.id,
                         observation_date=row.observation_date, egfr=row.egfr,
                         creatinine=row.creatinine, creatinine_unit=row.creatinine_unit,
                         source_ref=payload.source_ref))
    db.commit()
    audit(db, request, user, "lab.imported", "patient", patient.id,
          {"accepted": len(accepted), "duplicates": len(duplicates), "invalid": len(invalid),
           "source_ref": payload.source_ref})
    return {"imported": len(accepted), "duplicates": duplicates, "invalid": invalid,
            "total": len(payload.rows)}


@router.get("/{patient_id}/trends")
def trends(patient_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return compute_trends(_patient_or_404(db, patient_id))


@router.get("/{patient_id}/explanation")
def explanation(patient_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return build_explanation(_patient_or_404(db, patient_id))


@router.get("/{patient_id}/workflows")
def patient_workflows(patient_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    patient = _patient_or_404(db, patient_id)
    workflows = db.scalars(select(Workflow).where(Workflow.patient_id == patient.id)
                           .order_by(Workflow.created_at.desc())).all()
    return {"items": [workflow_public(w) for w in workflows]}
