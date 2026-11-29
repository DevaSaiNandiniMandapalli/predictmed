"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Workflow } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, Field, ErrorPanel } from "@/components/ui";
import { PatientSelect } from "@/components/PatientSelect";
import { useToast } from "@/components/Toast";

const TODAY = new Date().toISOString().slice(0, 10);

const STAGES = [
  "Patient Context Retrieval",
  "Laboratory Data Retrieval",
  "Data Quality Assessment",
  "Trend Analysis",
  "Explanation Retrieval",
  "Evidence Summary Preparation",
  "Human Review Routing",
  "Audit Completion",
];

export default function NewWorkflowPage() {
  const router = useRouter();
  const { permissions } = useAuth();
  const { push } = useToast();
  const [patientId, setPatientId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!patientId) next.patient = "Select a patient.";
    if (dateFrom && dateTo && dateFrom > dateTo) next.range = "The start date must be on or before the end date.";
    if (!dateFrom && dateTo) next.range = "Provide a start date, or leave both blank for the full history.";
    if (dateFrom && dateFrom > TODAY) next.range = "The start date cannot be in the future.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const workflow = await api<Workflow>("/api/workflows", {
        method: "POST",
        body: { patient_id: Number(patientId), date_from: dateFrom || null, date_to: dateTo || null, run_now: true },
      });
      push({ tone: "success", title: `Workflow #${workflow.id} finished`, description: `Status: ${workflow.status.replace(/_/g, " ")}.` });
      router.push(`/workflows/${workflow.id}`);
    } catch (err) {
      const message = errorMessage(err);
      setErrors({ form: message });
      push({ tone: "error", title: "Workflow could not run", description: message });
    } finally {
      setBusy(false);
    }
  };

  if (permissions && !permissions.can_run_workflows) {
    return (
      <>
        <PageHeader title="Create workflow" breadcrumbs={[{ label: "Intelligent Workflows" }, { label: "Create Workflow" }]} />
        <ErrorPanel message="Your role cannot start workflows. Ask an administrator for the analyst or admin role." />
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Intelligent workflows"
        title="Create workflow"
        description="The run executes synchronously through eight stages and stores every stage output for audit."
        breadcrumbs={[{ label: "Intelligent Workflows", href: "/workflows" }, { label: "Create Workflow" }]}
      />

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <SectionCard title="Run parameters">
          <form onSubmit={submit} className="space-y-4" noValidate>
            {errors.form ? (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2.5">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-[var(--danger)]" />
                <p className="text-xs text-[var(--ink-soft)]">{errors.form}</p>
              </div>
            ) : null}
            <Field label="Patient" htmlFor="wf-patient" required error={errors.patient}>
              <PatientSelect value={patientId} onChange={setPatientId} id="wf-patient" allowAll={false} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Observation period from" htmlFor="wf-from" error={errors.range} hint="Optional. Blank includes the full stored history.">
                <input id="wf-from" type="date" className="input" value={dateFrom} max={dateTo || TODAY} onChange={(event) => setDateFrom(event.target.value)} disabled={busy} />
              </Field>
              <Field label="Observation period to" htmlFor="wf-to" error={errors.range} hint="Optional.">
                <input id="wf-to" type="date" className="input" value={dateTo} min={dateFrom || undefined} max={TODAY} onChange={(event) => setDateTo(event.target.value)} disabled={busy} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? "Running eight stages…" : <><Icon name="play" size={15} /> Run workflow</>}
              </button>
              <Link href="/workflows" className="btn btn-secondary">Cancel</Link>
            </div>
            <p className="text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
              Duplicate execution is refused by the backend once a run is running or completed. If the patient has no observations in the
              selected period, the run ends as blocked with an explicit reason rather than inventing data.
            </p>
          </form>
        </SectionCard>

        <SectionCard title="What the run will do" description="Eight deterministic stages, executed in order." bodyClassName="p-4">
          <ol className="space-y-2.5">
            {STAGES.map((stage, index) => (
              <li key={stage} className="flex items-center gap-3 text-xs text-[var(--ink-soft)]">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[var(--line-strong)] bg-[var(--surface-2)] text-[0.65rem] font-semibold text-[var(--ink-muted)]">{index + 1}</span>
                {stage}
              </li>
            ))}
          </ol>
        </SectionCard>
      </div>
    </>
  );
}
