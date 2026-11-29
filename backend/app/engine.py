"""Module 05 agentic workflow orchestration.

Eight deterministic stages run in order against stored evidence. There is no
LLM, no model inference and no background worker: a run executes synchronously
inside the API request and every stage records its own output.
"""
import json
import time
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from .analytics import build_explanation, compute_trends, evidence_fingerprint
from .models import Patient, Workflow, WorkflowStage

STAGES: list[tuple[str, str]] = [
    ("patient_context", "Patient Context Retrieval"),
    ("laboratory_data", "Laboratory Data Retrieval"),
    ("data_quality", "Data Quality Assessment"),
    ("trend_analysis", "Trend Analysis"),
    ("explanation", "Explanation Retrieval"),
    ("evidence_summary", "Evidence Summary Preparation"),
    ("review_routing", "Human Review Routing"),
    ("audit_completion", "Audit Completion"),
]

TERMINAL = {"completed", "cancelled"}
RUNNABLE = {"created", "failed", "blocked", "cancelled"}
REVIEWABLE = {"needs_review"}
CANCELLABLE = {"created", "running", "needs_review", "failed", "blocked"}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def ensure_stages(db: Session, workflow: Workflow) -> None:
    existing = {s.stage_index for s in workflow.stages}
    for i, (key, name) in enumerate(STAGES):
        if i not in existing:
            db.add(WorkflowStage(workflow_id=workflow.id, stage_index=i, stage_key=key, stage_name=name))
    db.commit()
    db.refresh(workflow)


def _record(stage: WorkflowStage, output: dict, started: datetime) -> None:
    stage.status = "completed"
    stage.output_json = json.dumps(output, default=str)
    stage.finished_at = _now()
    stage.duration_ms = int((stage.finished_at - started).total_seconds() * 1000)


