# PREDICTMED — POC Testing Report

| Field | Value |
| --- | --- |
| Product | PREDICTMED — Agentic AI for Early Detection of CKD Deterioration |
| Team | DARKSEC · Virtusa Jatayu Season 6 · Stage 2 |
| Document version | 1.0 |
| Test date | 29 November 2026 |
| Environment | Local Linux workspace, Python 3.13.15, Node 24.21.0, SQLite 3, Next.js 16 production build |
| Data | Synthetic only — 12 seeded patients with longitudinal renal panels |
| Verdict | Backend **45/45 passed**, Playwright **22/22 passed**, API functional **43/43 passed**, security checks **as specified** |

Everything in this report was executed against the current branch, not against the live Render
deployment. Numbers are exact counts from the commands shown in §8; nothing is estimated. Where a run
failed first, the failure and its cause are recorded in §7 rather than hidden.

---

## 1. Scope and method

| Layer | Tool | What is exercised |
| --- | --- | --- |
| Unit + integration | pytest 9.2.0 + FastAPI `TestClient` | Auth, RBAC, CSRF, throttling, patients, labs, imports, trends, explanations, workflows, reviews, readiness, audit, security headers |
| End-to-end UI | Playwright 1.50 (Chromium headless) | Sign-in, guarded routes, dashboard metrics, patient directory and profile, readiness, workflow detail, review workspace, theme persistence, cold-start resilience, mobile overflow |
| API functional | `httpx` script, 43 ordered checks | Real HTTP against a running uvicorn, including negative cases, RBAC and CSRF |
| Security | curl + httpx probes, SQL inspection | Cookie flags, headers, Argon2id hashes, doc gating, throttle lockout, CSRF enforcement |
| Responsive | Playwright page audit at 1440×900 plus Pixel 7 project | Horizontal overflow, per-page content inventory, mobile screenshots |

Design principle for the negative tests: each rejection is asserted by status code and, where the
message matters (403 vs 409 vs 422), by the response body. A check counts as passed only when the
observed status is the one the API contract states.

---

## 2. Backend test suite — 45 passed

Command (from `backend/`):

```bash
../.venv/bin/python -m pytest -q -p no:warnings
```

```
.............................................                            [100%]
45 passed
```

Exit code 0. Distribution:

| File | Tests | Areas covered |
| --- | ---: | --- |
| `tests/test_auth.py` | 8 | Login success/failure, unknown account, session identity, logout, CSRF enforcement, inactive user, permissions payload |
| `tests/test_hardening.py` | 6 | API security headers, HSTS only with secure cookies, Swagger available in development, Swagger never served when `ENVIRONMENT=production`, lockout after repeated failures, counter reset on success |
| `tests/test_labs.py` | 4 | Newest-first ordering with pagination, filters by unit and patient code, unknown unit rejected `422`, authentication required |
| `tests/test_patients.py` | 11 | Create and list, duplicate code `409`, invalid payload, laboratory value required, future observation date rejected, source-linked trends and explanation, import duplicate detection, mixed creatinine units never converted, provenance fields, list payload trimmed, data-quality reporting |
| `tests/test_system.py` | 5 | Health, root metadata, dashboard counts, readiness blockers, dataset register |
| `tests/test_workflows.py` | 11 | Create, execute all eight stages, stage payloads, evidence fingerprint, re-execute guard 409, cancel, role restrictions, review creation, decision validation, review workspace tabs |
| **Total** | **45** | |

Representative expectations asserted in the suite:

* `POST /api/patients` with a duplicate `patient_code` → `409`, message `Patient code already exists`.
* `POST /api/patients` as `viewer` → `403 Your role cannot register patients`.
* `POST /api/workflows/{id}/run` twice while the first run awaits review → second call `409`.
* Workflow detail always lists exactly **8** stages in fixed order, the last being `Audit Completion`.
* `POST /api/reviews/{id}` accepts only `approved` or `returned`; an approval without a comment is `422`.
* `GET /api/health` reports `status: ok`, database `connected: true` and `model_registry: blocked`.

The suite uses a temporary SQLite database per test session, so it never touches the development or
production data.

---

## 3. Playwright end-to-end suite — 22 passed

Command (from `frontend/`, API on `127.0.0.1:8000`, production build on `127.0.0.1:3000`):

```bash
PLAYWRIGHT_BROWSERS_PATH=~/.cache/ms-playwright npx playwright test --reporter=list
```

```
22 passed (1.5m)
```

Projects: **desktop** 1440×900 and **mobile** Pixel 7 (Chromium, headless). Eleven tests run in each.

