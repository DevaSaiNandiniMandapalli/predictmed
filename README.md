# PREDICTMED

**Agentic AI for Early Detection of Chronic Kidney Disease (CKD) Deterioration**
Team DARKSEC · Virtusa Jatayu Season 6 · Stage 2 (POC)

**Live demo: https://predictmed-web.onrender.com/login**

PREDICTMED manages patient laboratory records, analyses longitudinal eGFR and creatinine
trends, flags data-quality problems, produces transparent source-linked explanations, and
runs an eight-stage deterministic evidence workflow that ends in an authorized human
clinical review. It does **not** diagnose patients, stage CKD or recommend treatment.

> Clinical status: **not clinically validated.** All demo data is synthetic.
> No prediction model is approved for inference, so model explainability and prediction
> outputs are intentionally unavailable (see "Modules and status").

---

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Backend | Python 3.13, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic |
| Database | PostgreSQL 16 in the deployment; SQLite for local development (`DATABASE_URL` overrides) |
| Security | Argon2id hashing, server-side sessions, session-bound CSRF tokens, RBAC, audit log, login throttling, security headers |
| Tests | Pytest (backend), Playwright (frontend end-to-end) |

---

## Architecture documentation

The Stage 2 architecture set lives in [`docs/stage2/`](docs/stage2/):

| Document | File |
| --- | --- |
| Architecture Document (full) | [`PREDICTMED_ARCHITECTURE_DOCUMENT.md`](docs/stage2/PREDICTMED_ARCHITECTURE_DOCUMENT.md) |
| System architecture diagram | [`SYSTEM_ARCHITECTURE_DIAGRAM.md`](docs/stage2/SYSTEM_ARCHITECTURE_DIAGRAM.md) |
| Database ER diagram | [`DATABASE_ER_DIAGRAM.md`](docs/stage2/DATABASE_ER_DIAGRAM.md) |
| Agentic workflow diagram | [`AGENTIC_WORKFLOW_DIAGRAM.md`](docs/stage2/AGENTIC_WORKFLOW_DIAGRAM.md) |
| Readiness audit (2026-11-29) | [`AUDIT-REPORT.md`](AUDIT-REPORT.md) |

---

## Run it locally

Prerequisites: Python 3.12+, Node.js 20+.

### Backend (port 8000)

```bash
cd backend
python -m venv ../.venv          # once
../.venv/bin/pip install -r requirements.txt
../.venv/bin/alembic upgrade head
../.venv/bin/python -m app.seed  # synthetic dataset + demo accounts
../.venv/bin/uvicorn app.main:app --port 8000
```

### Frontend (port 3000)

```bash
cd frontend
npm install
npm run dev                      # http://localhost:3000
```

The frontend proxies `/api/*` to the backend through a Next.js rewrite, so cookies and
CSRF tokens stay first-party. Production: `npm run build && npm start`.

### Accounts

The seed creates four role accounts plus one restricted evaluator account:

| Account | Role | Capabilities |
| --- | --- | --- |
| `admin@predictmed.health` | admin | everything, audit log, user administration |
| `reviewer@predictmed.health` | reviewer | clinical review decisions |
| `analyst@predictmed.health` | analyst | patients, laboratory records, workflow runs |
| `viewer@predictmed.health` | viewer | read-only |
| `demo@predictmed.health` | analyst | evaluator account: data entry and workflow runs, no user administration, no audit log, no clinical decisions |

**Passwords are not published in this repository.** The seed takes them from
`SEED_DEMO_PASSWORD`. Without it, local development seeds a development-only default
(see `backend/app/seed.py`) and a database seeded with `ENVIRONMENT=production` gets a
random password printed once to the deployment log. Demo credentials for reviewers are
issued privately by the team.

### Account administration

Passwords never go through shell arguments:

```bash
cd backend
DATABASE_URL=... ../.venv/bin/python -m app.manage list-users
DATABASE_URL=... ../.venv/bin/python -m app.manage set-password --email admin@predictmed.health --generate
DATABASE_URL=... ../.venv/bin/python -m app.manage create-user --email name@example.org --name "Full Name" --role analyst
```

Hosts without a shell (the Render free tier) rotate a password by setting
`ROTATE_PASSWORD_EMAIL` and `ROTATE_PASSWORD_VALUE` on the API service and redeploying;
the value is applied once at startup and both variables must then be removed.

---

## Live deployment

| Service | URL |
| --- | --- |
| **Sign-in page** | **https://predictmed-web.onrender.com/login** |
| App | https://predictmed-web.onrender.com |
| API | https://predictmed-api.onrender.com |
| Health | https://predictmed-api.onrender.com/api/health |

