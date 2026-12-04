# PREDICTMED — System Architecture Diagram

Team DARKSEC · Virtusa Jatayu Season 6 · Stage 2 (POC)

All elements below exist in the repository: `frontend/` (Next.js 16 App Router),
`backend/app/` (FastAPI, SQLAlchemy 2, Alembic, psycopg 3) and the Render deployment
described in the README. Nothing is drawn that is not implemented.

---

## 1. System context

```mermaid
flowchart LR
    subgraph People
        AN[Analyst<br/>role: analyst]
        RV[Reviewer<br/>role: reviewer]
        ADM[Administrator<br/>role: admin]
        VW[Viewer<br/>role: viewer]
        EV[Evaluator<br/>role: analyst, restricted demo account]
    end

    PM["PREDICTMED<br/>Next.js frontend + FastAPI backend<br/>+ PostgreSQL"]

    AN -->|patient, laboratory and workflow operations| PM
    RV -->|clinical review decisions| PM
    ADM -->|administration, audit log| PM
    VW -->|read-only access| PM
    EV -->|guided POC walkthrough, synthetic data| PM

    PM -->|audit records, evidence fingerprint| AUD[(Audit trail<br/>audit_logs)]
```

PREDICTMED has **no external AI provider, no model-serving endpoint and no third-party
clinical data feed** at runtime. The only egress is the browser loading the application.
Dataset research (Module 03A) is recorded in `dataset_sources` as governance metadata; no
dataset is downloaded by the application.

---

## 2. Containers and trust boundaries

```mermaid
flowchart TB
    subgraph B1["Trust boundary 1 — user browser (untrusted input)"]
        BR[Browser<br/>React 19 client components]
    end

    subgraph B2["Trust boundary 2 — Next.js frontend service (Render web service predictmed-web)"]
        NX["Next.js 16 App Router<br/>Server Components + client pages<br/>theme provider, API client with retry"]
        RW["/api/* rewrite<br/>same-origin proxy"]
    end

    subgraph B3["Trust boundary 3 — FastAPI application (Render web service predictmed-api)"]
        MW["Middleware<br/>CORS · security headers (CSP, HSTS when secure cookies)"]
        AUTH["/api/auth<br/>login · logout · me · permissions · users"]
        CSRF["Security dependencies<br/>get_current_user · csrf_protect · require_roles"]
        RT["API routers<br/>patients · labs · workflows · reviews · system"]
        BL["Business logic<br/>analytics.py · engine.py · security.py"]
        ORM["SQLAlchemy 2.0 ORM<br/>+ Alembic migrations"]
    end

    subgraph B4["Trust boundary 4 — data (Render PostgreSQL 16)"]
        PG[("PostgreSQL<br/>users · sessions · patients · lab_records<br/>workflows · workflow_stages · reviews<br/>audit_logs · model_registry · dataset_sources")]
    end

    BR -->|HTTPS| NX
    NX --> RW
    RW -->|HTTPS /api/*| MW
    MW --> AUTH
    MW --> CSRF
    CSRF --> RT
    RT --> BL
    BL --> ORM
    ORM -->|psycopg 3 over the service's internal connection string| PG
```

**Boundary rules enforced in code**

| Boundary | Control |
| --- | --- |
| Browser → Next.js | CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS in production (`frontend/next.config.ts`) |
| Browser → API | Session cookie `pm_session` (HttpOnly, SameSite=Lax, Secure in production) and `pm_csrf` + `X-CSRF-Token` for every state-changing call |
| API → database | Credentials only from `DATABASE_URL`; the app forces the psycopg 3 driver; no SQL string concatenation — SQLAlchemy expressions only |
| API → browser | Strict `default-src 'none'` CSP on JSON responses; Pydantic response shapes, no ORM objects leaked |

---

## 3. Frontend architecture

```mermaid
flowchart TB
    subgraph App["frontend/app"]
        L["/login<br/>sign-in form, cold-start notice"]
        G["app/(app)/layout.tsx → AppShell<br/>client guard: redirects to /login without a session"]
        PAGES["Pages<br/>/ · /patients · /patients/[id]<br/>/labs · /import · /trends · /explainability<br/>/readiness · /governance · /workflows(+new/detail/history)<br/>/reviews · /reviews/queue · /reviews/[workflowId]<br/>/reviews/reviewed · /audit · /health · /settings"]
    end

    subgraph Lib["frontend/lib"]
        API["api.ts<br/>fetch wrapper: CSRF header, JSON errors, retry on 502/503/504 and cold start"]
        AUTHX["auth.tsx<br/>session context, permissions"]
        THEME["theme.tsx<br/>light · dark · system, pre-paint script"]
        HOOKS["hooks.ts · format.ts · types.ts"]
    end

    subgraph UI["frontend/components"]
        SHELL["AppShell · ThemeToggle · Toast"]
        DS["ui.tsx design system (buttons, cards, tabs, tables, badges)"]
        CHARTS["Chart · TrendView · DataQuality · ExplanationView · StageTimeline · PatientSelect · Modal"]
    end

    G --> PAGES
    PAGES --> DS
    PAGES --> CHARTS
    PAGES --> API
    L --> API
    API --> AUTHX
    SHELL --> THEME
```

* Every page renders both themes through CSS variables (`var(--surface)`, `var(--ink)`, …)
  and Tailwind 4 utilities; the layout is responsive from 360 px to desktop width.