| Test | Desktop | Mobile |
| --- | :---: | :---: |
| `resilience` — sign-in survives a cold-start gateway error | ✔ | ✔ |
| `responsive` — no horizontal overflow on key pages | ✔ | ✔ |
| `authentication` — rejects bad credentials without signing in | ✔ | ✔ |
| `authentication` — guards an app route when signed out | ✔ | ✔ |
| `authentication` — signs in and reaches the dashboard with real metrics | ✔ | ✔ |
| `navigation and data` — patients directory lists seeded records | ✔ | ✔ |
| `navigation and data` — patient profile shows trends and laboratory history | ✔ | ✔ |
| `navigation and data` — model readiness states that no model is approved | ✔ | ✔ |
| `navigation and data` — workflow detail exposes all eight stages | ✔ | ✔ |
| `navigation and data` — review workspace opens all six tabs | ✔ | ✔ |
| `theme` — toggles and survives a reload | ✔ | ✔ |

What these prove beyond "the page loads": the dashboard figures come from the API rather than being
hard-coded, the readiness page states that no model is approved, the workflow page renders eight
stages, the review workspace renders six tabs, and a theme change survives a reload (localStorage
`pm-theme`). The cold-start test intercepts a gateway error and asserts the retry UI, which matters on
the Render free tier.

---

## 4. API functional testing — 43 checks, 43 passed

Real HTTP against `uvicorn` on `127.0.0.1:8000`, authenticated as admin, analyst and viewer. The
fixture patient created by the run is removed afterwards, so the database returns to its 12 seeded
patients.

```
TOTAL 43 | PASS 43 | FAIL 0
```

`api_check.py` and `verify_docs.py` are team-side scripts run from the project root and are not
committed to the repository; the equivalent public gate is the 35-check `post_deploy_smoke.py`
shipped in the submission pack. All figures in this report were re-run on branch
`stage2-submission-preparation` before submission.

| # | Check | Request | Expected | Actual | Result |
| ---: | --- | --- | ---: | ---: | --- |
| 1 | Health probe | `GET /api/health` | 200 | 200 | PASS |
| 2 | Root metadata | `GET /` | 200 | 200 | PASS |
| 3 | Unknown route | `GET /api/does-not-exist` | 404 | 404 | PASS |
| 4 | Session identity | `GET /api/auth/me` | 200 | 200 | PASS |
| 5 | Permission map | `GET /api/auth/permissions` | 200 | 200 | PASS |
| 6 | Unauthenticated read | `GET /api/patients` | 401 | 401 | PASS |
| 7 | Bad password | `POST /api/auth/login` | 401 | 401 | PASS |
| 8 | Patient list | `GET /api/patients` | 200 | 200 | PASS |
| 9 | Patient detail | `GET /api/patients/1` | 200 | 200 | PASS |
| 10 | Patient not found | `GET /api/patients/999999` | 404 | 404 | PASS |
| 11 | Create patient | `POST /api/patients` | 201 | 201 | PASS |
| 12 | Duplicate patient code | `POST /api/patients` | 409 | 409 | PASS |
| 13 | Invalid patient payload | `POST /api/patients` | 422 | 422 | PASS |
| 14 | Mutation without CSRF | `POST /api/patients` | 403 | 403 | PASS |
| 15 | Viewer cannot create patient | `POST /api/patients` | 403 | 403 | PASS |
| 16 | Viewer cannot read audit log | `GET /api/audit` | 403 | 403 | PASS |
| 17 | Lab list | `GET /api/labs` | 200 | 200 | PASS |
| 18 | Lab filters | `GET /api/labs?unit=mg/dL` | 200 | 200 | PASS |
| 19 | Patient labs | `GET /api/patients/13/labs` | 200 | 200 | PASS |
| 20 | Add lab | `POST /api/patients/13/labs` | 201 | 201 | PASS |
| 21 | Reject unknown unit | `POST /api/patients/13/labs` | 422 | 422 | PASS |
| 22 | CSV import | `POST /api/patients/13/labs/import` | 200/201 | 200 | PASS |
| 23 | Trend analysis | `GET /api/patients/1/trends` | 200 | 200 | PASS |
| 24 | Explanation | `GET /api/patients/1/explanation` | 200 | 200 | PASS |
| 25 | Patient workflows | `GET /api/patients/1/workflows` | 200 | 200 | PASS |
| 26 | Workflow list | `GET /api/workflows` | 200 | 200 | PASS |
| 27 | Create workflow | `POST /api/workflows` | 201 | 201 | PASS |
| 28 | Execute workflow | `POST /api/workflows/9/run` | 200 | 200 | PASS |
| 29 | Re-execute while awaiting review | `POST /api/workflows/9/run` | 409 | 409 | PASS |
| 30 | Workflow detail | `GET /api/workflows/9` | 200 | 200 | PASS |
| 31 | Viewer cannot execute | `POST /api/workflows/9/run` | 403 | 403 | PASS |
| 32 | Cancel workflow | `POST /api/workflows/9/cancel` | 200 | 200 | PASS |
| 33 | Review stats | `GET /api/reviews/stats` | 200 | 200 | PASS |
| 34 | Review queue | `GET /api/reviews` | 200 | 200 | PASS |
| 35 | Review workspace | `GET /api/reviews/4` | 200 | 200 | PASS |
| 36 | Analyst cannot review | `POST /api/reviews/4` | 403 | 403 | PASS |
| 37 | Review missing comment | `POST /api/reviews/4` | 422 | 422 | PASS |
| 38 | Dashboard | `GET /api/dashboard` | 200 | 200 | PASS |
| 39 | Readiness | `GET /api/readiness` | 200 | 200 | PASS |
| 40 | Datasets | `GET /api/datasets` | 200 | 200 | PASS |
| 41 | Audit log | `GET /api/audit` | 200 | 200 | PASS |
| 42 | Audit actions | `GET /api/audit/actions` | 200 | 200 | PASS |
| 43 | API security headers | `GET /api/health` | 200 | 200 | PASS |

