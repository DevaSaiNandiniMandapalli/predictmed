"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { LabRecord, PatientDetail } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, Field, ErrorPanel, SkeletonLines } from "@/components/ui";
import { useToast } from "@/components/Toast";

const TODAY = new Date().toISOString().slice(0, 10);

export default function NewLabRecordPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { push } = useToast();
  const { data: patient, loading, error, reload } = useResource<PatientDetail>(`/api/patients/${id}`);

  const [date, setDate] = useState(TODAY);
  const [egfr, setEgfr] = useState("");
  const [creatinine, setCreatinine] = useState("");
  const [unit, setUnit] = useState("umol/L");
  const [sourceRef, setSourceRef] = useState("manual-entry");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!date) next.date = "Observation date is required.";
    else if (date > TODAY) next.date = "Observation date cannot be in the future.";
    const egfrValue = egfr.trim() === "" ? null : Number(egfr);
    const creatinineValue = creatinine.trim() === "" ? null : Number(creatinine);
    if (egfrValue === null && creatinineValue === null) next.values = "Provide an eGFR value, a creatinine value, or both.";
    if (egfrValue !== null && (!Number.isFinite(egfrValue) || egfrValue <= 0 || egfrValue > 200)) next.egfr = "eGFR must be greater than 0 and at most 200.";
    if (creatinineValue !== null && (!Number.isFinite(creatinineValue) || creatinineValue <= 0 || creatinineValue > 5000)) next.creatinine = "Creatinine must be greater than 0 and at most 5000.";
    if (!sourceRef.trim()) next.sourceRef = "A source reference is required for provenance.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      await api<LabRecord>(`/api/patients/${id}/labs`, {
        method: "POST",
        body: {
          observation_date: date,
          egfr: egfrValue,
          creatinine: creatinineValue,
          creatinine_unit: unit,
          source_ref: sourceRef.trim(),
        },
      });
      push({ tone: "success", title: "Laboratory record added", description: "Trends and explanations are recalculated from the stored data." });
      router.push(`/patients/${id}/labs`);
    } catch (err) {
      const message = errorMessage(err);
      setErrors({ form: message });
      push({ tone: "error", title: "Could not add record", description: message });
    } finally {
      setBusy(false);
    }
  };

  if (loading && !patient) return <div className="space-y-4"><SkeletonLines rows={4} /><SkeletonLines rows={6} /></div>;
  if (error || !patient) return <ErrorPanel message={error ?? "Patient not found"} onRetry={reload} />;

  return (
    <>
      <PageHeader
        eyebrow={`Patient ${patient.patient_code}`}
        title="Add laboratory result"
        description="Record a single observation. Values are stored exactly as entered, with the unit and source reference preserved."
        breadcrumbs={[
          { label: "Patients", href: "/patients" },
          { label: patient.patient_code, href: `/patients/${patient.id}` },
          { label: "Laboratory records", href: `/patients/${patient.id}/labs` },
          { label: "Add result" },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <SectionCard title="Observation" description="At least one measurement is required.">
          <form onSubmit={submit} className="space-y-4" noValidate>
            {errors.form ? (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2.5">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-[var(--danger)]" />
                <p className="text-xs text-[var(--ink-soft)]">{errors.form}</p>
              </div>
            ) : null}
            <Field label="Observation date" htmlFor="observation-date" required error={errors.date}>
              <input id="observation-date" type="date" className="input" max={TODAY} value={date} onChange={(event) => setDate(event.target.value)} disabled={busy} />
            </Field>
            {errors.values ? (
              <p role="alert" className="text-xs text-[var(--danger)]">{errors.values}</p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="eGFR (mL/min/1.73m²)" htmlFor="egfr" error={errors.egfr} hint="Optional if creatinine is provided.">
                <input id="egfr" className="input" inputMode="decimal" value={egfr} onChange={(event) => setEgfr(event.target.value)} placeholder="42.5" disabled={busy} />
              </Field>
              <Field label="Creatinine" htmlFor="creatinine" error={errors.creatinine} hint="Stored in the unit you select below.">
                <div className="flex gap-2">
                  <input id="creatinine" className="input" inputMode="decimal" value={creatinine} onChange={(event) => setCreatinine(event.target.value)} placeholder="128" disabled={busy} />
                  <select aria-label="Creatinine unit" className="input w-32" value={unit} onChange={(event) => setUnit(event.target.value)} disabled={busy}>
                    <option value="umol/L">µmol/L</option>
                    <option value="mg/dL">mg/dL</option>
                  </select>
                </div>
              </Field>
            </div>
            <Field label="Source reference" htmlFor="source-ref" required error={errors.sourceRef} hint="Where the result came from, e.g. lab-system-export or manual-entry.">
              <input id="source-ref" className="input mono" value={sourceRef} onChange={(event) => setSourceRef(event.target.value)} maxLength={128} disabled={busy} />
            </Field>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? "Saving…" : <><Icon name="plus" size={15} /> Save record</>}
              </button>
              <Link href={`/patients/${patient.id}/labs`} className="btn btn-secondary">Cancel</Link>
            </div>
          </form>
        </SectionCard>
        <SectionCard title="Units are never converted" bodyClassName="p-4">
          <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
            Creatinine is stored exactly as recorded, together with its unit. Trend analysis keeps µmol/L and mg/dL series
            separate, so a value is never silently reinterpreted.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-[var(--ink-muted)]">
            A record with the same observation date and source reference already exists for this patient? The backend rejects
            the duplicate so provenance stays unambiguous.
          </p>
        </SectionCard>
      </div>
    </>
  );
}
