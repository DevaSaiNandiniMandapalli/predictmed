# PREDICTMED - Speaker Notes for the Stage 2 Presentation

**Team DARKSEC · Virtusa Jatayu Season 6 · Stage 2 final evaluation**

| Field | Value |
| --- | --- |
| Deck | `PREDICTMED_Stage2_Presentation.pptx` (27 slides, 16:9) |
| Slot | 20 minutes presenting, 10 minutes Q&A |
| Notes | Every slide carries these notes in the PowerPoint notes pane |
| Content basis | The repository at branch `stage2-submission-preparation`, running on the seeded synthetic dataset |
| Evidence | `POC_TESTING_REPORT.md`, `API_REFERENCE.md`, `SECURITY_ARCHITECTURE.md`, `INSTALLATION_AND_EXECUTION_GUIDE.md`, `LIMITATIONS_AND_FUTURE_SCOPE.md` |

## How to use this document

1. Rehearse against the clock, not against the slide count. Each slide has a fixed budget; the running total is shown below.
2. The notes are written to be spoken, not read. Say them in your own words once you know the content.
3. If a slide runs long, cut from the second sentence of each bullet note - never from the numbers.
4. Slide 21 is the only slide where a figure could be challenged. Have `POC_TESTING_REPORT.md` open on a second screen.
5. Slides 25-27 are appendix: use them only if a question needs depth.
6. Companion files for the session: `LIVE_DEMO_GUIDE.md` (the seven-minute walkthrough, minute by minute, played
   inside the module block) and `FALLBACK_DEMO_PROCEDURE.md` (four tiers if the deployment cannot be shown). Read
   both before the session, not during it.

## Timing plan

This is the one schedule for the submission: the deck, this document, `LIVE_DEMO_GUIDE.md` and the appendix slide
26 all use it. Each slide's notes open with the same `TIMING` marker, and the markers add up to 20:00 exactly.

| Slides | Content | Minutes |
| --- | --- | --- |
| 1-2 | Title and agenda | 0:00 - 1:20 |
| 3-6 | Problem, challenges, solution, principles | 1:20 - 4:55 |
| 7-9 | Architecture, stack, module map | 4:55 - 7:25 |
| 10-16 | Modules 01 to 07, with the live demonstration running over them (demo 7:25 - 14:40) | 7:25 - 14:40 |
| 17-18 | The running application, product quality | 14:40 - 15:30 |
| 19-20 | Security, governance | 15:30 - 16:50 |
| 21-24 | Results, limitations, roadmap, conclusion | 16:50 - 19:35 |
| 25 | Q&A handover | 19:35 - 20:00 |

**How the demonstration fits.** Slides 10 to 16 stay on screen as signposts while the presenter runs the eight demo
steps from `LIVE_DEMO_GUIDE.md`. The demo replaces the module narration, not the module slides: step 3 (patient
record) belongs to slide 11, step 4 (readiness and governance) to slide 12, step 5 (explanation payload) to slide
13, and so on. Read the module notes only if the deployment cannot be shown at all. Read at speaking pace the deck
is about 14:50 of narration; the 7:15 demo fits inside the window because it replaces roughly four and a half
minutes of module narration and the later sections are budgeted with slack.

## Delivery notes

- **Two presenters** work best: one carries slides 1-9 and 19-24 (problem, architecture, security, results), the other carries 10-18 (the product walkthrough). Hand over on a section divider, not mid-argument.
- **Run the demo inside the slot.** The live route is 7:15 and the window is 7:25 - 14:40; if the first click is a
  cold start, keep talking and use the screenshots rather than extending past 14:40.
