# PREDICTMED — Installation and Execution Guide

| Field | Value |
| --- | --- |
| Product | PREDICTMED — Agentic AI for Early Detection of CKD Deterioration |
| Team | DARKSEC · Virtusa Jatayu Season 6 · Stage 2 |
| Document version | 1.0 |
| Verified on | Linux, Python 3.13.15, Node 24.21.0, SQLite 3 (local) and PostgreSQL 16 (Render) |
| Time to a running local instance | about 10 minutes on a machine with the prerequisites installed |

This guide reproduces exactly the setup that was used to build and test this submission: no hidden
step, no private artefact. Commands assume a Unix-like shell; Windows users should substitute the
equivalent PowerShell paths (`..\\.venv\\Scripts\\python.exe`).

---

## 1. Prerequisites

| Requirement | Version used | Notes |
| --- | --- | --- |
| Python | 3.12 or newer (3.13.15 used) | `python3 --version` |
| Node.js | 20 or newer (24.21.0 used) | `node --version`; includes `npm` |
| Git | any recent | to clone the repository |
| SQLite | bundled with Python | default local database, no server needed |
| PostgreSQL | 16 (production) | optional locally; only needed to rehearse the production shape |
| Disk | ~1 GB | virtualenv, `node_modules`, and the Playwright browser |

Optional, only for the diagram and screenshot tooling:

* A Chromium browser via `npx playwright install chromium` (needed for the e2e suite).

No GPU, no external AI provider, no API keys. The platform makes no outbound call to an LLM or a model
endpoint; `GET /api/health` reports `ai_provider: disabled`.

---

## 2. Get the code

```bash
git clone https://github.com/DevaSaiNandiniMandapalli/predictmed.git
cd predictmed
git switch stage2-submission-preparation      # the branch that holds the Stage 2 work
```

The repository layout:

```
predictmed/
├── backend/            FastAPI service, SQLAlchemy models, Alembic migrations, pytest suite
├── frontend/           Next.js 16 App Router UI, Playwright suite
├── docs/stage2/        Stage 2 documents, diagrams, screenshots, this guide
└── README.md
```

---

## 3. Environment variables

Backend settings come from `backend/app/config.py` (pydantic-settings), read from the environment or
from `backend/.env`. Nothing has a production-only default, so a deployment must set the values it
needs.

| Variable | Default | Purpose |
| --- | --- | --- |
| `ENVIRONMENT` | `development` | `production` disables the SQLite `create_all` shortcut and enables the password-rotation hook |
| `DATABASE_URL` | `sqlite:///./predictmed.db` | SQLAlchemy DSN. `postgresql://…` and `postgres://…` are rewritten to the psycopg 3 driver automatically |
| `SESSION_TTL_HOURS` | `12` | Session and cookie lifetime |
| `COOKIE_SECURE` | `false` | `true` in production: `Secure` cookies plus HSTS |
| `CORS_ORIGINS` | `["http://localhost:3000","http://127.0.0.1:3000"]` | JSON list of origins allowed to call the API directly |
| `MAX_IMPORT_ROWS` | `5000` | Maximum rows accepted by one laboratory import |
| `LOGIN_MAX_FAILURES` | `8` | Failed sign-ins per (IP, email) before lockout |
| `LOGIN_LOCKOUT_SECONDS` | `300` | Lockout window |
| `ENABLE_API_DOCS` | `true` | `false` hides `/docs` and `/openapi.json` |
| `SECURITY_HEADERS` | `true` | Emit the API security headers |
| `SEED_DEMO_PASSWORD` | unset | Password for the seeded accounts; when unset, development uses a development-only default and a `production` seed generates a random password printed once to the deploy log |
| `ROTATE_PASSWORD_EMAIL` / `ROTATE_PASSWORD_VALUE` | unset | One-shot password rotation applied at startup when `ENVIRONMENT=production` |

Frontend:

| Variable | Default | Purpose |
| --- | --- | --- |
| `API_ORIGIN` | `http://127.0.0.1:8000` | Target of the Next.js `/api/*` rewrite. In production `https://predictmed-api.onrender.com` |

A minimal local `backend/.env` is unnecessary: the defaults point at SQLite and the local API port.

---

## 4. Backend

### 4.1 Install

```bash
cd backend
python3 -m venv ../.venv
../.venv/bin/pip install --upgrade pip
../.venv/bin/pip install -r requirements.txt
```

