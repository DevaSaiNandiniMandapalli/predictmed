# PREDICTMED — Security Architecture

| Field | Value |
| --- | --- |
| Product | PREDICTMED — Agentic AI for Early Detection of CKD Deterioration |
| Team | DARKSEC · Virtusa Jatayu Season 6 · Stage 2 |
| Document version | 1.0 |
| Scope | Backend API (`backend/app`), Next.js frontend (`frontend/`), Render deployment configuration |
| Implementation files | `backend/app/security.py`, `backend/app/config.py`, `backend/app/main.py`, `backend/app/manage.py`, `backend/app/routers/auth.py`, `frontend/next.config.ts`, `frontend/components/AppShell.tsx` |
| Evidence | AI-10 … AI-17 and C-34 … C-43 in `POC_TESTING_REPORT.md` |

PREDICTMED processes laboratory results that can identify an individual's kidney function. The
security design therefore assumes patient data is sensitive, that the browser is untrusted, and that
the API is the only enforcement point. Every claim below was read out of the code and, where marked
"verified", reproduced against a running instance. Claims that are design-only are labelled as such.

---

## 1. Threats this design addresses

| Threat | Control (§ reference) |
| --- | --- |
| Credential theft from the database | Argon2id hashing (§3) |
| Offline session-token theft from the database | Only SHA-256 hashes of session tokens are stored (§4) |
| Session fixation / replay of a stolen cookie in a browser context | Server-side sessions, expiry, Hashed tokens, `HttpOnly` cookie, `SameSite=Lax` (§4) |
| Cross-site request forgery from a malicious page | Double-submit CSRF token compared in constant time (§5) |
| Horizontal/vertical privilege escalation | Role checks inside every mutating handler, not in the UI (§6) |
| Online password guessing | Per-(IP, email) failure counter with lockout (§7) |
| Credential stuffing across many accounts | **Not fully covered** — see §10 |
| Clickjacking and MIME sniffing | Response headers on both tiers (§8) |
| Silent or repudiated clinical decisions | Append-only audit trail for every state change (§9) |
| Unvalidated model presented as clinical advice | Readiness gate that reports `prediction_available: false` (§10) |
| Exposed API schema in production | Swagger/OpenAPI gated by `ENABLE_API_DOCS` (§8.4) |

Out of scope for the POC: network segregation, WAF, secrets-manager integration, database-level
encryption-at-rest configuration, and a formal penetration test. §10 lists these as remaining work.

---

## 2. Trust boundaries

```
┌─────────────┐   HTTPS    ┌──────────────────────┐   HTTPS    ┌────────────────────┐
│  Clinician  │───────────▶│  Next.js frontend    │───────────▶│  FastAPI backend   │
│  browser    │            │  (Render web service)│  /api/*    │  (Render service)  │
└─────────────┘            └──────────────────────┘            └─────────┬──────────┘
       │  pm_session (HttpOnly) + pm_csrf (readable)                     │ SQL (psycopg)
       │                                                                 ▼
       │                                                       ┌────────────────────┐
       └──────────── no direct database route ────────────────▶│  PostgreSQL        │
                                                               │  (Render, private) │
                                                               └────────────────────┘
```

| Boundary | Crossing | What is trusted |
| --- | --- | --- |
| Browser → frontend | HTTPS, cookies | Nothing. The UI renders what the API returns and mirrors permissions for layout only |
| Frontend → backend | Internal HTTP fetch through the `/api` rewrite | The `Origin` is terminal-controlled; cookies are forwarded, so the backend re-authenticates every request |
| Backend → database | Private connection string from the environment | The database is not internet-reachable; the backend is the only client |
| Backend → external services | None in the POC | No LLM provider, no model endpoint, no analytics call is made. `ai_provider` reports `disabled` |
| Operator → configuration | Render environment variables | Only operators can set them; the app never writes its own configuration except the documented rotation routine |

The browser never receives a database credential, a password hash, a session token in a response body,
or another patient's data through a client-side filter — every list is filtered server-side by the
query parameters of the request that produced it.

---

## 3. Password storage — Argon2id

`backend/app/security.py`:

```python
_hasher = PasswordHasher(time_cost=2, memory_cost=65536, parallelism=2)
```