- **Never claim a clinical result.** If asked for accuracy, sensitivity or an AUC, the answer is: no approved model exists, therefore no accuracy figure exists, and `GET /api/readiness` reports the blockers that stop one being produced.
- **Speak to the screenshots as evidence.** Each one was captured from the production build against the seeded dataset; if a mentor asks for a live repeat, use `LIVE_DEMO_GUIDE.md`.
- **Keep the "what it is not" framing.** It is the strongest technical position in the deck: the platform is defensible precisely because it refuses to output clinical judgement.
- **Close on time.** The Q&A is worth ten minutes and is where the evaluation is usually decided.

---

## Slide-by-slide notes

### Slide 01 - PREDICTMED - title slide

**TIMING 0:00-0:40 (40 s).**

Good morning. We are Team DARKSEC, and this is PREDICTMED: an agentic platform for the early detection of chronic kidney disease deterioration. In the next twenty minutes we will show you a working proof of concept, the engineering behind it, and - just as importantly - what it deliberately refuses to do. Everything shown is the real system, running on synthetic data, with no invented clinical results.

### Slide 02 - Agenda and timing

**TIMING 0:40-1:20 (40 s).**

The structure follows the evaluation criteria: the clinical problem, our design answer, the architecture, then each module demonstrated in the product, the security and data-governance position, and finally the measured results with an honest limitations list. There is a hard stop at twenty minutes so we keep ten for questions.

### Slide 03 - CKD deterioration is a trend, not a number

**TIMING 1:20-2:20 (60 s).**

Three points. First, chronic kidney disease is progressive and quiet: by the time a patient is symptomatic, a lot of function may already be gone. Second, the diagnostic signal is longitudinal - what matters is the change between observations, and how far apart those observations are. Third, the data we actually receive is messy: gaps, missing eGFR, mixed units. So the hard problem is not drawing a chart - it is assembling trustworthy evidence and making its provenance visible. That is the problem we targeted.

### Slide 04 - What today's workflow does not solve

**TIMING 2:20-3:10 (50 s).**

Six friction points, and they share a root cause: nothing in the current toolchain owns the journey from a laboratory row to a reviewable conclusion. Charts exist, notes exist, but the chain is not reproducible. We treated that chain - data, calculation, explanation, human decision, audit - as the product.

### Slide 05 - An evidence preparation platform, not a diagnosis engine

**TIMING 3:10-4:10 (60 s).**

The design is four steps: capture, analyze, explain, review - and the last step is a person. The distinction on the right matters for the evaluation. This is not a diagnostic device, it is not an autonomous agent, and it is not a trained model. It is the scaffolding a clinical reviewer needs to see a trend, trust its provenance, and record a decision.

### Slide 06 - Six design principles

**TIMING 4:10-4:55 (45 s).**

Six principles. The two that matter most in a clinical evaluation: the human is always the decision-maker, and the platform would rather return 'blocked' than invent a number. The other four are engineering discipline - least privilege, explainability, audit, and data governance - and you will see each one demonstrated later.

### Slide 07 - System architecture

**TIMING 4:55-5:55 (60 s).**

One request path. The browser only ever talks to Next.js on the same origin; the Next.js rewrite forwards /api calls, so cookies stay first-party and CORS never becomes the defence. The API is the only enforcement point: authentication, CSRF, role checks and audit all happen there, which is why the UI can hide a button without weakening the rule. Behind it sit three kinds of evidence: the clinical records, the calculated trend and explanation, and the audit trail. And note the bottom line - no external model or LLM is called; the health endpoint says so explicitly.

### Slide 08 - Technology stack

**TIMING 5:55-6:40 (45 s).**

The stack is deliberately conservative. Next.js and FastAPI are current and well understood; PostgreSQL carries the data. Two choices are worth calling out: charts are hand-built SVG, so no third-party charting code renders clinical data, and there is no LLM provider in the loop at all. Fewer dependencies is a clinical-safety argument, not just a maintenance preference.

### Slide 09 - Module map

**TIMING 6:40-7:25 (45 s).**

The modules were not built as separate demos; they form one path. Data foundation, then analysis and evidence, then orchestration and review - with deployment and validation as the last module. I will show each one briefly, and every screenshot is from the actual build you can run from the repository.