(The patient id `13` in rows 19–22 is the fixture created by row 11 during that run; ids are not part
of the contract.)

### 4.1 Representative payloads observed

`GET /api/health`

```json
{
  "status": "ok", "app": "PREDICTMED", "version": "1.0.0", "environment": "development",
  "database": {"connected": true, "engine": "sqlite"},
  "checks": {
    "api": {"status": "ok", "detail": "FastAPI responding"},
    "database": {"status": "ok", "detail": "SELECT 1 succeeded"},
    "ai_provider": {"status": "disabled", "detail": "No external AI provider is configured; summaries are deterministic."},
    "model_registry": {"status": "blocked", "detail": "2 registry entries, none approved for inference"}
  },
  "supported_creatinine_units": ["umol/L", "mg/dL"]
}
```

`GET /api/patients/1/trends` (abridged)

```json
{
  "patient_code": "PT-1042", "observation_count": 7,
  "first": {"date": "2023-12-15", "egfr": 63.0}, "latest": {"date": "2026-05-30", "egfr": 42.2},
  "previous": {"date": "2026-04-30", "egfr": 45.7},
  "absolute_change": -3.5, "percentage_change": -7.66, "duration_days": 897,
  "median_interval_days": 137.5,
  "data_quality": {"score": 90, "status": "good",
    "warnings": [{"code": "long_gap",
      "detail": "2 interval(s) between eGFR observations exceed 180 days (longest 302 days)."}]}
}
```

`GET /api/readiness` reports `status: blocked`, `prediction_available: false` and four blockers — the
gate that prevents an unapproved model from ever producing a clinical number.

---

## 5. Security testing

| # | Control | Test | Result |
| ---: | --- | --- | --- |
| S1 | Password storage | Inspect every `users.password_hash` | All begin `$argon2id$v=19$m=65536,t=2,p=2$` |
| S2 | Session cookie | `Set-Cookie` on login | `pm_session`: `HttpOnly`, `SameSite=lax`, `Path=/`, `Max-Age=43200`; `Secure` when `COOKIE_SECURE=true` |
| S3 | CSRF cookie | `Set-Cookie` on login | `pm_csrf`: readable by JS (needed for the header), `SameSite=lax`, same lifetime |
| S4 | CSRF enforcement | `POST /api/patients` with session, no `X-CSRF-Token` | `403 Invalid or missing CSRF token`; with token → `201` |
| S5 | RBAC — viewer writes | viewer `POST /api/patients` | `403 Your role cannot register patients` |
| S6 | RBAC — viewer workflow | viewer `POST /api/workflows/{id}/run` | `403 Your role cannot execute workflows` |
| S7 | RBAC — analyst review | analyst `POST /api/reviews/{id}` | `403 Your role cannot record review decisions` |
| S8 | RBAC — audit access | viewer `GET /api/audit` | `403 Insufficient permissions` |
| S9 | Login throttling | 9 failed logins, valid-shaped password | `401 ×8`, then `429` with `Retry-After: 300` |
| S10 | Throttle scope | Validation failure (short password) | `422` before authentication — throttling is not consumed by malformed requests |
| S11 | Security headers (API) | `GET /api/health` | CSP `default-src 'none'`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, COOP `same-origin` |
| S12 | Security headers (web) | `curl -I http://127.0.0.1:3100/login` | Full CSP, `nosniff`, `DENY`, `strict-origin-when-cross-origin`, `geolocation=(), microphone=(), camera=()`, COOP, HSTS |
| S13 | HSTS only over TLS | `COOKIE_SECURE=false` locally | No HSTS emitted; with secure cookies it is (`max-age=31536000; includeSubDomains`) |
| S14 | Swagger gating | `ENABLE_API_DOCS=false` instance on :8001 | `/docs` → 404, `/openapi.json` → 404, `/api/health` → 200 |
| S15 | Account enumeration | Wrong password vs unknown email | Identical `401 Invalid email or password` |
| S16 | Credential leakage | Repository search for the removed development password | 0 matches in `README.md`, `docs/stage2/*.md`, `frontend/app/login/page.tsx` |
| S17 | Audit trail | `GET /api/audit` after the run | Entries for `login.success`, `patient.created`, `lab.created`, `workflow.created/executed/cancelled` with actor, IP and timestamp |

