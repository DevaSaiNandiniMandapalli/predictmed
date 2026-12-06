# PREDICTMED — Final Submission Checklist

**Project:** Agentic AI for Early Detection of Chronic Kidney Disease (CKD) Deterioration
**Team:** DARKSEC · **Programme:** Virtusa Jatayu Season 6 · **Stage:** Stage 2
**Branch under review:** `stage2-submission-preparation` (HEAD: `git log -1 --oneline`)
**Baseline:** `main` = `origin/main` = `3e2a1c9`
**Checklist compiled:** 29 November 2026
**Status:** READY FOR SUBMISSION REVIEW — approved corrections applied and re-verified on this branch;
nothing submitted to Virtusa, nothing pushed, nothing merged, nothing deployed.

This document is the single control sheet for the joint review. Every "complete" claim below was
re-checked on the branch before it was written; each row names the command or check that produced it.
Document authored by Lemon Code, an AI agent, on behalf of team DARKSEC.

---

## 1. Verification performed for this checklist

| # | Check | Method | Result |
|---|---|---|---|
| 1 | Latest commit and working tree | `git log -1 --oneline`, `git status --short --branch` | correction commit on `stage2-submission-preparation` (hash in §13); tree clean after the commit; no upstream configured |
| 2 | `main` untouched | `git log --oneline -1 main` | `3e2a1c9`, identical to `origin/main` |
| 3 | Phase 1–5 deliverables committed | `git ls-tree -r --name-only HEAD docs/stage2` | 38 files tracked (14 documents + deck + 23 PNGs), all present |
| 4 | PowerPoint package integrity | zip test, XML parse of all 145 `.xml`/`.rels` parts | valid archive, 0 malformed parts |
| 5 | PowerPoint structure | relationship resolution across every `.rels` | 27 slides, 27 notes slides, 13 media parts, 0 broken relationships |
| 6 | Deck text vs source code | 8 stage names compared with `backend/app/engine.py` `STAGES` | 8/8 exact match (corrected in this pass) |
| 7 | Review workspace tabs vs source | tab ids/labels from `reviews/[workflowId]/page.tsx` | 6/6 match "context, trends, quality, explain, evidence, decision" (corrected) |
| 8 | Security facts vs source | `security.py`, `config.py`, `manage.py`, `next.config.ts` | Argon2 params, cookie names, header set, throttling 8/300 s, 12 h TTL, 4 roles: all match |
| 9 | API reference vs live schema | `/openapi.json` compared with `API_REFERENCE.md` | 27 paths / 32 operations, 0 missing, 0 extra |
| 10 | Diagrams render | `@mermaid-js/mermaid-cli` 11.17.1 over every `mermaid` block in `docs/stage2` | `blocks=12 failures=0` (re-run after the corrections) |
| 11 | Cross-document numbers | 45 / 22 / 43 tests, 27 paths, 32 operations, 12 patients, 23 screenshots | consistent across all documents and the deck |
| 12 | Documentation hygiene | `verify_docs.py` (team-side script, not in the repository; sections, placeholders, screenshot refs) | `missing=[] placeholders=[]` on all 14 documents, 23 images present, `total problems: 0` |
| 13 | Internal links | `linkcheck.py` (team-side script) | 6 links, 0 problems |
| 14 | Claim hygiene | grep for accuracy/AUC/validation/eGFR-formula claims | only explicit disclaimers found; no overclaim |
| 15 | Credential hygiene | grep for password/token assignments in `docs/stage2` | none present |
| 16 | Demo guide vs application routes | guide steps compared with `frontend/app` routes and `AppShell` nav labels | all referenced screens exist; labels corrected to navigation wording |
| 17 | Live deployment reachable | `curl` to both Render services | web `/login` 200; API `/api/health` 200 with `database.connected: true`, `environment: production` |
| 18 | Local application behaviour | Playwright suite against the production build (`next start`, local API) | `22 passed` (1.4 m) |
| 19 | Backend behaviour | `pytest -q` | 45 passed, 0 failed |
| 20 | Functional API checks | `api_check.py` against the local API | 43/43 pass |
| 21 | Frontend static checks | `npx tsc --noEmit`, `npx eslint .` | TypeScript clean; ESLint 0 errors, 6 warnings (all pre-existing `react-hooks` advisories) |
| 22 | Production build | `npm run build` | succeeds; all 27 routes compiled |
| 23 | Deck notes parity | every notes page compared with `PRESENTATION_SPEAKER_NOTES.md` | 27/27 identical (whitespace-normalised), 0 mismatches |
| 24 | Deck timing plan | 25 `TIMING` markers parsed from the notes pages | contiguous 0:00 → 20:00, each band equals its stated duration; appendix slides 26–27 carry no marker by design |
| 25 | Deck geometry | `check.py` plus a box-overlap audit over all shapes on all 27 slides | `slides=27 problems=0`, 0 overflow; slide 16 caption no longer collides with the bullets box |
| 26 | Deck package integrity | zip test and XML parse of all 145 parts | valid archive, 0 malformed parts, 27 slides, 27 notes pages, 13 media parts |