* Algorithm: **Argon2id** (the `argon2-cffi` default variant), memory 64 MiB, 2 iterations, 2 lanes.
  This is the OWASP-recommended shape for an interactive login.
* Hashes carry their own parameters and salt (`$argon2id$v=19$m=65536,t=2,p=2$…`), so a future
  increase in cost can be applied by rehashing on next successful login without a migration.
* Verification failures are caught and normalised to `False`; a malformed stored hash cannot turn a
  login attempt into a `500`.
* Plaintext passwords are never logged. Audit entries store the action and the actor id, never the
  credential.
* **Verified**: all five seeded accounts store `$argon2id$` hashes (no MD5/SHA/bcrypt entries).
* Account creation outside the UI is possible only through the admin endpoint or the operator CLI
  (`python -m app.manage create-user`), both of which call `hash_password`.

---

## 4. Authentication and session management

### 4.1 Login flow

1. `POST /api/auth/login` with `{email, password}`.
2. The throttle key `"{client_ip}|{lowercased email}"` is checked first; a locked key returns
   `429` with `Retry-After` and writes `login.throttled`.
3. The user row is loaded; an unknown email and a wrong password both return the same
   `401 Invalid email or password` (no account enumeration through the login endpoint).
4. On success `create_session()` generates a 48-byte URL-safe token with `secrets.token_urlsafe`,
   stores **only** its SHA-256 digest, and sets two cookies.
5. The failure counter for the key is cleared, and `login.success` is audited with the client IP.

### 4.2 Session model

