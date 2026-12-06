# PREDICTMED — Architecture Document

**Agentic AI for Early Detection of Chronic Kidney Disease (CKD) Deterioration**

| | |
| --- | --- |
| Team | DARKSEC |
| Programme | Virtusa Jatayu Season 6 — Stage 2 (POC Development) |
| Application | https://predictmed-web.onrender.com/login |
| Repository | https://github.com/DevaSaiNandiniMandapalli/predictmed |
| Document version | 1.0 (Stage 2 submission) |
| Status of the system | POC implemented and deployed. **Not clinically validated. No approved prediction model.** |

This document describes the system **as implemented** in the repository. Every capability
claimed here can be traced to source code, a database table, an API route or a test. Anything
that is planned rather than built is marked as such. Companion documents:

* [System architecture diagram](SYSTEM_ARCHITECTURE_DIAGRAM.md)
* [Database ER diagram](DATABASE_ER_DIAGRAM.md)
* [Agentic workflow diagram](AGENTIC_WORKFLOW_DIAGRAM.md)

---

## 1. Problem statement and objectives

### 1.1 Problem

Chronic kidney disease often progresses silently. Deterioration is visible in routine
laboratory data — a falling eGFR, a rising creatinine — but the signal is buried in
longitudinal records that are entered by hand, measured in inconsistent units, sampled at
irregular intervals, and reviewed under time pressure. The clinical cost is late escalation;
the operational cost is manual chart review and evidence that cannot be traced back to its
source.

PREDICTMED addresses the *evidence preparation* problem, not the diagnostic one: gather a
patient's renal laboratory history, assess its quality honestly, describe the longitudinal
change transparently, and hand an authorised clinician a complete, reproducible evidence
packet for review.

### 1.2 Objectives

| # | Objective | How the system meets it |
| --- | --- | --- |
| O1 | Centralise patient and laboratory data with provenance | Patient and laboratory modules; every record carries `source_ref`, `created_by`, `created_at`; CSV import with per-row provenance |
| O2 | Detect and surface data-quality problems before they influence a conclusion | `compute_trends` scoring with named warnings (insufficient history, mixed creatinine units, long gaps, implausible values, missing eGFR) |
| O3 | Describe longitudinal eGFR/creatinine change transparently | Descriptive change statistics with explicit limitations; no clinical thresholds or staging |
| O4 | Explain every number back to its source record | Source-linked explanation: measured values listed per record, calculations shown step by step, reproducibility fingerprint |
| O5 | Orchestrate the evidence pipeline as discrete, auditable stages | Eight-stage deterministic workflow engine with per-stage outputs, timings and errors |
| O6 | Keep a human accountable for every clinical conclusion | Mandatory review routing; only admin/reviewer roles can decide; evidence fingerprint binds a decision to the evidence seen |
| O7 | State readiness honestly rather than simulate AI | Model registry and dataset governance report blockers; prediction is reported unavailable |
| O8 | Deploy and operate the POC in a form evaluators can use | Next.js + FastAPI on Render with PostgreSQL, secure sessions, role accounts, documented limitations |

### 1.3 Explicit non-goals

* No diagnosis, CKD staging, prognosis, treatment recommendation or triage decision.
* No autonomous clinical action: the workflow never closes a case without human review.
* No synthetic "AI confidence" scores, fabricated metrics or invented model outputs.

---

## 2. Scope and non-goals

### 2.1 In scope (implemented)

1. Authentication with server-side sessions, CSRF protection, RBAC and audit logging.
2. Patient management (create, edit, archive/reactivate, search, filter, sort, paginate).
3. Laboratory records (manual entry, CSV dry-run and import, unit-aware storage, provenance).
4. CKD trend analysis (eGFR series, creatinine series per unit, change statistics, data quality).
5. Explainability foundation (source-linked measured values, calculation steps, fingerprints).
6. Model readiness reporting (registry state, feature schema, blockers, datasets).
7. Dataset governance register (provider, access status, target approval, findings).
8. Eight-stage agentic workflow orchestration with run/cancel/re-run.
9. Clinical review dashboard with a six-tab workspace and approve/return decisions.
10. Dark and light themes on every page, responsive layout from mobile to desktop.
11. Deployment on Render (Next.js frontend, FastAPI API, PostgreSQL 16).

### 2.2 Out of scope (deliberately not built)

* Machine-learning training, inference or feature attribution (no approved model, no approved
  labelled dataset).
* External LLM or AI provider calls of any kind.
* Interfacing with hospital EHR/HIS systems, HL7/FHIR exchange, or laboratory analysers.
* Multi-tenant organisation separation, billing, or patient self-service portals.
* Mobile native apps; the responsive web UI is the only client.
* Clinical validation, regulatory clearance, or use with real patient data.

