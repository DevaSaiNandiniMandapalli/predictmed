# PREDICTMED — API Reference

| Field | Value |
| --- | --- |
| Product | PREDICTMED — Agentic AI for Early Detection of CKD Deterioration |
| Team | DARKSEC · Virtusa Jatayu Season 6 · Stage 2 |
| Document version | 1.0 |
| Application version | `1.0.0` (`backend/app/config.py`) |
| Local base URL | `http://127.0.0.1:8000` |
| Deployed base URL | `https://predictmed-api.onrender.com` (the UI reaches it through the Next.js `/api` rewrite on `https://predictmed-web.onrender.com`) |
| Source of truth | FastAPI routers in `backend/app/routers/` (auth, patients, labs, workflows, reviews, system) |
| Verified against | live local instance, all 43 functional checks passing (see `POC_TESTING_REPORT.md`) |

This reference describes **only what is implemented**. Nothing here is planned or aspirational. The
OpenAPI document (`/openapi.json`, enabled when `ENABLE_API_DOCS` is true) is generated from the
same code, so the two always agree.

---

## 1. Conventions

### 1.1 Format

* All request and response bodies are JSON (`application/json`); responses are UTF-8.
* Dates are ISO 8601 (`2026-05-30`); timestamps are ISO 8601 with microseconds, stored in UTC.
* Identifiers are integers except `patient_code` (e.g. `PT-1042`) and audit `entity_id`, which is a string.
* Numeric clinical values are returned exactly as recorded. eGFR is `mL/min/1.73m²`; creatinine carries
  its own unit (`mg/dL` or `umol/L`) and is **never** converted between units.

### 1.2 Authentication

Every endpoint except the ones listed in §1.3 requires a live server-side session, carried by the
`pm_session` cookie (HttpOnly, `SameSite=Lax`, `Path=/`). The cookie is issued by
`POST /api/auth/login` and destroyed by `POST /api/auth/logout`. A raw bearer token is **not**
supported, and there is no API key mechanism.

### 1.3 Public endpoints

| Endpoint | Why it is public |
| --- | --- |
| `POST /api/auth/login` | Issues the session |
| `GET /api/health` | Render health check and monitoring probe |
| `GET /` | Service metadata (name, version, documentation availability) |

### 1.4 CSRF

Every state-changing request (`POST`, `PATCH`) must echo the CSRF token from the readable `pm_csrf`
cookie in an `X-CSRF-Token` header. A missing or wrong token is rejected with `403` before any business
logic runs. The token is also returned in the login response body for single-page clients.

```
X-CSRF-Token: <value of the pm_csrf cookie>
```

### 1.5 Pagination

List endpoints return the same envelope:

```json
{ "items": [ ... ], "total": 60, "page": 1, "page_size": 12, "pages": 5 }
```

`page` is 1-based, `page_size` is capped by `le=100` (or the endpoint limit noted below). The one
exception is `GET /api/patients/{id}/labs`, which returns `{"items": [...]}` for a single patient in
chronological order and has no pagination.

### 1.6 Error envelope

Errors use FastAPI's standard shape. Domain errors carry a single human-readable string:

```json
{ "detail": "Patient code already exists" }
```

Request-validation errors carry a list of field errors (`422`):

```json
{ "detail": [ { "type": "string_too_short", "loc": ["body", "patient_code"], "msg": "String should have at least 1 character", "input": "" } ] }
```

| Status | Meaning in PREDICTMED |
| --- | --- |
| `200` | Success |
| `201` | Resource created (patient, laboratory record, workflow, user) |
| `401` | No session, or the session has expired |
| `403` | Authenticated but not permitted (role), or CSRF token missing/invalid |
| `404` | Unknown entity id or unknown route |
| `409` | Conflict: duplicate patient code, duplicate laboratory record, workflow in a state that forbids the action |
| `422` | Request validation failed (types, ranges, enums, required fields) |
| `429` | Login throttled; `Retry-After` header gives the seconds to wait |

---

## 2. Roles and permissions

Four roles exist (`admin`, `reviewer`, `analyst`, `viewer`). The evaluator account
`demo@predictmed.health` uses the `analyst` role. Permissions are computed by
`GET /api/auth/permissions` and enforced in the backend, never in the UI.