### Slide 10 - Modules 01 and 01A - data foundation, security hardening

**TIMING 7:25-8:45 (80 s, live demo steps 1-2).**

Module 01 is the register and the laboratory records. Every row carries a source reference, because that is what the explanation later points back to. Import is dry-run first, so a bad file cannot half-write data. Module 01A came from our own audit: the login page was advertising demo credentials, which we removed and replaced with a restricted evaluator account created through a management CLI. Hashing moved to Argon2id throughout, login throttling and security headers were added, and API documentation is now switched off in production.

### Slide 11 - Module 02 - CKD trend analysis

**TIMING 8:45-10:05 (80 s, live demo step 3).**

Module 02 deliberately computes very little: latest versus previous eGFR, the window, the median interval, and a data-quality score that names its warnings. That restraint is the point - these are the quantities a reviewer can check by hand. If there are fewer than two eGFR observations we refuse to compute a slope and say so. And we never convert creatinine between units; mixed units are surfaced as a data-quality warning instead.

### Slide 12 - Modules 03 and 03A - prediction readiness and dataset governance

**TIMING 10:05-10:50 (45 s, live demo step 4).**

This is the slide I would point to first if you audit us. Modules 03 and 03A are about being ready to predict - not about pretending we already do. The registry holds two entries, one rejected and one candidate, and neither is approved for use. So the readiness endpoint returns blocked with four named blockers, and the interface shows them. Dataset governance works the same way: each source has a state - not requested, available, or blocked - and the credentialed datasets carry their approval status with them.

### Slide 13 - Module 04 - explainability foundation

**TIMING 10:50-11:40 (50 s, live demo step 5).**

Module 04 is the answer to 'why should I believe this number'. The screen separates what was measured from what was calculated. Measured values are shown exactly as recorded - no smoothing. Calculated values carry their formula and an ordered list of steps. Creatinine is reported per unit, and we state that we never convert. The evidence fingerprint plus 'randomness: none, external calls: none' is what makes a claim reproducible.

### Slide 14 - Module 05 - agentic workflow orchestration

**TIMING 11:40-12:50 (70 s, live demo step 6).**

Module 05 is the 'agentic' part, and we are precise about the word. Eight stages, from patient context to audit completion, each with stored output. The orchestration decides what runs, enforces prerequisites, and refuses to run a workflow that is not runnable, and refuses an approval when the evidence changed after review - two separate 409 guards. It cannot improvise, because there is no model generating the plan. What it does give us is a durable, ordered, replayable record of how a piece of evidence was assembled, which is exactly what an auditor or mentor can inspect.

### Slide 15 - Module 06 - clinical review dashboard

**TIMING 12:50-13:55 (65 s, live demo step 7).**

Module 06 is where the human enters. One workspace, six tabs of evidence for a single workflow, and a decision panel that records approved, or returned with the comment the API requires for a return. The API enforces who may decide - and refuses an approval if the evidence changed after the previous review. The interface merely reflects it. And the decision write is coupled to an audit entry, so 'who approved this, when, from where' is answerable later.

### Slide 16 - Module 07 - integration, deployment and POC validation

**TIMING 13:55-14:40 (45 s, live demo step 8).**

Module 07 is the delivery path. Two Render services and a private PostgreSQL instance. The API container runs Alembic migrations and an idempotent seed before uvicorn starts, so a deploy cannot come up against an un-migrated schema. Health is our gate: it reports the database, the AI provider and the model registry, and it is the first thing we check after any deploy. One operational note we track publicly: the free PostgreSQL instance expires on 29 December.

### Slide 17 - The running application

**TIMING 14:40-15:05 (25 s).**

These four screens are the product as it runs today: sign in, dashboard, a patient record with provenance, and the review queue. I will demonstrate the same flow live after the deck - and if the network or the sleeping free instance gets in the way, there is a documented fallback so the demonstration never becomes the risk.