---

## 3. Functional requirements

| ID | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| FR-01 | A user signs in with email and password and receives a server-side session | Implemented | `POST /api/auth/login`, `sessions` table |
| FR-02 | Roles admin, reviewer, analyst, viewer restrict operations | Implemented | `security.require_roles`, `can_write_labs`, `can_run_workflows`, `can_review` |
| FR-03 | Every state-changing request requires a CSRF token | Implemented | `csrf_protect`, `pm_csrf` cookie + `X-CSRF-Token` |
| FR-04 | Users can create, view, edit, archive and reactivate patients | Implemented | `/api/patients*` |
| FR-05 | Users can add laboratory records and import CSV files with dry-run | Implemented | `/api/patients/{id}/labs`, `/api/patients/{id}/labs/import` |
| FR-06 | Laboratory records are stored with their original creatinine unit | Implemented | `lab_records.creatinine_unit` |
| FR-07 | Trends show eGFR and creatinine series with change statistics | Implemented | `analytics.compute_trends` |
| FR-08 | Data-quality warnings are produced and scored | Implemented | `compute_trends().data_quality` |
| FR-09 | Explanations list measured values and calculation steps with sources | Implemented | `analytics.build_explanation` |
| FR-10 | The system reports model readiness and blockers honestly | Implemented | `GET /api/readiness` returns `status: blocked` |
| FR-11 | Dataset register with access status and target approval | Implemented | `GET /api/datasets`, `dataset_sources` |
| FR-12 | A workflow runs eight named stages and records each output | Implemented | `engine.STAGES`, `workflow_stages` |
| FR-13 | A workflow with no in-scope laboratory data ends `blocked` with a reason | Implemented | `engine.run_workflow` stage 3 guard |
| FR-14 | Workflows can be cancelled by creator or admin from permitted states | Implemented | `POST /api/workflows/{id}/cancel` |
| FR-15 | Reviewers see a six-tab evidence workspace and can approve or return | Implemented | `/api/reviews/{workflow_id}`, review workspace page |
| FR-16 | A return requires a comment; approval requires unchanged evidence | Implemented | `routers/reviews.submit_review` |
| FR-17 | Privileged actions are written to an audit log readable by admins | Implemented | `security.audit`, `GET /api/audit` |
| FR-18 | Light and dark themes persist across reloads without flash | Implemented | `lib/theme.tsx`, pre-paint script |
| FR-19 | UI is usable on desktop and on a phone-width viewport | Implemented | responsive Tailwind layouts; Playwright runs a desktop (1440×900) and a Pixel 7 (412 px) project; mobile captures are taken at 390 px |
| FR-20 | Failed sign-ins are rate limited | Implemented | `security.LoginThrottle`, 8 failures / 300 s |
| FR-21 | Model prediction is available only when a model is approved | Implemented (never triggered) | readiness logic; `prediction_available: false` |

## 4. Non-functional requirements

| ID | Requirement | Implementation |
| --- | --- | --- |
| NFR-01 | Security: strong password hashing | Argon2id (`PasswordHasher`, time_cost 2, memory_cost 65536, parallelism 2) |
| NFR-02 | Session security | Opaque random token, only its SHA-256 hash stored; HttpOnly, SameSite=Lax, Secure in production; 12-hour TTL |
| NFR-03 | Transport and header hardening | HSTS in production, CSP, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP |
| NFR-04 | Auditability | `audit_logs` with actor, action, entity, JSON detail, IP, timestamp |
| NFR-05 | Reproducibility | Evidence fingerprint over the patient's laboratory evidence; deterministic summaries |
| NFR-06 | Data integrity | Natural-key uniqueness on laboratory records; FK cascade from patient to laboratories, workflow, stages and reviews |
| NFR-07 | Availability expectations | Single free-tier instance; cold start ≤ ~60 s, disclosed in the UI |
| NFR-08 | Performance | Synchronous workflow execution; trend computation is linear in the number of laboratory rows |
| NFR-09 | Maintainability | One calculation source (`analytics.py`), typed API schemas, migration-managed schema |
| NFR-10 | Portability | SQLite for local development, PostgreSQL in deployment via `DATABASE_URL` |
| NFR-11 | Accessibility basics | Semantic landmarks, labelled form controls, keyboard-operable tabs, visible focus states, `aria-live` status messages |
| NFR-12 | Testability | 45 backend tests, 22 Playwright end-to-end tests, typecheck, lint and production build in CI-equivalent local runs |

---

## 5. System architecture

PREDICTMED is a three-tier application behind a single origin.

```
Browser (React 19 client components)
   │ HTTPS
   ▼
Next.js 16 App Router  ──  /api/* rewrite  ──▶  FastAPI  ──▶  SQLAlchemy 2.0  ──▶  PostgreSQL 16
(rendering, theme, API client)                  (auth, RBAC, CSRF, business logic)
```

