import json
from typing import Any

from .analytics import compute_trends, evidence_fingerprint
from .models import LabRecord, Patient, Review, User, Workflow, WorkflowStage


def user_public(user: User) -> dict[str, Any]:
    return {"id": user.id, "email": user.email, "full_name": user.full_name,
            "role": user.role, "is_active": user.is_active}


def lab_public(row: LabRecord) -> dict[str, Any]:
    return {
        "id": row.id,
        "patient_id": row.patient_id,
        "observation_date": row.observation_date.isoformat(),
        "egfr": row.egfr,
        "creatinine": row.creatinine,
        "creatinine_unit": row.creatinine_unit,
        "source_ref": row.source_ref,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def patient_public(patient: Patient, include_labs: bool = False) -> dict[str, Any]:
    trends = compute_trends(patient)
    data = {
        "id": patient.id,
        "patient_code": patient.patient_code,
        "sex": patient.sex,
        "birth_year": patient.birth_year,
        "status": patient.status,
        "notes": patient.notes,
        "created_at": patient.created_at.isoformat() if patient.created_at else None,
        "record_count": len(patient.labs),
        "latest_egfr": trends["latest"],
        "previous_egfr": trends["previous"],
        "absolute_change": trends["absolute_change"],
        "percentage_change": trends["percentage_change"],
        "has_history": trends["data_quality"]["sufficient_history"],
        "data_quality_score": trends["data_quality"]["score"],
        "warning_count": trends["data_quality"]["warning_count"],
    }
    if include_labs:
        rows = sorted(patient.labs, key=lambda r: r.observation_date)
        data["labs"] = [lab_public(r) for r in rows]
        data["trends"] = trends
        sources: dict[str, dict[str, Any]] = {}
        for row in rows:
            entry = sources.setdefault(row.source_ref, {
                "source_ref": row.source_ref,
                "observation_count": 0,
                "first_date": row.observation_date.isoformat(),
                "last_date": row.observation_date.isoformat(),
            })
            entry["observation_count"] += 1
            entry["first_date"] = min(entry["first_date"], row.observation_date.isoformat())
            entry["last_date"] = max(entry["last_date"], row.observation_date.isoformat())
        data["source_references"] = sorted(sources.values(), key=lambda item: item["source_ref"])
        data["evidence_fingerprint"] = evidence_fingerprint(patient)
        data["reproducibility"] = {
            "method": "deterministic_change_v1",
            "inputs": len(rows),
            "fingerprint": data["evidence_fingerprint"],
            "randomness": "none",
            "external_calls": "none",
        }
        data["limitations"] = trends["limitations"]
    return data


def stage_public(stage: WorkflowStage) -> dict[str, Any]:
    return {
        "id": stage.id,
        "stage_index": stage.stage_index,
        "stage_key": stage.stage_key,
        "stage_name": stage.stage_name,
        "status": stage.status,
        "output": json.loads(stage.output_json) if stage.output_json else None,
        "error": stage.error,
        "started_at": stage.started_at.isoformat() if stage.started_at else None,
        "finished_at": stage.finished_at.isoformat() if stage.finished_at else None,
        "duration_ms": stage.duration_ms,
    }


def review_public(review: Review) -> dict[str, Any]:
    return {
        "id": review.id,
        "workflow_id": review.workflow_id,
        "decision": review.decision,
        "comments": review.comments,
        "evidence_fingerprint": review.evidence_fingerprint,
        "created_at": review.created_at.isoformat() if review.created_at else None,
        "reviewer": review.reviewer.full_name if review.reviewer else None,
        "reviewer_role": review.reviewer.role if review.reviewer else None,
    }


def workflow_public(workflow: Workflow, detail: bool = False) -> dict[str, Any]:
    data = {
        "id": workflow.id,
        "patient_id": workflow.patient_id,
        "patient_code": workflow.patient.patient_code if workflow.patient else None,
        "status": workflow.status,
        "current_stage": workflow.current_stage,
        "date_from": workflow.date_from.isoformat() if workflow.date_from else None,
        "date_to": workflow.date_to.isoformat() if workflow.date_to else None,
        "evidence_fingerprint": workflow.evidence_fingerprint,
        "error": workflow.error,
        "created_at": workflow.created_at.isoformat() if workflow.created_at else None,
        "started_at": workflow.started_at.isoformat() if workflow.started_at else None,
        "finished_at": workflow.finished_at.isoformat() if workflow.finished_at else None,
        "stage_counts": {
            "completed": sum(1 for s in workflow.stages if s.status == "completed"),
            "blocked": sum(1 for s in workflow.stages if s.status == "blocked"),
            "failed": sum(1 for s in workflow.stages if s.status == "failed"),
            "pending": sum(1 for s in workflow.stages if s.status == "pending"),
            "total": len(workflow.stages),
        },
        "review_count": len(workflow.reviews),
    }
    if detail:
        data["stages"] = [stage_public(s) for s in workflow.stages]
        data["reviews"] = [review_public(r) for r in workflow.reviews]
    return data
