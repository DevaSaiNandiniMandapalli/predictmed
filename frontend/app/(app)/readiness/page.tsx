"use client";

import Link from "next/link";
import { useResource } from "@/lib/hooks";
import type { Readiness } from "@/lib/types";
import { formatDateTime, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, StatCard, ErrorPanel, SkeletonLines, Badge } from "@/components/ui";

const TONE: Record<string, "positive" | "warning" | "danger" | "info" | "neutral"> = {
  approved: "positive",
  candidate: "info",
  rejected: "danger",
  available: "positive",
  not_requested: "warning",
  blocked: "danger",
  missing: "warning",
  implemented: "positive",
  planned: "neutral",
};

export default function ReadinessPage() {
  const { data, loading, error, reload } = useResource<Readiness>("/api/readiness");

  if (loading && !data) return <div className="space-y-4"><SkeletonLines rows={5} /><SkeletonLines rows={8} /></div>;
  if (error || !data) return <ErrorPanel message={error ?? "Readiness data unavailable"} onRetry={reload} />;

  const approved = data.registry.filter((entry) => entry.status === "approved").length;

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Model readiness"
        description="What the platform can and cannot do today, based on the model registry and the stored feature schema."
        breadcrumbs={[{ label: "Analytics" }, { label: "Model Readiness" }]}
        actions={<button type="button" className="btn btn-secondary btn-sm" onClick={reload}><Icon name="refresh" size={14} /> Refresh</button>}
      />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-[var(--warning)] bg-[var(--warning-soft)] px-4 py-3.5">
        <Icon name="alert" size={17} className="mt-0.5 shrink-0 text-[var(--warning)]" />
        <div>
          <p className="text-sm font-semibold text-[var(--ink)]">Prediction is not available</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-soft)]">
            No validated deterioration model exists and no approved labelled dataset is registered, so the platform does not produce
            risk scores, CKD stages or accuracy metrics. Everything below reflects real registry state.
          </p>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Overall readiness" value={titleCase(data.status)} hint="Training and evaluation are both blocked" icon="shield" tone="warning" />
        <StatCard label="Registry entries" value={data.registry.length} hint={`${approved} approved for inference`} icon="model" />
        <StatCard label="Prediction available" value={data.prediction_available ? "Yes" : "No"} hint="No inference endpoint is exposed" icon="activity" tone="warning" />
        <StatCard label="AI provider" value={data.ai_provider.configured ? "Configured" : "Disabled"} hint="Deterministic summaries only" icon="sparkles" tone="neutral" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard title="Blockers" description="Each of these must clear before training or evaluation can begin.">
          <ul className="space-y-2.5">
            {data.blockers.map((blocker) => (
              <li key={blocker} className="flex gap-2 text-xs leading-relaxed text-[var(--ink-soft)]">
                <Icon name="alert" size={14} className="mt-0.5 shrink-0 text-[var(--danger)]" /> {blocker}
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3">
              <p className="text-[0.7rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Training readiness</p>
              <p className="mt-1 text-sm font-semibold text-[var(--ink)]">{titleCase(data.training_readiness)}</p>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3">
              <p className="text-[0.7rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Evaluation readiness</p>
              <p className="mt-1 text-sm font-semibold text-[var(--ink)]">{titleCase(data.evaluation_readiness)}</p>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Model registry" description="Entries are shown exactly as registered; none is approved." bodyClassName="p-0">
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Registered model entries and their status</caption>
              <thead>
                <tr><th scope="col">Model</th><th scope="col">Version</th><th scope="col">Status</th><th scope="col">Updated</th></tr>
              </thead>
              <tbody>
                {data.registry.map((entry) => (
                  <tr key={entry.id}>
                    <td><span className="block font-medium text-[var(--ink)]">{entry.name}</span><span className="mono block text-[0.7rem] text-[var(--ink-muted)]">{entry.target}</span></td>
                    <td className="mono text-xs">{entry.version}</td>
                    <td><Badge tone={TONE[entry.status] ?? "neutral"}>{titleCase(entry.status)}</Badge></td>
                    <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{formatDateTime(entry.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-[var(--line)] p-4">
            <p className="text-xs text-[var(--ink-muted)]">Notes: {data.registry.map((entry) => entry.notes).join(" ")}</p>
          </div>
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard title="Feature schema" description={`Target: ${data.feature_schema.target}`} bodyClassName="p-0">
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Required model features and availability</caption>
              <thead><tr><th scope="col">Feature</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Source</th></tr></thead>
              <tbody>
                {data.feature_schema.features.map((feature) => (
                  <tr key={feature.name}>
                    <td><span className="mono text-xs font-medium text-[var(--ink)]">{feature.name}</span><span className="mt-0.5 block text-[0.7rem] text-[var(--ink-muted)]">{feature.note}</span></td>
                    <td className="mono text-[0.7rem] text-[var(--ink-muted)]">{feature.type}</td>
                    <td><Badge tone={TONE[feature.status] ?? "neutral"}>{titleCase(feature.status)}</Badge></td>
                    <td className="mono text-[0.7rem] text-[var(--ink-muted)]">{feature.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-[var(--line)] p-4 text-xs text-[var(--ink-muted)]">
            <Badge tone={data.feature_schema.target_approved ? "positive" : "warning"}>{data.feature_schema.target_approved ? "Target approved" : "Clinical target not approved"}</Badge>
            <Badge tone="neutral">{data.feature_schema.labels_available} labelled outcomes</Badge>
          </div>
        </SectionCard>

        <SectionCard title="Planned vs implemented" description="An honest map of the roadmap." bodyClassName="p-0">
          <ul className="divide-y divide-[var(--line)]">
            {data.planned_vs_implemented.map((row) => (
              <li key={row.item} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-xs text-[var(--ink-soft)]">{row.item}</span>
                <Badge tone={TONE[row.state] ?? "neutral"}>{titleCase(row.state)}</Badge>
              </li>
            ))}
          </ul>
          <div className="border-t border-[var(--line)] px-4 py-3">
            <Link href="/governance" className="text-xs font-medium text-[var(--accent-strong)] hover:underline">Review dataset governance →</Link>
          </div>
        </SectionCard>
      </div>
    </>
  );
}