Both are Render free-tier web services in `ohio` built from this repository
(`rootDir`: `backend` and `frontend`) against a Render **PostgreSQL 16** instance; the API
runs `alembic upgrade head` and the idempotent seed before `uvicorn` starts.

### Environment variables (API service)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Render PostgreSQL internal connection string (the app forces the psycopg 3 driver) |
| `ENVIRONMENT=production` | disables the SQLite-only startup path and enables the password-rotation hook |
| `COOKIE_SECURE=true` | marks session/CSRF cookies `Secure` and enables HSTS |
| `CORS_ORIGINS=["https://predictmed-web.onrender.com"]` | only the deployed frontend may call the API directly |
| `ENABLE_API_DOCS` | **never served in production**: `environment=production` disables `/docs` and `/openapi.json` whatever this value is; it only matters outside production |
| `SEED_DEMO_PASSWORD` | optional fixed seed password; omit it to get a random one printed to the deploy log |

The frontend service needs `API_ORIGIN=https://predictmed-api.onrender.com`; its Next.js
`/api` rewrite keeps cookies and CSRF first-party.

### Rotating the exposed administrator password

A development password was published in earlier versions of this repository and on the
sign-in page. It is still the **local development fallback** in `backend/app/seed.py` (used only
when `ENVIRONMENT` is not `production`) and appears in the committed Playwright specs; production
never uses it, because the production seed generates a random password. Any deployment that ran
the old seed may still accept it, so rotate the administrator account:

1. In the Render dashboard open `predictmed-api` → *Environment* and set
   `ROTATE_PASSWORD_EMAIL=admin@predictmed.health`
   and `ROTATE_PASSWORD_VALUE=<new password, at least 12 characters>`.
   Use a password manager to generate it; never commit it.
2. Save and redeploy. On startup `app.main` calls `apply_env_rotation()`, which rehashes the
   password with Argon2id and deletes every existing session for that account.
3. Sign in with the new password, then **delete both `ROTATE_PASSWORD_*` variables** and
   redeploy again so the password does not live in the service configuration.
4. Confirm the old password now fails with `401` and the new one succeeds.

The same can be done from a shell inside the environment (`python -m app.manage
set-password --email admin@predictmed.health`); `python -m app.manage list-users` shows the
accounts, and `create-user --email … --name … --role …` adds one.

Evaluator access uses the restricted `demo@predictmed.health` account (role `analyst`): it can
view synthetic patients, enter data and run workflows, but cannot administer users, read the
audit log or record clinical decisions. Set `SEED_DEMO_PASSWORD` to a value you hand out per
review session instead of leaving the password in this document.

**Current state of the live deployment:** the password rotation above has **not** been applied
to https://predictmed-api.onrender.com — the variables are not set there yet, so this is a
required manual step before evaluators are invited.


### Security posture in the deployment

* Session cookie `HttpOnly`, `SameSite=Lax`, `Secure`; the CSRF cookie is readable only by the page.
* Failed sign-ins are throttled per (IP, email): 8 failures, then `429` with `Retry-After`
  for 5 minutes. A successful sign-in clears the counter.
* `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`, `Cross-Origin-Opener-Policy` are sent by both the Next.js frontend and the
  FastAPI API; HSTS is added when the deployment is HTTPS (`COOKIE_SECURE=true` on the API,
  `NODE_ENV=production` on the frontend).
* Swagger and `/openapi.json` are **never served in production** (`environment=production`), and
  are on by default in development.
* Every privileged action writes an audit record; RBAC is enforced in the backend, not the UI.

### Free-tier caveats and database expiry

* Services sleep after ~15 minutes idle; the first request after a pause takes 30-60 s and
  the UI shows a "still starting up" state while the client retries.
* **The Render PostgreSQL instance expires on 29 December 2026.** Before that date either
  upgrade the instance to a paid plan (Render dashboard, the database, *Settings*, change
  plan) or migrate the data to a new instance:
  1. create the replacement database and note its internal connection string;
  2. `pg_dump "$OLD_EXTERNAL_URL" --no-owner --format=custom -f predictmed.dump`;
  3. `pg_restore --no-owner --no-acl -d "$NEW_EXTERNAL_URL" predictmed.dump`;
  4. update `DATABASE_URL` on the API service and redeploy; the startup migration is a no-op
     against an already-current schema.
  Never delete or recreate the production database to satisfy a date: the platform removes
  expired instances, and a dump/restore is the safe path.

---

## Application routes