def run_workflow(db: Session, workflow: Workflow, actor_id: int | None = None) -> Workflow:
    if workflow.status == "running":
        raise HTTPException(status.HTTP_409_CONFLICT, "Workflow is already running")
    if workflow.status not in RUNNABLE:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            f"Workflow in state '{workflow.status}' cannot be executed")

    patient = db.get(Patient, workflow.patient_id)
    if not patient:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Patient not found")

    ensure_stages(db, workflow)
    for stage in workflow.stages:
        stage.status = "pending"
        stage.output_json = None
        stage.error = None
        stage.started_at = None
        stage.finished_at = None
        stage.duration_ms = None
    workflow.status = "running"
    workflow.error = None
    workflow.started_at = _now()
    workflow.finished_at = None
    db.commit()

    stages = {s.stage_index: s for s in workflow.stages}
    trends = None
    explanation = None
    blocked_reason: str | None = None

    try:
        # 1. Patient context
        s = stages[0]; s.status = "running"; db.commit(); started = _now()
        _record(s, {
            "patient_code": patient.patient_code,
            "sex": patient.sex,
            "birth_year": patient.birth_year,
            "status": patient.status,
            "lab_records": len(patient.labs),
        }, started)

        # 2. Laboratory data retrieval (respecting the optional date range)
        s = stages[1]; s.status = "running"; db.commit(); started = _now()
        rows = [r for r in patient.labs
                if (workflow.date_from is None or r.observation_date >= workflow.date_from)
                and (workflow.date_to is None or r.observation_date <= workflow.date_to)]
        _record(s, {
            "records_retrieved": len(rows),
            "date_from": workflow.date_from,
            "date_to": workflow.date_to,
            "record_ids": [r.id for r in rows],
        }, started)

        # 3. Data quality
        s = stages[2]; s.status = "running"; db.commit(); started = _now()
        if len(rows) == 0:
            blocked_reason = "No laboratory records exist for the selected period."
            s.status = "blocked"
            s.error = blocked_reason
            s.output_json = json.dumps({"blocked": True, "reason": blocked_reason})
            s.finished_at = _now(); s.duration_ms = int((s.finished_at - started).total_seconds() * 1000)
        else:
            trends = compute_trends(patient)
            _record(s, {
                "quality_score": trends["data_quality"]["score"],
                "warnings": trends["data_quality"]["warnings"],
                "sufficient_history": trends["data_quality"]["sufficient_history"],
            }, started)

        if blocked_reason:
            workflow.status = "blocked"
            workflow.error = blocked_reason
            workflow.finished_at = _now()
            db.commit()
            return workflow

        # 4. Trend analysis
        s = stages[3]; s.status = "running"; db.commit(); started = _now()
        _record(s, {
            "observations": trends["observation_count"],
            "latest_egfr": trends["latest"],
            "previous_egfr": trends["previous"],
            "absolute_change": trends["absolute_change"],
            "percentage_change": trends["percentage_change"],
            "duration_days": trends["duration_days"],
            "median_interval_days": trends["median_interval_days"],
        }, started)

        # 5. Explanation retrieval
        s = stages[4]; s.status = "running"; db.commit(); started = _now()
        explanation = build_explanation(patient)
        _record(s, {
            "calculation_steps": len(explanation["calculation_steps"]),
            "warnings": explanation["data_quality"]["warning_count"],
            "reproducibility": explanation["reproducibility"],
            "model_explainability": explanation["model_explainability"]["status"],
        }, started)

        # 6. Evidence summary (deterministic; no AI provider is configured)
        s = stages[5]; s.status = "running"; db.commit(); started = _now()
        latest = trends["latest"]
        change = trends["absolute_change"]
        summary_lines = [
            f"Patient {patient.patient_code}: {trends['observation_count']} laboratory record(s) in scope.",
            (f"Latest eGFR {latest['value']} mL/min/1.73m² on {latest['date']}." if latest
             else "No eGFR measurement is available."),
            (f"Change from previous eGFR: {change:+.2f} mL/min/1.73m² ({trends['percentage_change']:+.2f}%)."
             if change is not None else "A change could not be calculated from the available observations."),
            f"Data quality score {trends['data_quality']['score']}/100 with "
            f"{trends['data_quality']['warning_count']} warning(s).",
            "No prediction model output is included: no validated model is registered.",
        ]
        fingerprint = evidence_fingerprint(patient)
        _record(s, {
            "summary": summary_lines,
            "provider": "deterministic",
            "external_ai_used": False,
            "evidence_fingerprint": fingerprint,
        }, started)
        workflow.evidence_fingerprint = fingerprint

        # 7. Human review routing
        s = stages[6]; s.status = "running"; db.commit(); started = _now()
        workflow.status = "needs_review"
        _record(s, {
            "routed_to": "clinical_review_queue",
            "reason": "Evidence prepared for authorised human review; approval covers evidence only.",
        }, started)

        # 8. Audit completion
        s = stages[7]; s.status = "running"; db.commit(); started = _now()
        workflow.finished_at = _now()
        _record(s, {
            "audited": True,
            "workflow_id": workflow.id,
            "actor_id": actor_id,
            "completed_at": workflow.finished_at,
        }, started)
        db.commit()
        return workflow
    except HTTPException:
        raise
    except Exception as exc:  # pragma: no cover - defensive
        db.rollback()
        workflow = db.get(Workflow, workflow.id)
        workflow.status = "failed"
        workflow.error = str(exc)
        workflow.finished_at = _now()
        for stage in workflow.stages:
            if stage.status == "running":
                stage.status = "failed"
                stage.error = str(exc)
        db.commit()
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Workflow execution failed") from exc


def evidence_changed(db: Session, workflow: Workflow) -> bool | None:
    if not workflow.evidence_fingerprint:
        return None
    patient = db.get(Patient, workflow.patient_id)
    if not patient:
        return None
    return evidence_fingerprint(patient) != workflow.evidence_fingerprint