| Permission | admin | reviewer | analyst | viewer |
| --- | --- | --- | --- | --- |
| `can_manage_patients` (create/update patients, add/import laboratory records) | yes | no | yes | no |
| `can_import_labs` | yes | no | yes | no |
| `can_run_workflows` (create, execute, cancel workflows) | yes | no | yes | no |
| `can_review` (record a clinical review decision) | yes | yes | no | no |
| `can_view_audit` | yes | no | no | no |
| `can_manage_users` (create accounts) | yes | no | no | no |

Read access to patients, laboratory records, trends, explanations, workflows, reviews, readiness,
datasets and the dashboard is granted to any authenticated role. The audit log is the only read
surface restricted by role.

`demo@predictmed.health` therefore cannot change clinical decisions, read the audit log or create users.

---

## 3. Endpoint index

32 operations across six routers.

| # | Method | Path | Auth | Permission | Purpose |
| --- | --- | --- | --- | --- | --- |
| 1 | POST | `/api/auth/login` | public | — | Start a session |
| 2 | POST | `/api/auth/logout` | session | any | End the session |
| 3 | GET | `/api/auth/me` | session | any | Current user and CSRF token |
| 4 | GET | `/api/auth/permissions` | session | any | Permission map for the caller |
| 5 | POST | `/api/auth/users` | session | `admin` | Create an account |
| 6 | GET | `/api/patients` | session | any | Paginated patient directory |
| 7 | POST | `/api/patients` | session | write | Register a patient |
| 8 | GET | `/api/patients/{patient_id}` | session | any | Patient with laboratory history |
| 9 | PATCH | `/api/patients/{patient_id}` | session | write | Change status or notes |
| 10 | GET | `/api/patients/{patient_id}/labs` | session | any | Laboratory history, chronological |
| 11 | POST | `/api/patients/{patient_id}/labs` | session | write | Add one laboratory record |
| 12 | POST | `/api/patients/{patient_id}/labs/import` | session | write | Bulk import with de-duplication |
| 13 | GET | `/api/patients/{patient_id}/trends` | session | any | eGFR/creatinine trend computation |
| 14 | GET | `/api/patients/{patient_id}/explanation` | session | any | Source-linked explanation |
| 15 | GET | `/api/patients/{patient_id}/workflows` | session | any | Workflows for one patient |
| 16 | GET | `/api/labs` | session | any | All laboratory records, filterable |
| 17 | GET | `/api/workflows` | session | any | Workflow list |
| 18 | POST | `/api/workflows` | session | run | Create (and optionally execute) a workflow |
| 19 | GET | `/api/workflows/{workflow_id}` | session | any | Workflow with all eight stages |
| 20 | POST | `/api/workflows/{workflow_id}/run` | session | run | Execute or retry a workflow |
| 21 | POST | `/api/workflows/{workflow_id}/cancel` | session | run | Cancel a cancellable workflow |
| 22 | GET | `/api/reviews/stats` | session | any | Review counters |
| 23 | GET | `/api/reviews` | session | any | Review queue / reviewed cases |
| 24 | GET | `/api/reviews/{workflow_id}` | session | any | Full evidence workspace |
| 25 | POST | `/api/reviews/{workflow_id}` | session | `can_review` | Record a decision |
| 26 | GET | `/api/health` | public | — | Liveness and dependency checks |
| 27 | GET | `/api/dashboard` | session | any | Aggregated operational metrics |
| 28 | GET | `/api/readiness` | session | any | AI prediction readiness state |
| 29 | GET | `/api/datasets` | session | any | Dataset governance register |
| 30 | GET | `/api/audit` | session | `admin` | Audit log |
| 31 | GET | `/api/audit/actions` | session | `admin` | Distinct audit action names |
| 32 | GET | `/` | public | — | Service metadata |

In the "Permission" column, **write** means `can_manage_patients`/`can_import_labs` (admin, analyst)
and **run** means `can_run_workflows` (admin, analyst).

---

## 4. Authentication

### 4.1 POST /api/auth/login

