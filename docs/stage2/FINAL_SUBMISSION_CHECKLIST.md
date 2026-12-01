# PREDICTMED — Final Submission Checklist

**Project:** Agentic AI for Early Detection of Chronic Kidney Disease (CKD) Deterioration
**Team:** DARKSEC · **Programme:** Virtusa Jatayu Season 6 · **Stage:** Stage 2
**Branch under review:** `stage2-submission-preparation` (HEAD: `git log -1 --oneline`)
**Baseline:** `main` = `origin/main` = `3e2a1c9`
**Checklist compiled:** 29 November 2026
**Status:** READY FOR JOINT REVIEW — nothing submitted to Virtusa, nothing pushed, nothing deployed.

This document is the single control sheet for the joint review. Every "complete" claim below was
re-checked on the branch before it was written; each row names the command or check that produced it.
Document authored by Lemon Code, an AI agent, on behalf of team DARKSEC.

---

## 1. Verification performed for this checklist

| # | Check | Method | Result |
|---|---|---|---|
| 1 | Latest commit and working tree | `git log`, `git status --short --branch` | HEAD `87854d9` before this pass; tree clean; no upstream configured |
| 2 | `main` untouched | `git log --oneline -1 main` | `3e2a1c9`, identical to `origin/main` |
| 3 | Phase 1–4 deliverables committed | `git ls-tree -r --name-only HEAD docs/stage2` | 38 files tracked (15 documents + deck + 23 PNGs), all present |
| 4 | PowerPoint package integrity | zip test, XML parse of all 145 `.xml`/`.rels` parts | valid archive, 0 malformed parts |
| 5 | PowerPoint structure | relationship resolution across every `.rels` | 27 slides, 27 notes slides, 13 media parts, 0 broken relationships |
| 6 | Deck text vs source code | 8 stage names compared with `backend/app/engine.py` `STAGES` | 8/8 exact match (corrected in this pass) |
| 7 | Review workspace tabs vs source | tab ids/labels from `reviews/[workflowId]/page.tsx` | 6/6 match "context, trends, quality, explain, evidence, decision" (corrected) |
| 8 | Security facts vs source | `security.py`, `config.py`, `manage.py`, `next.config.ts` | Argon2 params, cookie names, header set, throttling 8/300 s, 12 h TTL, 4 roles: all match |
| 9 | API reference vs live schema | `/openapi.json` compared with `API_REFERENCE.md` | 27 paths / 32 operations, 0 missing, 0 extra |
| 10 | Diagrams render | Mermaid CLI over `docs/stage2` | `blocks=12 failures=0` |
| 11 | Cross-document numbers | 44 / 22 / 43 tests, 27 paths, 32 operations, 12 patients, 23 screenshots | consistent across all documents and the deck |
| 12 | Documentation hygiene | `verify_docs.py` (sections, placeholders, screenshot refs) | `missing=[] placeholders=[]`, 23 images present, `total problems: 0` |
| 13 | Internal links | `linkcheck.py` | 6 links, 0 problems |
| 14 | Claim hygiene | grep for accuracy/AUC/validation/eGFR-formula claims | only explicit disclaimers found; no overclaim |
| 15 | Credential hygiene | grep for password/token assignments in `docs/stage2` | none present |
| 16 | Demo guide vs application routes | guide steps compared with `frontend/app` routes and `AppShell` nav labels | all referenced screens exist; labels corrected to navigation wording |
| 17 | Live deployment reachable | `curl` to both Render services | web `/login` 200, API `/api/health` 200 (cold start 24 s / 52 s) |
| 18 | Local application behaviour | Playwright suite against production build | `22 passed` (1.5 m) |
| 19 | Backend behaviour | `pytest` | 44 passed |
| 20 | Functional API checks | scripted run | 43/43 pass |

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
`PRESENTATION_SPEAKER_NOTES.md`; 1860 words total, about 14.3 minutes at 130 wpm.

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
   check the user list; the evaluation account must be `analyst@predictmed.health` with role `analyst`, and its
   password must be shared only through the submission channel, never in the repository.
3. **Confirm the security environment variables on `predictmed-api`:** `ENVIRONMENT=production`,
   `COOKIE_SECURE=true`, `CORS_ORIGINS=["https://predictmed-web.onrender.com"]`, `DATABASE_URL` set from the
   internal connection string, and `ENABLE_API_DOCS` **absent or `false`** so `/docs` and `/openapi.json`
   return 404 in production.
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
| 1 | Read the deck aloud with the notes, no slides advanced by hand | 20 min | 18–19 min spoken; no slide overruns its timing band |
| 2 | Deck + live demo against a warm deployment | 25 min | Demo lands inside 9 minutes; stage 14 shows eight stages; the review decision is recorded |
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
| `docs/stage2/LIVE_DEMO_GUIDE.md` | Nine-minute walkthrough |
| `docs/stage2/FALLBACK_DEMO_PROCEDURE.md` | Four-tier fallback with screenshot index |
| `docs/stage2/screenshots/` | 23 captured screens |
| `docs/stage2/FINAL_SUBMISSION_CHECKLIST.md` | This control sheet |

Submission-time decisions still open: whether the submission channel takes a repository link, a ZIP, or both.
If a ZIP is required, build it from the tag/commit with `docs/`, `backend/`, `frontend/` and `README.md`, and
exclude `.git`, `node_modules`, `backend/predictmed.db`, `.next` and any `.env`. Live links to include:
https://predictmed-web.onrender.com/login and https://predictmed-api.onrender.com/api/health.

---

## 12. Merge and deployment plan (prepared, not executed)

1. **Pre-merge check** — on the branch: `git status` clean, `87854d9` plus this document committed, §1 checks
   re-run and green.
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

**READY FOR JOINT REVIEW.**

Evidence: all Phase 1–4 deliverables exist and are committed on `stage2-submission-preparation`
(38 tracked files under `docs/stage2`); the deck is a valid OOXML package with 27 slides, 27 notes pages,
13 media parts and no broken relationships; documentation matches the source on roles, cookies, Argon2
parameters, throttling, headers, review tabs and all eight workflow stages; the API reference matches the
running schema exactly; 12 diagrams render; 44 backend tests, 22 browser tests and 43 API checks pass; live
services answer 200.

Not included in this status, because they need other people or explicit approval:

* live password rotation on Render (§4.1),
* any deployment to Render (§5),
* faculty and Virtusa mentor sign-off (§6, §7),
* team-lead onboarding completion (§8),
* weekly check-in records (§9),
* the visual pass of the deck in PowerPoint (§10.2).

Nothing has been pushed, merged, deployed or changed in the production database. No submission has been made
to Virtusa.
