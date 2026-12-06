# PREDICTMED — Agentic Workflow Diagram

Team DARKSEC · Virtusa Jatayu Season 6 · Stage 2 (POC)

Derived from `backend/app/engine.py` (state machine and stage pipeline),
`backend/app/routers/workflows.py` (create / run / cancel) and
`backend/app/routers/reviews.py` (human review decision). Every status name, stage name,
guard and error below exists in that code.

---

## 1. What "agentic" means here

The workflow is an **orchestrated, deterministic evidence pipeline**. Each of the eight
stages is a discrete unit with its own input, output record, timing and status; the engine
decides which stage may run next, records a machine-readable output for every stage, and
halts on a blocked condition. There is **no LLM call, no external AI provider and no model
inference** — the evidence summary stage is produced by fixed rules so that the same
patient data always yields the same evidence. The final decision is never made by the
system: it is routed to an authorised human reviewer.

---

## 2. Workflow status machine

```mermaid
stateDiagram-v2
    [*] --> created: POST /api/workflows
    created --> running: POST /api/workflows/{id}/run
    running --> needs_review: all 8 stages complete
    running --> blocked: no laboratory records in scope
    running --> failed: unexpected exception
    blocked --> running: re-run after data is added
    failed --> running: re-run
    cancelled --> running: re-run
    needs_review --> completed: reviewer approves
    needs_review --> needs_review: reviewer returns with comment
    created --> cancelled: creator or admin
    running --> cancelled: creator or admin
    needs_review --> cancelled: creator or admin
    blocked --> cancelled: creator or admin
    failed --> cancelled: creator or admin
    completed --> [*]
    cancelled --> [*]
```

Guards implemented in the engine and routers:

| Guard | Where | Result |
| --- | --- | --- |
| Workflow already `running` | `engine.run_workflow` | `409 Workflow is already running` |
| Status not in `RUNNABLE = {created, failed, blocked, cancelled}` | `engine.run_workflow` | `409 Workflow in state '<status>' cannot be executed` |
| Patient row missing | `engine.run_workflow` | `404 Patient not found` |
| Cancel from a status outside `CANCELLABLE = {created, running, needs_review, failed, blocked}` | `routers/workflows.cancel` | `409 Workflow in state '<status>' cannot be cancelled` |
| Cancel by someone other than creator or admin | `routers/workflows.cancel` | `403 Only the creator or an admin can cancel` |
| Review on a workflow not in `needs_review` | `routers/reviews.submit_review` | `409 Workflow in state '<status>' is not awaiting review` |
| "Returned" decision without a comment | `routers/reviews.submit_review` | `422 A comment is required when returning a workflow` |
| Approve after the evidence changed under a previous review | `routers/reviews.submit_review` | `409 Evidence changed since the previous review; re-run the workflow` |
| Reviewer role check (`can_review`) | `routers/reviews.submit_review` | `403 Your role cannot record review decisions` |

---

## 3. The eight stages

The `#` column is `workflow_stages.stage_index`: it runs **0–7**, so the eighth stage
(`audit_completion`) has index 7. Prose that counts from one calls the same stage "stage 8".

| # | `stage_key` | `stage_name` | Output recorded in `workflow_stages.output_json` |
| --- | --- | --- | --- |
| 0 | `patient_context` | Patient Context Retrieval | patient code, sex, birth year, status, total laboratory record count |
| 1 | `laboratory_data` | Laboratory Data Retrieval | records retrieved inside the optional date range, the range used, and the record ids |
| 2 | `data_quality` | Data Quality Assessment | quality score, warnings, `sufficient_history` (or a `blocked` record) |
| 3 | `trend_analysis` | Trend Analysis | observation count, latest/previous eGFR, absolute and percentage change, duration and median interval |
| 4 | `explanation` | Explanation Retrieval | number of calculation steps, warning count, reproducibility status, model-explainability status |
| 5 | `evidence_summary` | Evidence Summary Preparation | summary lines, `provider: deterministic`, `external_ai_used: false`, evidence fingerprint |
| 6 | `review_routing` | Human Review Routing | queue name (`clinical_review_queue`) and the scope of an approval |
| 7 | `audit_completion` | Audit Completion | `audited: true`, workflow id, actor id, completion timestamp |

Stages are created on first run by `ensure_stages()` (idempotent, guarded by
`uq_stage_index (workflow_id, stage_index)`), then reset to `pending` on every re-run.

---

## 4. Execution sequence

```mermaid
sequenceDiagram
    autonumber
    actor U as Analyst / Reviewer
    participant API as FastAPI /api/workflows/{id}/run
    participant ENG as engine.run_workflow
    participant DB as PostgreSQL
    participant W as workflow_stages
    participant AD as audit_logs

    U->>API: POST /run (session cookie + X-CSRF-Token)
    API->>API: get_current_user + csrf_protect + can_run_workflows
    API->>DB: load workflow
    API->>AD: audit workflow.executed
    API->>ENG: run_workflow(db, workflow, actor_id)

    ENG->>ENG: guard status (409 if running / not runnable)
    ENG->>DB: load patient (404 if missing)
    ENG->>W: ensure_stages() then reset all stages to pending
    ENG->>DB: workflow.status = running, started_at = now

    loop stages 0..7
        ENG->>W: status = running, commit
        ENG->>ENG: execute stage logic
        ENG->>W: status = completed, output_json, duration_ms
    end

    alt no laboratory records in scope
        ENG->>W: stage 2 = blocked + reason
        ENG->>DB: workflow.status = blocked, error, finished_at
        ENG-->>API: workflow (blocked)
    else all stages complete
        ENG->>DB: workflow.status = needs_review (index 6)
        ENG->>W: stage 8 (index 7) = Audit Completion, audited true
        ENG-->>API: workflow (needs_review)
    end

    API-->>U: workflow detail with all stage outputs
```

