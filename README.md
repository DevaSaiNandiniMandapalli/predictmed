# PREDICTMED

**Agentic AI for Early Detection of Chronic Kidney Disease (CKD) Deterioration**
Team DARKSEC · Virtusa Jatayu Season 6

**Live demo: https://predictmed-web.onrender.com/login**

PREDICTMED manages patient laboratory records, analyses longitudinal eGFR and creatinine
trends, flags data-quality problems, produces transparent source-linked explanations, and
runs an eight-stage deterministic evidence workflow that ends in an authorized human
clinical review. It does **not** diagnose patients, stage CKD or recommend treatment.

> Clinical status: **not clinically validated.** All data in this repository is synthetic.
> No prediction model is approved for inference, so model explainability and prediction
> outputs are intentionally unavailable (see "Model readiness" below).

---

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Backend | Python 3.13, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic |
| Database | SQLite by default (`DATABASE_URL` overrides, PostgreSQL driver installed) |
| Security | Argon2id hashing, server-side sessions, CSRF double-submit, RBAC, audit log |
| Tests | Pytest (backend), Playwright (frontend e2e) |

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

### Demo accounts

Shared password: `PredictMed#2026`

| Email | Role |
| --- | --- |
| admin@predictmed.health | admin (full access, audit logs) |
| reviewer@predictmed.health | reviewer (clinical review decisions) |
| analyst@predictmed.health | analyst (patients, labs, workflows) |
| viewer@predictmed.health | viewer (read-only) |

---

## Live deployment

| Service | URL |
| --- | --- |
| **Sign-in page** | **https://predictmed-web.onrender.com/login** |
| App | https://predictmed-web.onrender.com |
| API | https://predictmed-api.onrender.com |
| Health | https://predictmed-api.onrender.com/api/health |

Both are Render free-tier web services in `ohio`, built from this repository
(`rootDir`: `backend` and `frontend`), with a Render Postgres 16 instance behind
the API. `DATABASE_URL`, `COOKIE_SECURE=true` and `ENVIRONMENT=production` are
set on the API service; the frontend only needs `API_ORIGIN`, and its Next.js
`/api` rewrite keeps cookies and CSRF first-party.

Free-tier caveats: services sleep after ~15 minutes idle, so the first request
after a pause takes 30-60 seconds; the free Postgres instance expires 30 days
after creation. Redeploys run `alembic upgrade head` and the idempotent seed on
startup, so the demo data survives restarts but not a database expiry.

## Checks

```bash
cd backend  && ../.venv/bin/python -m pytest -q     # 39 tests
cd frontend && npm run typecheck && npm run lint
cd frontend && npm run build
cd frontend && E2E_BASE_URL=http://127.0.0.1:3000 npx playwright test   # 22 tests
```

---

## Modules and status

| Module | Scope | Status |
| --- | --- | --- |
| 01 | Patient data management (patients, lab records, CSV import, provenance) | IMPLEMENTED AND TESTED |
| 01A | Security hardening (Argon2id, sessions, CSRF, RBAC, audit logging) | IMPLEMENTED AND TESTED |
| 02 | CKD trend analysis (eGFR/creatinine, unit-safe, data quality) | IMPLEMENTED AND TESTED |
| 03 | AI prediction readiness (registry, feature schema, blockers) | IMPLEMENTED (honest BLOCKED state) |
| 03A | Dataset research and governance | IMPLEMENTED (research register, no approved dataset) |
| 04 | Explainability foundation (deterministic, source-linked) | IMPLEMENTED AND TESTED; model attribution BLOCKED |
| 05 | Agentic workflow orchestration (8 deterministic stages) | IMPLEMENTED AND TESTED |
| 06 | Clinical review dashboard and workspace (6 tabs, decisions) | IMPLEMENTED AND TESTED |
| 07 | Integration, deployment, POC validation | PARTIAL — local/dev deployment verified; no production deployment |

### Deliberately not implemented

* No LLM or external AI provider is called. Evidence summaries are deterministic.
* No model inference, training, or SHAP/feature attribution — there is no approved model
  and no approved labelled CKD-deterioration dataset, so the UI states this plainly.
* No clinical thresholds, CKD stages, diagnoses or treatment suggestions are generated.

---

## Architecture notes

* `backend/app/analytics.py` — Module 02 trends and Module 04 explanations; single
  calculation source reused by API, workflows and review workspace.
* `backend/app/engine.py` — Module 05 state machine: eight stages, status guards, audit
  completion. Synchronous inside the request; no background worker.
* `backend/app/routers/` — auth, patients (+nested labs/trends/explanation/workflows),
  labs, workflows, reviews, system (dashboard, readiness, audit, health).
* `frontend/lib/theme.tsx` — light / dark / system themes with a pre-paint inline script
  (no flash) persisted in `localStorage`.
* `frontend/components/ui.tsx` — design-system primitives used by every page.

## Known limitations

* SQLite is the default database; PostgreSQL is supported through `DATABASE_URL` but the
  demo runs on SQLite.
* Workflow execution is synchronous, so a run blocks its request for the analysis duration.
* No production hardening review (TLS termination, cookie `Secure`, secret manager) has
  been performed for a deployed environment; `cookie_secure` is off for local HTTP.