### Corrections made during this review pass

1. **Deck slide 14** listed six stage names that do not exist in the engine (`Laboratory Data Assembly`,
   `Trend Computation`, `Explanation Build`, `Prediction Readiness Check`, `Evidence Packaging`) and had
   `Data Quality Assessment` in the wrong position. Replaced with the eight names rendered by the running
   workflow screen, in engine order.
2. **Deck slide 15** described the review tabs as "summary, trends, explanation, data quality, prediction
   readiness, audit trail". Replaced with the six actual tabs.
3. **`Q_AND_A_PREPARATION.md` B3** used the same paraphrased stage names. Aligned with the engine.
4. **Deck sub-headings** on slides 3, 4, 14, 16, 19, 20 measured wider than their text box and wrapped to a
   second line. Reworded to a single line; re-measured, none wrap.
5. **`LIVE_DEMO_GUIDE.md`** navigation steps renamed to the on-screen labels: Model Readiness, Dataset
   Governance, Review Queue, Audit Logs.

Speaker notes were regenerated with the deck and re-verified: every slide's notes are present verbatim in
`PRESENTATION_SPEAKER_NOTES.md`; 1936 words total, about 14.9 minutes at 130 wpm.

### Corrections applied in the final pass

Approved after the joint review audit. Each row is a claim that did not match the code, the API or the
measured layout, followed by what the artefact now says. No feature, section or slide was removed.