| Property | Value |
| --- | --- |
| Storage | `session_tokens` table: `user_id`, `token_hash`, `csrf_token`, `expires_at`, `created_at` |
| Cookie | `pm_session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `COOKIE_SECURE=true` |
| Lifetime | `SESSION_TTL_HOURS` = 12 h (cookie `Max-Age` matches) |
| Revocation | Row deletion on logout; deleting the row invalidates the cookie immediately |
| Expiry handling | An expired row is deleted on first use and the caller receives `401 Session expired` |
| Deactivation | `get_current_user` re-checks `user.is_active` on every request, so disabling an account ends its access without touching its sessions |
| Rotation | Password reset via `manage.py` / `apply_env_rotation()` deletes that user's sessions |

Because sessions are server-side, a stolen cookie can be revoked centrally, and a password change or
account deactivation takes effect on the next request. Only the digest is stored, so a leaked database
dump does not yield usable cookies.

### 4.3 Why not JWT

A JWT would have to be trusted without a database read, which prevents immediate revocation and forces
the role to be baked into an unrevocable token. The POC already has a database in every request path,
so a server-side session costs one indexed lookup and buys revocation, deactivation and auditability.

### 4.4 Logout

`POST /api/auth/logout` requires the session and a valid CSRF token, deletes the session row, clears
both cookies (`delete_cookie` with the same path) and writes `logout`. A stolen cookie that was never
logged out still expires within 12 hours.

---

## 5. CSRF protection

The application uses a **synchroniser-token** pattern: the token is stored on the session row and the
client echoes it back in a header, so the comparison never depends on a value the attacker can set:

* `pm_csrf` is readable by JavaScript (`HttpOnly` off) and is set with the same lifetime as the session; it
  is how the browser client and the e2e suite obtain the value.
* Every state-changing call must send that value in `X-CSRF-Token`.
* `csrf_protect()` compares the header and the session's stored `csrf_token` with
  `hmac.compare_digest` — a constant-time comparison, so the check cannot be timed.
* `GET`, `HEAD` and `OPTIONS` are exempt because they must not change state (verified by inspection of
  every router: no read endpoint mutates data).
* The token is regenerated with every new session, so it cannot be pre-seeded by an attacker.

Why this works here: `SameSite=Lax` already blocks cross-site `POST` cookies; the header check adds a
second, independently enforced condition. A cross-origin page can neither read `pm_csrf` nor set a
custom header on a credentialed request without CORS approval, and the allowed origins are an explicit
list.

**Verified**: a `POST` with a valid session but no `X-CSRF-Token` returns `403`; the same request with
the token succeeds.

---

## 6. Role-based access control (RBAC)

Four roles, one matrix, enforced in the backend:

| Capability | admin | reviewer | analyst | viewer |
| --- | --- | --- | --- | --- |
| Read patients, labs, trends, explanations, workflows, reviews, readiness, datasets, dashboard | ✔ | ✔ | ✔ | ✔ |
| Create/update patients, add/import laboratory records | ✔ | — | ✔ | — |
| Create, execute, cancel workflows | ✔ | — | ✔ | — |
| Record a clinical review decision | ✔ | ✔ | — | — |
| Read the audit log and action list | ✔ | — | — | — |
| Create user accounts | ✔ | — | — | — |

Implementation:

* `require_roles("admin")` is a FastAPI dependency on the audit endpoints; failure is `403
  Insufficient permissions`.
* Capability predicates (`can_write_labs`, `can_run_workflows`, `can_review`) are called **inside** the
  handler body before any write, so the rule cannot be bypassed by calling the endpoint directly:
  * `403 Your role cannot register patients` / `…cannot modify patients`
  * `403 Your role cannot add laboratory records` / `…cannot import laboratory records`
  * `403 Your role cannot execute workflows`
  * `403 Your role cannot record review decisions`
* `GET /api/auth/permissions` returns the same matrix to the client. `frontend/components/AppShell.tsx`
  uses it to hide navigation and disable actions; that is presentation only, and the backend refuses the
  same call regardless of what the UI shows.
* The restricted evaluator account `demo@predictmed.health` is an `analyst`: it can demonstrate the
  whole data and workflow path but cannot alter clinical decisions, read the audit log or create users.

**Verified**: viewer `POST /api/workflows/{id}/run` → `403`; analyst `POST /api/reviews/{id}` → `403`;
viewer `GET /api/audit` → `403`; admin equivalents succeed.

---

## 7. Login throttling

```python
login_key = f"{client.host}|{email.strip().lower()}"
```

| Parameter | Default | Setting |
| --- | --- | --- |
| Failures before lockout | 8 | `LOGIN_MAX_FAILURES` |
| Lockout window | 300 s | `LOGIN_LOCKOUT_SECONDS` |
| Scope | Per (client IP, email) | — |
| Reset | Successful login clears the key | — |
| Response | `429` + `Retry-After: <seconds>` + `login.throttled` audit entry | — |

**Verified**: nine consecutive failures for `probe-throttle@predictmed.health` returned
`401 ×8` then `429` with `Retry-After: 300`.

Design notes and limits:

* The counter is **in-process** (`threading.Lock` + dict) and is therefore per worker. On the current
  single free-tier instance that is the whole deployment. Horizontal scaling would need a shared store
  (Redis) — recorded as future work.
* Keys expire by pruning entries older than the window, so the dictionary cannot grow without bound.
* The key includes the email, so one IP cannot lock every account, and one account cannot be locked from
  every IP by a single attacker address. This deliberately does not implement global rate limiting;
  volumetric protection belongs to the hosting layer (§10).

---

## 8. Security headers

### 8.1 API (`backend/app/main.py`, `security_headers=True`)

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` (JSON only); a separate, wider policy is used for `/docs` and `/openapi.json` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `no-referrer` |
| `Permissions-Policy` | `geolocation=(), microphone=(), camera=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` — only when `COOKIE_SECURE=true`, i.e. only over HTTPS |

Headers are set with `setdefault`, so a specific route (Swagger) can supply its own CSP without being
overwritten.

### 8.2 Frontend (`frontend/next.config.ts`)

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; form-action 'self';
  frame-ancestors 'none'; base-uri 'self'; object-src 'none'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), microphone=(), camera=()
Cross-Origin-Opener-Policy: same-origin
Strict-Transport-Security: max-age=31536000; includeSubDomains   # production only
```

`connect-src 'self'` is sufficient because browser calls go to the same origin and are rewritten
server-side to the API. `poweredByHeader: false` removes the `X-Powered-By: Next.js` fingerprint.

**Verified** with `curl -I` against both tiers: all listed headers present on the API (`csp=True
frame=DENY`) and on the Next.js production build.

### 8.3 Cookies

| Cookie | HttpOnly | SameSite | Secure (prod) | Purpose |
| --- | --- | --- | --- | --- |
| `pm_session` | yes | Lax | yes | Session handle (opaque, 64 chars) |
| `pm_csrf` | no (by design) | Lax | yes | Double-submit token |

**Verified** locally: `pm_session` carries `HttpOnly`, `SameSite=lax`, `Max-Age=43200`; locally
`Secure` is absent because `COOKIE_SECURE=false` for `http://127.0.0.1`. Render sets
`COOKIE_SECURE=true`, so the deployed cookies are `Secure` and HSTS is emitted.

