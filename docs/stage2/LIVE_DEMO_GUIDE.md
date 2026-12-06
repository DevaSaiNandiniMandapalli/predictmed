# PREDICTMED - Step-by-Step Live Demonstration Guide

**Team DARKSEC · Virtusa Jatayu Season 6 · Stage 2 final evaluation**

A seven-minute live walkthrough that follows the same order as the deck: capture, analyse, explain,
orchestrate, review, audit. Every step names what should appear on screen, so a step that does not
appear is a signal to switch to `FALLBACK_DEMO_PROCEDURE.md` instead of improvising.

> Demo data is synthetic. Never type a real patient record into the live system during the evaluation.

---

## 1. Before the session (T-30 and T-5 minutes)

| When | Action | Pass condition |
| --- | --- | --- |
| T-30 | Open https://predictmed-api.onrender.com/api/health in a tab | JSON with `"status": "ok"` |
| T-30 | Open https://predictmed-web.onrender.com/login | Login form renders, "Evaluation access · synthetic data" notice visible |
| T-30 | Sign in once, then sign out | Dashboard loads within a few seconds after the first warm-up |
| T-5 | Sign in again as the analyst account and leave the dashboard on screen | Counts render, no error toast |
| T-5 | Confirm two browser tabs: `DEMO` and `BACKUP` (a second signed-in session) | Both tabs on the dashboard |
| T-5 | Close every other tab, silence notifications, set zoom to 100 % | Sidebar fully visible at 1440×900 or larger |
| T-5 | Have `docs/stage2/screenshots/` open in a file window | Folder lists 23 PNGs |

**Accounts.** Four roles exist and were issued separately: `admin@predictmed.health`,
`reviewer@predictmed.health`, `analyst@predictmed.health`, `viewer@predictmed.health`, plus the
evaluation account `demo@predictmed.health` (analyst). Passwords are **not** stored in the repository or
in any document; take them from the team's password manager. Have the reviewer password on the second
screen, because the demo switches roles mid-flow.

**Warm-up reminder.** The free Render instance sleeps after roughly fifteen minutes idle and takes
30-60 seconds to wake. The T-30 health call exists to absorb that delay before anyone is watching.

---

## 2. The demo, minute by minute

Total budget: **7 minutes 15 seconds**, played inside slides 10-16 of the twenty-minute slot, from **7:25 to
14:40**. The module slides stay on screen as signposts; the deck resumes on slide 17. This is the same
schedule as `PRESENTATION_SPEAKER_NOTES.md` and appendix slide 26. If a step fails, do not recover on stage -
switch to `FALLBACK_DEMO_PROCEDURE.md`.

### 0:00-0:40 · Sign in (40 s)

1. Open https://predictmed-web.onrender.com/login.
2. Point at the notice above the form: **Evaluation access · synthetic data**.
3. Sign in as `analyst@predictmed.health`.

**Should appear:** the dashboard with cohort counts, the readiness summary and recent activity.
**Say:** "No demo credentials are printed anywhere in the product - accounts are provisioned, and every
screen you are about to see is permission-aware."
**If it fails:** cold start - the button spins. Keep talking about the session model (server-side, 12-hour,
HttpOnly) for up to 60 seconds. If it still has not loaded, go to fallback tier B.

### 0:40-1:20 · Dashboard and readiness band (40 s)

4. Point at the readiness summary card.
5. Point at the recent-activity list.

**Should appear:** a **blocked** readiness state, not a green light, and activity rows attributed to real
users.
**Say:** "The product's first honest statement is this panel: no model is approved, so nothing here
pretends to predict. The banner is driven by the API, not by a hard-coded label."

### 1:20-2:40 · Patients and one longitudinal record (80 s)

6. Open **Patients**. Show the list, the search field, and the provenance columns.
7. Open the demo patient that has multiple eGFR observations.
8. On the patient page, show in this order: the trend chart, the data-quality score with its warning
   codes, and the provenance fields on each laboratory row.

**Should appear:** a chart whose points map to dated observations, a quality score with codes such as
`long_gap` or `mixed_creatinine_units` where applicable, and per-row source and unit fields.
**Say:** "The quality flags are the point. A trend drawn over a 400-day gap is a different claim from a
trend drawn over two months, so we surface the gap instead of smoothing it away."

### 2:40-3:25 · Prediction readiness and dataset governance (45 s)