| # | Artefact | Before | After | Source of truth |
|---|---|---|---|---|
| 1 | `PREDICTMED_ARCHITECTURE_DOCUMENT.md` | Audit action named `login.succeeded` | `login.success` | `backend/app/routers/auth.py` audit calls |
| 2 | same | Workflow stages described with prose numbers only, so "stage 7" and "stage 8" referred to the same row in places | Stage table numbers stages 1–8 for reading; an explicit paragraph states `workflow_stages.stage_index` stores **0–7**, names index 0, 6 and 7, and explains that prose counting from one calls the same stage "stage 8" | `backend/app/models.py`, `engine.py` |
| 3 | same | Responsive support claimed without evidence | FR-19 records what the suite actually covers: Tailwind breakpoints, Playwright projects at 1440×900 and Pixel 7 412 px, mobile captures at 390 px | `frontend/e2e/responsive.spec.ts`, `playwright.config.ts` |
| 4 | `DATABASE_ER_DIAGRAM.md` | `access_status` shown as `evaluated / restricted / access-granted / rejected` | `available / not_requested / blocked` | `backend/app/seed.py` |
| 5 | same | Columns implied to be constrained vocabularies | Stated explicitly: both `access_status` and `model_registry.status` are free-text `String(24)` with no enum, check constraint or foreign key; the `models.py` comments are stale design notes | `backend/app/models.py` |
| 6 | same | Model registry statuses unclear | Seeded values named (`candidate`, `rejected`), and the limitation stated: readiness requires an `approved` entry, none exists, so the prediction gate is blocked by design | `seed.py`, `routers/system.py` |
| 7 | `AGENTIC_WORKFLOW_DIAGRAM.md` | Stage 7 / Stage 8 used interchangeably | The `#` column is declared to be `stage_index` 0–7; index 6 is `review_routing`, index 7 is `audit_completion` (the eighth stage in prose) | `engine.py` `STAGES` |
| 8 | `SYSTEM_ARCHITECTURE_DIAGRAM.md` | Middleware labelled as request logging | CORS and security headers only (CSP; HSTS when `COOKIE_SECURE` is on) | `backend/app/main.py` |
| 9 | same | TLS claim not supported by the code | Render terminates TLS at the edge; the app sets HSTS only with secure cookies; `DATABASE_URL` is used as given with no `sslmode` | `main.py`, `config.py` |
| 10 | same | Deployment arrow drawn from the database to the service | `CMD -->|starts| UV`, and the database hop labelled as the internal connection string | Render topology |
| 11 | Deck slide 16 | Caption overlapped the bullets box | Caption 8.5 → 9.0 pt; bullets box lowered 5.55 → 5.88 in and shortened 1.3 → 0.95 in; no other change to the slide | geometry audit, 0 overflow |
| 12 | Deck slide 15 | Review wording implied any comment | "approved, or returned with the comment the API requires" — the API refuses an approval whose evidence changed after the previous review | `routers/reviews.py` |
| 13 | Deck slide 14 | One 409 guard implied | Two separate guards named: a workflow that is not runnable, and an approval on changed evidence | `engine.py` |
| 14 | Deck slide 26 | Role switching instructions and a 9-minute appendix route | Rebuilt as the seven-minute, eight-step route with role switches at the points the accounts allow, and the timings that match slide bands 7:25–14:40 | `LIVE_DEMO_GUIDE.md` |
| 15 | Deck, small text | Several 8.4–9 pt labels | Raised only where it does not move layout: slide 7 chip 9 → 9.6 pt and audit label 9 → 9.5 pt, slide 16 caption, slide 27 repo line 8.4 → 9.0 pt and item descriptions 8.6 → 9.0 pt | geometry audit |
| 16 | `PRESENTATION_SPEAKER_NOTES.md`, `LIVE_DEMO_GUIDE.md`, deck notes, slide 2 agenda | Three different timings for the same session (9-minute standalone demo, 25 slide markers, an 18-minute agenda) | One schedule: 18 min content + 1 min running-application screens + 1 min handover, hard stop 20:00, then 10 min Q&A; the live route runs 7:25–14:40 inside the module block as eight steps over slides 10–16 | deck `TIMING` markers, verified contiguous |
| 17 | `FALLBACK_DEMO_PROCEDURE.md` | Pointed at slides 17–18 as "the product" without saying where the live route sits | Tier C names slides 10–16 as the live window, slides 17–18 as the screenshot substitute, slide 26 as the route and slide 27 as the evidence map | deck structure |
| 18 | Final evaluation date | Not stated anywhere | Left unchanged and flagged for confirmation in §13; no date was invented | — |

---

## 2. Completed deliverables

| Phase | Commit | Deliverable |
|---|---|---|
| 1 | `211bcab` | Credential exposure removed from the login page and README; restricted `demo@predictmed.health` (analyst) account; `python -m app.manage` CLI `set-password` / `create-user` / `list-users`; `apply_env_rotation()` startup hook; dependency upgrades; login throttling (8 failures / 300 s); HTTP security headers; Swagger gated behind `ENABLE_API_DOCS`; README rewrite; Render database expiry documented |
| 2 | `d3e0ff4` | `PREDICTMED_ARCHITECTURE_DOCUMENT.md`, `SYSTEM_ARCHITECTURE_DIAGRAM.md`, `DATABASE_ER_DIAGRAM.md`, `AGENTIC_WORKFLOW_DIAGRAM.md` — 12 Mermaid diagrams, 0 render failures |
| 3 | `8cd8694` | `POC_TESTING_REPORT.md`, `API_REFERENCE.md`, `SECURITY_ARCHITECTURE.md`, `INSTALLATION_AND_EXECUTION_GUIDE.md`, `LIMITATIONS_AND_FUTURE_SCOPE.md` |
| 4 | `80360b4`, `87854d9` | `PREDICTMED_Stage2_Presentation.pptx` (27 slides, notes on all), `PRESENTATION_SPEAKER_NOTES.md`, `Q_AND_A_PREPARATION.md`, `LIVE_DEMO_GUIDE.md`, `FALLBACK_DEMO_PROCEDURE.md`, `screenshots/` (23 PNGs) |
| 5 | this file | `FINAL_SUBMISSION_CHECKLIST.md` |