Validates credentials, applies the per-(IP, email) failure counter, creates a server-side session and
sets both cookies. Public.

**Request**

```json
{ "email": "admin@predictmed.health", "password": "…" }
```

**Response `200`**

```json
{
  "user": { "id": 1, "email": "admin@predictmed.health", "full_name": "Admin User", "role": "admin", "is_active": true },
  "csrf_token": "<43-character URL-safe token>"
}
```

**Response headers**

```
set-cookie: pm_session=<token>; HttpOnly; Max-Age=43200; Path=/; SameSite=lax
set-cookie: pm_csrf=<token>; Max-Age=43200; Path=/; SameSite=lax
```

`Secure` is added when `COOKIE_SECURE=true` (the production setting). Session lifetime is
`SESSION_TTL_HOURS` (12 by default).

**Errors**

| Status | When |
| --- | --- |
| `401` | Unknown email or wrong password — deliberately identical message: `Invalid email or password` |
| `422` | Malformed payload (missing field, email not an email, password shorter than 8) |
| `429` | 8 failures for this (IP, email) within 300 s; header `Retry-After: 300` |

Each outcome writes an audit entry (`login.success`, `login.failed`, `login.throttled`).

### 4.2 POST /api/auth/logout

Deletes the session row, clears both cookies, writes `logout` to the audit log. Requires the session
and a CSRF header. Response `200`: `{"detail": "Signed out"}`.

### 4.3 GET /api/auth/me

Returns the caller, re-issuing the CSRF token when the cookie is present:

```json
{ "user": { "id": 1, "email": "admin@predictmed.health", "full_name": "Admin User", "role": "admin", "is_active": true }, "csrf_token": "rFo_4FDD_q1EfwQSeN4qmTJZ675Qpw1nVQ7hvKBq1sM" }
```

`401` without a session.

### 4.4 GET /api/auth/permissions

```json
{
  "role": "reviewer",
  "can_manage_patients": false, "can_import_labs": false, "can_run_workflows": false,
  "can_review": true, "can_view_audit": false, "can_manage_users": false
}
```

### 4.5 POST /api/auth/users

Admin only. Creates an account; the password is hashed with Argon2id and never returned.

```json
{ "email": "clinician@example.org", "full_name": "Dr. Example", "role": "reviewer", "password": "at-least-12-characters" }
```

**Response `201`** — the created user object. Writes `user.created`.
**Errors** — `403` when the caller is not an admin, `409` when the email already exists, `422` for an
unknown role or a password weaker than the policy.

---

## 5. Patients

### 5.1 GET /api/patients

| Query | Type | Default | Notes |
| --- | --- | --- | --- |
| `search` | string | — | Case-insensitive match on `patient_code` or notes |
| `status` | string | `all` | `active` or `archived` |
| `sort` | string | `recent` | `recent`, `code`, `risk` |
| `page` | int ≥ 1 | 1 | |
| `page_size` | int 1–100 | 12 | |

```json
{
  "items": [{
    "id": 1, "patient_code": "PT-1042", "sex": "female", "birth_year": 1968, "status": "active",
    "notes": "Synthetic demo record for POC validation.", "created_at": "2026-11-29T09:01:18.576475",
    "record_count": 7,
    "latest_egfr":   { "date": "2026-05-30", "value": 42.2, "unit": "mL/min/1.73m²", "source_ref": "synthetic-lab-feed" },
    "previous_egfr": { "date": "2026-04-30", "value": 45.7, "unit": "mL/min/1.73m²", "source_ref": "synthetic-lab-feed" },
    "absolute_change": -3.5, "percentage_change": -7.66,
    "has_history": true, "data_quality_score": 90, "warning_count": 1
  }],
  "total": 13, "page": 1, "page_size": 1, "pages": 13
}
```

The list deliberately omits the full laboratory payload; `latest_egfr`/`previous_egfr` are the two most
recent eGFR observations, and `absolute_change`/`percentage_change` are arithmetic on them, not a
clinical judgement. `data_quality_score` is 0–100 from completeness and plausibility checks.

### 5.2 POST /api/patients

Requires `can_manage_patients` and a CSRF header.

