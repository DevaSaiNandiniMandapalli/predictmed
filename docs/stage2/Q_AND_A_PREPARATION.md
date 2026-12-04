# PREDICTMED - Q&A Preparation for the Stage 2 Evaluation

**Team DARKSEC · Virtusa Jatayu Season 6 · 10-minute question and answer session**

This document prepares the team for the ten minutes that follow the twenty-minute presentation. It
contains the short answers we are entitled to give because we verified them, the evidence behind each
one, and the questions we should never bluff.

---

## 1. How to answer

1. **Answer in one sentence first.** Then, only if the room wants it, add the second sentence of evidence.
2. **Cap every answer at about 45 seconds.** Ten minutes is roughly twelve to fifteen questions; a
   four-minute answer costs the panel three questions it wanted to ask.
3. **Name the artefact, not the intention.** "Documented in `SECURITY_ARCHITECTURE.md` §8, and here is the
   observed header" beats "we take security seriously".
4. **Separate built from planned, always in that order.** "Today: X. Not yet: Y, because Z."
5. **If we do not know, say so and say how we would find out.** A wrong number ends an evaluation; an
   honest gap with a method does not.
6. **Do not invent.** No accuracy figure, no AUC, no sensitivity, no clinician, no hospital pilot, no
   dataset agreement that does not exist. The product itself refuses to fabricate these, and the deck
   says so; contradicting it would be fatal.

## 2. Fast facts to memorise

| Fact | Value |
| --- | --- |
| Backend tests | 44 passing (`pytest`, 6 files) |
| End-to-end browser tests | 22 passing (Playwright, desktop 1440×900 + Pixel 7 viewport) |
| API functional checks | 43 passing, including negative and role-restricted cases |
| API surface | 27 documented paths, 6 routers, OpenAPI served only when `ENABLE_API_DOCS` is on |
| Database tables | 10 (users, sessions, patients, lab records, workflows, workflow stages, reviews, audit log, model registry, dataset sources) |
| Roles | admin, reviewer, analyst, viewer - enforced in the backend, not the UI |
| Workflow stages | 8, deterministic, no LLM and no model inference |
| Session lifetime | 12 hours, server-side, token stored as SHA-256 hash |
| Password hashing | Argon2id, time_cost 2, memory 65536 KiB, parallelism 2 |
| Login throttling | 8 failures per (IP, email) then 429 with `Retry-After: 300` |
| Seeded data | 12 synthetic patients, synthetic laboratory records |
| Stack | Next.js 16, React 19, TypeScript, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL 16 on Render |
| Deployment | `predictmed-web` and `predictmed-api` on Render, PostgreSQL instance expires 29 December 2026 |
| Model status | None approved - `GET /api/readiness` returns `prediction_available: false` with four blockers |

## 3. Question bank

### A. Problem, scope and clinical framing

**A1. What exactly is the clinical problem you are solving?**
CKD deteriorates over years, and the signal is the direction of eGFR across time, not a single value.
The review work is spread across laboratory rows, charts and notes, so assembling a trustworthy view
takes time and is hard to audit. We assemble that evidence and keep its provenance attached.

**A2. Why not simply predict CKD from a model?**
Because a prediction without an approved model and a credentialed dataset is a liability in a clinical
setting, not a feature. We built everything a model would need - clean longitudinal data, quality flags,
a readiness gate, an explanation payload, a review record - and left the model slot empty and visibly
blocked. `LIMITATIONS_AND_FUTURE_SCOPE.md` §1-§3 states this.

**A3. Which patients does it cover?**
Adults with at least two eGFR observations. The trend engine requires a minimum of two points; below
that it reports `insufficient_history` rather than a misleading slope. Paediatric, pregnancy and
dialysis-dependent cohorts are explicitly out of scope.