| Page | Path | Notes |
| --- | --- | --- |
| Dashboard | `/` | live aggregates, workflow pipeline, evidence quality, readiness |
| Patients | `/patients`, `/patients/new`, `/patients/[id]` | search, filters, sort, pagination, archive/reactivate |
| Laboratory records | `/labs` | unit filter, date range, search, pagination |
| Add / import labs | `/patients/[id]/labs/new`, `/import` | CSV dry-run then import, provenance per row |
| Trend analysis | `/trends` | longitudinal eGFR/creatinine, data-quality signals |
| Explainability | `/explainability` | deterministic, source-linked evidence |
| Model readiness | `/readiness` | registry state, blockers, approved datasets |
| Dataset governance | `/governance` | dataset register and access status |
| Workflows | `/workflows`, `/workflows/new`, `/workflows/[id]`, `/workflows/history` | eight stages, run/cancel/retry |
| Clinical review | `/reviews`, `/reviews/queue`, `/reviews/[workflowId]`, `/reviews/reviewed` | six-tab workspace, approve/return |
| Audit log | `/audit` | admin only |
| System health | `/health` | API, database, AI provider, model registry |
| Settings | `/settings` | account, theme, sign-out |
| Sign in | `/login` | - |

API surface (32 operations across 27 paths): `/api/auth/*`, `/api/patients/*` (with nested
labs, trends, explanation, workflows and CSV import), `/api/labs`, `/api/workflows/*`,
`/api/reviews/*`, `/api/dashboard`, `/api/readiness`, `/api/datasets`, `/api/audit`,
`/api/health`.

---

## Checks

```bash
cd backend  && ../.venv/bin/python -m pytest -q      # 45 tests
cd backend  && ../.venv/bin/pip check && ../.venv/bin/pip-audit -r requirements.txt
cd frontend && npm run typecheck && npm run lint
cd frontend && npm run build
cd frontend && E2E_BASE_URL=http://127.0.0.1:3100 npx playwright test   # 22 tests
```

---

## Modules and status

| Module | Scope | Status |
| --- | --- | --- |
| 01 | Patient data management (patients, lab records, CSV import, provenance) | IMPLEMENTED AND TESTED |
| 01A | Security hardening (Argon2id, sessions, CSRF, RBAC, audit, throttling, headers) | IMPLEMENTED AND TESTED |
| 02 | CKD trend analysis (eGFR/creatinine, unit-safe, data quality) | IMPLEMENTED AND TESTED |
| 03 | AI prediction readiness (registry, feature schema, blockers) | IMPLEMENTED (honest BLOCKED state) |
| 03A | Dataset research and governance | IMPLEMENTED (research register, no approved dataset) |
| 04 | Explainability foundation (deterministic, source-linked) | IMPLEMENTED AND TESTED; model attribution BLOCKED |
| 05 | Agentic workflow orchestration (8 deterministic stages) | IMPLEMENTED AND TESTED |
| 06 | Clinical review dashboard and workspace (6 tabs, decisions) | IMPLEMENTED AND TESTED |
| 07 | Integration, deployment, POC validation | PARTIAL: deployed to Render on PostgreSQL; formal POC testing report pending |

### Deliberately not implemented

* No LLM or external AI provider is called. Evidence summaries are deterministic.
* No model inference, training, or SHAP/feature attribution: there is no approved model and
  no approved labelled CKD-deterioration dataset, so the UI states this plainly.
* No clinical thresholds, CKD stages, diagnoses or treatment suggestions are generated.

---

## Architecture notes

* `backend/app/analytics.py` - Module 02 trends and Module 04 explanations; one calculation
  source reused by the API, the workflow engine and the review workspace.
* `backend/app/engine.py` - Module 05 state machine: eight stages, status guards, audit
  completion. Synchronous inside the request; no background worker.
* `backend/app/security.py` - hashing, sessions, CSRF, RBAC helpers, audit, login throttle.
* `backend/app/manage.py` - account administration and the environment-driven rotation hook.
* `backend/app/routers/` - auth, patients (with nested labs/trends/explanation/workflows),
  labs, workflows, reviews, system (dashboard, readiness, audit, health).
* `frontend/lib/theme.tsx` - light / dark / system themes with a pre-paint inline script
  (no flash) persisted in `localStorage`.
* `frontend/components/ui.tsx` - design-system primitives used by every page.

## Known limitations

* Workflow execution is synchronous, so a run blocks its request for the analysis duration.
* Login throttling is in-process; a multi-instance deployment would need a shared store.
* No automated accessibility audit, load test or third-party penetration test has been run;
  browser coverage is Chromium only.
* The free Render PostgreSQL instance expires on 29 December 2026 (renewal steps above).