```json
{ "patient_code": "PT-2001", "sex": "female", "birth_year": 1970, "notes": "Optional, ≤1000 characters" }
```

**Response `201`** — the patient object. Writes `patient.created`.
**Errors** — `403` role, `403` CSRF, `409` duplicate `patient_code`, `422` invalid `sex`/`birth_year`.

### 5.3 GET /api/patients/{patient_id}

The list representation plus `labs` (all records, oldest first), data-quality warnings and provenance
fields (`source_ref` per record). `404` if the id does not exist.

### 5.4 PATCH /api/patients/{patient_id}

```json
{ "status": "archived", "notes": "Moved to another clinic" }
```

Both fields optional (`status` ∈ `active|archived`). Writes `patient.updated` with the changed fields.
`403` without `can_manage_patients`, `404` unknown id.

---

## 6. Laboratory records

### 6.1 GET /api/patients/{patient_id}/labs

```json
{ "items": [ { "id": 1, "patient_id": 1, "observation_date": "2023-12-15", "egfr": 63.0,
  "creatinine": 117.5, "creatinine_unit": "umol/L", "source_ref": "synthetic-lab-feed",
  "created_at": "2026-11-29T09:01:18.576475" } ] }
```

Chronological ascending, not paginated: one patient's series is bounded in practice by
`MAX_IMPORT_ROWS` per import and by clinical plausibility.

### 6.2 POST /api/patients/{patient_id}/labs

```json
{ "observation_date": "2026-06-01", "egfr": 53.0, "creatinine": 1.2, "creatinine_unit": "mg/dL", "source_ref": "clinic-feed" }
```

* At least one of `egfr` / `creatinine` is required (`422` otherwise).
* `egfr` range `(0, 200]`; `creatinine` range `(0, 5000]`.
* `creatinine_unit` ∈ `mg/dL | umol/L`; any other value is `422`.
* A future `observation_date` is rejected.
* Duplicate `(observation_date, source_ref)` for the same patient is `409`.

**Response `201`** — the stored record. Writes `lab.created`.

### 6.3 POST /api/patients/{patient_id}/labs/import

```json
{ "rows": [ { "observation_date": "2026-06-01", "egfr": 53.0, "creatinine": 1.2, "creatinine_unit": "mg/dL" } ],
  "source_ref": "csv-2026-06", "dry_run": false }
```

Returns the row counts plus per-row detail for what was skipped:

```json
{ "imported": 2, "duplicates": [ { "row": 3, "date": "2026-06-01" } ],
  "invalid": [ { "row": 4, "reason": "No eGFR or creatinine value" } ], "total": 4 }
```

`dry_run: true` performs every check and writes nothing, and answers
`{ "dry_run": true, "accepted": 2, "duplicates": [...], "invalid": [...], "total": 4 }` — note
`accepted` (a count) on the dry run versus `imported` when rows are written. `source_ref` is taken
from the request and applied to every row; duplicates are detected on `(observation_date,
source_ref)` within the patient. Rows beyond `MAX_IMPORT_ROWS` (5000) are refused. Writes
`lab.imported` with `accepted`/`duplicates`/`invalid`/`source_ref`.

### 6.4 GET /api/labs

All laboratory records across patients.

| Query | Type | Notes |
| --- | --- | --- |
| `search` | string | Patient code match |
| `unit` | `all \| umol/L \| mg/dL` | Filters creatinine-unit view |
| `date_from`, `date_to` | date | Inclusive window on `observation_date` |
| `page`, `page_size` | int | Defaults 1 / 12 |

```json
{ "items": [ { "id": 13, "patient_id": 2, "observation_date": "2026-11-26", "egfr": 44.0,
  "creatinine": 2.05, "creatinine_unit": "mg/dL", "source_ref": "synthetic-lab-feed",
  "created_at": "2026-11-29T09:01:18.582548", "patient_code": "PT-1043" } ],
  "total": 60, "page": 1, "page_size": 1, "pages": 60 }
```


---

## 7. Trend analysis and explainability

### 7.1 GET /api/patients/{patient_id}/trends

Deterministic computation over stored observations (`backend/app/analytics.py`). No model, no
inference, no imputation.