### Slide 18 - Product quality: theme, mobile, accessibility

**TIMING 15:05-15:30 (25 s).**

Quick but relevant: light, dark and system themes with the choice persisted; layouts verified at 1440 and at a Pixel 7 viewport; and the theme toggle carries explicit accessible labels. These are covered by automated tests, so they do not regress silently.

### Slide 19 - Security architecture

**TIMING 15:30-16:10 (40 s).**

Six controls. Passwords are Argon2id; sessions are server-side with hashed tokens, so a database leak does not hand over live sessions; CSRF is a session-bound token echoed in a header; and RBAC is checked inside handlers, which is why the 403s hold even with a valid session. Throttling is per IP and email, and the response carries Retry-After. The bottom band is the part I would invite you to test: those are outputs we observed, not settings we intended.

### Slide 20 - Data governance and trust boundaries

**TIMING 16:10-16:50 (40 s).**

Governance, stated plainly. Every dataset has a state and an approval flag; the credentialed datasets are not requested or blocked, and the synthetic panel is what we actually use. The model registry keeps a rejected and a candidate entry, neither usable for inference. On the right, the trust boundaries, and the sentence I want on the record: no clinical validation, no diagnostic accuracy, no outcome claim. We are not asking you to accept a number we cannot defend.

### Slide 21 - Results - what was run

**TIMING 16:50-17:35 (45 s).**

These are the numbers as of this build. Forty-four backend tests, twenty-two browser tests across desktop and a mobile viewport, forty-three scripted API checks, plus type checking, lint, production build and dependency audits. Twenty-seven documented API paths and twelve synthetic patients. On the right, what we have not verified - and I would rather say it than be caught by it: no clinical validation, no credentialed data, therefore no accuracy metric at all.

### Slide 22 - Limitations

**TIMING 17:35-18:20 (45 s).**

Four boundaries. Data: synthetic only. Model: none approved, so no accuracy claim is even possible. Clinical: nobody has validated these outputs against outcomes. Platform: free tier, an expiring database, one region, and throttling state held in process. None of these is hidden in the interface - the limitations document in the submission lists each one with its consequence.

### Slide 23 - Future scope

**TIMING 18:20-19:00 (40 s).**

The roadmap is sequential, not a wish list. Data access first, because nothing downstream is defensible without it. Then a model developed under a pre-registered protocol, then a silent retrospective evaluation, and only then a pilot. The rule at the bottom is the one we hold ourselves to: no model reaches a clinician before credentialing, calibration and a written protocol exist.

### Slide 24 - Conclusion

**TIMING 19:00-19:35 (35 s).**

To close: it is built, it is tested, and it is honest. Nine modules working end to end on synthetic data; deterministic, source-linked explanations; and a review decision that lands in an audit trail. And we are equally clear about the gap - no approved model, no credentialed data, no clinical validation. That is what a Stage 2 POC should look like: a defensible foundation, not a claim. Thank you - we are ready for your questions.

### Slide 25 - Q&A

**TIMING 19:35-20:00 (25 s).**

Q&A. Keep answers under 60 seconds, then check: 'does that answer it?'. Use the Q&A preparation document for the likely questions. If a question goes beyond evidence - for example asking for accuracy - the answer is the same each time: no approved model, therefore no accuracy claim; here is the gate that prevents one.**



### Slide 26 - Appendix A - live demonstration route

**Appendix. The live route is seven minutes and sits inside the module window of the twenty-minute slot, from 7:25 to 14:40; slides 10 to 16 stay on screen as signposts for the eight steps. The full step-by-step guide, with expected values and recovery actions, is `LIVE_DEMO_GUIDE.md`. Shown here only if the panel asks how the demonstration runs.**



### Slide 27 - Appendix B - evidence pack

**Appendix. Everything claimed in this deck has a document behind it. If a question needs depth, we can open the reference or the test that produced the number.**