S9 note: the first throttle probe used a password that failed schema validation and returned `422`
nine times. That was a defect in the probe, not the control; the rerun with a valid-shaped password
produced the expected lockout. Recorded here because it is exactly the kind of result that must not be
quietly dropped.

Cookie values were deliberately not recorded. The probes cannot be reproduced as an attack: they run
against the local synthetic instance.

---

## 6. Responsive and UI verification

### 6.1 Automated

* The Pixel 7 Playwright project runs every functional test at 412×915 with touch input — all pass.
* `responsive.spec.ts` asserts `document.documentElement.scrollWidth <= clientWidth` on the key pages,
  so no page scrolls horizontally on a phone.
* The layout uses a responsive grid plus a collapsible navigation rail; charts are custom SVG
  (`components/Chart.tsx`) with a viewBox, so they scale instead of overflowing.

### 6.2 Page inventory audit (1440×900)

22 of the 24 routes were audited programmatically for a non-empty `h1`, body text length, tables, SVG
charts, forms and buttons. Sample of the recorded output:

| Route | H1 | Chars | Tables | SVG | Forms | Buttons |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `/import` | Data import | 2066 | 0 | 35 | 0 | 6 |
| `/patients/new` | Register patient | 1501 | 0 | 29 | 1 | 7 |
| `/patients/1/labs/new` | Add laboratory result | 1302 | 0 | 31 | 1 | 7 |

Every audited route returned a non-empty `h1`; the two routes not covered by the script (the 404 page
and the signed-out redirect target) were checked manually and in the e2e suite.

### 6.3 Screenshot evidence

23 screenshots in `docs/stage2/screenshots/` were captured from the local **production** build at
1440×900 (and phone width for the responsive set) against the seeded synthetic data: sign-in, dashboard,
patients directory, patient profile with trend chart, laboratory history, add/import forms, trends,
explanation, workflow list and detail with all eight stages, review queue and workspace, readiness,
datasets, audit log, role-limited navigation for viewer/analyst, dark theme and mobile layouts. These
are the images embedded in the presentation, so the deck shows the real application rather than mock-ups.

---

## 7. Expected versus actual

| # | Expectation | Actual | Verdict |
| ---: | --- | --- | --- |
| E1 | Backend suite passes with no failures | 45 passed, exit 0 | Met |
| E2 | Playwright passes on desktop and mobile | 22 passed (11 + 11) | Met |
| E3 | API contract matches `API_REFERENCE.md` | 43/43 checks match documented codes | Met |
| E4 | Unauthenticated access is refused | `401` on every protected read | Met |
| E5 | Writes require a CSRF token | `403` without, success with | Met |
| E6 | Role boundaries are enforced server-side | 4 distinct `403` cases | Met |
| E7 | Repeated failures are throttled | `429` after 8 with `Retry-After` | Met |
| E8 | No usable credential material in the database | Argon2id hashes, hashed session tokens | Met |
| E9 | Swagger can be disabled in production | 404 on `/docs` with the flag off | Met |
| E10 | Readiness states that no model is approved | `blocked`, `prediction_available: false`, 4 blockers | Met |
| E11 | No horizontal overflow on a phone | Overflow assertion passes on all key pages | Met |
| E12 | Workflow exposes eight stages in fixed order | Asserted in pytest and in the UI | Met |
| E13 | Review decision requires a comment when approving | `422` without comment | Met |
| E14 | Live Render deployment behaves the same | Not tested in this run (deployment unchanged, free tier sleeps) | **Deferred** — recorded in the readiness checklist |