### 8.4 API documentation gating

`ENABLE_API_DOCS` (default `true` for development) controls `docs_url` and `openapi_url`. With it
`false`, FastAPI serves neither route.

**Verified**: with `ENABLE_API_DOCS=false`, `/docs` → `404`, `/openapi.json` → `404`, while
`/api/health` → `200`.

### 8.5 CORS

`CORSMiddleware` with `allow_origins=settings.cors_origins` (an explicit list, never `*`),
`allow_credentials=True`. In production the list is `["https://predictmed-web.onrender.com"]`; locally
it is `http://localhost:3000` and `http://127.0.0.1:3000`.

---

## 9. Audit logging

Every state change writes an `audit_logs` row **before** the caller's response is produced
(`audit()` commits immediately, so an entry survives a later failure in the same request).

| Column | Content |
| --- | --- |
| `actor_id` | User id, `NULL` for unauthenticated events (failed logins) |
| `action` | Dotted verb, e.g. `workflow.executed` |
| `entity_type`, `entity_id` | What was touched (`patient` 1, `workflow` 4, `lab_record` 13 …) |
| `detail_json` | Action-specific context (patient code, changed fields, counts, decision) |
| `ip_address` | `request.client.host` |
| `created_at` | UTC timestamp |

Recorded actions (the `GET /api/audit/actions` list is derived from the table):

| Action | Written when |
| --- | --- |
| `login.success` | Credentials accepted |
| `login.failed` | Wrong password or unknown account |
| `login.throttled` | Locked-out attempt |
| `logout` | Session ended |
| `user.created` | Admin created an account |
| `patient.created`, `patient.updated` | Patient registered or amended |
| `lab.created`, `lab.imported` | Laboratory record added; bulk import with counts |
| `workflow.created`, `workflow.executed`, `workflow.cancelled` | Workflow lifecycle |
| `review.approved`, `review.returned` | Clinical decision, with the reviewer |

Access control: the write path is internal (no endpoint creates audit rows), the table is append-only
from the application's perspective — no endpoint updates or deletes entries — and reads are restricted
to `admin` by `require_roles("admin")`.

Deliberate limits: audit rows are not hash-chained and not shipped to external storage, so an operator
with database write access could alter history. Append-only at the database role level and export to
immutable storage are future work (§10).

---

## 10. Data protection and privacy posture

| Aspect | Current POC behaviour |
| --- | --- |
| Data in the system | Synthetic longitudinal renal panels seeded by `python -m app.seed`; the UI labels them "Synthetic demo record for POC validation" |
| Real patient data | None. No credentialed dataset (MIMIC-IV, eICU-CRD) has been downloaded or loaded |
| Database location | Render PostgreSQL in `ohio`, reachable only by the API service over Render's private network |
| Transport | TLS on both public hops; the API and database talk over Render's internal network |
| At-rest encryption | Provided by the hosting platform's volume encryption; **not independently configured or verified by the team** |
| Backups | Render's managed plan provides them; **not configured or tested by the team** |
| Data retention | POC data is disposable; dataset renewal/expiry is documented in the architecture document |
| Access to the database | Only operators with Render dashboard access; no shared credentials in the repository |
| Secrets in the repository | No production secret is committed. `DATABASE_URL` and seed passwords come from environment variables. **Caveat:** the previously exposed development password was removed from the UI and README but remains the local-development fallback in `backend/app/seed.py` and in three Playwright specs; it is never used when `ENVIRONMENT=production`. A rotation procedure is documented |
| Logs | Application logs contain request paths and errors, not passwords or tokens; audit `detail_json` never includes credentials |
| PII minimisation | Patients are identified by `patient_code`, `sex`, `birth_year` and free-text notes. No name, address, MRN or contact detail is modelled |
| Export | No export or download endpoint exists in the POC |

### 10.1 Secrets management

* Configuration comes from `pydantic-settings`, so every value can be supplied by environment variable
  and none has a production default.