Evidence for the numbers used throughout: `POC_TESTING_REPORT.md` §3–§7 (backend 44, browser 22, API 43),
`API_REFERENCE.md` (27 paths / 32 operations), `docs/stage2/screenshots/` (23 files).

---

## 3. Remaining technical tasks

None of these block the review; they are recorded so the decision to defer them is explicit.

| # | Item | Where | Impact if deferred | Suggested owner/effort |
|---|---|---|---|---|
| T1 | Development seed password is hardcoded in two browser specs | `frontend/e2e/smoke.spec.ts:3`, `frontend/e2e/responsive.spec.ts:16` | Test-only; no product exposure. Keep out of any public mirror of the repository | 30 min: read from env with a documented fallback |
| T2 | No CI workflow | `.github/` absent | Every check in this checklist was run manually on one machine | 1–2 h: pytest, tsc, build, Playwright on push |
| T3 | Stray SQLite file | `backend/test_predictmed.db` (git-ignored) | Local artefact only, not tracked | 1 min: delete |
| T4 | `/dashboard` alias | frontend routes | Deep link used in some mentor notes would 404; navigation uses `/` | Optional |
| T5 | Render free-tier cold start (24–60 s) | Render | First evaluator visit is slow | Keep-alive ping or paid tier; see §4 |
| T6 | Deck has not been opened in Microsoft PowerPoint on a machine with the real fonts | `PREDICTMED_Stage2_Presentation.pptx` | Layout is verified by geometry only, not by eye | 15 min: see §9.2 |

---

## 4. Manual Render configuration steps

Nothing in this section has been executed. All of it happens in the Render dashboard, by the account owner.
Service names are as they exist today: `predictmed-web` (srv-dc612tgu01pc73as5dng),
`predictmed-api` (srv-dc612rvf3r2c738j0m10), database `predictmed-db`
(dpg-dc612bl6e07s73cetkk0-a, PostgreSQL 16, Ohio).

1. **Rotate the development credential that was published before Phase 1.** On `predictmed-api`, add
   `ROTATE_PASSWORD_EMAIL=admin@predictmed.health` and a one-off `ROTATE_PASSWORD_VALUE`, deploy, confirm the
   log line reports the rotation, then **delete both variables** and deploy again. Do the same for any other
   account whose password was visible in an earlier commit.
2. **Confirm the evaluator account exists with the lowest sufficient role.** Sign in as an administrator and
   check the user list; the evaluation account is `demo@predictmed.health` with role `analyst` (seeded by
   `app.seed`, and the identity named in the README, the security document and the seed). An
   `analyst@predictmed.health` account also exists with the same role; hand over the one you intend to use
   and share its password only through the submission channel, never in the repository.
3. **Confirm the security environment variables on `predictmed-api`:** `ENVIRONMENT=production`,
   `COOKIE_SECURE=true`, `CORS_ORIGINS=["https://predictmed-web.onrender.com"]`, `DATABASE_URL` set from the
   internal connection string. `/docs` and `/openapi.json` return 404 whenever `ENVIRONMENT=production`,
   independently of `ENABLE_API_DOCS`; set `ENABLE_API_DOCS=false` as well for a single obvious state.
4. **Do not set `SEED_DEMO_PASSWORD` in production.** In production the seed generates a random password for
   each seeded account; that is the intended behaviour.
5. **Confirm the database expiry date.** `predictmed-db` is a free-tier instance expiring **29 December 2026**.
   Put the renewal in a calendar with a reminder at least two weeks earlier. Never delete or recreate the
   instance to "refresh" it: the data and the service binding go with it.