* The API client retries idempotent reads and the sign-in call a bounded number of times
  when a free-tier instance is waking, and surfaces a human-readable message otherwise.
* The frontend never decides authorisation: it hides controls it knows will fail, but the
  API rejects the same call with `403` regardless.

---

## 4. Backend architecture

```mermaid
flowchart LR
    subgraph Routers["app/routers"]
        RA["auth.py<br/>login · logout · me · permissions · users"]
        RP["patients.py<br/>list · create · detail · patch<br/>nested labs · trends · explanation · workflows · CSV import"]
        RL["labs.py<br/>cross-patient laboratory search"]
        RWK["workflows.py<br/>list · create · detail · run · cancel"]
        RRV["reviews.py<br/>queue · stats · workspace · decision"]
        RS["system.py<br/>dashboard · readiness · datasets · audit · health"]
    end

    subgraph Core["app"]
        SEC["security.py<br/>Argon2id · sessions · CSRF · RBAC · audit · LoginThrottle"]
        ANA["analytics.py<br/>compute_trends · build_explanation · evidence_fingerprint"]
        ENG["engine.py<br/>8-stage workflow state machine"]
        MOD["models.py<br/>SQLAlchemy models"]
        SCH["schemas.py<br/>Pydantic request/response models"]
        CFG["config.py<br/>Settings (env-driven)"]
        MNG["manage.py<br/>account CLI · startup password rotation"]
        DB["db.py<br/>engine · SessionLocal · get_db"]
    end

    RA --> SEC
    RP --> SEC
    RP --> ANA
    RWK --> SEC
    RWK --> ENG
    RRV --> SEC
    RRV --> ANA
    ENG --> ANA
    Routers --> SCH
    Routers --> DB
    Core --> MOD
    DB --> MOD
```

Request pipeline for any authenticated endpoint:

```
request → CORS → security-headers middleware → router dependency chain
        (get_session → get_current_user → role helper → csrf_protect for writes)
        → handler → analytics/engine → SQLAlchemy session → PostgreSQL → response
```

---

## 5. Deployment architecture

```mermaid
flowchart TB
    subgraph Internet
        USER[Reviewer / evaluator browser]
    end

    subgraph Render["Render (region: ohio)"]
        subgraph WEBSVC["predictmed-web · free web service · rootDir frontend"]
            NEXT["next build + next start<br/>API_ORIGIN → API service<br/>security headers configured in next.config.ts"]
        end
        subgraph APISVC["predictmed-api · free web service · rootDir backend"]
            CMD["start: python -m alembic upgrade head<br/>and python -m app.seed<br/>then uvicorn app.main:app --host 0.0.0.0 --port $PORT"]
            UV["uvicorn (1 instance)<br/>ENVIRONMENT=production · COOKIE_SECURE=true<br/>CORS_ORIGINS=[web origin] · ENABLE_API_DOCS unset"]
        end
        subgraph PGDB["predictmed-db · Render PostgreSQL 16"]
            PG[("predictmed database<br/>expires 2026-12-29")]
        end
    end

    USER -->|HTTPS| NEXT
    NEXT -->|HTTPS /api/* rewrite| UV
    CMD -->|starts| UV
    UV -->|internal connection string| PG
```

Render terminates TLS at its edge for both services; the application itself sets HSTS
whenever `COOKIE_SECURE` is on. The `DATABASE_URL` is used exactly as Render provides it and the
code sets no `sslmode`, so the database hop relies on Render's private networking rather than on
a TLS setting this project configures.

Notes that matter operationally:

* Both services are free tier: an idle service sleeps and the next request pays a
  30–60 second cold start, which the frontend handles with a "starting up" state and retries.
* Migrations and the idempotent seed run on every deploy, before `uvicorn` accepts traffic;
  `Base.metadata.create_all` is deliberately **not** executed when `ENVIRONMENT=production`,
  so Alembic is the only schema owner.
* Secrets (`DATABASE_URL`) are Render environment variables, never in the repository.
* Sessions are stored server-side in PostgreSQL, so a redeploy does not sign users out; the
  free instance restart does drop the in-memory login-throttle counters.

---

## 6. Module-to-component map

| Module | Frontend | Backend |
| --- | --- | --- |
| 01 Patient data management | `/patients*`, `/labs`, `/import` | `routers/patients.py`, `routers/labs.py`, `models.Patient`, `models.LabRecord` |
| 01A Security hardening | session guard in `components/AppShell.tsx`, `lib/auth.tsx` | `security.py`, `routers/auth.py`, middleware in `main.py` |
| 02 CKD trend analysis | `/trends`, `TrendView`, `DataQuality` | `analytics.compute_trends` |
| 03 AI prediction readiness | `/readiness` | `routers/system.py`, `models.ModelRegistryEntry` |
| 03A Dataset governance | `/governance` | `routers/system.py`, `models.DatasetSource` |
| 04 Explainability foundation | `/explainability`, `ExplanationView` | `analytics.build_explanation` |
| 05 Agentic workflow orchestration | `/workflows*`, `StageTimeline` | `engine.py`, `routers/workflows.py` |
| 06 Clinical review dashboard | `/reviews*` six-tab workspace | `routers/reviews.py` |
| 07 Integration and deployment | all pages | `main.py`, Render configuration, `README.md` |