* `python -m app.manage` provides `list-users`, `set-password` and `create-user` for operator work
  without a privileged UI.
* `apply_env_rotation()` (called at startup only when `ENVIRONMENT=production`) rehashes the password of
  the address named in `ROTATE_PASSWORD_EMAIL` from `ROTATE_PASSWORD_VALUE`, deletes that user's
  sessions, and is a no-op when the variables are absent. This allows a credential rotation through the
  hosting dashboard without shell access.
* `SEED_DEMO_PASSWORD` allows the seeded accounts to be created with a deployment-specific password
  instead of the development one.

### 10.2 Clinical safety as a security property

The platform refuses to produce a prediction without an approved model: `/api/readiness` reports
`prediction_available: false`, lists four blockers, and `/api/health` reports `model_registry:
blocked`. A workflow that cannot assemble sufficient evidence ends in `blocked` rather than in a
plausible-looking guess. Explanations are deterministic and source-linked with an
`evidence_fingerprint`, which is what makes a review decision auditable.

---

## 11. Remaining security limitations

Stated plainly, because an evaluator will ask:

1. **No multi-factor authentication.** A password plus a session cookie is the only factor.
2. **No password-strength enforcement beyond a minimum length** (8 characters at the schema level);
   there is no breached-password check and no forced rotation for normal accounts.
3. **Throttling is per instance.** In-process counters do not survive a restart and are not shared
   between workers or instances.
4. **No global rate limiting or bot protection.** Entity-level throttling exists; volumetric abuse must
   be handled by the platform or a CDN/WAF.
5. **Sessions are not bound to a device or IP.** A stolen cookie is valid until logout or expiry (≤12 h).
   There is no concurrent-session cap and no "sign out everywhere" button in the UI (an operator can
   delete rows; the documented password rotation does it for one account).
6. **No automated dependency scanning in CI.** `pip-audit` and `npm audit` were run manually and are
   clean at the time of writing; no workflow enforces that on each push.
7. **No content-security-policy nonces.** `script-src 'unsafe-inline'` is required by the current
   Next.js inline bootstrap; moving to nonce-based CSP is future work.
8. **Single-role accounts.** One role per user; no per-patient assignment, so any authenticated role can
   read every patient in the POC dataset. Real deployment needs purpose-based access and consent
   scoping.
9. **Audit trail is mutable by a database operator** and has no external sink.
10. **No penetration test, no formal threat model review by a security professional, and no
    vulnerability-disclosure process.** The functional security checks in
    `POC_TESTING_REPORT.md` are developer-run evidence, not an audit.
11. **Encryption at rest and backups are platform defaults**, not independently verified controls.
12. **Render free-tier operational limits** (sleep after ~15 minutes idle, cold start) are availability
    concerns rather than security ones, but they mean the deployment is not a production-grade
    environment.
13. **Documentation gating is opt-in.** `ENABLE_API_DOCS` defaults to `true`, so a deployment that
    forgets to set it `false` publishes its schema.
14. **The development seed password is still present in the e2e specifications** for local test runs; it
    is not used by the deployed environment, which sets `SEED_DEMO_PASSWORD`, but a repository reader can
    see it. Treating it as a non-secret is only acceptable while the data is synthetic.

Item 14 and the earlier exposed administrator password are the two credential housekeeping tasks this
document does not close on its own: the live rotation must be performed by the account owner through the
Render dashboard using the documented procedure, and it is not claimed as done here.

---

## 12. Verification summary

| Control | Evidence |
| --- | --- |
| Argon2id hashes for every account | database inspection, all rows `$argon2id$` |
| Session cookie flags | `Set-Cookie` header capture (§8.3) |
| CSRF enforced on writes | `403` without header, success with it |
| RBAC enforced server-side | viewer/analyst `403` cases |
| Throttle after 8 failures | `429` + `Retry-After: 300` |
| Security headers on both tiers | `curl -I` capture |
| Swagger gated | `/docs` 404 with `ENABLE_API_DOCS=false` |
| Audit coverage | `GET /api/audit/actions` and per-action rows |
| Readiness gate | `/api/readiness` blocked, `prediction_available: false` |
| No secrets in tracked files | repository search for the removed password returns no match in UI, README or docs |

Deployment-level steps that remain outside this document's evidence are listed in the Stage 2
submission-readiness checklist.
