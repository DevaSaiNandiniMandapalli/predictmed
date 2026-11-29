from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import LabRecord, Patient, User
from ..security import get_current_user
from ..serializers import lab_public

router = APIRouter(prefix="/api/labs", tags=["labs"])


@router.get("")
def list_labs(
    search: str | None = None,
    unit: str | None = Query(None, pattern=r"^(all|umol/L|mg/dL)$"),
    date_from: date | None = None,
    date_to: date | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    db: Session = Depends(get_db), _: User = Depends(get_current_user),
):
    """Read-only cross-patient view of stored observations, newest first."""
    stmt = select(LabRecord, Patient.patient_code).join(Patient)
    if search:
        stmt = stmt.where(func.lower(Patient.patient_code).contains(search.strip().lower()))
    if unit and unit != "all":
        stmt = stmt.where(LabRecord.creatinine_unit == unit)
    if date_from:
        stmt = stmt.where(LabRecord.observation_date >= date_from)
    if date_to:
        stmt = stmt.where(LabRecord.observation_date <= date_to)
    stmt = stmt.order_by(LabRecord.observation_date.desc(), LabRecord.id.desc())

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    items = [{**lab_public(record), "patient_code": code} for record, code in rows]
    return {"items": items, "total": total, "page": page, "page_size": page_size,
            "pages": max(1, -(-total // page_size))}
