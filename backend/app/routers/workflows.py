from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..engine import CANCELLABLE, ensure_stages, evidence_changed, run_workflow
from ..models import Patient, User, Workflow
from ..schemas import WorkflowCreate
from ..security import audit, can_run_workflows, csrf_protect, get_current_user
from ..serializers import workflow_public

router = APIRouter(prefix="/api/workflows", tags=["workflows"])


@router.get("")
def list_workflows(
    status_filter: str | None = Query(None, alias="status"),
    search: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    db: Session = Depends(get_db), _: User = Depends(get_current_user),
):
    stmt = select(Workflow).join(Patient)
    if status_filter and status_filter != "all":
        stmt = stmt.where(Workflow.status == status_filter)
    if search:
        stmt = stmt.where(func.lower(Patient.patient_code).contains(search.strip().lower()))
    stmt = stmt.order_by(Workflow.created_at.desc())
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    return {
        "items": [workflow_public(w) for w in rows],
        "total": total, "page": page, "page_size": page_size,
        "pages": max(1, -(-total // page_size)),
    }


@router.post("", status_code=201)
def create_workflow(payload: WorkflowCreate, request: Request, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user), _: None = Depends(csrf_protect)):
    if not can_run_workflows(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot start workflows")
    if payload.date_from and payload.date_to and payload.date_from > payload.date_to:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "date_from must be before date_to")
    patient = db.get(Patient, payload.patient_id)
    if not patient:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Patient not found")

    workflow = Workflow(patient_id=patient.id, date_from=payload.date_from, date_to=payload.date_to,
                        created_by=user.id)
    db.add(workflow)
    db.commit()
    ensure_stages(db, workflow)
    audit(db, request, user, "workflow.created", "workflow", workflow.id,
          {"patient_code": patient.patient_code})
    if payload.run_now:
        workflow = run_workflow(db, workflow, actor_id=user.id)
        audit(db, request, user, "workflow.executed", "workflow", workflow.id,
              {"status": workflow.status})
    db.refresh(workflow)
    return workflow_public(workflow, detail=True)


@router.get("/{workflow_id}")
def get_workflow(workflow_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    workflow = db.get(Workflow, workflow_id)
    if not workflow:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Workflow not found")
    data = workflow_public(workflow, detail=True)
    data["evidence_changed"] = evidence_changed(db, workflow)
    return data


@router.post("/{workflow_id}/run")
def execute_workflow(workflow_id: int, request: Request, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user), _: None = Depends(csrf_protect)):
    if not can_run_workflows(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot execute workflows")
    workflow = db.get(Workflow, workflow_id)
    if not workflow:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Workflow not found")
    workflow = run_workflow(db, workflow, actor_id=user.id)
    audit(db, request, user, "workflow.executed", "workflow", workflow.id, {"status": workflow.status})
    db.refresh(workflow)
    return workflow_public(workflow, detail=True)


@router.post("/{workflow_id}/cancel")
def cancel_workflow(workflow_id: int, request: Request, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user), _: None = Depends(csrf_protect)):
    workflow = db.get(Workflow, workflow_id)
    if not workflow:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Workflow not found")
    if user.role not in {"admin", "analyst"} and workflow.created_by != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the creator or an admin can cancel")
    if workflow.status not in CANCELLABLE:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            f"Workflow in state '{workflow.status}' cannot be cancelled")
    workflow.status = "cancelled"
    workflow.finished_at = datetime.now(timezone.utc)
    workflow.error = "Cancelled by user"
    db.commit()
    audit(db, request, user, "workflow.cancelled", "workflow", workflow.id)
    db.refresh(workflow)
    return workflow_public(workflow, detail=True)
