"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Paged, PatientDetail, PatientSummary } from "@/lib/types";
import { formatNumber, signed } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, StatCard, ErrorPanel, SkeletonLines, EmptyState } from "@/components/ui";
import { PatientSelect } from "@/components/PatientSelect";
import { TrendView } from "@/components/TrendView";
import { DataQualityPanel } from "@/components/DataQuality";

export default function TrendsPage() {
  const [patientId, setPatientId] = useState("");
  const patient = useResource<PatientDetail>(patientId ? `/api/patients/${patientId}` : "");
  const directory = useResource<Paged<PatientSummary>>("/api/patients?page_size=6&status=all&sort=records");

  const detail = patientId ? patient.data : null;

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Trend analysis"
        description="Longitudinal eGFR and creatinine series computed by the Module 02 engine from stored observations only."
        breadcrumbs={[{ label: "Analytics" }, { label: "Trend Analysis" }]}
      />

      <SectionCard title="Select a patient" className="mb-6">
        <div className="max-w-md">
          <PatientSelect value={patientId} onChange={setPatientId} label="Patient" />
        </div>
      </SectionCard>

      {!patientId ? (
        <SectionCard title="Patients with recorded history" bodyClassName="p-0">
          {directory.loading && !directory.data ? (
            <div className="p-5"><SkeletonLines rows={6} /></div>
          ) : directory.error ? (
            <div className="p-5"><ErrorPanel message={directory.error} onRetry={directory.reload} /></div>
          ) : directory.data && directory.data.items.length > 0 ? (
            <ul className="divide-y divide-[var(--line)]">
              {directory.data.items.map((entry) => (
                <li key={entry.id}>
                  <button type="button" onClick={() => setPatientId(String(entry.id))} className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--surface-2)] focus-visible:bg-[var(--surface-2)]">
                    <span className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--surface-3)] text-xs font-semibold text-[var(--ink-soft)]">{entry.patient_code.slice(-2)}</span>
                      <span>
                        <span className="block text-sm font-medium text-[var(--ink)]">{entry.patient_code}</span>
                        <span className="block text-xs text-[var(--ink-muted)]">{entry.record_count} records · {entry.has_history ? "trend available" : "insufficient history"}</span>
                      </span>
                    </span>
                    <span className="flex items-center gap-4 text-xs text-[var(--ink-muted)]">
                      <span>Latest eGFR <strong className="text-[var(--ink)]">{entry.latest_egfr ? formatNumber(entry.latest_egfr.value) : "—"}</strong></span>
                      <span>{entry.absolute_change === null ? "—" : `${signed(entry.absolute_change)}`}</span>
                      <Icon name="arrowRight" size={15} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="chart" title="No patients yet" description="Register a patient and record observations to build a trend." action={<Link href="/patients/new" className="btn btn-secondary btn-sm">Add patient</Link>} />
          )}
          <div className="border-t border-[var(--line)] px-4 py-3">
            <Link href="/patients" className="text-xs font-medium text-[var(--accent-strong)] hover:underline">Browse the full patient directory →</Link>
          </div>
        </SectionCard>
      ) : patient.loading && !detail ? (
        <div className="space-y-4"><SkeletonLines rows={4} /><SkeletonLines rows={8} /></div>
      ) : patient.error || !detail ? (
        <ErrorPanel message={patient.error ?? "Patient not found"} onRetry={patient.reload} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Latest eGFR" value={detail.latest_egfr ? formatNumber(detail.latest_egfr.value) : "—"} hint={detail.latest_egfr ? `${detail.latest_egfr.date} · ${detail.latest_egfr.unit}` : "No eGFR observation"} icon="activity" tone="accent" />
            <StatCard label="Previous eGFR" value={detail.previous_egfr ? formatNumber(detail.previous_egfr.value) : "—"} hint={detail.previous_egfr?.date ?? "Needs two observations"} icon="chart" />
            <StatCard label="Change since previous" value={detail.absolute_change === null ? "—" : signed(detail.absolute_change)} hint={detail.percentage_change === null ? "Not calculable" : `${signed(detail.percentage_change)}%`} icon={detail.absolute_change !== null && detail.absolute_change < 0 ? "trend-down" : "trend-up"} tone={detail.absolute_change !== null && detail.absolute_change < 0 ? "warning" : "neutral"} />
            <StatCard label="Observations" value={detail.trends.observation_count} hint={detail.trends.data_quality.sufficient_history ? "Sufficient history for trends" : "Insufficient history"} icon="lab" tone={detail.trends.data_quality.sufficient_history ? "accent" : "warning"} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <TrendView trends={detail.trends} />
            <div className="space-y-6">
              <DataQualityPanel quality={detail.trends.data_quality} />
              <SectionCard title="Source" bodyClassName="p-4">
                <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
                  Series are produced by the shared Module 02 engine from observations stored for{" "}
                  <Link href={`/patients/${detail.id}`} className="font-medium text-[var(--accent-strong)] hover:underline">{detail.patient_code}</Link>.
                  Creatinine is grouped by its recorded unit; no cross-unit conversion or imputation is applied.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/patients/${detail.id}/labs`} className="btn btn-secondary btn-sm">Laboratory records</Link>
                  <Link href={`/explainability?patient=${detail.id}`} className="btn btn-secondary btn-sm"><Icon name="info" size={14} /> Explainability</Link>
                </div>
              </SectionCard>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