| Field | Meaning |
| --- | --- |
| `observation_count` | Stored laboratory records considered |
| `egfr_points` | `[{date, value, unit, source_ref}]`, oldest first |
| `creatinine_series` | Keyed by unit (`umol/L`, `mg/dL`), never merged |
| `earliest`, `latest`, `previous` | Reference points used by the calculations |
| `absolute_change`, `percentage_change` | Latest vs previous eGFR |
| `duration_days`, `median_interval_days` | Observation-window statistics |
| `intervals` | Per-pair gaps in days |
| `data_quality` | `{score, status, observation_count, warning_count, warnings[], missing_egfr_records, missing_fields[], sufficient_history}` |
| `notes` | Human-readable statements of what was computed |
| `limitations` | Statements of what this endpoint cannot conclude |

```json
{ "patient_id": 1, "patient_code": "PT-1042", "observation_count": 7,
  "earliest": {"date": "2023-12-15", "value": 63.0}, "latest": {"date": "2026-05-30", "value": 42.2},
  "previous": {"date": "2026-04-30", "value": 45.7},
  "absolute_change": -3.5, "percentage_change": -7.66,
  "duration_days": 897, "median_interval_days": 137.5,
  "data_quality": { "score": 90, "status": "good", "warning_count": 1,
    "warnings": [ { "code": "long_gap", "message": "2 interval(s) between eGFR observations exceed 180 days (longest 302 days)." } ],
    "sufficient_history": true },
  "limitations": ["…"] }
```

`404` for an unknown patient. A patient with fewer than two eGFR points returns
`sufficient_history: false` and an explanatory `notes` entry rather than an error.

### 7.2 GET /api/patients/{patient_id}/explanation

Source-linked explanation of the same data, with provenance and reproducibility metadata.

| Field | Meaning |
| --- | --- |
| `summary` | Plain-language statement of scope |
| `measured` | Values exactly as recorded, with `record_id`, `date`, `source_ref` |
| `calculated` | Derived values, kept separate from `measured` |
| `calculation_steps` | The arithmetic performed, in order |
| `creatinine_breakdown` | Per-unit series and their counts |
| `measured_vs_calculated` | Side-by-side table used by the UI |
| `data_quality` | Same structure as the trends endpoint |
| `model_explainability` | Explicit statement that no model is approved for inference (feature-contribution fields are empty) |
| `source_references` | Provenance list per contributing record |
| `reproducibility` | Input fingerprint and algorithm identifier |
| `evidence_fingerprint` | SHA-256 over the exact inputs and parameters |
| `limitations` | What the explanation does not prove |

`evidence_fingerprint` is the same value the workflow engine stores, so a reviewer can confirm the
evidence on screen matches the evidence that was evaluated.

---

## 8. Workflows (agentic orchestration)

### 8.1 GET /api/workflows

| Query | Type | Notes |
| --- | --- | --- |
| `status` | string | `created`, `running`, `needs_review`, `completed`, `blocked`, `failed`, `cancelled` |
| `search` | string | Patient code |
| `page`, `page_size` | int | Defaults 1 / 12 |

```json
{ "items": [ { "id": 4, "patient_id": 6, "patient_code": "PT-1047", "status": "needs_review",
  "current_stage": 0, "date_from": null, "date_to": null,
  "evidence_fingerprint": "12d1d293…", "error": null,
  "created_at": "2026-11-29T09:01:18.697923", "stage_counts": { "completed": 8, "blocked": 0, "failed": 0, "pending": 0, "total": 8 },
  "review_count": 0 } ], "total": 9, "page": 1, "page_size": 12, "pages": 1 }
```

### 8.2 POST /api/workflows

Requires `can_run_workflows` and CSRF.

```json
{ "patient_id": 1, "date_from": "2025-01-01", "date_to": "2026-06-01", "run_now": true }
```

`date_from`/`date_to` are optional window filters; `run_now` executes the eight stages immediately.

**Response `201`** — the workflow with `status` already resolved (`needs_review`, `completed`,
`blocked` or `cancelled`). Writes `workflow.created` (and `workflow.executed` when `run_now`).
**Errors** — `403` role, `403` CSRF, `404` unknown patient, `422` bad date window.