**A4. Where did the clinical thresholds come from?**
The data-quality heuristics - a 180-day gap, an implausible eGFR outside 1-200, missing eGFR, mixed
creatinine units - are engineering rules for flagging review-worthy data, not clinical guidelines. We do
not assert KDIGO staging. A clinical reviewer sets the thresholds that matter clinically, and that is
work for the next phase with our mentor.

### B. Architecture and implementation

**B1. Walk me through one request.**
A browser calls the Next.js app, which proxies `/api/*` to FastAPI. FastAPI resolves the session cookie,
checks the CSRF header on unsafe methods, checks the role in the handler, runs SQLAlchemy against
PostgreSQL, writes an audit row, and returns JSON. The UI is a client of the same API the e2e tests
exercise.

**B2. Why a separate API instead of server actions or a monolith?**
The evidence pipeline is the product and it must be testable and consumable outside the UI - by a future
EMR integration or a batch job. A typed HTTP boundary with an OpenAPI schema gives us that, and it let us
test 43 API behaviours directly without a browser.

**B3. What are the eight workflow stages?**
Patient Context Retrieval, Laboratory Data Retrieval, Data Quality Assessment, Trend Analysis,
Explanation Retrieval, Evidence Summary Preparation, Human Review Routing, Audit Completion. They are implemented
as an ordered, resumable sequence in `backend/app/engine.py`; each stage records its own status, so a
workflow can be inspected or cancelled mid-flight.

**B4. How is the database modelled?**
Ten tables. Patients and laboratory records carry provenance (source system, unit, observation time);
workflows and workflow stages hold execution state; reviews hold the human decision; the audit log is
append-only in practice; and the model registry plus dataset sources hold the governance facts that
drive the readiness endpoint. `DATABASE_ER_DIAGRAM.md` has the ER diagram.

**B5. Why SQLite locally and PostgreSQL in deployment?**
SQLite keeps the POC runnable with no services for a mentor at a laptop. Production uses PostgreSQL on
Render, with Alembic migrations in both cases; the schema is created by migration, and
`create_all` only runs outside production.

**B6. What would break first at ten times the data?**
The trend endpoint, which loads a patient's series and computes in Python. It is fine for a single
patient history; a cohort-wide screen would need SQL-side aggregation and indexes on
`(patient_id, observed_at)`. We have not load tested, and we say so.

### C. Agentic workflow and explainability

**C1. You call it agentic - where is the agent?**
The agent is an orchestrator over deterministic tools: it plans the eight stages, executes them in order,
records what each one produced, detects when the underlying evidence changed, and blocks the summary if a
prerequisite failed. There is no LLM in the loop today, by design, because a probabilistic step inside a
clinical evidence chain is not something we can validate in a POC.

**C2. Then why call it agentic at all?**
Because the value is in the coordination - stage planning, state, refusal on stale evidence, and a
structured hand-off to a human - which is exactly the machinery an LLM-backed stage would plug into
later. We are explicit that the current implementation is deterministic; overstating it would be the
easy mistake.

**C3. What makes an explanation trustworthy?**
Every number is traceable: the payload separates what was measured (observation values and dates) from
what was calculated (absolute change, percentage change, duration, median interval), names the method
(`deterministic_change_v1`), includes a fingerprint of the inputs, and states `randomness: none` and
`external_calls: none`. Replaying the same patient yields the same payload.

**C4. What is `model_explainability: blocked` telling me?**
That there is no model to explain. Rather than emitting SHAP values for a model that does not exist, the
field reports the blocked state, and the readiness endpoint lists the four specific blockers. This is the
governance position expressed as an API contract.

**C5. Could this be wrong in a way a clinician would miss?**
Yes, in the ways any data system can: a wrong unit, a transcribed value, a missing observation. That is
why the quality score and the warning codes are shown next to the trend rather than buried, and why the
review decision is recorded with the evidence fingerprint it was made against.

### D. Security

**D1. How are passwords stored?**
Argon2id with time_cost 2, 65536 KiB of memory and parallelism 2 - a memory-hard function, so GPU
guessing is expensive. Verified: every hash in the database starts with `$argon2id$`.