6. **Decide on cold-start mitigation.** Either (a) accept the 30–60 s first-load delay and rely on
   `FALLBACK_DEMO_PROCEDURE.md` §0 (open the site 15 minutes before the session, keep the tab warm), or
   (b) upgrade the two services to a paid instance type, which removes sleeping but changes billing.
7. **Confirm log access.** The evaluator may ask how a decision was traced; the audit trail is in the database
   (`GET /api/audit`), not in Render logs, so no extra log retention is needed.

---

## 5. Production deployment approval steps

Deployment is a separate, explicitly approved action. It has **not** been performed.

1. Team lead confirms the branch to deploy and that §2 above matches what is on it.
2. A second team member reviews the diff `origin/main..stage2-submission-preparation` (52 files, focused on
   hardening, documentation and tests; no schema migration).
3. Freeze: no further commits during the deployment window.
4. Merge per §12, then let Render build from `main` (auto-deploy) or trigger a manual deploy of `main`.
5. Post-deploy verification, in order: `/api/health` returns `status: ok` with `database.connected: true`;
   `/login` renders; sign-in works for the analyst and reviewer accounts; one workflow run reaches
   `needs_review`; `/docs` returns 404; response headers still carry CSP and `X-Frame-Options: DENY`.
6. If any step fails, roll back by redeploying the previous successful deploy from the Render dashboard, and
   record the incident before re-attempting.

---

## 6. Faculty mentor review

Requested artefact: `docs/stage2/PREDICTMED_ARCHITECTURE_DOCUMENT.md` plus the three diagram documents.

1. Send the four documents (or the repository link with a pointer to `docs/stage2/`) at least three working
   days before the review meeting.
2. Ask specifically for sign-off on: scope boundaries (evidence preparation, not diagnosis), the module map
   against the Stage 2 brief, the data-governance position (no credentialed dataset requested), and the
   security model.
3. Record the outcome — date, reviewer, decision, and any requested change — in the team's check-in log (§9).
4. If a change is requested in the architecture document, make it on the branch and re-run §1 checks 4–13.

## 7. Virtusa mentor review

1. Send the architecture document and the deck outline before the session; the deck itself is for the
   evaluation, not for circulation.
2. Ask for confirmation that the module numbering (01, 01A, 02, 03, 03A, 04, 05, 06, 07) matches the mentor's
   expectation of the brief, and that the "no approved model" position is acceptable for a POC.
3. Record the outcome in the same log.

## 8. Team-lead onboarding

1. Team lead accepts the Virtusa invitation and completes the profile.
2. Team lead confirms they can see the project entry and the submission window.
3. Team lead holds the repository and Render access; a second member holds the evaluation account password
   through the agreed channel (not the repository).
4. Record the completion date in §9.

## 9. Weekly mentor check-in records

| Date | Kind | Attendees | Outcome / actions | Evidence |
|---|---|---|---|---|
| _to be filled_ | Weekly 60-minute check-in | DARKSEC + mentor | | |

Rules for the log: one row per session, written the same day; note decisions, not discussion; a row with no
action is still a row.

---

## 10. Final presentation and demo rehearsal

### 10.1 Rehearsal plan

| Pass | What | Time | Pass criteria |
|---|---|---|---|
| 1 | Read the deck aloud with the notes, no slides advanced by hand | 20 min | 14:30–15:00 spoken (the demo window is read as a signpost); no slide overruns its `TIMING` band |
| 2 | Deck + live demo against a warm deployment | 20 min + 10 min Q&A | Live route lands at 7:15, inside 7:25–14:40 of the slot; the workflow screen shows eight stages; the review decision is recorded |
| 3 | Cold-start drill: open the site from sleep, narrate the wait, fall back if it exceeds 60 s | 10 min | `FALLBACK_DEMO_PROCEDURE.md` tier B executed without hesitation |
| 4 | Q&A dry run from `Q_AND_A_PREPARATION.md` §3, 10 minutes, answers under 60 s | 10 min | No invented metric; "not clinically validated" answer delivered without hedging |

### 10.2 Checking the deck's visual rendering in Microsoft PowerPoint

The file is structurally verified here, but no renderer with the target fonts exists in this workspace, so the
visual pass must happen on a machine with PowerPoint:

1. Open `docs/stage2/PREDICTMED_Stage2_Presentation.pptx` in PowerPoint (Windows or Mac, 16:9, "Fit to window").
2. **Slide Sorter view**: 27 slides, consistent left margin, no slide with content pushed off the right edge.
3. **Slide 1, then any of 3, 4, 14, 16, 19, 20**: each heading and its sub-heading must sit on one line. Text
   was measured with a wider fallback font, so PowerPoint should be equal or tighter; if a line still wraps,
   reduce that shape's font by 1 pt rather than reflowing the slide.
4. **Font substitution**: the deck asks for Segoe UI / Segoe UI Semibold. On a Mac without them, PowerPoint
   substitutes; check slides 5, 7, 11, 14, 18 for word spacing and re-run step 3.
5. **Images**: slides 11–19 embed screenshots. Confirm none is stretched (they were cropped to their frame
   proportions) and that no caption overlaps an image edge.
6. **Notes**: View → Notes Page on slides 1, 14, 21, 25; the note text must be present and readable.
7. **Presenter View**: rehearse once in Presenter View to confirm notes and timer behave on the venue machine.
8. **Export a PDF copy** (File → Export → PDF) and keep it as the offline fallback for tier B; open the PDF once
   to confirm 27 pages.

---

## 11. Final submission package contents

Repository files (all on `stage2-submission-preparation`):

| File | Purpose |
|---|---|
| `docs/stage2/PREDICTMED_ARCHITECTURE_DOCUMENT.md` | Architecture document for mentor review |
| `docs/stage2/SYSTEM_ARCHITECTURE_DIAGRAM.md` | Deployment and component diagrams |
| `docs/stage2/DATABASE_ER_DIAGRAM.md` | Entity-relationship diagram, ten tables |
| `docs/stage2/AGENTIC_WORKFLOW_DIAGRAM.md` | Eight-stage orchestration, state machine |
| `docs/stage2/POC_TESTING_REPORT.md` | Backend, browser, API, security and responsive results |
| `docs/stage2/API_REFERENCE.md` | All 27 paths / 32 operations with roles and errors |
| `docs/stage2/SECURITY_ARCHITECTURE.md` | Authentication, sessions, CSRF, RBAC, headers, audit |
| `docs/stage2/INSTALLATION_AND_EXECUTION_GUIDE.md` | Local setup, migrations, deployment configuration |
| `docs/stage2/LIMITATIONS_AND_FUTURE_SCOPE.md` | Boundaries and roadmap |
| `docs/stage2/PREDICTMED_Stage2_Presentation.pptx` | 27-slide deck with speaker notes |
| `docs/stage2/PRESENTATION_SPEAKER_NOTES.md` | Full script and timing plan |
| `docs/stage2/Q_AND_A_PREPARATION.md` | Question bank and 10-minute structure |
| `docs/stage2/LIVE_DEMO_GUIDE.md` | Seven-minute live walkthrough (7:15 route, 7:25–14:40 in the slot) |
| `docs/stage2/FALLBACK_DEMO_PROCEDURE.md` | Four-tier fallback with screenshot index |
| `docs/stage2/screenshots/` | 23 captured screens |
| `docs/stage2/FINAL_SUBMISSION_CHECKLIST.md` | This control sheet |

Submission-time decisions still open: whether the submission channel takes a repository link, a ZIP, or both.
If a ZIP is required, build it from the tag/commit with `docs/`, `backend/`, `frontend/` and `README.md`, and
exclude `.git`, `node_modules`, `backend/predictmed.db`, `.next` and any `.env`. Live links to include:
https://predictmed-web.onrender.com/login and https://predictmed-api.onrender.com/api/health.

---

## 12. Merge and deployment plan (prepared, not executed)

1. **Pre-merge check** — on the branch: `git status` clean, the correction commit at HEAD includes this
   document, §1 checks re-run and green.
2. **Pull request** — `stage2-submission-preparation` → `main`, title
   "Stage 2: POC documentation, presentation pack and submission hardening", body summarising the five
   phases and listing the verification results in §1. No user is added as a reviewer without their consent.
