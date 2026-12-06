# PREDICTMED — Limitations and Future Scope

| Field | Value |
| --- | --- |
| Product | PREDICTMED — Agentic AI for Early Detection of CKD Deterioration |
| Team | DARKSEC · Virtusa Jatayu Season 6 · Stage 2 |
| Document version | 1.0 |
| Purpose | State honestly what the POC does not do, why, and what comes next |
| Evidence | `GET /api/readiness`, `GET /api/datasets`, `GET /api/health`, model registry rows |

PREDICTMED is a proof of concept for **evidence preparation**, not a diagnostic product. The single
most important limitation is stated first because everything else follows from it: **the system does
not predict CKD deterioration today, because no model has been approved for inference and no
credentialed dataset has been used to train one.** The product surfaces that fact rather than hiding it.

---

## 1. Current POC limitations

### 1.1 Clinical and analytical

| Limitation | What it means in practice |
| --- | --- |
| No approved prediction model | `GET /api/readiness` → `status: blocked`, `training_readiness: blocked`, `evaluation_readiness: blocked`, `prediction_available: false`, 4 blockers. No deterioration probability, risk score or time-to-event estimate is produced anywhere |
| Model registry holds no approved entry | `ckd-deterioration-baseline` 0.1.0 is **rejected**; `ckd-deterioration-gradient-boost` 0.3.0 is a **candidate**. `/api/health` reports `model_registry: blocked — 2 registry entries, none approved for inference` |
| No AI/LLM provider | `ai_provider: disabled`. Summaries and explanations are deterministic code (`backend/app/analytics.py`), not generated text. This is deliberate: a clinician must be able to reproduce every sentence |
| Deterministic trend analysis only | The analytics layer computes change in eGFR, percentage change, median observation interval, data-quality score and warnings (`long_gap`, implausible values, insufficient points). It describes the past; it does not extrapolate the future |
| No clinical validation | No clinician has reviewed the outputs against outcomes, no sensitivity/specificity, no calibration, no prospective or retrospective study. Any such number would be fabricated and is therefore not reported |
| No treatment or diagnosis output | The platform never recommends therapy, staging decisions or dialysis timing. Review decisions are recorded, not generated |
| Synthetic data only | 12 seeded patients with plausible longitudinal renal panels. No real patient record exists in the system |
| eGFR is consumed, not derived | The POC does not compute eGFR from creatinine. It treats the laboratory-reported eGFR as the measured value and keeps each creatinine record in its original unit without conversion (`test_mixed_creatinine_units_are_not_converted`). A future version that derives eGFR must document its equation and validate it; none is implemented |
| Formula scope | No cystatin C, no paediatric or pregnancy-specific equations, no dialysis-dependent cohort handling |
| Paired-measurement sensitivity | Trend quality depends on the interval and number of observations; with fewer than two eGFR points the analysis reports insufficient data instead of guessing (`MIN_EGFR_POINTS = 2`) |
| Long gaps are flagged, not corrected | Intervals over 180 days are reported (`long_gap`) with the longest gap, but the POC does not impute or interpolate values |

### 1.2 Functional

| Limitation | Detail |
| --- | --- |
| One patient per workflow | The agentic workflow runs for a single patient and a date range; there is no cohort or batch run |
| Synchronous execution | All eight stages run inside the HTTP request. There is no queue, worker, retry policy or scheduled run. A slow database slows the request |
| No re-run while awaiting review | The engine returns `409` if evidence has not changed, which is a safety property but also means there is no "refresh evidence" action while a review is open |
| No document or PDF export | Reviews and evidence summaries are viewed in the dashboard only |
| Import is CSV-shaped JSON | `POST /api/patients/{id}/labs/import` accepts a JSON array of rows with a row cap of `MAX_IMPORT_ROWS` (5000). There is no HL7/FHIR adapter, no file-upload parser and no schema mapping UI |
| No user self-service | Accounts are created by an admin or the operator CLI; there is no registration, email verification or password reset flow |
| Single role per user | No per-patient assignment, no care-team scoping, no delegated access |
| Limited search and paging | Patients and laboratory records support pagination and basic filters; there is no free-text clinical search |
| No notification | A reviewer is not alerted when a workflow reaches their queue; they must open the dashboard |
| No soft-delete/undo in the UI | Patients are archived rather than deleted; workflows can be cancelled, reviews are final |

### 1.3 Security and operations

The full list is in `SECURITY_ARCHITECTURE.md` §11. Summarised:

* No multi-factor authentication, no breached-password check, no session binding to a device.
* Login throttling is in-process, per instance, and lost on restart.
* No CI, so dependency and secret scanning are manual (`pip-audit`, `npm audit` clean at submission).
* `script-src 'unsafe-inline'` is still required by the Next.js bootstrap; no nonce-based CSP yet.
* The audit trail is append-only in the application but mutable by a database operator, and not
  exported to immutable storage.
* Encryption at rest and backups are platform defaults, not independently verified controls.
* The development seed password remains in the e2e specs for local test runs.
* No penetration test, formal threat model or vulnerability-disclosure process.

### 1.4 Platform and deployment

| Limitation | Detail |
| --- | --- |
| Render free tier | Both web services sleep after ~15 minutes idle and take 30–60 s to wake; there is no SLA, no autoscaling and a single instance |
| Database expiry | The Render PostgreSQL 16 instance expires on **29 December 2026** and must be renewed by the account owner |
| No custom domain or TLS certificate management | The deployment uses `*.onrender.com` hostnames |
| No observability stack | Structured application logs and the audit table only; no metrics, tracing or alerting |
| No staging environment | Local production build is the closest thing to a staging tier |
| Postgres path lightly exercised | The local suite runs on SQLite; Postgres is used by the deployment with Alembic migrations |

### 1.5 Documentation and process

| Limitation | Detail |
| --- | --- |
| Architecture document needs mentor sign-off | It was written from the implementation but has not yet been reviewed with the faculty and Virtusa mentors |
| Weekly check-in records | Attendance and outcomes live outside this repository |
| Team-lead onboarding | Requires action in Virtusa's portal, not in the codebase |
| Evaluation script | The 20-minute presentation and demo guide exist, but the live run has not been rehearsed with the mentors |

---

## 2. Dataset access restrictions

`GET /api/datasets` is the product's own register of what it may use. Current state:

| Dataset | Status | Target approved | Note |
| --- | --- | --- | --- |
| MIMIC-IV | `not_requested` | false | Requires PhysioNet credentialed access: CITI "Data or Specimens Only Research" training, a signed data use agreement, and approval of the project by a credentialed supervisor |
| eICU-CRD | `blocked` | false | Same class of restriction; no application filed |
| Synthetic longitudinal renal panel | `available` | false | Generated in-repo, usable for functional testing, but it is **not** an outcome-labelled training set and cannot support a predictive claim |

Consequences and rules the team follows:

1. **No credentialed dataset has been downloaded.** No MIMIC-IV or eICU-CRD extract exists in this
   repository or on the deployment. Nothing in the UI or documentation implies otherwise.
2. **No data use agreement is in place**, so even a successful download would not be usable until the
   agreement, the training certificate and the supervisor approval exist.
3. **Synthetic data cannot train a clinical model.** It exercises the pipeline, the analytics and the
   review flow; it has no ground-truth deterioration labels.
4. **Governance is visible in the product**, not only in a document: the dataset register exposes
   `requested`, `approved` and `blocked` states, and the readiness endpoint refuses to declare training
   readiness while `target_approved` is false.

Path to real data (future): complete CITI training, submit the PhysioNet credentialing and DUA request
naming the project and the supervisor, obtain ethics/IRB guidance from the institution, then load a
de-identified extract into a governed environment and record the approval in the dataset register before
any training run.

---

## 3. No approved prediction model

The registry is the single source of truth, and it currently blocks inference:

| Model | Version | Status | Meaning |
| --- | --- | --- | --- |
| `ckd-deterioration-baseline` | 0.1.0 | **rejected** | Evaluated and not accepted; kept for traceability |
| `ckd-deterioration-gradient-boost` | 0.3.0 | **candidate** | Registered, not approved; cannot be used |

Why a model is not approved:

* No outcome-labelled dataset (see §2), so there are no training or hold-out cohorts.
* No predefined label definition agreed with clinicians (for example "eGFR decline ≥ 5 mL/min/1.73 m²
  within 12 months"), no censoring strategy, no leakage controls.
* No calibration or discrimination analysis, no subgroup fairness review, no decision-threshold policy.
* No model card, no intended-use statement, no monitoring plan for drift.

What the platform does instead: it computes transparent, deterministic trend and data-quality evidence,
links every statement to the observations that produced it (`source_references`), and hands the summary
to a human reviewer. The readiness endpoint returns the blockers explicitly so that a demo cannot
accidentally imply a prediction capability.

Governance rule for the future: a model may move to `approved` only after (a) dataset approval,
(b) a documented training and evaluation protocol, (c) an external hold-out evaluation with calibration,
(d) a model card and intended-use statement, and (e) clinical sign-off recorded in the registry. The
readiness gate already encodes (a)–(e) as blocking conditions.

---

## 4. No clinical validation

There is no clinical claim in this submission, and no number that would support one:

| Not measured | Why it is absent |
| --- | --- |
| Sensitivity, specificity, PPV, NPV | No labelled outcomes |
| AUC / calibration | No model approved, no cohort |
| Time-to-event performance | No survival analysis performed |
| Comparison with clinician judgement | No clinician study, no ethics approval |
| Prospective or retrospective cohort study | No credentialed data |
| Alert burden, workflow time saved | Not instrumented; any figure would be invented |
| Safety incidents | None can be assessed in a synthetic POC |

What *is* evidenced is engineering behaviour: deterministic calculations, reproducibility via an
evidence fingerprint, complete stage records, audit trails and human decisions. The validation that
remains is clinical and regulatory, and it is out of scope for Stage 2.

---

## 5. Future development roadmap

Ordered by dependency, not by enthusiasm. Each phase names its exit criterion so progress is checkable.

### Phase A — Governance and data (next)

1. Complete CITI training and submit the PhysioNet credentialing/DUA request for MIMIC-IV; record the
   application in the dataset register.
2. Agree the deterioration label and the observation window with clinicians; document it.
3. Build an ingestion path for a de-identified extract into a governed environment.
   *Exit:* one dataset `status: approved`, `target_approved: true`; reproducible cohort build.

### Phase B — Model development and registration

4. Reproducible feature pipeline from longitudinal eGFR/creatinine with leakage-safe splits.
5. Train baseline and gradient-boosted models; evaluate discrimination and calibration on a held-out
   cohort; report subgroup performance.
6. Write model cards and intended-use statements; register versions; move one model to `approved`.
   *Exit:* readiness endpoint removes its blockers and `prediction_available` becomes `true` for the
   approved model only.

### Phase C — Explainability and clinical workflow

7. Feature-attribution explanations alongside the existing deterministic evidence, with a clear label
   distinguishing measured, calculated and modelled statements.
8. Reviewer workload features: queue prioritisation by data quality and recency, notifications, bulk
   review, and an audit export.
9. Clinical evaluation protocol: retrospective reader study with nephrologists, measuring agreement,
   time saved and error detection.

### Phase D — Security and compliance hardening

10. Multi-factor authentication, password policy and breached-password checks; Redis-backed throttling
    shared across instances.
11. Nonce-based CSP; per-patient authorization scopes; immutable, hash-chained audit export.
12. CI with dependency, secret and SAST scanning on every push; container image with pinned digests.
13. Threat-model review and an external penetration test before any real data is loaded.

### Phase E — Platform and operations

14. Move off the free tier: managed Postgres with tested backups and renewal automation, autoscaling
    web services, health-check based restarts.
15. Observability: structured logs shipped centrally, request metrics, error alerting, uptime checks.
16. Asynchronous workflow execution (queue + worker) with idempotency keys and retry policy.
17. Staging environment and blue/green deployment.

### Phase F — Product surface

18. FHIR/HL7 ingestion, document and PDF export, scheduled cohort runs, and a patient-level timeline.
19. Accessibility conformance (WCAG 2.2 AA) verified with automated and manual audits; cross-browser
    test matrix (Firefox, WebKit, Safari).
20. Regulatory pathway assessment (for example SaMD classification in the target jurisdiction) before
    any clinical deployment.

### Explicitly out of scope

Autonomous diagnosis, treatment recommendation, closed-loop clinical action, and any claim of clinical
benefit. The product is designed as decision support with a mandatory human reviewer, and that boundary
is not planned to change.

---

## 6. What the team can defend at evaluation

* The POC is honest about its own readiness, in the API and in the UI.
* Every number shown is either measured from synthetic data or computed deterministically; none is a
  model output presented as clinical advice.
* The security controls are implemented and verified (see `SECURITY_ARCHITECTURE.md` §12 and
  `POC_TESTING_REPORT.md` §5), and their limits are listed rather than glossed over.
* The path from here to a clinically meaningful system is written down with exit criteria, not vague
  intent: data governance first, then model approval, then clinical evaluation, then hardening.