`requirements.txt` pins: fastapi, uvicorn[standard], sqlalchemy 2.0, pydantic + pydantic-settings,
alembic, psycopg[binary] 3, argon2-cffi, python-multipart, email-validator, httpx and pytest.

### 4.2 Database schema

```bash
cd backend
../.venv/bin/alembic upgrade head
```

This applies `alembic/versions/d4ca3444cb70_initial_schema.py`, which creates `users`,
`session_tokens`, `patients`, `lab_records`, `workflows`, `workflow_stages`, `reviews`,
`audit_logs`, `model_registry` and `datasets`, together with their indexes
(`ix_lab_patient_date` and the unique constraints used for de-duplication).

### 4.3 Seed the synthetic dataset

```bash
cd backend
../.venv/bin/python -m app.seed
```

The seed is idempotent: it skips patient/laboratory/workflow data when it already exists and adds any
missing role accounts (for example the restricted evaluator account) without touching existing ones.
It writes 12 synthetic patients with longitudinal eGFR/creatinine records, workflow runs, review
decisions, the model registry entries and the dataset register.

### 4.4 Run

```bash
cd backend
../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

* `GET http://127.0.0.1:8000/api/health` → `{"status":"ok", …}`
* `http://127.0.0.1:8000/docs` → Swagger UI while `ENABLE_API_DOCS` is true

On startup in `development` the app also calls `Base.metadata.create_all` so a fresh SQLite file works
even before `alembic upgrade head`; in `production` that shortcut is skipped — **Alembic owns the
schema there** — and the rotation hook runs instead.

### 4.5 Operator commands

```bash
cd backend
../.venv/bin/python -m app.manage list-users
../.venv/bin/python -m app.manage set-password --email admin@predictmed.health --generate
../.venv/bin/python -m app.manage create-user --email name@example.org --name "Full Name" --role analyst
```

Passwords are read interactively or generated; they are never passed as shell arguments and never echo.

---

## 5. Frontend

### 5.1 Install

```bash
cd frontend
npm install
```

### 5.2 Development server

```bash
cd frontend
npm run dev            # http://localhost:3000
```

`next.config.ts` rewrites `/api/:path*` to `${API_ORIGIN ?? "http://127.0.0.1:8000"}/api/:path*`, so the
browser talks only to `localhost:3000` and the session/CSRF cookies stay first-party.

### 5.3 Production build (what was tested for the screenshots)

```bash
cd frontend
npm run build
API_ORIGIN=http://127.0.0.1:8000 npx next start -p 3100
```

`next build` must complete with zero type errors. The screenshots in `docs/stage2/screenshots/` were
captured from this build at port 3100 against the local API.

### 5.4 Checks

```bash
cd frontend
npm run typecheck      # tsc --noEmit
npm run lint           # eslint .
npm run test:e2e       # Playwright: desktop (1440x900) and Pixel 7 projects
```

The e2e suite expects the API on `127.0.0.1:8000` and a frontend on `http://127.0.0.1:3000` (see
`playwright.config.ts`), so serve the build on that port before running it:

```bash
cd frontend && npm run build && npx next start -p 3000
```

---

## 6. PostgreSQL setup

### 6.1 Local PostgreSQL (optional)

```bash
createdb predictmed
export DATABASE_URL="postgresql://$(whoami)@localhost:5432/predictmed"
cd backend
../.venv/bin/alembic upgrade head
../.venv/bin/python -m app.seed
ENVIRONMENT=production COOKIE_SECURE=false ../.venv/bin/python -m uvicorn app.main:app --port 8000
```

Any `postgresql://` DSN is accepted; the settings validator rewrites it to
`postgresql+psycopg://` so the psycopg 3 driver is used.

### 6.2 Docker, single command

```bash
docker run --rm -e POSTGRES_PASSWORD=CHANGE_ME -e POSTGRES_DB=predictmed -p 5432:5432 postgres:16
export DATABASE_URL="postgresql://postgres:CHANGE_ME@127.0.0.1:5432/predictmed"
```

The repository has no `compose.yaml`; the API is still run with uvicorn as above.

### 6.3 Hosted PostgreSQL (the deployment shape)

The Stage 2 deployment uses Render PostgreSQL 16 in `ohio`. Copy the **internal** connection string into
the API service's `DATABASE_URL`. The database is not publicly reachable, which is why the internal DSN
is the correct one for the service.

> **Operational note:** the provisioned instance expires on **29 December 2026**. It must be renewed
> before that date; the data is not migrated automatically, and the instance must not be deleted and
> recreated while it holds evidence for evaluation.

