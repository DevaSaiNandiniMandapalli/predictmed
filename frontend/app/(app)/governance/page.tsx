"use client";

import Link from "next/link";
import { useResource } from "@/lib/hooks";
import type { Readiness } from "@/lib/types";
import { formatDate, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, StatCard, ErrorPanel, SkeletonLines, Badge, KeyValue } from "@/components/ui";

const TONE: Record<string, "positive" | "warning" | "danger" | "info" | "neutral"> = {
  available: "positive",
  not_requested: "warning",
  blocked: "danger",
  pending: "warning",
};

export default function GovernancePage() {
  const { data, loading, error, reload } = useResource<Readiness>("/api/readiness");

  if (loading && !data) return <div className="space-y-4"><SkeletonLines rows={5} /><SkeletonLines rows={8} /></div>;
  if (error || !data) return <ErrorPanel message={error ?? "Governance data unavailable"} onRetry={reload} />;

  const approved = data.datasets.filter((dataset) => dataset.target_approved).length;

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Dataset governance"
        description="Research findings, access status and clinical-target approval for every tracked data source."
        breadcrumbs={[{ label: "Analytics" }, { label: "Dataset Governance" }]}
        actions={<Link href="/readiness" className="btn btn-secondary btn-sm"><Icon name="model" size={14} /> Model readiness</Link>}
      />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3.5">
        <Icon name="shield" size={17} className="mt-0.5 shrink-0 text-[var(--danger)]" />
        <div>
          <p className="text-sm font-semibold text-[var(--ink)]">No approved labelled dataset for this clinical target</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-soft)]">
            {approved} of {data.datasets.length} tracked sources are approved for CKD deterioration training. The synthetic set exists only
            for interface and workflow testing and carries no clinical label. Training and evaluation therefore remain blocked.
          </p>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Datasets tracked" value={data.datasets.length} hint="Documented research findings" icon="database" />
        <StatCard label="Target approved" value={approved} hint="None cleared for training" icon="shield" tone={approved ? "accent" : "warning"} />
        <StatCard label="Labelled outcomes" value={data.feature_schema.labels_available} hint="No adjudicated outcome is stored" icon="lab" tone="warning" />
        <StatCard label="Training readiness" value={titleCase(data.training_readiness)} hint={data.blockers[0] ?? ""} icon="model" tone="warning" />
      </div>

      <SectionCard title="Tracked datasets" description="Findings are recorded from the governance review, not generated." bodyClassName="p-0">
        <ul className="divide-y divide-[var(--line)]">
          {data.datasets.map((dataset) => (
            <li key={dataset.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--ink)]">{dataset.name}</p>
                  <p className="text-xs text-[var(--ink-muted)]">{dataset.provider} · reviewed {formatDate(dataset.reviewed_at)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TONE[dataset.access_status] ?? "neutral"}>Access: {titleCase(dataset.access_status)}</Badge>
                  <Badge tone={dataset.target_approved ? "positive" : "warning"}>{dataset.target_approved ? "Target approved" : "Target not approved"}</Badge>
                </div>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-soft)]">{dataset.findings}</p>
            </li>
          ))}
        </ul>
      </SectionCard>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard title="Governance position" bodyClassName="p-4">
          <KeyValue
            items={[
              { label: "Clinical target", value: data.feature_schema.target },
              { label: "Target approval", value: data.feature_schema.target_approved ? "Approved" : "Not approved — blockers unresolved" },
              { label: "Evaluation readiness", value: titleCase(data.evaluation_readiness) },
              { label: "Prediction available", value: data.prediction_available ? "Yes" : "No" },
              { label: "Synthetic data policy", value: "Synthetic records only; never used for training or clinical claims." },
            ]}
          />
        </SectionCard>
        <SectionCard title="Open conditions before training" bodyClassName="p-4">
          <ul className="space-y-2.5">
            {data.blockers.map((blocker) => (
              <li key={blocker} className="flex gap-2 text-xs leading-relaxed text-[var(--ink-soft)]">
                <Icon name="alert" size={14} className="mt-0.5 shrink-0 text-[var(--warning)]" /> {blocker}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
            Governance records are read-only in this interface. Changes must go through the data governance process and are stored in
            the database, not the UI.
          </p>
        </SectionCard>
      </div>
    </>
  );
}