* **Rendering:** server components for static structure, client components for interactive
  pages. The dashboard, tables, charts and review workspace are client-driven and fetch from
  the API.
* **Single origin:** the Next.js rewrite proxies `/api/*` to the API service so the browser
  never makes a cross-site request; the session cookie stays first-party and CSRF stays simple.
* **Stateless API workers, stateful sessions:** the API holds no session state in memory
  (sessions live in `sessions`), so a restart or redeploy does not sign users out.
* **Synchronous workflow execution:** a run completes inside the HTTP request. There is no
  queue or worker process, which keeps the POC deployable on free-tier infrastructure.

See [SYSTEM_ARCHITECTURE_DIAGRAM.md](SYSTEM_ARCHITECTURE_DIAGRAM.md) for the context,
container, trust-boundary and deployment views.

---

## 6. Frontend architecture

| Concern | Implementation |
| --- | --- |
| Framework | Next.js 16 App Router, React 19, TypeScript 5 |
| Styling | Tailwind CSS 4 plus CSS custom properties for the design tokens; no external font or icon CDN |
| Layout | `app/(app)/layout.tsx` → `components/AppShell.tsx`: sidebar/topbar shell, client-side session guard, theme toggle, role-aware navigation |
| Pages | 24 page routes (dashboard, patients, laboratories, import, trends, explainability, readiness, governance, workflows, reviews, audit, health, settings, login) |
| State | `lib/auth.tsx` session context, page-local state, `lib/hooks.ts` data fetching helpers |
| API client | `lib/api.ts`: JSON fetch with CSRF header, structured error messages, bounded retry for cold starts and gateway errors |
| Charts | `components/Chart.tsx` — dependency-free SVG charts; `TrendView`, `DataQuality`, `ExplanationView`, `StageTimeline` compose them |
| Theming | `lib/theme.tsx`: light / dark / system, persisted in `localStorage`, applied by a pre-paint inline script so there is no flash |
| Accessibility | semantic landmarks, labelled inputs, `role="tablist"`/`role="tab"` workspace, `aria-live` status regions |
| Responsiveness | fluid grids and breakpoints; Playwright runs the suite against a desktop and a mobile viewport |

The frontend performs **no authorisation decisions**: it hides controls a role cannot use, and
the API independently rejects the call (`403`) if attempted.

---

## 7. Backend architecture

| Layer | Files | Responsibility |
| --- | --- | --- |
| Application entry | `app/main.py` | App factory, CORS, security-header middleware, docs gating, startup (schema check / rotation hook), routers |
| Routers | `app/routers/{auth,patients,labs,workflows,reviews,system}.py` | HTTP surface, dependency wiring, response shaping |
| Domain logic | `app/analytics.py`, `app/engine.py` | Trend and explanation computation; eight-stage workflow state machine |
| Security | `app/security.py` | Argon2id, sessions, CSRF, RBAC helpers, audit, login throttle |
| Administration | `app/manage.py` | Account CLI (`list-users`, `set-password`, `create-user`) and the `ROTATE_PASSWORD_*` startup hook |
| Persistence | `app/models.py`, `app/db.py`, `alembic/versions/` | ORM models, engine/session factory, migrations |
| Configuration | `app/config.py` | Pydantic settings from environment / `.env`, psycopg-driver normalisation |
| Seeding | `app/seed.py` | Idempotent synthetic dataset and role accounts |

Design rules followed throughout: dependencies enforce authentication and role before a
handler runs; every write goes through a Pydantic schema; the same analytics functions feed
the API, the workflow engine and the review workspace so a number cannot differ between
screens.

---

## 8. Database architecture

PostgreSQL 16 in the deployment, SQLite for local development. Alembic owns the schema; a
single revision (`d4ca3444cb70`) creates all ten tables. `Base.metadata.create_all` runs only
outside production so a missing migration can never be masked.

| Table | Purpose |
| --- | --- |
| `users` | Accounts and roles (`admin`, `reviewer`, `analyst`, `viewer`), Argon2id hash |
| `sessions` | Server-side sessions: token hash, CSRF token, expiry |
| `patients` | Patients with code, sex, birth year, status, notes, creator |
| `lab_records` | eGFR and creatinine observations with unit, source reference, creator |
| `workflows` | Evidence runs: patient, status, current stage, date range, evidence fingerprint, error, timestamps |
| `workflow_stages` | One row per stage per run: status, JSON output, error, timings |
| `reviews` | Human decisions with reviewer, comment and the fingerprint the reviewer saw |
| `audit_logs` | Actor, action, entity, JSON detail, IP, timestamp |
| `model_registry` | Model candidates and their status |
| `dataset_sources` | Dataset governance register |