**D2. What happens if the session cookie is stolen?**
It is HttpOnly, Secure in production and SameSite=Lax, valid for 12 hours, and the server stores only a
SHA-256 hash of the token - so a database leak does not yield usable sessions. Sessions are row-based, so
a compromised account can be cut off by deleting its rows.

**D3. How is CSRF handled?**
A session-bound token: the value lives on the session row, the browser reads it from the `pm_csrf` cookie,
and every unsafe method must echo it in `X-CSRF-Token`, compared with `hmac.compare_digest`. A POST with a
valid session and no header returns 403.

**D4. Where is authorisation enforced?**
In FastAPI dependencies inside the routers - `require_roles`, `can_write_labs`, `can_run_workflows`,
`can_review`. The UI also hides controls, but hiding is cosmetic: a viewer calling the API directly gets
403. We tested that matrix per role.

**D5. What about brute force?**
`LoginThrottle` counts failures per (IP, email); after eight within 300 seconds the response is 429 with
`Retry-After`. The error message is deliberately generic. It is in-process, which is adequate for one
instance and is documented as the first thing to move to Redis when we scale out.

**D6. Which headers do you set?**
On both tiers: CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
strict-origin-when-cross-origin`, `Permissions-Policy` for geolocation, microphone and camera, and COOP;
HSTS in production only. Next.js also disables `X-Powered-By`.

**D7. Is the API documentation exposed in production?**
Only if `ENABLE_API_DOCS` is true. With it false, `/docs` and `/openapi.json` return 404 while
`/api/health` still answers - we verified both states.

### E. Data governance and compliance

**E1. What data is in the system right now?**
Synthetic only: 12 seeded patients with generated laboratory histories, created by the seed script. No
real patient data has ever entered the POC. The sign-in screen says so.

**E2. What about MIMIC-IV or eICU?**
Neither is in use. They are recorded in the dataset registry with their approval state - MIMIC-IV
`not_requested` with `target_approved: false`, eICU `blocked` - because credentialing and a data-use
agreement are prerequisites, not paperwork to skip. That registry is what makes the readiness verdict
auditable.

**E3. How would you handle a real dataset?**
Same pipeline, different gate: credentialed access, a data-use agreement, de-identification review, an
access log, and a documented retention policy. The registry table already models the approval state so
the switch is a governance decision, not a code rewrite.

**E4. Is this a medical device?**
No. It is an evidence preparation and review workflow for authorised staff; it does not diagnose, stage,
or recommend treatment, and the API description says exactly that. Any move toward clinical decision
support would require regulatory work we have not done and do not claim.

**E5. Who can see a patient's record?**
Authenticated users with a role that permits it; every write is audited with actor, action, entity and
IP address. There is no public or anonymous access to any patient endpoint - verified with
unauthenticated calls returning 401.

### F. Testing and quality

**F1. What did you actually run?**
44 backend tests with `pytest`, 22 Playwright tests across desktop and a phone viewport, and 43 API
functional checks written as an end-to-end script covering success, negative and permission cases. The
counts, commands and outputs are in `POC_TESTING_REPORT.md` §8.

**F2. What do the tests not cover?**
Load, cross-browser beyond Chromium, a screen-reader audit, and behaviour against a live clinical dataset.
The report lists these as not verified rather than passing.

**F3. How do you know the UI and API agree?**
The Playwright suite logs in through the real form, drives the real pages and asserts on what renders;
the API script asserts status codes and payload shapes against the same running instance. Both run
against the same build we screenshot.

**F4. Any known failures?**
The report records the defects found and fixed during hardening, including a mixed-unit creatinine case
that would have produced a misleading trend; it is now a regression test that asserts units are never
silently converted.

### G. Deployment and operations

**G1. Where does it run and what does it cost?**
Two Render web services plus a managed PostgreSQL 16 instance, on the free/hobby tier for the POC. The
free web instance sleeps after about fifteen minutes idle, so the first request can take 30-60 seconds;
we warm it before the evaluation. The database instance expires on 29 December 2026 and the account owner
holds the renewal.

**G2. How is it deployed?**
Migration, then an idempotent seed, then `uvicorn` - driven by the Render start command, with
`ENVIRONMENT=production`, `COOKIE_SECURE=true` and an explicit CORS origin list. `INSTALLATION_AND_EXECUTION_GUIDE.md`
has the full sequence.

**G3. What about secrets in the repository?**
The development seed password is environment-driven and is not in the UI or the README any more; no
production secret is committed. The rotation procedure uses the `python -m app.manage` CLI and an
`apply_env_rotation()` step on boot, and it has **not** yet been run against the live instance - that is
an outstanding action owned by the account holder.

### H. Product, roadmap and team

**H1. What is the next engineering step?**
A validated model on a credentialed dataset, behind the readiness gate that already exists, plus the
evaluation harness that would let us publish a metric honestly. The sequence is in
`LIMITATIONS_AND_FUTURE_SCOPE.md` §5.

**H2. What would a clinician use first?**
The review queue: patients whose latest workflow produced evidence with warnings, opened with the trend
and the provenance side by side. That is the smallest useful loop, and it is already clickable.

**H3. What did the team learn?**
That the hard part of clinical AI is not the model - it is provenance, permissions and refusal. Most of
our engineering time went into the parts that make a number defensible: audit, readiness, quality flags.

### I. Difficult or trap questions

**I1. "So it does not predict anything?"**
Correct, and deliberately. It prepares evidence for a human decision and states in the API that no model
is approved. Calling that a shortcoming of the POC is fair; calling it a hidden gap would not be, because
the product itself reports it.

**I2. "Show me the accuracy."**
There is no accuracy figure, because there is no approved model and no credentialed dataset. What I can
show is the readiness endpoint that enumerates the four blockers, and the test suite that proves the rest
of the pipeline works.

**I3. "Is this just a dashboard?"**
The dashboard is one surface. The delivered value is the chain behind it: ingestion with provenance,
deterministic trend computation, quality scoring, an eight-stage orchestrated workflow, an explanation
payload that is reproducible, and an audited human decision.

**I4. "Did an AI write this?"**
The documentation was drafted and the deck assembled with an AI coding assistant working on our
instructions; the implementation, the review of every claim and the decisions are ours, and every figure
in the documents is reproducible from the repository.

**I5. "What is the weakest part of the submission?"**
The absence of clinical validation and of a credentialed dataset - stated in the deck, the report and the
limitations document. The second weakest is operational maturity: a single free-tier instance, an
in-process throttle, and no CI pipeline yet.

**I6. "Why should we believe your test counts?"**
Re-run them: `python -m pytest -q` in `backend`, and `npx playwright test` in `frontend` with the build
served on port 3000. `POC_TESTING_REPORT.md` §8 records the exact commands and outputs we saw.

## 4. Answers to avoid

* Any accuracy, sensitivity, specificity, AUC or "detects X% earlier" figure.
* "It uses AI to diagnose" - it does not diagnose, and the model slot is blocked.
* "The dataset is ready" - no dataset is approved; the registry says so.
* "It is HIPAA/GDPR compliant" - we implement controls consistent with those regimes; compliance is an
  organisational and legal determination we have not made.
* "It is production ready" - it is a POC on synthetic data with a documented list of gaps.

## 5. Ten-minute structure

| Minutes | What happens |
| --- | --- |
| 0:00-0:30 | Restate the question in one line, answer it in one sentence |
| 0:30-8:00 | Alternate between clinical/governance and engineering questions; offer the document name |
| 8:00-9:30 | Two deepest questions: model roadmap and security posture |
| 9:30-10:00 | Close: the evidence pack, the readiness honesty, and what we would do next with a mentor |

**Closing sentence if the room is quiet:** "The part we would most like your input on is the clinical
threshold set and the dataset route, because those are the two decisions that unlock the next phase."
