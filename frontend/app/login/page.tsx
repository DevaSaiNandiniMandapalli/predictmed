"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api";
import { Icon } from "@/components/Icon";
import { HeartVisual } from "@/components/HeartVisual";
import { ThemeToggle } from "@/components/ThemeToggle";

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@predictmed.health", scope: "Full access, audit & users" },
  { role: "Reviewer", email: "reviewer@predictmed.health", scope: "Clinical review decisions" },
  { role: "Analyst", email: "analyst@predictmed.health", scope: "Patients, labs, workflows" },
  { role: "Viewer", email: "viewer@predictmed.health", scope: "Read-only access" },
];

export default function LoginPage() {
  const { login, user, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);

  useEffect(() => {
    if (!submitting) return;
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => { clearTimeout(timer); setSlow(false); };
  }, [submitting]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim()) nextErrors.email = "Enter your work email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = "Enter a valid email address.";
    if (!password) nextErrors.password = "Enter your password.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative isolate min-h-screen bg-[var(--bg)] lg:grid lg:grid-cols-[1.05fr_1fr]">
      <div className="app-ambient" aria-hidden="true">
        <span className="blob-a" />
        <span className="blob-b" />
      </div>
      <div className="absolute right-3 top-3 z-20">
        <ThemeToggle />
      </div>

      <section className="brand-panel relative z-10 hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <span className="brand-orb absolute -left-24 top-10 h-80 w-80 rounded-full" />
          <span className="brand-orb brand-orb-2 absolute -right-16 bottom-0 h-96 w-96 rounded-full" />
          <svg className="absolute inset-x-0 top-1/3 h-56 w-full opacity-25" viewBox="0 0 800 200" fill="none">
            <path
              d="M0 120 H120 l18 -30 14 60 16 -46 12 16 H300 l14 -10 10 10 H420 l16 -24 12 48 14 -34 10 10 H580 l16 -40 14 70 16 -54 12 24 H800"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <HeartVisual className="pointer-events-none absolute right-0 top-0 z-0 hidden w-[14rem] xl:block 2xl:w-[16rem]" />

        <div className="relative">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 text-white ring-1 ring-inset ring-white/25 backdrop-blur">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 13h3l2-6 3.5 12 2.5-9 2 3h5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">PREDICTMED</p>
              <p className="text-[0.65rem] font-medium uppercase tracking-[0.16em] text-white/60">Renal Intelligence Platform</p>
            </div>
          </div>

          <h1 className="mt-14 max-w-xl text-[2.6rem] font-semibold leading-[1.08] tracking-tight text-white xl:max-w-[30rem] xl:pr-56">
            Explainable renal evidence, prepared for human review.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/70 xl:pr-56">
            PREDICTMED organises longitudinal eGFR and creatinine records, assesses data quality, and routes deterministic
            evidence summaries to authorised clinicians. It never diagnoses, stages or recommends treatment.
          </p>

          <ul className="mt-10 grid max-w-lg gap-3 sm:grid-cols-2">
            {[
              { icon: "trend" as const, label: "Longitudinal trend analysis" },
              { icon: "explain" as const, label: "Source-linked explanations" },
              { icon: "workflow" as const, label: "8-stage agentic workflow" },
              { icon: "shield" as const, label: "RBAC, CSRF & audit trail" },
            ].map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur-sm"
              >
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/15 text-white">
                  <Icon name={item.icon} size={15} />
                </span>
                <span className="text-xs font-medium text-white/85">{item.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.7rem] text-white/60">
          <span className="font-medium text-white/85">DARKSEC · Virtusa Jatayu Season 6</span>
          <span aria-hidden="true">•</span>
          <span>Human-in-the-loop by design</span>
          <span aria-hidden="true">•</span>
          <span>Module 07 POC</span>
        </div>
      </section>

      <section className="relative z-10 flex min-h-screen flex-col justify-center px-5 py-12 sm:px-10 lg:min-h-0 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center justify-between gap-3 lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)] text-[var(--accent-ink)]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M3 13h3l2-6 3.5 12 2.5-9 2 3h5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--ink)]">PREDICTMED</p>
                <p className="text-[0.62rem] uppercase tracking-[0.14em] text-[var(--ink-muted)]">Renal Intelligence</p>
              </div>
            </div>
            <HeartVisual className="h-16 w-16 shrink-0" />
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">Welcome back</h2>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">Sign in with your PREDICTMED account to access patient evidence.</p>

          {/* Inputs deliberately have no name attributes: React state holds the values, and a
              native submit before hydration must not put credentials in the query string. */}
          <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
            {error ? (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2.5">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-[var(--danger)]" />
                <p className="text-xs text-[var(--ink-soft)]">{error}</p>
              </div>
            ) : null}

            <div>
              <label htmlFor="email" className="label">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                className="input"
                placeholder="you@hospital.org"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "email-error" : undefined}
                disabled={submitting}
              />
              {fieldErrors.email ? <p id="email-error" className="mt-1 text-xs text-[var(--danger)]">{fieldErrors.email}</p> : null}
            </div>

            <div>
              <label htmlFor="password" className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="input pr-11"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "password-error" : undefined}
                  disabled={submitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-0 grid w-10 place-items-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  tabIndex={0}
                >
                  <Icon name={showPassword ? "eyeOff" : "eye"} size={16} />
                </button>
              </div>
              {fieldErrors.password ? <p id="password-error" className="mt-1 text-xs text-[var(--danger)]">{fieldErrors.password}</p> : null}
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--accent-ink)]/40 border-t-[var(--accent-ink)]" />
                  {slow ? "Waking the secure service…" : "Signing in…"}
                </>
              ) : (
                <>Sign in <Icon name="arrowRight" size={16} /></>
              )}
            </button>
            {submitting && slow ? (
              <p role="status" className="text-center text-xs text-[var(--ink-muted)]">
                The service was idle and is starting up. This can take up to a minute — please keep this page open.
              </p>
            ) : null}
          </form>

          <div className="mt-7 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3">
            <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              <Icon name="info" size={13} /> Demo environment · synthetic data
            </p>
            <ul className="mt-2 space-y-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <li key={account.email} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <button
                    type="button"
                    onClick={() => { setEmail(account.email); setPassword("PredictMed#2026"); setError(null); }}
                    className="text-left text-xs font-medium text-[var(--accent-strong)] hover:underline"
                    title={`Use ${account.role} demo account`}
                  >
                    {account.role}
                  </button>
                  <span className="min-w-0 truncate text-[0.7rem] text-[var(--ink-muted)]">{account.email}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[0.68rem] text-[var(--ink-muted)]">
              Shared demo password: <span className="mono">PredictMed#2026</span> — select a role to fill the form.
            </p>
          </div>

          <p className="mt-6 text-center text-[0.68rem] leading-relaxed text-[var(--ink-muted)]">
            Access is monitored and audited. Unauthorised use is prohibited.
          </p>
        </div>
      </section>
    </div>
  );
}