9. Open **Model Readiness**. Read the four blockers aloud - briefly, do not enumerate every field.
10. Open **Dataset Governance**. Show the approval state of each source.

**Should appear:** `prediction_available: false`; registry entries for the rejected baseline and the
candidate gradient-boost model; dataset rows with approval flags - MIMIC-IV not requested, eICU blocked,
synthetic panel available but not target-approved.
**Say:** "This is the answer to 'why no accuracy figure' - the gate is in the product and it is auditable.
A candidate model existing is not the same as a model being approved."

### 3:25-4:15 · Explainability payload (50 s)

11. Open the **Explainability** page and choose the same patient from the selector (the patient page's
    **Explanation** tab shows the same payload).
12. Show the measured-versus-calculated split, the method name and the fingerprint.

**Should appear:** measured values and dates separated from calculated change, percentage change,
duration and median interval; `method: deterministic_change_v1`; `randomness: none`;
`external_calls: none`; and `model_explainability: blocked`.
**Say:** "Every number here can be re-derived from the rows next to it, and running the same patient twice
returns the same fingerprint. When a model is eventually approved, it plugs into this payload rather than
replacing it."

### 4:15-5:25 · Run the agentic workflow (70 s)

13. Open **Workflows**, choose **New workflow**, select the same patient and confirm. The POC creates and
    runs the workflow immediately (the form always sends `run_now: true`); optional date bounds are left empty.
14. Watch the eight stages advance and open the workflow detail.

**Should appear:** eight named stages from *Patient Context Retrieval* to *Audit Completion*, each with a
status, then an evidence summary when all complete.
**Say:** "Eight deterministic stages, no language model, no external inference call - the orchestration is
the agentic part: it plans, it records what each stage produced, and it refuses to summarise if the
evidence changed underneath it."

### 5:25-6:30 · Human-in-the-loop review (65 s)

15. Note the new item in the **Review Queue**.
16. Sign out, sign in as `reviewer@predictmed.health`, return to the queue and open the item. The workspace
    has six tabs: context, trends, quality, explain, evidence, decision.
17. Open **Evidence**, then **6 · Review decision** and record a decision (approve, or return with a comment -
    a return without a comment is refused by the form).

**Should appear:** the reviewer sees the queue; the analyst account would have been refused a decision -
the buttons are hidden *and* the API returns 403. The decision is recorded with who, when and against
which evidence fingerprint.
**Say:** "The reviewer role can do exactly one thing the others cannot: record a decision. That is the
human-in-the-loop boundary, enforced server-side."

### 6:30-7:15 · Audit trail and settings (45 s)

18. Sign back in as `admin@predictmed.health`, open **Audit Logs**.
19. Show the newest entries: the workflow run, the review decision, the sign-ins.
20. Switch the theme to dark and back from the profile menu.

**Should appear:** ordered audit rows with actor, action, entity and timestamp; the theme change persists
across a reload.
**Say:** "Every write in this system left a row here. That is what makes the review defensible rather than
a screenshot of a decision. That is the loop end to end - capture, analyse, explain, orchestrate, review,
audit - all of it on synthetic data, all of it enforced by the API."

The deck resumes on slide 17 at 7:15 on the demo clock, which is 14:40 in the slot.

---

## 3. Ordinary objections during a live demo

| Situation | Do this |
| --- | --- |
| Page is slow on the first click only | Say "free instance, cold start", keep talking, click once more after ~10 s. Do not click five times. |
| A list appears empty | Check the filter or search field before concluding - the seeded set has 12 patients. Reset the filter and reload once. |
| A toast shows an error | Read it: 401 means the session expired (12 h) - sign in again; 403 means the role is wrong - that is the demo working. |
| Session expired mid-demo | Sign in again on the BACKUP tab; the flow resumes at the review queue. |
| Wrong account signed in | Say the role name out loud, sign out, use the correct account. Never edit the URL to bypass the UI. |
| Something renders incorrectly | Do not debug in front of the panel. Switch to the matching screenshot in `docs/stage2/screenshots/` and continue the narrative. |

## 4. What not to do

* Do not create, edit or delete anything in the production database beyond the demo workflow and the one
  review decision - no patient deletion, no imports of real data.
* Do not open developer tools or the API docs (`/docs` is disabled when `ENABLE_API_DOCS` is off).
* Do not claim a clinician, a hospital or a dataset agreement exists.
* Do not improvise a feature that is not on this list; if a mentor asks for something outside it, answer
  with the document that covers it.
