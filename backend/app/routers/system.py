import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from ..analytics import compute_trends
from ..config import get_settings
from ..db import engine, get_db
from ..models import AuditLog, DatasetSource, LabRecord, ModelRegistryEntry, Patient, Review, User, Workflow
from ..security import get_current_user, require_roles
from ..serializers import workflow_public

router = APIRouter(prefix="/api", tags=["system"])
settings = get_settings()

FEATURE_SCHEMA = {
    "features": [
        {"name": "egfr_series", "type": "float[]", "source": "laboratory_records.egfr",
         "status": "available", "note": "Ordered by observation date; missing values flagged."},
        {"name": "creatinine_series", "type": "float[]", "source": "laboratory_records.creatinine",
         "status": "available", "note": "Kept separate per unit; no cross-unit conversion."},
        {"name": "interval_days", "type": "int[]", "source": "derived",
         "status": "available", "note": "Median interval also reported."},
        {"name": "comorbidity_flags", "type": "bool[?]", "source": "not collected",
         "status": "missing", "note": "No comorbidity fields exist in the current schema."},
        {"name": "outcome_label", "type": "enum", "source": "not collected",
         "status": "missing", "note": "No adjudicated deterioration outcome is stored."},
    ],
    "target": "CKD deterioration over a 12-month horizon",
    "target_approved": False,
    "labels_available": 0,
}


@router.get("/health")
def health(db: Session = Depends(get_db)):
    db_ok, db_error = True, None
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - depends on environment
        db_ok, db_error = False, str(exc)
    models = db.scalars(select(ModelRegistryEntry)).all()
    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.app_name,
        "version": settings.version,
        "environment": settings.environment,
        "database": {
            "connected": db_ok,
            "engine": engine.url.get_backend_name(),
            "error": db_error,
        },
        "checks": [
            {"name": "api", "status": "ok", "detail": "FastAPI responding"},
            {"name": "database", "status": "ok" if db_ok else "error",
             "detail": "SELECT 1 succeeded" if db_ok else "Database unreachable"},
            {"name": "ai_provider", "status": "disabled",
             "detail": "No external AI provider is configured; summaries are deterministic."},
            {"name": "model_registry",
             "status": "blocked" if not any(m.status == "approved" for m in models) else "ok",
             "detail": f"{len(models)} registry entr{'y' if len(models) == 1 else 'ies'}, none approved for inference"
             if not any(m.status == "approved" for m in models) else "Approved model present"},
        ],
        "supported_creatinine_units": ["umol/L", "mg/dL"],
        "time": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    def count(model, *where):
        return db.scalar(select(func.count()).select_from(model).where(*where)) or 0

    patients = db.scalars(select(Patient)).all()
    with_history = sum(1 for p in patients if compute_trends(p)["data_quality"]["sufficient_history"])
    quality_scores = [compute_trends(p)["data_quality"]["score"] for p in patients]
    warning_total = sum(compute_trends(p)["data_quality"]["warning_count"] for p in patients)

    statuses = dict(db.execute(
        select(Workflow.status, func.count(Workflow.id)).group_by(Workflow.status)
    ).all())

    recent_workflows = db.scalars(select(Workflow).order_by(Workflow.created_at.desc()).limit(5)).all()
    audit_rows = db.execute(
        select(AuditLog, User.full_name).outerjoin(User, User.id == AuditLog.actor_id)
        .order_by(AuditLog.created_at.desc()).limit(8)
    ).all()
    registry = db.scalars(select(ModelRegistryEntry)).all()
    datasets = db.scalars(select(DatasetSource)).all()

    return {
        "patients": {
            "total": len(patients),
            "active": sum(1 for p in patients if p.status == "active"),
            "archived": sum(1 for p in patients if p.status == "archived"),
            "with_history": with_history,
        },
        "laboratory": {
            "records": count(LabRecord),
            "creatinine_mg_dl": count(LabRecord, LabRecord.creatinine_unit == "mg/dL"),
            "creatinine_umol_l": count(LabRecord, LabRecord.creatinine_unit == "umol/L"),
        },
        "workflows": {
            "total": sum(statuses.values()),
            "created": statuses.get("created", 0),
            "running": statuses.get("running", 0),
            "needs_review": statuses.get("needs_review", 0),
            "completed": statuses.get("completed", 0),
            "failed": statuses.get("failed", 0),
            "blocked": statuses.get("blocked", 0),
            "cancelled": statuses.get("cancelled", 0),
        },
        "reviews": {
            "decisions": count(Review),
            "returned": count(Review, Review.decision == "returned"),
            "approved": count(Review, Review.decision == "approved"),
        },
        "data_quality": {
            "average_score": round(sum(quality_scores) / len(quality_scores), 1) if quality_scores else None,
            "warning_total": warning_total,
            "patients_without_history": len(patients) - with_history,
        },
        "readiness": {
            "registered_models": len(registry),
            "approved_models": sum(1 for m in registry if m.status == "approved"),
            "datasets_tracked": len(datasets),
            "datasets_target_approved": sum(1 for d in datasets if d.target_approved),
        },
        "recent_workflows": [workflow_public(w) for w in recent_workflows],
        "recent_activity": [
            {
                "id": row.AuditLog.id,
                "action": row.AuditLog.action,
                "entity_type": row.AuditLog.entity_type,
                "entity_id": row.AuditLog.entity_id,
                "actor": row.full_name or "system",
                "created_at": row.AuditLog.created_at.isoformat() if row.AuditLog.created_at else None,
            }
            for row in audit_rows
        ],
        "system": {"status": "ok", "ai_provider": "disabled"},
    }


