"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Explanation, PatientDetail } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, EmptyState, Badge } from "@/components/ui";
import { PatientSelect } from "@/components/PatientSelect";
import { ExplanationView } from "@/components/ExplanationView";

export default function ExplainabilityPage() {
  const [patientId, setPatientId] = useState("");

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("patient");
    if (initial && /^\d+$/.test(initial)) setPatientId(initial);
  }, []);

  const patient = useResource<PatientDetail>(patientId ? `/api/patients/${patientId}` : "");
  const explanation = useResource<Explanation>(patientId ? `/api/patients/${patientId}/explanation` : "");

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Explainability"
        description="Every number the system shows is traceable to a stored measurement. Measured, calculated, warned and blocked are kept visually separate."
        breadcrumbs={[{ label: "Analytics" }, { label: "Explainability" }]}
      />

      <SectionCard title="Select a patient" className="mb-6">
        <div className="max-w-md">
          <PatientSelect value={patientId} onChange={setPatientId} label="Patient" />
        </div>
      </SectionCard>

      {!patientId ? (
        <SectionCard bodyClassName="p-0">
          <EmptyState icon="info" title="Choose a patient" description="Explanations are generated deterministically from that patient's stored laboratory observations. No language model is involved." />
        </SectionCard>
      ) : explanation.loading && !explanation.data ? (
        <div className="space-y-4"><SkeletonLines rows={5} /><SkeletonLines rows={8} /></div>
      ) : explanation.error ? (
        <ErrorPanel message={explanation.error} onRetry={explanation.reload} />
      ) : !explanation.data ? (
        <ErrorPanel message="No explanation returned for this patient." onRetry={explanation.reload} />
      ) : (
        <div className="space-y-6">
          <SectionCard bodyClassName="p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">Explanation for</p>
                <p className="mt-1 text-lg font-semibold text-[var(--ink)]">
                  {patient.data ? <Link href={`/patients/${patient.data.id}`} className="hover:text-[var(--accent-strong)]">{explanation.data.patient_code}</Link> : explanation.data.patient_code}
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">Generated from stored records: {explanation.data.generated_from.join(" · ")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">Deterministic</Badge>
                <Badge tone="info">Source-linked</Badge>
                <button type="button" onClick={explanation.reload} className="btn btn-secondary btn-sm"><Icon name="refresh" size={14} /> Recompute</button>
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">Evidence fingerprint</p>
              <p className="mono mt-1 break-all text-xs text-[var(--ink-soft)]">{explanation.data.evidence_fingerprint}</p>
              <p className="mt-1 text-[0.7rem] text-[var(--ink-muted)]">If stored observations change, this fingerprint changes and any workflow evidence prepared earlier is flagged.</p>
            </div>
          </SectionCard>

          <ExplanationView explanation={explanation.data} />

          {patient.data ? (
            <div className="flex flex-wrap gap-2">
              <Link href={`/patients/${patient.data.id}`} className="btn btn-secondary btn-sm">Patient profile</Link>
              <Link href={`/patients/${patient.data.id}/labs`} className="btn btn-secondary btn-sm">Laboratory records</Link>
              <Link href="/trends" className="btn btn-secondary btn-sm">Trend analysis</Link>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
