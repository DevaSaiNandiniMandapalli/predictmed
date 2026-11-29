"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Dashboard } from "@/lib/types";
import { formatNumber, relativeTime, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, StatCard, StatusBadge, ErrorPanel, SkeletonCard, EmptyState, Badge, KeyValue } from "@/components/ui";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "needs_review", label: "Needs review" },
  { value: "completed", label: "Completed" },
  { value: "blocked", label: "Blocked" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "created", label: "Created" },
];

export default function DashboardPage() {
  const { data, loading, error, reload } = useResource<Dashboard>("/api/dashboard");
  const [status, setStatus] = useState("all");

  const workflows = useMemo(() => {
    const items = data?.recent_workflows ?? [];
    return status === "all" ? items : items.filter((workflow) => workflow.status === status);
  }, [data, status]);

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Clinical operations dashboard"
        description="Live operational view of registered patients, laboratory evidence, workflow routing and review activity. All figures are computed from the current database."
        actions={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={reload} disabled={loading}>
              <Icon name="refresh" size={14} /> Refresh
            </button>
            <Link href="/workflows/new" className="btn btn-primary btn-sm">
              <Icon name="spark" size={14} /> New workflow
            </Link>
          </>
        }
      />

      {error ? <div className="mb-5"><ErrorPanel message={error} onRetry={reload} /></div> : null}

      {loading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => <SkeletonCard key={index} height={112} />)}
        </div>
      ) : data ? (
        <div className="space-y-6">
          <section aria-label="Key metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Registered patients" value={data.patients.total} hint={`${data.patients.active} active · ${data.patients.archived} archived`} icon="patients" href="/patients" />
            <StatCard label="Laboratory records" value={data.laboratory.records} hint={`${data.laboratory.creatinine_umol_l} µmol/L · ${data.laboratory.creatinine_mg_dl} mg/dL creatinine`} icon="lab" href="/labs" />
            <StatCard label="Awaiting review" value={data.workflows.needs_review} hint={`${data.reviews.approved} approved · ${data.reviews.returned} returned`} icon="check" tone={data.workflows.needs_review > 0 ? "warning" : "accent"} href="/reviews/queue" />
            <StatCard label="Blocked workflows" value={data.workflows.blocked} hint={`${data.workflows.failed} failed · ${data.workflows.cancelled} cancelled`} icon="alert" tone={data.workflows.blocked > 0 ? "danger" : "neutral"} href="/workflows?status=blocked" />
            <StatCard label="Average data quality" value={data.data_quality.average_score === null ? "—" : `${formatNumber(data.data_quality.average_score)}/100`} hint={`${data.data_quality.warning_total} warnings across patients`} icon="activity" tone="info" href="/trends" />
            <StatCard label="Patients with trend history" value={data.patients.with_history} hint={`${data.data_quality.patients_without_history} without sufficient history`} icon="trend" href="/trends" />
            <StatCard label="Approved models" value={data.readiness.approved_models} hint={`${data.readiness.registered_models} registry entries · prediction blocked`} icon="shield" tone="neutral" href="/readiness" />
            <StatCard label="Governed datasets" value={data.readiness.datasets_tracked} hint={`${data.readiness.datasets_target_approved} with approved clinical target`} icon="database" tone="neutral" href="/governance" />
          </section>

          <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
            <SectionCard
              title="Recent workflows"
              description="Latest orchestration runs across all patients."
              actions={
                <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="sr-only sm:not-sr-only">Filter by status</span>
                  <select className="input h-8 w-auto py-0 text-xs" value={status} onChange={(event) => setStatus(event.target.value)}>
                    {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
              }
              bodyClassName="p-0"
            >
              {workflows.length === 0 ? (
                <EmptyState icon="workflow" title={status === "all" ? "No workflows yet" : "No workflows in this status"} description="Create a workflow to generate a deterministic evidence summary for review." action={<Link href="/workflows/new" className="btn btn-secondary btn-sm">Create workflow</Link>} />
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Patient</th>
                        <th scope="col">Status</th>
                        <th scope="col">Stage</th>
                        <th scope="col">Created</th>
                        <th scope="col" className="text-right">Open</th>
                      </tr>
                    </thead>
                    <tbody>
                      {workflows.map((workflow) => (
                        <tr key={workflow.id}>
                          <td>
                            <Link href={`/patients/${workflow.patient_id}`} className="font-medium text-[var(--ink)] hover:text-[var(--accent-strong)]">{workflow.patient_code}</Link>
                            <p className="text-[0.7rem] text-[var(--ink-muted)]">Workflow #{workflow.id}</p>
                          </td>
                          <td><StatusBadge status={workflow.status} /></td>
                          <td className="text-xs text-[var(--ink-muted)]">{workflow.stage_counts.completed}/{workflow.stage_counts.total} complete</td>
                          <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{workflow.created_at ? relativeTime(workflow.created_at) : "—"}</td>
                          <td className="text-right">
                            <Link href={`/workflows/${workflow.id}`} className="btn btn-ghost btn-sm" aria-label={`Open workflow ${workflow.id} for ${workflow.patient_code}`}>
                              <Icon name="arrowRight" size={15} />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="border-t border-[var(--line)] px-4 py-2.5">
                <Link href="/workflows" className="text-xs font-medium text-[var(--accent-strong)] hover:underline">View all workflows →</Link>
              </div>
            </SectionCard>

            <div className="space-y-6">
              <SectionCard title="Readiness & safety posture" description="Honest status of model, dataset and AI capability.">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-[var(--ink)]">Prediction model</p>
                      <p className="text-[0.7rem] text-[var(--ink-muted)]">No approved model in registry</p>
                    </div>
                    <Badge tone="badge-neutral" icon="shield">Blocked</Badge>
                  </div>
                  <div className="flex items-start justify-between gap-3 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-[var(--ink)]">External AI provider</p>
                      <p className="text-[0.7rem] text-[var(--ink-muted)]">Deterministic evidence summaries only</p>
                    </div>
                    <Badge tone="badge-neutral" icon="info">{titleCase(data.system.ai_provider)}</Badge>
                  </div>
                  <div className="flex items-start justify-between gap-3 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-[var(--ink)]">Backend service</p>
                      <p className="text-[0.7rem] text-[var(--ink-muted)]">Health and database checks</p>
                    </div>
                    <StatusBadge status={data.system.status === "ok" ? "completed" : "failed"} label={data.system.status === "ok" ? "Operational" : titleCase(data.system.status)} />
                  </div>
                  <Link href="/readiness" className="btn btn-secondary btn-sm w-full">Review readiness evidence</Link>
                </div>
              </SectionCard>

              <SectionCard title="Recent activity" description="Audit-logged actions, newest first." bodyClassName="p-0">
                {data.recent_activity.length === 0 ? (
                  <EmptyState icon="list" title="No activity recorded" />
                ) : (
                  <ul className="divide-y divide-[var(--line)]">
                    {data.recent_activity.slice(0, 7).map((entry) => (
                      <li key={entry.id} className="flex items-start gap-2.5 px-4 py-2.5">
                        <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--surface-3)] text-[var(--ink-muted)]">
                          <Icon name="activity" size={12} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[var(--ink)]">{entry.action}</p>
                          <p className="truncate text-[0.7rem] text-[var(--ink-muted)]">
                            {entry.actor} · {entry.entity_type}{entry.entity_id ? ` #${entry.entity_id}` : ""}
                          </p>
                        </div>
                        <time className="shrink-0 text-[0.68rem] text-[var(--ink-muted)]" dateTime={entry.created_at}>{relativeTime(entry.created_at)}</time>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>
            </div>
          </div>

          <SectionCard title="Platform snapshot" description="Environment facts, not model performance claims.">
            <KeyValue
              items={[
                { label: "Workflow states", value: `${data.workflows.total} total · ${data.workflows.completed} completed · ${data.workflows.needs_review} awaiting review` },
                { label: "Review decisions recorded", value: `${data.reviews.decisions} (${data.reviews.approved} approved, ${data.reviews.returned} returned)` },
                { label: "Data quality warnings", value: `${data.data_quality.warning_total} across ${data.patients.total} patients` },
                { label: "Laboratory records", value: `${data.laboratory.records} (${data.laboratory.creatinine_mg_dl} mg/dL · ${data.laboratory.creatinine_umol_l} µmol/L creatinine)` },
                { label: "Patients with trend history", value: `${data.patients.with_history} of ${data.patients.total}` },
                { label: "Model predictions", value: "Unavailable — no verified model" },
                { label: "Clinical use", value: "Decision support only; human review required" },
              ]}
            />
          </SectionCard>
        </div>
      ) : null}
    </>
  );
}