@router.get("/readiness")
def readiness(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    registry = db.scalars(select(ModelRegistryEntry).order_by(ModelRegistryEntry.name)).all()
    datasets = db.scalars(select(DatasetSource).order_by(DatasetSource.name)).all()
    approved = [m for m in registry if m.status == "approved"]
    blockers = [
        "No labelled, clinically approved CKD deterioration dataset is available.",
        "No model has passed validation, so the registry holds no approved entry.",
        "Feature schema lacks comorbidity flags and an adjudicated outcome label.",
    ]
    if any(not d.target_approved for d in datasets):
        blockers.append("At least one tracked dataset is not approved for this clinical target.")
    return {
        "status": "blocked" if not approved else "ready",
        "training_readiness": "blocked",
        "evaluation_readiness": "blocked",
        "prediction_available": bool(approved),
        "blockers": blockers,
        "registry": [
            {"id": m.id, "name": m.name, "version": m.version, "status": m.status,
             "target": m.target, "notes": m.notes,
             "updated_at": m.updated_at.isoformat() if m.updated_at else None}
            for m in registry
        ],
        "feature_schema": FEATURE_SCHEMA,
        "datasets": [
            {"id": d.id, "name": d.name, "provider": d.provider, "access_status": d.access_status,
             "target_approved": d.target_approved, "findings": d.findings,
             "reviewed_at": d.reviewed_at.isoformat() if d.reviewed_at else None}
            for d in datasets
        ],
        "planned_vs_implemented": [
            {"item": "Longitudinal eGFR and creatinine extraction", "state": "implemented"},
            {"item": "Explainable trend and data-quality engine", "state": "implemented"},
            {"item": "Agentic evidence workflow with human review", "state": "implemented"},
            {"item": "Supervised deterioration model", "state": "planned"},
            {"item": "Model explainability (feature attribution)", "state": "blocked"},
            {"item": "Prospective clinical validation", "state": "planned"},
        ],
        "ai_provider": {"configured": False,
                        "note": "Deterministic evidence summaries only; no external model is called."},
    }


@router.get("/datasets")
def datasets(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rows = db.scalars(select(DatasetSource).order_by(DatasetSource.name)).all()
    return {
        "items": [
            {"id": d.id, "name": d.name, "provider": d.provider, "access_status": d.access_status,
             "target_approved": d.target_approved, "findings": d.findings,
             "reviewed_at": d.reviewed_at.isoformat() if d.reviewed_at else None}
            for d in rows
        ],
        "target": FEATURE_SCHEMA["target"],
        "target_approved": FEATURE_SCHEMA["target_approved"],
        "labels_available": FEATURE_SCHEMA["labels_available"],
    }


@router.get("/audit")
def audit_logs(
    action: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db), _: User = Depends(require_roles("admin")),
):
    stmt = select(AuditLog, User.full_name).outerjoin(User, User.id == AuditLog.actor_id)
    if action and action != "all":
        stmt = stmt.where(AuditLog.action.startswith(action))
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = db.scalar(count_stmt) or 0
    rows = db.execute(stmt.order_by(AuditLog.created_at.desc())
                      .offset((page - 1) * page_size).limit(page_size)).all()
    return {
        "items": [
            {"id": r.AuditLog.id, "action": r.AuditLog.action,
             "entity_type": r.AuditLog.entity_type, "entity_id": r.AuditLog.entity_id,
             "actor": r.full_name or "system", "ip_address": r.AuditLog.ip_address,
             "detail": json.loads(r.AuditLog.detail_json) if r.AuditLog.detail_json else None,
             "created_at": r.AuditLog.created_at.isoformat() if r.AuditLog.created_at else None}
            for r in rows
        ],
        "total": total, "page": page, "page_size": page_size,
        "pages": max(1, -(-total // page_size)),
    }


@router.get("/audit/actions")
def audit_actions(db: Session = Depends(get_db), _: User = Depends(require_roles("admin"))):
    rows = db.scalars(select(AuditLog.action).distinct().order_by(AuditLog.action)).all()
    return {"items": list(rows)}
