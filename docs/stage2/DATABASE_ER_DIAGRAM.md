# PREDICTMED — Database ER Diagram

Team DARKSEC · Virtusa Jatayu Season 6 · Stage 2 (POC)

This diagram is derived directly from `backend/app/models.py` (SQLAlchemy 2.0 declarative
models) and the initial Alembic revision `backend/alembic/versions/d4ca3444cb70_initial_schema.py`.
It contains **only** tables that exist in the schema. No relationship is shown that is not
declared on the ORM models or enforced by a foreign key.

---

## Entity–relationship diagram

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "owns (CASCADE)"
    USERS ||--o{ PATIENTS : "creates (nullable)"
    USERS ||--o{ LAB_RECORDS : "enters (nullable)"
    USERS ||--o{ WORKFLOWS : "starts (nullable)"
    USERS ||--o{ REVIEWS : "decides (nullable)"
    USERS ||--o{ AUDIT_LOGS : "acts (nullable)"
    PATIENTS ||--o{ LAB_RECORDS : "has (CASCADE)"
    PATIENTS ||--o{ WORKFLOWS : "is analysed by (CASCADE)"
    WORKFLOWS ||--|{ WORKFLOW_STAGES : "records 8 stages (CASCADE)"
    WORKFLOWS ||--o{ REVIEWS : "receives (CASCADE)"

    USERS {
        int id PK
        string email UK "255, indexed"
        string full_name "255"
        string role "32: admin|reviewer|analyst|viewer"
        string password_hash "255, Argon2id"
        boolean is_active "default true"
        datetime created_at "tz-aware"
    }

    SESSIONS {
        int id PK
        int user_id FK "users.id ON DELETE CASCADE, indexed"
        string token_hash UK "64, sha256 of session cookie"
        string csrf_token "64"
        datetime created_at "tz-aware"
        datetime expires_at "tz-aware"
    }

    PATIENTS {
        int id PK
        string patient_code UK "32, indexed"
        string sex "16"
        int birth_year
        string status "16: active|archived"
        text notes "nullable"
        datetime created_at "tz-aware"
        int created_by FK "users.id, nullable"
    }

    LAB_RECORDS {
        int id PK
        int patient_id FK "patients.id ON DELETE CASCADE, indexed"
        date observation_date "indexed"
        float egfr "nullable, mL/min/1.73m2"
        float creatinine "nullable"
        string creatinine_unit "16: umol/L|mg/dL"
        string source_ref "128, default manual"
        datetime created_at "tz-aware"
        int created_by FK "users.id, nullable"
    }

    WORKFLOWS {
        int id PK
        int patient_id FK "patients.id ON DELETE CASCADE, indexed"
        string status "24: created|running|blocked|needs_review|completed|cancelled|failed"
        int current_stage "0..7"
        date date_from "nullable"
        date date_to "nullable"
        string evidence_fingerprint "64, nullable"
        text error "nullable"
        int created_by FK "users.id, nullable"
        datetime created_at "tz-aware"
        datetime started_at "nullable"
        datetime finished_at "nullable"
    }

    WORKFLOW_STAGES {
        int id PK
        int workflow_id FK "workflows.id ON DELETE CASCADE, indexed"
        int stage_index "0..7, unique with workflow_id"
        string stage_key "64"
        string stage_name "128"
        string status "16: pending|running|completed|blocked|failed"
        text output_json "nullable, JSON encoded"
        text error "nullable"
        datetime started_at "nullable"
        datetime finished_at "nullable"
        int duration_ms "nullable"
    }

    REVIEWS {
        int id PK
        int workflow_id FK "workflows.id ON DELETE CASCADE, indexed"
        int reviewer_id FK "users.id, nullable"
        string decision "16: approved|returned"
        text comments "nullable, required when returned"
        string evidence_fingerprint "64, fingerprint the reviewer saw"
        datetime created_at "tz-aware"
    }

    AUDIT_LOGS {
        int id PK
        int actor_id FK "users.id, nullable, indexed"
        string action "64, indexed, e.g. review.approved"
        string entity_type "32"
        string entity_id "32, nullable"
        text detail_json "nullable"
        string ip_address "64, nullable"
        datetime created_at "tz-aware, indexed"
    }

    MODEL_REGISTRY {
        int id PK
        string name "128"
        string version "32"
        string status "24: free text - seeded as candidate|rejected"
        string target "128"
        text notes "nullable"
        datetime updated_at "tz-aware"
    }

    DATASET_SOURCES {
        int id PK
        string name "160"
        string provider "160"
        string access_status "24: free text - seeded as available|not_requested|blocked"
        boolean target_approved "default false"
        text findings "nullable"
        date reviewed_at "nullable"
    }
```

## Constraints and indexes as implemented

| Table | Constraint / index | Definition |
| --- | --- | --- |
| `users` | unique | `email` |
| `users` | index | `email` |
| `sessions` | unique | `token_hash` |
| `sessions` | index | `user_id`, `token_hash` |
| `patients` | unique | `patient_code` |
| `patients` | index | `patient_code` |
| `lab_records` | FK | `patient_id` → `patients.id` ON DELETE CASCADE |
| `lab_records` | unique | `uq_lab_natural (patient_id, observation_date, source_ref)` |
| `lab_records` | index | `patient_id`, `observation_date`, composite `ix_lab_patient_date (patient_id, observation_date)` |
| `workflows` | FK | `patient_id` → `patients.id` ON DELETE CASCADE |
| `workflows` | index | `patient_id`, `status` |
| `workflow_stages` | FK | `workflow_id` → `workflows.id` ON DELETE CASCADE |
| `workflow_stages` | unique | `uq_stage_index (workflow_id, stage_index)` |
| `reviews` | FK | `workflow_id` → `workflows.id` ON DELETE CASCADE; `reviewer_id` → `users.id` |
| `audit_logs` | index | `actor_id`, `action`, `created_at` |

## Notes that the diagram cannot express

* `created_by`, `actor_id`, `reviewer_id` are nullable so that system-seeded data and a
  deleted user do not orphan a row; no `ON DELETE` action is declared on those foreign keys.
* `users.id` is referenced by four tables but the `User` model declares **no** reverse
  collection; queries join from the child side (`SessionToken.user_id`, `Review.reviewer_id`).
* `Workflow.stages` is ordered by `stage_index` and `Workflow.reviews` by `created_at`, both
  with `cascade="all, delete-orphan"`.
* `Patient.labs` is ordered by `observation_date` and cascades deletes to laboratory records.
* `output_json` and `detail_json` are `Text` columns holding serialised JSON, not native
  PostgreSQL `jsonb`.
* `model_registry` and `dataset_sources` are reference/register tables with no relationship
  to patients or workflows; Module 03 and Module 03A read them to report readiness.
* `model_registry.status` and `dataset_sources.access_status` are **free-text `String(24)`
  columns with no check constraint, enum or foreign key**; any value can be written. The values
  shown in the diagram are the ones the seed writes (`candidate` and `rejected` for the two
  registry entries; `available`, `not_requested` and `blocked` for the three dataset rows).
  The `# evaluated | restricted | access-granted | rejected` comment still present above
  `DatasetSource.access_status` in `models.py` is a stale design note, not a constraint.
* Readiness is derived, not stored: `/api/health` and `/api/readiness` treat a registry entry
  as inference-capable only when its `status` is exactly `approved`, and no seeded entry has
  that value, so both endpoints report the model registry as blocked. Validation status is
  therefore a future state, not a value the read endpoints currently produce.
* Alembic owns the schema in production; `Base.metadata.create_all` runs only when
  `ENVIRONMENT != production` (local SQLite development).