---

## 7. Deployment configuration (Render)

| Service | Type | Root directory | Notes |
| --- | --- | --- | --- |
| `predictmed-api` | Web service (Python) | `backend` | FastAPI + uvicorn |
| `predictmed-web` | Web service (Node) | `frontend` | Next.js production build |
| `predictmed-db` | PostgreSQL 16 | — | internal DSN consumed by the API |

**API service**

* Build: `pip install -r requirements.txt`
* Start: `alembic upgrade head && python -m app.seed && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
* Environment: `DATABASE_URL`, `ENVIRONMENT=production`, `COOKIE_SECURE=true`,
  `CORS_ORIGINS=["https://predictmed-web.onrender.com"]`, `ENABLE_API_DOCS=false`,
  optionally `SEED_DEMO_PASSWORD`.
* Health check path: `/api/health`.

**Frontend service**

* Build: `npm install && npm run build`
* Start: `npm start`
* Environment: `API_ORIGIN=https://predictmed-api.onrender.com`.

Live URLs: <https://predictmed-web.onrender.com/login> and
<https://predictmed-api.onrender.com/api/health>.

Free-tier behaviour to expect: both services sleep after roughly 15 minutes of inactivity and take
30–60 seconds to wake. The first request after a sleep may fail at the gateway before the instance is
listening; the UI shows a retry path and the e2e suite covers that case
(`e2e/resilience.spec.ts`).

---

## 8. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `sqlalchemy.exc.OperationalError: unable to open database file` | wrong working directory | run uvicorn from `backend/`, or set an absolute `DATABASE_URL` |
| `ModuleNotFoundError: app` | uvicorn started outside `backend/` | `cd backend` first |
| `psycopg.OperationalError: connection refused` | database not reachable / wrong host | check `DATABASE_URL`; on Render use the **internal** DSN |
| `alembic.util.exc.CommandError: Can't locate revision` | database created by an older schema | back up, then `alembic stamp head` only if the schema truly matches; otherwise recreate the database |
| Login returns `401` but the password is right | account was seeded with a different password | `python -m app.manage set-password --email …` |
| Login returns `429` | lockout after 8 failures | wait `Retry-After` seconds (300 by default) or restart the API in development to clear the in-process counter |
| Writes return `403 Invalid or missing CSRF token` | client did not send `X-CSRF-Token` | read the `pm_csrf` cookie (or `csrf_token` from `/api/auth/me`) and send it |
| Browser sends no cookies through the frontend | `API_ORIGIN` wrong, or the API is on a different site | set `API_ORIGIN` so the rewrite is same-origin |
| Cookies rejected on the deployed site | `COOKIE_SECURE=true` while serving over HTTP | serve over HTTPS (Render does) or set `COOKIE_SECURE=false` for plain-HTTP local runs |
| `/docs` returns 404 | `ENABLE_API_DOCS` is false | set it `true` for the environment that needs Swagger |
| Frontend 500 on every `/api` call | API asleep or crashed | open `/api/health`; check the Render logs |
| Playwright: "browserType.launch: Executable doesn't exist" | browsers not installed | `npx playwright install chromium` |
| Playwright: connection refused on 3100 | production build not started | `npm run build && npx next start -p 3100` |
| `next build` fails on type errors | stale `.next` cache after a dependency change | remove `.next/` and rebuild |

---

## 9. Test and validation commands

```bash
# backend
cd backend && ../.venv/bin/python -m pytest -q -p no:warnings

# dependency hygiene
cd backend && ../.venv/bin/pip check
cd backend && ../.venv/bin/pip-audit -r requirements.txt
cd frontend && npm audit

# frontend static checks and e2e
cd frontend && npm run typecheck
cd frontend && npm run lint
cd frontend && npm run build
cd frontend && npm run test:e2e
```

Expected results at the time of submission are recorded in `POC_TESTING_REPORT.md`.

---

## 10. Resetting a local environment

```bash
# SQLite
rm backend/predictmed.db
cd backend && ../.venv/bin/alembic upgrade head && ../.venv/bin/python -m app.seed

# Postgres (destroys data — local or explicitly disposable database only)
dropdb predictmed && createdb predictmed
cd backend && ../.venv/bin/alembic upgrade head && ../.venv/bin/python -m app.seed
```

Never run the second block against the Render instance that holds evaluation evidence; the instance is
managed through the dashboard and its data must be preserved.