### 8.3 GET /api/workflows/{workflow_id}

The full record including `stages[]`: `{id, stage_index, stage_key, stage_name, status, output,
error, started_at, finished_at, duration_ms}` for each of the eight stages.

The eight stage keys, in order: `patient_context`, `laboratory_data`, `trend_analysis`,
`data_quality`, `explainability`, `evidence_readiness`, `human_review_handoff`, `audit_completion`.

### 8.4 POST /api/workflows/{workflow_id}/run

Executes, or retries if the previous attempt failed or was blocked. `200` with the updated workflow.
Writes `workflow.executed`.

| Status | When |
| --- | --- |
| `409` | Workflow already `needs_review`, `completed`, or `running` — evidence must not be silently replaced |
| `404` | Unknown workflow |
| `403` | Role cannot run workflows |

### 8.5 POST /api/workflows/{workflow_id}/cancel

Cancels a `created`, `running` or `blocked` workflow, sets `error = "Cancelled by user"` and writes
`workflow.cancelled`. Allowed for `can_run_workflows` roles **and** for the user who created the
workflow. `409` when the workflow is already in a terminal state.

---

## 9. Clinical review

### 9.1 GET /api/reviews/stats

```json
{ "total_workflows": 9, "pending": 2, "approved": 3, "blocked": 2, "failed": 0, "returned": 1 }
```

### 9.2 GET /api/reviews

| Query | Type | Notes |
| --- | --- | --- |
| `status` | string | `pending` (default queue view), `approved`, `returned`, `blocked`, … |
| `search` | string | Patient code |
| `page`, `page_size` | int | Defaults 1 / 12 |

### 9.3 GET /api/reviews/{workflow_id}

The evidence workspace: the workflow, all stages with outputs, the trend and explanation payloads, the
existing decisions, and `can_review`, which is `true` only when the caller holds the review permission
**and** the workflow status is `needs_review`.

### 9.4 POST /api/reviews/{workflow_id}

Requires `can_review` and CSRF.

```json
{ "decision": "approved", "comments": "Reviewed against the source records; evidence is complete." }
```

`decision` ∈ `approved | returned`; `comments` optional, ≤4000 characters. The endpoint records the
decision in its own table, sets the workflow status, and writes `review.approved` or `review.returned`
with the deciding user.

| Status | When |
| --- | --- |
| `403` | Role cannot review (e.g. the analyst evaluator account) |
| `409` | The workflow is not awaiting review |
| `404` | Unknown workflow |
| `422` | Unknown `decision` value |

---

## 10. System and governance

### 10.1 GET /api/health — public

```json
{ "status": "ok", "app": "PREDICTMED", "version": "1.0.0", "environment": "production",
  "database": { "connected": true, "engine": "postgresql", "error": null },
  "checks": [
    { "name": "api", "status": "ok", "detail": "FastAPI responding" },
    { "name": "database", "status": "ok", "detail": "SELECT 1 succeeded" },
    { "name": "ai_provider", "status": "disabled", "detail": "No external AI provider is configured; summaries are deterministic." },
    { "name": "model_registry", "status": "blocked", "detail": "2 registry entries, none approved for inference" } ],
  "supported_creatinine_units": ["umol/L", "mg/dL"], "time": "2026-12-01T13:30:48.408320+00:00" }
```

`status` is `ok` while the API and database respond; the per-check statuses report degraded
subsystems (an unreachable database yields `503`).

### 10.2 GET /api/dashboard

```json
{ "patients":  { "total": 13, "active": 9, "archived": 4, "with_history": 12 },
  "laboratory":{ "records": 60, "creatinine_mg_dl": 24, "creatinine_umol_l": 36 },
  "workflows": { "total": 9, "created": 0, "running": 0, "needs_review": 2, "completed": 3, "failed": 0, "blocked": 2, "cancelled": 2 },
  "reviews":   { "decisions": 4, "returned": 1, "approved": 3 },
  "data_quality": { "average_score": 90.0, "warning_total": 10, "patients_without_history": 1 },
  "readiness": { "registered_models": 2, "approved_models": 0, "datasets_tracked": 3, "datasets_target_approved": 0 },
  "recent_workflows": [ … ] }
```

