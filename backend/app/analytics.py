"""Module 02 trend analysis and Module 04 explainability.

Deterministic, dependency-free calculations over stored laboratory rows. No
clinical thresholds, staging or diagnostic interpretation is produced here:
only descriptive changes in the recorded measurements.
"""
import hashlib
from typing import Any
from statistics import median
from typing import Any

from .models import LabRecord, Patient

MIN_EGFR_POINTS = 2
LONG_GAP_DAYS = 180
PLAUSIBLE_EGFR = (1.0, 200.0)


def _iso(d) -> str | None:
    return d.isoformat() if d else None


def _clean(value: float | None) -> float | None:
    return round(value, 2) if value is not None else None


def _change(latest: float | None, previous: float | None) -> tuple[float | None, float | None]:
    if latest is None or previous is None:
        return None, None
    absolute = latest - previous
    pct = (absolute / previous * 100) if previous else None
    return _clean(absolute), _clean(pct)


def _series(rows: list[LabRecord], field: str, unit: str | None = None) -> list[dict[str, Any]]:
    points = []
    for r in rows:
        value = getattr(r, field)
        if value is None:
            continue
        if unit and r.creatinine_unit != unit:
            continue
        points.append({
            "date": _iso(r.observation_date),
            "value": _clean(value),
            "unit": r.creatinine_unit if field == "creatinine" else "mL/min/1.73m²",
            "source_ref": r.source_ref,
        })
    points.sort(key=lambda p: p["date"])
    return points


def compute_trends(patient: Patient) -> dict[str, Any]:
    rows = sorted(patient.labs, key=lambda r: r.observation_date)
    egfr_points = _series(rows, "egfr")
    creat_unit_values = sorted({r.creatinine_unit for r in rows if r.creatinine is not None})
    creatinine = {unit: _series(rows, "creatinine", unit) for unit in creat_unit_values}

    warnings: list[dict[str, str]] = []
    dates = [p["date"] for p in egfr_points]
    intervals = []
    for prev, cur in zip(dates, dates[1:]):
        from datetime import date
        d1 = date.fromisoformat(prev)
        d2 = date.fromisoformat(cur)
        intervals.append((d2 - d1).days)
    long_gaps = [i for i in intervals if i > LONG_GAP_DAYS]

    if len(egfr_points) < MIN_EGFR_POINTS:
        warnings.append({
            "code": "insufficient_history",
            "message": f"Only {len(egfr_points)} eGFR observation(s) recorded; at least {MIN_EGFR_POINTS} are needed for a change calculation.",
        })
    if len(creat_unit_values) > 1:
        warnings.append({
            "code": "mixed_creatinine_units",
            "message": "Creatinine is recorded in more than one unit (" + ", ".join(creat_unit_values) + "). Series are kept separate and are never converted silently.",
        })
    if long_gaps:
        warnings.append({
            "code": "long_gap",
            "message": f"{len(long_gaps)} interval(s) between eGFR observations exceed {LONG_GAP_DAYS} days (longest {max(long_gaps)} days).",
        })
    for p in egfr_points:
        if not (PLAUSIBLE_EGFR[0] < p["value"] <= PLAUSIBLE_EGFR[1]):
            warnings.append({
                "code": "implausible_value",
                "message": f"eGFR {p['value']} on {p['date']} is outside the plausible range 1–200 mL/min/1.73m².",
            })
    missing_egfr = sum(1 for r in rows if r.egfr is None)
    if missing_egfr:
        warnings.append({
            "code": "missing_egfr",
            "message": f"{missing_egfr} laboratory record(s) have no eGFR value.",
        })

    latest = egfr_points[-1] if egfr_points else None
    previous = egfr_points[-2] if len(egfr_points) >= 2 else None
    absolute, pct = _change(latest["value"] if latest else None, previous["value"] if previous else None)
    duration = intervals and sum(intervals) or None

    score = 100
    for code in [w["code"] for w in warnings]:
        score -= {"insufficient_history": 40, "mixed_creatinine_units": 15,
                  "long_gap": 10, "implausible_value": 25, "missing_egfr": 5}.get(code, 5)
    score = max(0, min(100, score))

    return {
        "patient_id": patient.id,
        "patient_code": patient.patient_code,
        "observation_count": len(rows),
        "egfr_points": egfr_points,
        "creatinine_series": creatinine,
        "creatinine_units": creat_unit_values,
        "earliest": egfr_points[0] if egfr_points else None,
        "latest": latest,
        "previous": previous,
        "absolute_change": absolute,
        "percentage_change": pct,
        "earliest_date": dates[0] if dates else None,
        "latest_date": dates[-1] if dates else None,
        "duration_days": duration,
        "median_interval_days": _clean(float(median(intervals))) if intervals else None,
        "intervals": intervals,
        "data_quality": {
            "score": score,
            "status": "good" if score >= 85 else "fair" if score >= 60 else "poor",
            "observation_count": len(rows),
            "warning_count": len(warnings),
            "warnings": warnings,
            "missing_egfr_records": missing_egfr,
            "missing_fields": [
                label for label, blank in (
                    ("eGFR", any(r.egfr is None for r in rows)),
                    ("creatinine", any(r.creatinine is None for r in rows)),
                    ("creatinine unit", any(r.creatinine is not None and not r.creatinine_unit for r in rows)),
                    ("source reference", any(not r.source_ref for r in rows)),
                ) if blank
            ],
            "sufficient_history": len(egfr_points) >= MIN_EGFR_POINTS,
        },
        "notes": [w["message"] for w in warnings],
        "limitations": [
            "Descriptive change only; no clinical threshold, CKD stage or diagnosis is inferred.",
            "Values are shown exactly as recorded and are not normalised across laboratories.",
        ],
    }