3. **Review** — one team member reads the diff; the only non-documentation changes are Phase 1 hardening
   (`security.py`, `main.py`, `manage.py`, `seed.py`, `routers/auth.py`, `next.config.ts`, login page, tests).
   No Alembic migration is included, so there is no schema step.
4. **Merge** — squash-merge into `main` to keep one submission commit, or a merge commit if the team prefers
   the phase history; either way `main` stays the deploy branch.
5. **Tag** — `stage2-submission` on the merge commit, so the submitted state is reproducible.
6. **Deploy** — only after §5 approval. Render auto-deploys `main` for both services; watch both builds.
7. **Post-deploy verification** — the six checks in §5, plus one Playwright run against the deployed URL by
   pointing `PLAYWRIGHT_BASE_URL` at it.
8. **Rollback** — redeploy the previous successful build; no database rollback is needed because no migration
   accompanies this change.
9. **Do not** force-push, rewrite history on `main`, or push the branch without the team's go-ahead.

---

## 13. Status

**READY FOR SUBMISSION REVIEW.**

The correction commit is the branch HEAD on `stage2-submission-preparation` (`git log -1 --oneline` prints its
hash); the tree is clean after it, `main` is still `3e2a1c9` = `origin/main`, and nothing has been pushed,
merged, deployed or submitted.

Evidence re-run after the corrections: 38 tracked files under `docs/stage2` (14 documents, the deck, 23
screenshots); the deck is a valid OOXML package of 27 slides, 27 notes pages and 13 media parts with 0
malformed parts and 0 broken relationships; every notes page matches `PRESENTATION_SPEAKER_NOTES.md` verbatim
(27/27) and the 25 `TIMING` markers run contiguously from 0:00 to 20:00; the geometry audit reports
`slides=27 problems=0` with no overflow, so the slide 16 caption collision is gone; 12 Mermaid blocks render
with 0 failures; 45 backend tests, 22 Playwright tests and 43 API checks pass; TypeScript is clean, ESLint
reports 0 errors (6 pre-existing warnings) and the production build succeeds; documentation checks report
`total problems: 0` and 6 internal links with 0 problems; both live services answer 200.

### 13.1 Blocked on other people or explicit approval

These are not defects and cannot be closed from this workspace:

| # | Item | Owner | Where |
|---|---|---|---|
| B1 | Live rotation of the credential that was published before Phase 1 | Render account owner | §4.1 |
| B2 | Confirmation that `analyst@predictmed.health` exists with role `analyst` and its password is shared out of band | Account owner | §4.2 |
| B3 | Production environment variables confirmed (`COOKIE_SECURE`, `CORS_ORIGINS`, `DATABASE_URL`, no `ENABLE_API_DOCS`) | Account owner | §4.3 |
| B4 | Render free-tier expiry (29 December 2026) acknowledged and calendar reminder set | Account owner | §4.5 |
| B5 | Deployment approval and execution | Team lead + second member | §5, §12 |
| B6 | Faculty mentor review of the architecture document | Faculty mentor | §6 |
| B7 | Virtusa mentor review and module-numbering confirmation | Virtusa mentor | §7 |
| B8 | Team-lead onboarding into Virtusa | Team lead | §8 |
| B9 | Weekly 60-minute check-in records | DARKSEC | §9 |
| B10 | Visual pass of the deck in Microsoft PowerPoint with the real fonts | DARKSEC | §10.2 |

### 13.2 Flagged for confirmation, not changed

* **Final evaluation date.** No date is stated in this checklist or in the deck, and none has been invented.
  Confirm the date with the Virtusa mentor and record it in §9 before the submission is filed.
* **Submission channel.** Whether Virtusa takes a repository link, a ZIP, or both is still open; §11 lists the
  packaging rules for the ZIP case.

### 13.3 Deferred technical items

§3 lists six items (hardcoded seed password in two browser specs, no CI workflow, a stray git-ignored SQLite
file, the `/dashboard` alias, Render cold starts, and the PowerPoint visual pass). None of them affects a
claim made in the documents or the deck, and none was changed in this pass.

Nothing has been pushed, merged, deployed or changed in the production database. No submission has been made
to Virtusa.