Every figure is a `COUNT`/aggregate over the live tables; nothing is hard-coded.

### 10.3 GET /api/readiness

Reports the AI-readiness state honestly:

```json
{ "status": "blocked", "training_readiness": "blocked", "evaluation_readiness": "blocked",
  "prediction_available": false,
  "blockers": [ "No labelled, clinically approved CKD deterioration dataset is available.",
                "No model has passed validation, so the registry holds no approved entry.",
                "Feature schema lacks comorbidity flags and an adjudicated outcome label.",
                "At least one tracked dataset is not approved for this clinical target." ],
  "registry": [ { "name": "ckd-deterioration-gradient-boost", "version": "0.3.0", "status": "candidate", … },
                { "name": "ckd-deterioration-baseline", "version": "0.1.0", "status": "rejected", … } ],
  "feature_schema": { "features": [ … ] }, "…": "…" }
```

`prediction_available` is `false` in the POC, by design: the platform refuses to present an unvalidated
model as a clinical aid.

### 10.4 GET /api/datasets

```json
{ "items": [ { "id": 2, "name": "MIMIC-IV (credentialed access)", "provider": "PhysioNet",
    "access_status": "not_requested", "target_approved": false,
    "findings": "Requires credentialed access and a data use agreement; …", "reviewed_at": "2026-11-29" }, … ],
  "target": "CKD deterioration over a 12-month horizon", "target_approved": false }
```

### 10.5 GET /api/audit — admin only

| Query | Type | Notes |
| --- | --- | --- |
| `action` | string | One of the values from `/api/audit/actions` |
| `page`, `page_size` | int | Defaults 1 / 25 |

```json
{ "items": [ { "id": 412, "action": "login.success", "entity_type": "user", "entity_id": "1",
  "actor": "Admin User", "ip_address": "127.0.0.1", "detail": null, "created_at": "2026-12-01T13:30:48.402424" } ],
  "total": 412, "page": 1, "page_size": 1, "pages": 412 }
```

`403` for any role other than `admin`.

### 10.6 GET /api/audit/actions — admin only

```json
{ "items": ["lab.created","lab.imported","login.failed","login.success","login.throttled","logout",
  "patient.created","review.approved","workflow.cancelled","workflow.created","workflow.executed"] }
```

The sample above is a subset: the code also emits `patient.updated`, `review.returned` and
`user.created`. The list is derived with `SELECT DISTINCT action`, so it grows with the deployment rather than being
hard-coded.

### 10.7 GET /

```json
{ "name": "PREDICTMED", "version": "1.0.0", "docs": "/docs (disabled in production unless ENABLE_API_DOCS=true)" }
```

---

## 11. Interaction notes for integrators

* **Cookies, not headers.** Call `/api/auth/login` once and reuse the cookie jar; there is no token
  exchange for a bearer credential. In the browser the Next.js app proxies `/api/*` to the API origin,
  so the cookies stay first-party.
* **CSRF on every write.** Read the `pm_csrf` cookie (or `csrf_token` from login/`/me`) and send it in
  `X-CSRF-Token`. This applies to logout as well.
* **`429` is per identity.** The counter key is `"{client_ip}|{lowercased email}"`; a successful login
  clears it. Retry after the `Retry-After` interval rather than hammering the endpoint.
* **Evidence immutability.** A workflow that reached `needs_review` cannot be re-run (`409`) — a
  reviewer's evidence is never replaced underneath them. Create a new workflow to evaluate a new window.
* **Documented responses are the implemented ones.** FastAPI's generated OpenAPI lists the success and
  `422` schemas only; the `401/403/404/409/429` cases in this document come from the router code
  (`HTTPException` raises) and from the functional checks in `POC_TESTING_REPORT.md`.

---

## 12. Change control

This reference is part of the Stage 2 submission and is versioned with the code. If an endpoint,
role rule, or field changes, update this file in the same commit; the OpenAPI document at
`/openapi.json` is the machine-readable cross-check.