Integrity rules: `patients → lab_records`, `patients → workflows`, `workflows →
workflow_stages`, `workflows → reviews` cascade on delete; `uq_lab_natural
(patient_id, observation_date, source_ref)` prevents duplicate observations;
`uq_stage_index (workflow_id, stage_index)` guarantees exactly one row per stage.
Full column-level detail and relationships: [DATABASE_ER_DIAGRAM.md](DATABASE_ER_DIAGRAM.md).

---

## 9. API architecture

The API is versionless REST under `/api`, documented by OpenAPI (`/docs` in development,
disabled in production unless `ENABLE_API_DOCS=true`). 27 paths / 32 operations:

| Group | Operation | Auth | Role |
| --- | --- | --- | --- |
| Auth | `POST /api/auth/login` | public (throttled) | — |
| Auth | `POST /api/auth/logout` | session | any |
| Auth | `GET /api/auth/me` | session | any |
| Auth | `GET /api/auth/permissions` | session | any |
| Auth | `POST /api/auth/users` | session + CSRF | admin |
| Patients | `GET /api/patients`, `POST /api/patients` | session (+CSRF for POST) | read: any, write: admin/analyst |
| Patients | `GET /api/patients/{id}`, `PATCH /api/patients/{id}` | session (+CSRF) | read: any, write: admin/analyst |
| Laboratories | `GET/POST /api/patients/{id}/labs` | session (+CSRF) | write: admin/analyst |
| Laboratories | `POST /api/patients/{id}/labs/import` | session + CSRF | admin/analyst |
| Laboratories | `GET /api/labs` | session | any |
| Analysis | `GET /api/patients/{id}/trends`, `GET /api/patients/{id}/explanation` | session | any |
| Workflows | `GET/POST /api/workflows`, `GET /api/patients/{id}/workflows` | session (+CSRF) | read: any, write: admin/analyst |
| Workflows | `GET /api/workflows/{id}`, `POST /api/workflows/{id}/run`, `POST /api/workflows/{id}/cancel` | session (+CSRF) | run: admin/analyst, cancel: creator/admin |
| Reviews | `GET /api/reviews`, `GET /api/reviews/stats`, `GET /api/reviews/{id}` | session | any |
| Reviews | `POST /api/reviews/{id}` | session + CSRF | admin/reviewer |
| System | `GET /api/dashboard`, `GET /api/readiness`, `GET /api/datasets` | session | any |
| System | `GET /api/audit`, `GET /api/audit/actions` | session | admin |
| System | `GET /api/health` | public | — |
| Meta | `GET /` | public | — |

Conventions:

* Errors are `HTTPException` with a stable `detail` string; the frontend shows it verbatim.
* Lists accept `page` / `page_size` (or `limit`) with server-side clamping and return
  `{items, total, page, page_size, pages}`.
* Writes validate through Pydantic schemas; CSV import is bounded by `max_import_rows`
  (5000) and supports a dry-run mode that reports per-row issues without persisting.
* Response models are constructed explicitly (`patient_public`, `workflow_public`, …) so no
  ORM internals or password hashes can leak.

---

## 10. Authentication and authorisation

### 10.1 Sign-in flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js (/api rewrite)
    participant A as FastAPI auth router
    participant D as PostgreSQL

    B->>N: POST /api/auth/login {email, password}
    N->>A: proxied same-origin
    A->>A: LoginThrottle.retry_after(ip|email)
    alt locked out
        A-->>B: 429 + Retry-After (audit login.throttled)
    else allowed
        A->>D: select user by email
        A->>A: verify_password (Argon2id)
        alt invalid
            A->>A: record_failure(key)
            A->>D: audit login.failed
            A-->>B: 401 Invalid email or password
        else valid and active
            A->>D: insert sessions row (token hash, csrf token, expiry = now + 12h)
            A->>A: reset failure counter
            A->>D: audit login.success
            A-->>B: Set-Cookie pm_session (HttpOnly) + pm_csrf
        end
    end
