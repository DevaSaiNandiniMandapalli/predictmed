from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..analytics import build_explanation, compute_trends
from ..db import get_db
from ..engine import evidence_changed
from ..models import Patient, Review, User, Workflow
from ..schemas import ReviewCreate
from ..security import audit, can_review, csrf_protect, get_current_user
from ..serializers import patient_public, review_public, workflow_public

router = APIRouter(prefix="/api/reviews", tags=["reviews"])


def _with_patient(db: Session, workflow_id: int) -> Workflow:
    workflow = db.get(Workflow, workflow_id)
    if not workflow:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Workflow not found")
    return workflow


@router.get("/stats")
def review_stats(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    def count(*where):
        return db.scalar(select(func.count(Workflow.id)).where(*where)) or 0
    return {
        "total_workflows": count(),
        "pending": count(Workflow.status == "needs_review"),
        "approved": count(Workflow.status == "completed"),
        "blocked": count(Workflow.status == "blocked"),
        "failed": count(Workflow.status == "failed"),
        "returned": db.scalar(
            select(func.count(func.distinct(Review.workflow_id)))
            .where(Review.decision == "returned")
        ) or 0,
    }


@router.get("")
def review_queue(
    status_filter: str = Query("pending", alias="status",
                               pattern="^(pending|reviewed|returned|all)$"),
    search: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    db: Session = Depends(get_db), _: User = Depends(get_current_user),
):
    stmt = select(Workflow).join(Patient)
    if status_filter == "pending":
        stmt = stmt.where(Workflow.status == "needs_review")
    elif status_filter == "reviewed":
        stmt = stmt.where(Workflow.status.in_(["completed", "needs_review"]),
                          Workflow.reviews.any())
    elif status_filter == "returned":
        stmt = stmt.where(Workflow.reviews.any(Review.decision == "returned"))
    if search:
        stmt = stmt.where(func.lower(Patient.patient_code).contains(search.strip().lower()))
    stmt = stmt.order_by(Workflow.created_at.desc())

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()

    items = []
    for w in rows:
        data = workflow_public(w)
        data["last_review"] = review_public(w.reviews[-1]) if w.reviews else None
        data["evidence_changed"] = evidence_changed(db, w)
        items.append(data)
    return {"items": items, "total": total, "page": page, "page_size": page_size,
            "pages": max(1, -(-total // page_size))}


@router.get("/{workflow_id}")
def review_workspace(workflow_id: int, db: Session = Depends(get_db),
                     _: User = Depends(get_current_user)):
    workflow = _with_patient(db, workflow_id)
    patient = db.get(Patient, workflow.patient_id)
    return {
        "workflow": workflow_public(workflow, detail=True),
        "patient": patient_public(patient, include_labs=True),
        "trends": compute_trends(patient),
        "explanation": build_explanation(patient),
        "evidence_changed": evidence_changed(db, workflow),
        "can_review": workflow.status == "needs_review",
    }


@router.post("/{workflow_id}")
def submit_review(workflow_id: int, payload: ReviewCreate, request: Request,
                  db: Session = Depends(get_db), user: User = Depends(get_current_user),
                  _: None = Depends(csrf_protect)):
    if not can_review(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot record review decisions")
    workflow = _with_patient(db, workflow_id)
    if workflow.status != "needs_review":
        raise HTTPException(status.HTTP_409_CONFLICT,
                            f"Workflow in state '{workflow.status}' is not awaiting review")
    if payload.decision == "returned" and not (payload.comments or "").strip():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY,
                            "A comment is required when returning a workflow")
    if payload.decision == "approved" and workflow.reviews and \
            workflow.reviews[-1].evidence_fingerprint not in (None, workflow.evidence_fingerprint):
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "Evidence changed since the previous review; re-run the workflow")

    review = Review(workflow_id=workflow.id, reviewer_id=user.id, decision=payload.decision,
                    comments=payload.comments, evidence_fingerprint=workflow.evidence_fingerprint)
    db.add(review)
    workflow.status = "completed" if payload.decision == "approved" else "needs_review"
    workflow.current_stage = 7 if payload.decision == "approved" else 6
    db.commit()
    audit(db, request, user, f"review.{payload.decision}", "workflow", workflow.id,
          {"comments": payload.comments})
    db.refresh(workflow)
    return {"review": review_public(review), "workflow": workflow_public(workflow, detail=True)}