---

## 5. Stage detail and failure paths

```mermaid
flowchart TD
    A[POST /api/workflows/:id/run] --> B{status running?}
    B -- yes --> B409[409 already running]
    B -- no --> C{status in RUNNABLE?}
    C -- no --> C409[409 cannot be executed]
    C -- yes --> D{patient exists?}
    D -- no --> D404[404 Patient not found]
    D -- yes --> E[ensure_stages / reset stages / status = running]
    E --> S1[1. Patient Context Retrieval]
    S1 --> S2[2. Laboratory Data Retrieval - applies date_from/date_to]
    S2 --> S3{records in scope?}
    S3 -- none --> BLK[stage 3 blocked<br/>workflow.status = blocked<br/>error = No laboratory records exist for the selected period]
    S3 -- some --> S3b[3. Data Quality Assessment<br/>compute_trends]
    S3b --> S4[4. Trend Analysis]
    S4 --> S5[5. Explanation Retrieval<br/>build_explanation]
    S5 --> S6[6. Evidence Summary Preparation<br/>deterministic text + evidence_fingerprint]
    S6 --> S7[7. Human Review Routing<br/>status = needs_review]
    S7 --> S8[8. Audit Completion<br/>finished_at + audited true]
    S8 --> OK[workflow returned to caller]

    S1 -. unexpected exception .-> F[rollback<br/>status = failed<br/>running stages marked failed<br/>500 Workflow execution failed]
    S2 -.-> F
    S3b -.-> F
    S4 -.-> F
    S5 -.-> F
    S6 -.-> F
    S7 -.-> F
```

Error handling specifics from the code:

* An `HTTPException` raised inside the engine (the status and patient guards) is re-raised
  unchanged; it is not converted into a `failed` workflow.
* Any other exception triggers `db.rollback()`, reloads the workflow, sets
  `status = failed` and `error = str(exc)`, marks every stage still in `running` as `failed`
  with the same message, and returns `500 Workflow execution failed` to the caller.
* A blocked run is **not** an error: the workflow is persisted as `blocked` with a readable
  reason and becomes runnable again as soon as laboratory data is added.

---

## 6. Human-in-the-loop review

```mermaid
flowchart TD
    R0[workflow.status = needs_review<br/>appears in /reviews/queue] --> R1[Reviewer opens /reviews/:workflowId]
    R1 --> T[Six-tab workspace:<br/>Patient context · Laboratory trends · Data quality ·<br/>Explainability · Workflow evidence · Review decision]
    T --> RT[Server re-computes trends and explanation live<br/>and compares evidence_fingerprint]
    RT --> CH{evidence changed since the run?}
    CH -- yes --> RERUN[Explained in the UI<br/>approve returns 409 - re-run required]
    CH -- no --> DEC{decision}
    DEC -- approved --> AP[reviews row: decision=approved<br/>workflow.status = completed<br/>current_stage = 7<br/>audit review.approved]
    DEC -- returned --> RJ{comments present?}
    RJ -- no --> E422[422 comment required]
    RJ -- yes --> RTN[reviews row: decision=returned<br/>workflow.status stays needs_review<br/>current_stage = 6<br/>audit review.returned]
    AP --> DONE2[Workflow leaves the queue]
    RTN --> DONE2
```

Mandatory properties, all enforced server-side:

1. Only an authenticated user whose role passes `can_review` (admin or reviewer) may submit a
   decision; analysts and viewers get `403`.
2. Approval is only possible while the workflow is in `needs_review` — the engine's routing
   stage is the only writer of that state.
3. The review row stores the **fingerprint of the evidence the reviewer saw**, so an approval
   can never be attached to evidence that changed afterwards.
4. A return always carries a comment, so the audit trail explains why.
5. Both outcomes are written to `audit_logs` with actor, IP address and JSON detail.

---

## 7. Audit completion

Audit trails exist at three levels:

| Level | Mechanism |
| --- | --- |
| Request level | `audit()` in `app/security.py` writes `audit_logs` rows for sign-in, sign-out, throttling, patient and laboratory changes, workflow create/execute/cancel and review decisions |
| Workflow level | Index 7 `audit_completion` (the eighth stage) records `audited: true`, the workflow id, the actor id and the completion time inside the workflow itself |
| Evidence level | `evidence_fingerprint` (hash of the patient's laboratory evidence) is stored on the workflow and on each review, so the evidence behind a decision can be reproduced |

The engine's stage-8 record is what allows the review workspace to state that a workflow
finished its audit stage before a clinical decision was requested.