```

### 10.2 Session model

* The cookie holds a random opaque token; the database stores only its SHA-256 hash
  (`sessions.token_hash`), so a database leak does not yield usable cookies.
* Expired sessions are deleted on use (`get_session`). `get_current_user` additionally
  rejects an inactive account.
* Sign-out deletes the session row and clears both cookies.
* Password change/rotation deletes that user's sessions (`app/manage.py`).

### 10.3 CSRF

Double-submit: the `pm_csrf` cookie is issued alongside the session; every `POST`, `PATCH`,
`PUT`, `DELETE` must send it in the `X-CSRF-Token` header. `csrf_protect` compares with
`hmac.compare_digest`. `GET`/`HEAD`/`OPTIONS` are exempt.

### 10.4 Role-based access control

Enforced in the backend per handler through dependency functions:

| Capability | admin | reviewer | analyst | viewer |
| --- | --- | --- | --- | --- |
| Read patients, laboratories, trends, explanations | ✔ | ✔ | ✔ | ✔ |
| Create/edit/archive patients, add or import laboratories | ✔ | — | ✔ | — |
| Create/run/re-run workflows | ✔ | — | ✔ | — |
| Cancel a workflow | ✔ (any) | creator only | creator only | creator only |
| Record a clinical review decision | ✔ | ✔ | — | — |
| Audit log, user administration | ✔ | — | — | — |

The restricted evaluator account `demo@predictmed.health` is an **analyst**: it can enter
synthetic data and run workflows, but has no user administration, no audit-log access and no
ability to record clinical decisions.

---

## 11. Security architecture and trust boundaries

| Boundary | Threats considered | Controls |
| --- | --- | --- |
| Internet → Next.js | XSS, clickjacking, MIME sniffing, referer leakage | CSP (`default-src 'self'`, inline script/style only for theme), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, HSTS in production, `poweredByHeader: false` |
| Browser → API | Session theft, CSRF, replay | HttpOnly + Secure + SameSite=Lax cookie, hashed session tokens, session-bound CSRF token, 12-hour expiry |
| Browser → API (abuse) | Credential stuffing, brute force | `LoginThrottle` per (IP, email): 8 failures → 429 with `Retry-After`, audited; generic "Invalid email or password" message |
| API → database | SQL injection | SQLAlchemy expression language only; no string-built SQL |
| Uploaded CSV | Oversized or malformed input | Row cap (5000), per-row validation, dry-run preview, typed parsing, duplicate detection via the natural-key constraint |
| Internal | Privilege escalation, unlogged edits | Backend RBAC on every handler, audit record on every privileged action, review bound to an evidence fingerprint |
| Deployment | Secret exposure, public schema docs | Credentials only in host environment variables; `ENABLE_API_DOCS` off in production; seeded passwords from `SEED_DEMO_PASSWORD` or a random print-once value; no credentials in the repository or the UI |
| Auditability | Repudiation | `audit_logs` records actor, action, entity, JSON detail, IP and timestamp; sign-in, throttling, data changes, workflow runs and review decisions included |

Known residual risks are listed in section 18.

---

## 12. Patient and laboratory data flow

```mermaid
flowchart LR
    U[Analyst] -->|manual entry form| F1[POST /api/patients/:id/labs]
    U -->|CSV file| F2[POST /api/patients/:id/labs/import]
    F1 --> V[Pydantic validation<br/>date, values, unit]
    F2 --> DR[dry_run=true<br/>per-row report]
    DR -->|confirmed| V
    V --> DUP{natural key exists?<br/>patient + date + source_ref}
    DUP -- yes --> RJ[reported as duplicate, not inserted]
    DUP -- no --> INS[(lab_records<br/>egfr, creatinine, unit, source_ref, created_by)]
    INS --> AUD[(audit_logs<br/>lab.created)]
    INS --> T[compute_trends]
    T --> TR[/trends page and API/]
    T --> EX[build_explanation]
    EX --> EXV[/explainability page and API/]
    T --> WF[workflow engine stages 2-5]
    WF --> RV[/reviews workspace/]