### 7.1 Failures encountered during this work, and their resolution

| Failure | Cause | Resolution |
| --- | --- | --- |
| API script 33/43 on its first run after a correction | An earlier fixture patient `PT-APICHECK` was still in the local database; `POST /api/patients` correctly returned `409`, so later steps received `workflow_id = None` and produced a cascade of `422` | Removed the fixture rows from the local SQLite database and made the script delete its fixture before and after each run. Final run 43/43 |
| Playwright 22 failed, all `ERR_CONNECTION_REFUSED` at `127.0.0.1:3000` | The suite targets port 3000; only the screenshot server on 3100 was running at that moment | Started the production build on 3000 and reran: 22 passed |
| First throttle probe returned `422 ×9` | Probe password failed schema validation before authentication | Re-ran with a valid-shaped password: `401 ×8` then `429`, as designed |
| Workflow execution check `422` in an earlier script revision | Workflow was created without explicit execution, then `run` was called on a `None` id | Script now creates with `run_now: false` and executes explicitly, which also tests the state machine properly |

No product defect was found that required a code change during Phase 3; the failures were in the test
harnesses and the local fixture data.

---

## 8. Reproduction

```bash
# backend (from backend/)
../.venv/bin/python -m pytest -q -p no:warnings

# API functional checks (API running on :8000)
../.venv/bin/python /tmp/api_check.py        # local script; delete/recreate as needed

# frontend production build and e2e
cd frontend && npm run build && (npx next start -p 3000 &)
PLAYWRIGHT_BROWSERS_PATH=~/.cache/ms-playwright npx playwright test
```

Supporting checks:

```bash
cd backend && ../.venv/bin/pip check                 # No broken requirements found.
cd backend && ../.venv/bin/pip-audit -r requirements.txt   # No known vulnerabilities found.
cd frontend && npm run typecheck                     # clean
cd frontend && npm run lint                          # 0 errors, 6 warnings (no-floating-promises style)
cd frontend && npm run build                         # exit 0
```

`npm audit` and `pip-audit` were run manually; there is no CI workflow enforcing them on push (see
known limitations).

---

## 9. Known limitations of this test evidence

1. **The live Render deployment was not exercised in this run.** The deployed URLs were confirmed to
   answer `200` earlier in the project, and the local production build is byte-identical in
   configuration apart from `COOKIE_SECURE` and origins, but network, cold-start and TLS behaviour live
   only in the deployment. Listing this as deferred is more accurate than claiming parity.
2. **Free-tier cold start** makes the first request after ~15 minutes of idle take 30–60 seconds. The
   e2e suite covers the UI's error/retry path; it does not measure the platform's wake time.
3. **No load, concurrency or soak testing.** The workflow engine is synchronous and single-process; a
   concurrent-execution test is future work.
4. **No cross-browser matrix.** Playwright runs Chromium only (headless). Firefox and WebKit are not
   installed in this environment.
5. **No automated accessibility audit** (axe/Lighthouse). Contrast and semantics were reviewed by
   inspection, not measured.
6. **Audit evidence is developer-run.** There is no signed CI artefact, so the counts above are
   reproducible locally but not attested by an external runner.
7. **Dataset and model paths are intentionally untested end-to-end** because no credentialed dataset
   has been downloaded and no model is approved. Exercising them would mean fabricating clinical
   results, which this project does not do.
8. **Postgres-specific behaviour is verified only through the deployment**, not in this run: the local
   suite uses SQLite. Alembic's migration is dialect-neutral and `render_as_batch` is enabled, but a
   Postgres integration suite does not exist yet.
9. **No penetration test.** §5 is a set of targeted functional probes, not a security assessment.

---

## 10. Conclusion

The POC passes its own test suite at every layer that can be exercised with synthetic data: 45 backend
tests, 22 end-to-end browser tests across desktop and phone, and 43 API functional checks including the
negative and role-restricted cases. The security controls behave as documented: Argon2id storage,
hashed server-side sessions, session-bound CSRF tokens, server-enforced RBAC, lockout after eight failures,
headers on both tiers and a switchable API schema.

What is deliberately absent is any claim about clinical accuracy. There is no approved model, no
credentialed dataset, no external AI provider, and the readiness endpoint says so in the product itself.
The remaining unverified surfaces — live deployment behaviour, load, cross-browser, accessibility and
Postgres integration — are listed above and carried into the submission-readiness checklist.
