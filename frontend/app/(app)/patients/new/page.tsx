"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { PatientDetail } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, Field } from "@/components/ui";
import { useToast } from "@/components/Toast";

const CURRENT_YEAR = new Date().getFullYear();

export default function NewPatientPage() {
  const router = useRouter();
  const { push } = useToast();
  const [code, setCode] = useState("");
  const [sex, setSex] = useState("unknown");
  const [birthYear, setBirthYear] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) next.code = "Patient code is required.";
    else if (!/^[A-Z0-9-]{3,32}$/.test(cleanCode)) next.code = "Use 3–32 characters: letters, digits or hyphens only.";
    const year = Number(birthYear);
    if (!birthYear) next.birthYear = "Birth year is required.";
    else if (!Number.isInteger(year) || year < 1900 || year > CURRENT_YEAR) next.birthYear = `Enter a year between 1900 and ${CURRENT_YEAR}.`;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const patient = await api<PatientDetail>("/api/patients", {
        method: "POST",
        body: { patient_code: cleanCode, sex, birth_year: year, notes: notes.trim() || null },
      });
      push({ tone: "success", title: "Patient registered", description: `${cleanCode} was added to the directory.` });
      router.push(`/patients/${patient.id}`);
    } catch (err) {
      const message = errorMessage(err);
      setErrors({ form: message });
      push({ tone: "error", title: "Could not register patient", description: message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Patient management"
        title="Register patient"
        description="Create a minimal, de-identified patient record. Only synthetic or de-identified data may be entered in this demonstration environment."
        breadcrumbs={[{ label: "Patients", href: "/patients" }, { label: "Add patient" }]}
      />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <SectionCard title="Patient details" description="The backend enforces duplicate-code checks and validation.">
          <form onSubmit={submit} className="space-y-4" noValidate>
            {errors.form ? (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2.5">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-[var(--danger)]" />
                <p className="text-xs text-[var(--ink-soft)]">{errors.form}</p>
              </div>
            ) : null}
            <Field label="Patient code" htmlFor="patient-code" required error={errors.code} hint="Uppercase letters, digits and hyphens. Must be unique.">
              <input
                id="patient-code"
                className="input"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="PT-1054"
                autoComplete="off"
                disabled={busy}
                aria-invalid={Boolean(errors.code)}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Sex" htmlFor="sex" required>
                <select id="sex" className="input" value={sex} onChange={(event) => setSex(event.target.value)} disabled={busy}>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                  <option value="unknown">Unknown / not recorded</option>
                </select>
              </Field>
              <Field label="Birth year" htmlFor="birth-year" required error={errors.birthYear} hint="Used only for evidence provenance; no exact date is stored.">
                <input
                  id="birth-year"
                  className="input"
                  inputMode="numeric"
                  value={birthYear}
                  onChange={(event) => setBirthYear(event.target.value.replace(/[^0-9]/g, "").slice(0, 4))}
                  placeholder="1972"
                  disabled={busy}
                  aria-invalid={Boolean(errors.birthYear)}
                />
              </Field>
            </div>
            <Field label="Notes" htmlFor="notes" hint="Optional. Do not enter identifiable information.">
              <textarea
                id="notes"
                className="input min-h-24 resize-y"
                maxLength={1000}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={busy}
                placeholder="De-identified context, e.g. referred for longitudinal renal monitoring."
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-current/40 border-t-current" /> Registering…</> : <><Icon name="plus" size={15} /> Register patient</>}
              </button>
              <Link href="/patients" className="btn btn-secondary">Cancel</Link>
            </div>
          </form>
        </SectionCard>
        <div className="space-y-4">
          <SectionCard title="What happens next" bodyClassName="p-4">
            <ol className="space-y-3 text-xs leading-relaxed text-[var(--ink-soft)]">
              {[
                "The record is created with status active and an audit entry is written.",
                "Laboratory results can then be added manually, by CSV import, or both.",
                "Trend analysis and explanations become available once observations exist.",
                "An agentic workflow can be created to prepare a reviewable evidence summary.",
              ].map((step, index) => (
                <li key={step} className="flex gap-2.5">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[0.65rem] font-semibold text-[var(--accent-strong)]">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </SectionCard>
          <SectionCard title="Data protection" bodyClassName="p-4">
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              This demonstration instance is seeded with synthetic records only. Access is role-based, every write is audit-logged,
              and patient identifiers are limited to a study code.
            </p>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