def evidence_fingerprint(patient: Patient) -> str:
    payload = [patient.patient_code, patient.sex, str(patient.birth_year)]
    for r in sorted(patient.labs, key=lambda r: (r.observation_date, r.source_ref)):
        payload.append("|".join([r.observation_date.isoformat(), str(r.egfr), str(r.creatinine),
                                 r.creatinine_unit, r.source_ref]))
    return hashlib.sha256("\n".join(payload).encode()).hexdigest()


def build_explanation(patient: Patient) -> dict[str, Any]:
    trends = compute_trends(patient)
    rows = sorted(patient.labs, key=lambda r: r.observation_date)
    measured = [{
        "record_id": r.id,
        "date": _iso(r.observation_date),
        "egfr": _clean(r.egfr),
        "creatinine": _clean(r.creatinine),
        "creatinine_unit": r.creatinine_unit,
        "source_ref": r.source_ref,
    } for r in rows]

    steps = []
    if trends["latest"] and trends["previous"]:
        latest, prev = trends["latest"], trends["previous"]
        steps.append({
            "order": 1, "title": "Select the two most recent eGFR observations",
            "expression": f"{prev['date']} → {latest['date']}",
            "result": f"{prev['value']} → {latest['value']} mL/min/1.73m²",
        })
        steps.append({
            "order": 2, "title": "Absolute change",
            "expression": f"{latest['value']} − {prev['value']}",
            "result": f"{trends['absolute_change']} mL/min/1.73m²",
        })
        steps.append({
            "order": 3, "title": "Percentage change",
            "expression": f"({trends['absolute_change']} ÷ {prev['value']}) × 100",
            "result": f"{trends['percentage_change']} %",
        })
        steps.append({
            "order": 4, "title": "Observation period",
            "expression": "latest date − earliest date",
            "result": f"{trends['duration_days']} days across {len(trends['egfr_points'])} eGFR observations",
        })

    sources: dict[str, dict[str, Any]] = {}
    for row in rows:
        entry = sources.setdefault(row.source_ref, {
            "source_ref": row.source_ref,
            "observation_count": 0,
            "first_date": _iso(row.observation_date),
            "last_date": _iso(row.observation_date),
        })
        entry["observation_count"] += 1
        entry["first_date"] = min(entry["first_date"], _iso(row.observation_date))
        entry["last_date"] = max(entry["last_date"], _iso(row.observation_date))

    reproducibility = {
        "method": "deterministic_change_v1",
        "inputs": len(rows),
        "fingerprint": evidence_fingerprint(patient),
        "randomness": "none",
        "external_calls": "none",
    }
    return {
        "patient_id": patient.id,
        "patient_code": patient.patient_code,
        "generated_from": [row.source_ref for row in rows],
        "summary": ("Deterministic explanation of recorded eGFR and creatinine observations. "
                    "Measured values are separated from calculated changes."),
        "measured": measured,
        "calculated": {
            "absolute_change": trends["absolute_change"],
            "percentage_change": trends["percentage_change"],
            "duration_days": trends["duration_days"],
            "median_interval_days": trends["median_interval_days"],
            "sufficient_history": trends["data_quality"]["sufficient_history"],
        },
        "calculation_steps": steps,
        "creatinine_breakdown": {
            unit: {
                "points": len(points),
                "first": points[0] if points else None,
                "last": points[-1] if points else None,
                "absolute_change": _change(points[-1]["value"], points[0]["value"])[0] if len(points) > 1 else None,
                "comparison_note": "First vs latest within the same unit only; no cross-unit conversion.",
            }
            for unit, points in trends["creatinine_series"].items()
        },
        "data_quality": trends["data_quality"],
        "measured_vs_calculated": [
            {"field": "eGFR", "kind": "measured", "detail": f"{len(measured)} stored observation(s); shown exactly as recorded."},
            {"field": "creatinine", "kind": "measured", "detail": "Stored per record with its original unit; never converted."},
            {"field": "absolute_change", "kind": "calculated", "detail": "Latest eGFR minus the previous eGFR observation."},
            {"field": "percentage_change", "kind": "calculated", "detail": "Absolute change divided by the previous eGFR, as a percentage."},
            {"field": "duration_days", "kind": "calculated", "detail": "Days between the earliest and latest observation."},
            {"field": "median_interval_days", "kind": "calculated", "detail": "Median gap between consecutive eGFR observations."},
        ],
        "model_explainability": {
            "status": "blocked",
            "reason": "No verified prediction model is registered, so no model feature attributions exist.",
            "feature_attributions": [],
            "artifacts": [],
        },
        "source_references": sorted(sources.values(), key=lambda item: item["source_ref"]),
        "reproducibility": reproducibility,
        "evidence_fingerprint": reproducibility["fingerprint"],
        "limitations": trends["limitations"],
    }
