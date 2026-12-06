# PREDICTMED - Fallback Demonstration Procedure

**Use when the live Render deployment cannot be shown during the Stage 2 evaluation.**

The demonstration is never allowed to become the risk. There are four tiers, each still honest about what
the audience is seeing. Move down one tier at a time, and say which tier you are on - a declared fallback
is professionalism, a silent one is a credibility problem.

---

## 0. Ten-second triage

| What you see | Cause | Tier |
| --- | --- | --- |
| Page loads after 30-60 s of spinner | Free instance was asleep | Wait, then continue at **Tier A** |
| Page loads but data calls fail | API instance asleep or restarting | Wait for `/api/health`, then **Tier A** |
| `502`, `503` or Render's "service unavailable" page for more than 90 s | Build or instance failure | **Tier B** |
| No network at the venue | - | **Tier C** |
| No network and no laptop allowed | - | **Tier D** |

Never debug a deployment in front of the panel. Two minutes of diagnosis is the maximum; after that,
switch tier and keep the narrative moving.

---

## Tier A - Live, with a warm-up (default)

Nothing is broken; the instance was only asleep.

1. Open https://predictmed-api.onrender.com/api/health and wait for `{"status": "ok"}`.
2. Open https://predictmed-web.onrender.com/login and sign in.
3. Continue `LIVE_DEMO_GUIDE.md` from **0:40** (each step names the module slide on screen behind it).

Say: "That pause is the free tier waking up - the production configuration is what you are looking at."
Do not apologise twice and do not comment on cost beyond that sentence.

---

## Tier B - Local full stack on the presenting laptop

Use when Render is down, erroring, or the venue network blocks it but the laptop has Node and Python.

### B1. Prerequisites on the demo laptop (check at least one day before)

* Python 3.13 with the backend requirements installed.
* Node.js 20 or newer with `frontend/node_modules` already installed (`npm ci` done).
* The frontend production build already produced (`npm run build`) - do not build during the session.

### B2. Start the backend (terminal 1)

```bash
cd backend
export ENVIRONMENT=development
export DATABASE_URL="sqlite:///./predictmed.db"
export CORS_ORIGINS='["http://localhost:3000","http://127.0.0.1:3000"]'
../.venv/bin/uvicorn app.main:app --port 8000
```

The database file `backend/predictmed.db` already contains the 12 seeded synthetic patients. If it is
missing, create it before the session - never during:

```bash
cd backend
../.venv/bin/alembic upgrade head
../.venv/bin/python -m app.seed
```

### B3. Start the frontend (terminal 2)

```bash
cd frontend
export API_ORIGIN="http://127.0.0.1:8000"
npx next start -p 3000
```

Open http://127.0.0.1:3000/login and sign in with the local seeded accounts (`admin@`, `reviewer@`,
`analyst@`, `viewer@predictmed.health`). The local seed password is the development default defined in
`backend/app/seed.py` (or `SEED_DEMO_PASSWORD` if set); it is a development-only value, and a seeded
production database generates a random one instead.

### B4. What changes in the story

* Say plainly: "Render is unreachable from this room, so this is the same build running locally against the
  seeded synthetic database."
* Everything else in `LIVE_DEMO_GUIDE.md` applies unchanged - same routes, same roles, same eight stages,
  same 7:15 route, same 7:25 - 14:40 window inside the slot.
* Cookies are not `Secure` locally, so do not demonstrate the cookie attributes as "production"; the
  verified production header captures are in `POC_TESTING_REPORT.md` §5 and `SECURITY_ARCHITECTURE.md`.

---

## Tier C - No network, laptop available (offline evidence pack)

Use when neither Render nor a local server can be shown.

### C1. What to open

1. **The deck itself.** The live route normally runs over slides 10-16 (7:25 - 14:40 in the slot); with no
   deployment, walk the **screenshots** on slides 17-18 instead, which are the captured product. Appendix
   slide 26 is the demo route and slide 27 the evidence map.
2. **`docs/stage2/screenshots/`** - 23 PNG captures from the production build, in this order (all captured at desktop width unless named mobile):

| Screenshot | Shows |
| --- | --- |
| `01-login-light.png`, `02-login-dark.png` | Sign-in, evaluation notice, both themes |
| `03-dashboard-light.png`, `04-dashboard-dark.png` | Dashboard, readiness summary, activity |
| `05-patients.png` | Patient list with provenance columns |
| `06-patient-detail.png` | One patient: overview, quality score, recent results |
| `07-patient-labs.png` | Laboratory history, newest first, units preserved |
| `08-trends.png`, `21-trends-dark.png` | eGFR trend with data-quality warnings, light and dark |
| `09-explainability.png` | Measured versus calculated, method and fingerprint |
| `10-readiness.png`, `11-governance.png` | Blocked prediction state; dataset approval states |
| `12-workflows.png`, `13-workflow-detail.png`, `14-workflows-new.png` | Workflow list, eight stages, creation form |
| `15-reviews-queue.png`, `16-review-workspace.png`, `20-review-workspace-dark.png` | Queue and the six-tab review workspace |
| `17-audit.png`, `19-health.png` | Audit trail; health endpoint |
| `18-settings.png` | Theme and profile settings |
| `22-mobile-dashboard.png`, `23-mobile-review.png` | Phone viewport, 780 px wide captures |

3. **The repository**, if the laptop has it: `backend/app/engine.py` for the eight stages,
   `backend/app/analytics.py` for the trend and explanation logic, `docs/stage2/*.md` for the documents.

### C2. How to present it

* Walk the screenshots in the order above; each one has the same caption in the deck's speaker notes.
* Say: "The deployment is not reachable from here, so this is the captured output of the same build. The
  commands and their outputs are in the testing report."
* Do not describe a screenshot as a live system. Say "captured from the running build" - which is true.

---

## Tier D - No laptop, no network (spoken-only)

The panel still gets the technical content, in this order, in about four minutes:

1. **The loop** - capture, analyse, explain, orchestrate, review, audit - and the human decision at the end.
2. **The refusal** - no approved model, no credentialed dataset, so no accuracy claim, and the API reports
   the blocked state with four named blockers.
3. **The numbers** - 45 backend tests, 22 end-to-end tests, 43 API checks, 10 tables, 8 stages, 4 roles.
4. **The evidence** - name the documents: `POC_TESTING_REPORT.md`, `SECURITY_ARCHITECTURE.md`,
   `API_REFERENCE.md`, `LIMITATIONS_AND_FUTURE_SCOPE.md`, and the architecture set.

Then hand over to questions. Offer to share the repository and the deck after the session.

---

## What never changes, whatever the tier

* The data is synthetic - say it once per demonstration.
* No clinical accuracy figure is quoted, because none exists.
* No dataset agreement, clinician review or pilot is claimed.
* The demo is not retried more than twice before switching tier.

## Recovery after the session

1. Note which tier was used and at what time, in the team log.
2. If Render failed, check the service logs and the last deploy before the next session - and report the
   failure rather than letting it disappear.
3. If the local stack was used, stop both servers and leave `backend/predictmed.db` unchanged.