```

* **Provenance first:** each laboratory row stores its `source_ref` (for example a CSV batch
  identifier or `manual`), the creating user and a timestamp; the explanation groups measured
  values by source reference.
* **No silent conversion:** creatinine values are stored with the unit they were reported in
  and are never converted between µmol/L and mg/dL; if a patient has both units, they are
  charted as separate series and a data-quality warning is raised.
* **Quality before conclusion:** data-quality warnings are computed from stored data, shown
  next to the trends, carried into the workflow's stage-3 output and repeated in the review
  workspace.

---

## 13. CKD trend analysis

`backend/app/analytics.py :: compute_trends(patient)` is the single source of every trend
number in the product (API, workflow engine, review workspace).

| Output | Definition |
| --- | --- |
| `egfr_points` | eGFR observations ordered by date, each with record id, date and value |
| `creatinine_series` | one series per unit present (`umol/L`, `mg/dL`), never merged |
| `latest` / `previous` | the two most recent eGFR observations |
| `absolute_change` | latest eGFR − previous eGFR |
| `percentage_change` | absolute change ÷ previous eGFR × 100 |
| `duration_days` | days from first to last eGFR observation |
| `median_interval_days`, `intervals` | spacing of observations, used to judge continuity |
| `data_quality.score` | 100 minus weighted penalties, floored at 0 |

Data-quality checks and weights:

| Code | Trigger | Penalty |
| --- | --- | --- |
| `insufficient_history` | fewer than 2 eGFR observations | −40 |
| `implausible_value` | eGFR outside 1–200 mL/min/1.73 m² | −25 |
| `mixed_creatinine_units` | more than one creatinine unit recorded | −15 |
| `long_gap` | an interval longer than 180 days | −10 |
| `missing_egfr` | records without an eGFR value | −5 |

`score ≥ 85` is reported as *good*, `≥ 60` as *fair*, otherwise *poor*. The result also lists
`missing_fields` and a `sufficient_history` flag.

**Scope discipline:** the output is descriptive change only. No clinical threshold, CKD
stage, diagnosis, risk band or recommendation is produced, and the payload says so in its
`limitations` list.

---

## 14. Explainability

`backend/app/analytics.py :: build_explanation(patient)` returns an explanation whose parts
are distinguishable by origin:

| Part | Content |
| --- | --- |
| `measured` | every stored record: id, date, eGFR, creatinine, unit, source reference |
| `calculated` | absolute change, percentage change, duration, median interval, sufficient-history flag |
| `calculation_steps` | an ordered narration of the arithmetic (select two observations → absolute change → percentage change → observation period), each with its expression and result |
| `measured_vs_calculated` | explicit labelling of each field as measured or derived |
| `source_references` | provenance groups: source, observation count, first and last date |
| `creatinine_breakdown` | first-vs-latest comparison **within the same unit only** |
| `data_quality` | the full quality block from the trend computation |
| `reproducibility` | method id `deterministic_change_v1`, input count, fingerprint, `randomness: none`, `external_calls: none` |
| `model_explainability` | `status: blocked` with the reason that no verified model exists; empty attributions |
| `limitations` | the same scope statements as the trends |

`evidence_fingerprint(patient)` hashes the patient's laboratory evidence. It is stored on the
workflow and on each review, which is what allows the system to state that "the evidence the
reviewer saw" is the evidence that was approved.

---

## 15. Dataset governance and AI prediction readiness

Two reference tables, exposed read-only through `GET /api/readiness` and `GET /api/datasets`,
make the project's AI position inspectable instead of rhetorical.

### 15.1 Model registry

`model_registry` holds candidate models with `name`, `version`, `status`, `target` and `notes`.
Seeded entries are `ckd-deterioration-gradient-boost` 0.3.0 (`candidate`: trained offline on
research data only, not validated, not registered for inference) and
`ckd-deterioration-baseline` 0.1.0 (`rejected`: insufficient label quality, retained for the
audit trail). The readiness endpoint reports `ready` only when an entry is in an `approved`
state; no entry is, therefore:

```
status: blocked
training_readiness: blocked
evaluation_readiness: blocked
prediction_available: false
```

The blockers returned are, verbatim from `routers/system.py`:

1. "No labelled, clinically approved CKD deterioration dataset is available."
2. "No model has passed validation, so the registry holds no approved entry."
3. "Feature schema lacks comorbidity flags and an adjudicated outcome label."
4. "At least one tracked dataset is not approved for this clinical target."

### 15.2 Feature schema

| Feature | Source | Status |
| --- | --- | --- |
| `egfr_series` | `lab_records.egfr` | available |
| `creatinine_series` | `lab_records.creatinine` | available (kept per unit) |
| `interval_days` | derived | available |
| `comorbidity_flags` | not collected | **missing** |
| `outcome_label` | not collected | **missing** |

Target: "CKD deterioration over a 12-month horizon" — `target_approved: false`,
`labels_available: 0`.

### 15.3 Dataset register

| Dataset | Provider | Access status | Approved for this target |
| --- | --- | --- | --- |
| MIMIC-IV (credentialed access) | PhysioNet | not_requested | No |
| Synthetic longitudinal renal panel | PREDICTMED internal (synthetic) | available | No |
| eICU-CRD | PhysioNet | blocked | No |

Each row records the provider, the access status, whether the target is approved, the
findings of the review and the review date. The governance conclusion is therefore explicit:
**the project has data engineering and evidence tooling, not a trained or validated model.**

### 15.4 Planned versus implemented

Reported by the API so that no reader can mistake one for the other:

| Item | State |
| --- | --- |
| Longitudinal eGFR and creatinine extraction | implemented |
| Explainable trend and data-quality engine | implemented |
| Agentic evidence workflow with human review | implemented |
| Supervised deterioration model | planned |
| Model explainability (feature attribution) | blocked |
| Prospective clinical validation | planned |

`ai_provider.configured` is `false` with the note "Deterministic evidence summaries only; no
external model is called."

---

## 16. Eight-stage agentic workflow

Implemented in `backend/app/engine.py`. The engine is an orchestrator, not a model: each stage
is a discrete unit with its own status, output and timing, and the sequence is deterministic.

The table below numbers the stages 1–8 for reading. The `workflow_stages.stage_index` column
stores the same eight stages as **0–7**: index 0 is `patient_context`, index 6 is
`review_routing`, and index 7 is `audit_completion`. `reviews.submit_review` writes
`current_stage = 6` for a returned decision and `current_stage = 7` for an approved one.

| # | Stage (`stage_key`) | What it does |
| --- | --- | --- |
| 1 | `patient_context` — Patient Context Retrieval | Loads the patient and summarises identity and record count |
| 2 | `laboratory_data` — Laboratory Data Retrieval | Selects laboratory rows within the optional date range; records ids and count |
| 3 | `data_quality` — Data Quality Assessment | Runs `compute_trends`; records score, warnings, sufficient-history flag; **blocks** when no rows are in scope |
| 4 | `trend_analysis` — Trend Analysis | Records latest/previous eGFR, absolute and percentage change, duration, median interval |
| 5 | `explanation` — Explanation Retrieval | Runs `build_explanation`; records step count, warnings, reproducibility, model-explainability status |
| 6 | `evidence_summary` — Evidence Summary Preparation | Builds the deterministic evidence summary; records `provider: deterministic`, `external_ai_used: false`, evidence fingerprint |
| 7 | `review_routing` — Human Review Routing | Moves the workflow to `needs_review` and names the clinical review queue |
| 8 | `audit_completion` — Audit Completion | Stamps `finished_at` and records `audited: true` with actor and timing |

Status machine: `created → running → needs_review → completed`, with `blocked`, `failed` and
`cancelled` reachable as documented in
[AGENTIC_WORKFLOW_DIAGRAM.md](AGENTIC_WORKFLOW_DIAGRAM.md#2-workflow-status-machine).
Guards return `409` for an already-running or non-runnable workflow and `404` for a missing
patient; an unexpected exception rolls back, marks the workflow `failed` and marks any running
stage `failed` with the same message.

---

## 17. Human-in-the-loop clinical review

The review workspace (`/reviews/{workflowId}`) is the only place a case can be closed. It has
six tabs — patient context, laboratory trends, data quality, explainability, workflow evidence
and review decision — and recomputes trends and explanation live so the reviewer is not
trusting a cached summary.

Rules enforced by `routers/reviews.py`:

1. **Role:** only `admin` and `reviewer` may submit a decision; anything else is `403`.
2. **State:** a decision is accepted only while the workflow is `needs_review`; otherwise `409`.
3. **Evidence integrity:** the review stores the fingerprint of the evidence that was seen. If
   the laboratory evidence changed since the run, approval is refused with `409 Evidence
   changed since the previous review; re-run the workflow`.
4. **Explainability of a refusal:** a `returned` decision requires a comment (`422` otherwise)
   which is stored on the review and written to the audit log.
5. **Outcome mapping:** `approved` sets the workflow to `completed`; `returned` leaves it in
   `needs_review` at stage 7 so the analyst can act and re-run.
6. **Audit:** `review.approved` / `review.returned` are logged with actor, IP and detail.

The system never auto-approves, and no code path sets a workflow to `completed` except a
successful, authorised review submission.

---

## 18. Deployment architecture

| Component | Host | Configuration |
| --- | --- | --- |
| Frontend `predictmed-web` | Render web service (free), region ohio | `npm ci && npm run build`, `next start`, `API_ORIGIN` pointing at the API service, security headers set in `next.config.ts` |
| API `predictmed-api` | Render web service (free), region ohio | build `pip install -r requirements.txt`; start `python -m alembic upgrade head && python -m app.seed && uvicorn app.main:app --host 0.0.0.0 --port $PORT`; health check `/api/health` |
| Database `predictmed-db` | Render PostgreSQL 16 (free), region ohio | internal connection string in `DATABASE_URL`; **expires 29 December 2026** |
| Public URLs | — | https://predictmed-web.onrender.com/login and https://predictmed-api.onrender.com |

Environment variables in use on the API service: `ENVIRONMENT=production`,
`DATABASE_URL`, `PYTHON_VERSION=3.13.4`, `CORS_ORIGINS=["https://predictmed-web.onrender.com"]`,
`COOKIE_SECURE=true`. Optional new variables introduced in this Stage 2 hardening pass:
`ENABLE_API_DOCS`, `SEED_DEMO_PASSWORD`, `ROTATE_PASSWORD_EMAIL`, `ROTATE_PASSWORD_VALUE`
(see the README's "Deployment" section for the exact procedure).

Operational consequences of the free tier, stated so they are not surprises:

* Idle services sleep; the next request pays a cold start of roughly 30–60 seconds. The
  frontend shows a "starting up" state and retries.
* A single API instance means the in-process login throttle is per-instance.
* Database expiry requires action before 29 December 2026; the renewal procedure is documented
  in the README and does not involve deleting or recreating the database.

---

## 19. Testing approach

| Level | Tooling | Scope |
| --- | --- | --- |
| Backend unit and API tests | pytest 9 + FastAPI `TestClient` | auth and RBAC, CSRF, throttling, security headers, patients, laboratories and CSV import, trends and explanation, workflow lifecycle, reviews, readiness, audit |
| Frontend static checks | TypeScript (`tsc --noEmit`), ESLint 9 (`next/core-web-vitals`) | type safety and lint rules across the app |
| Production build | `next build` | proves every route compiles and prerenders |
| End-to-end | Playwright (Chromium, desktop and mobile projects) | sign-in for each role, cold-start resilience, patient and laboratory flows, trends, eight-stage workflow detail, review workspace, theme switching, responsive layouts |
| Dependency security | `pip-audit`, `npm audit` | known vulnerable packages |
| Manual API audit | scripted request pass over the documented endpoints | status codes and role enforcement |

Current results (this Stage 2 branch):

* Backend: **45 passed** (8 auth, 11 patients, 4 labs, 11 workflows, 5 system, 6 hardening).
* End-to-end: **22 passed** across desktop and mobile projects.
* `pip check`: no broken requirements; `pip-audit`: no known vulnerabilities.
* TypeScript: clean. ESLint: 0 errors, 6 warnings. Production build: succeeds.

Test-isolation rules: backend tests run against an isolated SQLite database created per test
session, never against the deployed database; end-to-end tests run against a locally built
frontend and a local API. No test writes to the Render deployment.

---

## 20. Known limitations and future scope

### 20.1 Limitations as shipped

1. **No prediction model.** Readiness reports `blocked`; no model inference, no feature
   attribution, no risk score. The registry vocabulary is `unavailable | registered |
   validated`, while the readiness check looks for an `approved` state — the practical result
   is correct (blocked), but the two vocabularies should be unified.
2. **No clinical validation.** Nothing here has been validated against clinical outcomes;
   the product supports evidence review, not diagnosis.
3. **Synthetic data only in the demo.** The seeded cohort is generated; no real patient data is
   stored in the deployment.
4. **Synchronous workflow execution.** A run completes inside the HTTP request; very long
   cohorts would need a queue and worker.
5. **In-process login throttle.** Counters are per instance and reset when the free instance
   restarts; a shared store (Redis) is required for multi-instance enforcement.
6. **Single-instance deployment.** No horizontal scaling, no read replica, free-tier cold
   starts.
7. **Free PostgreSQL expiry** on 29 December 2026 requires renewal or migration.
8. **No EHR/FHIR integration.** Data arrives by manual entry or CSV import.
9. **Browser coverage is Chromium-only** in automated tests; Safari and Firefox are untested.
10. **No accessibility audit, load test or third-party penetration test** has been performed.
11. **Role model is flat.** No per-department or per-tenant scoping; every authorised user can
    read every patient record.
12. **Audit retention** is unbounded and unarchived.

### 20.2 Future scope

| Priority | Item |
| --- | --- |
| High | Complete dataset governance for a labelled, ethically approved cohort; then train and validate a deterioration model behind the existing readiness gate |
| High | Queue-based workflow execution with per-stage workers and progress streaming |
| High | Move login throttling and sessions to a shared store; add 2FA for admin accounts |
| Medium | Feature attribution and calibrated probabilities once a model is approved |
| Medium | FHIR/HL7 ingestion and laboratory analyser integration |
| Medium | Organisation/tenant scoping of patients, reviews and audit |
| Medium | Accessibility audit (WCAG 2.2 AA) and cross-browser test matrix |
| Low | Scheduled export of audit logs and configurable retention |
| Low | Multi-language UI and clinician-configurable evidence summaries |

### 20.3 Traceability to the Virtusa Stage 2 requirements

| Requirement | Where it is evidenced |
| --- | --- |
| Review the Architecture Document with faculty and Virtusa mentors | This document plus the three diagram documents; review is an external action |
| Complete the POC development | Modules 01–07 implemented; readiness module reports its own blockers honestly |
| Team-lead onboarding into Virtusa | External process, tracked outside the repository |
| Weekly 60-minute mentor check-ins | External process; records kept by the team |
| Prepare for final evaluation | `README.md`, this documentation set, the audit report |
| 20-minute presentation and 10-minute Q&A | Presentation phase (Phase 4) deliverables |
| Required project submission | Repository, deployment and documentation set |

---

*Document prepared for the Virtusa Jatayu Season 6 Stage 2 submission by team DARKSEC.
Written by Lemon Code, an AI agent, on behalf of the team; every technical statement above was
checked against the repository at the time of writing.*


