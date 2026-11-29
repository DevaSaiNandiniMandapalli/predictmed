"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Dashboard, WorkflowStatus } from "@/lib/types";
import { formatNumber, relativeTime, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { Meter, RadialGauge } from "@/components/motion";
import { SectionCard, StatCard, StatusBadge, ErrorPanel, SkeletonCard, EmptyState, Badge, KeyValue } from "@/components/ui";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "needs_review", label: "Needs review" },
  { value: "completed", label: "Completed" },
  { value: "blocked", label: "Blocked" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "created", label: "Created" },
];

const PIPELINE_COLOR: Record<WorkflowStatus, string> = {
  created: "bg-[var(--line-strong)]",
  running: "bg-[var(--info)]",
  needs_review: "bg-[var(--warning)]",
  completed: "bg-[var(--positive)]",
  failed: "bg-[var(--danger)]",
  blocked: "bg-[var(--danger)]",
  cancelled: "bg-[var(--ink-muted)] opacity-60",
};

export default function DashboardPage() {
  const { data, loading, error, reload } = useResource<Dashboard>("/api/dashboard");
  const [status, setStatus] = useState("all");

  const workflows = useMemo(() => {
    const items = data?.recent_workflows ?? [];
    return status === "all" ? items : items.filter((workflow) => workflow.status === status);
  }, [data, status]);

  const quality = data?.data_quality.average_score ?? null;
  const qualityTone = quality === null ? "var(--ink-muted)" : quality >= 80 ? "var(--positive)" : quality >= 60 ? "var(--warning)" : "var(--danger)";

  return (
    <>
      <section className="hero-surface rise relative p-5 sm:p-6 lg:p-7">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 right-0 hidden h-40 w-[38rem] max-w-[60%] opacity-40 lg:block"
          viewBox="0 0 600 150"
          fill="none"
        >
          <path
            d="M0 96 H96 l14 -22 12 44 14 -34 10 12 H214 l12 -8 10 8 H300 l14 -18 10 36 12 -26 10 8 H420 l14 -30 12 52 14 -40 10 18 H600"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="chart-line"
            pathLength={1}
          />
          <path
            d="M0 96 H96 l14 -22 12 44 14 -34 10 12 H214 l12 -8 10 8 H300 l14 -18 10 36 12 -26 10 8 H420 l14 -30 12 52 14 -40 10 18 H600"
            stroke="var(--accent)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeOpacity="0.12"
            className="chart-line"
            pathLength={1}
          />
        </svg>
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-accent">
                <span className="live-dot" aria-hidden="true" />
                Live operations
              </span>
              <span className="text-[0.7rem] text-[var(--ink-muted)]">
                {data && data.recent_activity[0]
                  ? `Last audit entry ${relativeTime(data.recent_activity[0].created_at)}`
                  : "Live figures from the database"}
              </span>
            </div>
            <h1 className="mt-3 max-w-2xl text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.03em] text-[var(--ink)] sm:text-[2.1rem]">
              Renal intelligence <span className="text-[var(--accent)]">command center</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)]">
              Patients, laboratory evidence, workflow routing and review activity in one live view. Every figure below is
              computed from the current database — nothing is simulated for display.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.72rem] text-[var(--ink-soft)]">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="shield" size={13} className="text-[var(--accent)]" />
                Human-in-the-loop
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="database" size={13} className="text-[var(--accent)]" />
                {data ? `${data.patients.total} patient records governed` : "Governed dataset"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="model" size={13} className="text-[var(--ink-muted)]" />
                Prediction model blocked
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={reload} disabled={loading}>
              <Icon name="refresh" size={14} /> Refresh
            </button>
            <Link href="/reviews/queue" className="btn btn-secondary btn-sm">
              <Icon name="check" size={14} /> Review queue
            </Link>
            <Link href="/workflows/new" className="btn btn-primary btn-sm glow-ring">
              <Icon name="spark" size={14} /> New workflow
            </Link>
          </div>
        </div>
      </section>

      {error ? <div className="mt-5"><ErrorPanel message={error} onRetry={reload} /></div> : null}

      {loading && !data ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => <SkeletonCard key={index} height={124} />)}
        </div>
      ) : data ? (
        <div className="mt-5 space-y-5">
          <section aria-label="Key metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              className="rise d1"
              label="Registered patients"
              value={data.patients.total}
              hint={`${data.patients.active} active · ${data.patients.archived} archived`}
              icon="patients"
              href="/patients"
              visual={
                <Meter
                  label={`${data.patients.active} active and ${data.patients.archived} archived patients`}
                  segments={[
                    { value: data.patients.active, className: "bg-[var(--accent)]", label: "Active" },
                    { value: data.patients.archived, className: "bg-[var(--line-strong)]", label: "Archived" },
                  ]}
                />
              }
            />
            <StatCard
              className="rise d2"
              label="Laboratory records"
              value={data.laboratory.records}
              hint={`${data.laboratory.creatinine_umol_l} µmol/L · ${data.laboratory.creatinine_mg_dl} mg/dL creatinine`}
              icon="lab"
              href="/labs"
              visual={
                <Meter
                  label={`${data.laboratory.creatinine_umol_l} µmol/L and ${data.laboratory.creatinine_mg_dl} mg/dL creatinine measurements`}
                  segments={[
                    { value: data.laboratory.creatinine_umol_l, className: "bg-[var(--accent)]", label: "µmol/L" },
                    { value: data.laboratory.creatinine_mg_dl, className: "bg-[var(--info)]", label: "mg/dL" },
                  ]}
                />
              }
            />
            <StatCard
              className="rise d3"
              label="Awaiting review"
              value={data.workflows.needs_review}
              hint={`${data.reviews.approved} approved · ${data.reviews.returned} returned`}
              icon="check"
              tone={data.workflows.needs_review > 0 ? "warning" : "accent"}
              href="/reviews/queue"
              pulse={data.workflows.needs_review > 0}
            />
            <StatCard
              className="rise d4"
              label="Blocked workflows"
              value={data.workflows.blocked}
              hint={`${data.workflows.failed} failed · ${data.workflows.cancelled} cancelled`}
              icon="alert"
              tone={data.workflows.blocked > 0 ? "danger" : "neutral"}
              href="/workflows?status=blocked"
            />
            <StatCard
              className="rise d5"
              label="Average data quality"
              value={quality === null ? "—" : `${formatNumber(quality)}/100`}
              hint={`${data.data_quality.warning_total} warnings across patients`}
              icon="activity"
              tone="info"
              href="/trends"
            />
            <StatCard
              className="rise d6"
              label="Patients with trend history"
              value={data.patients.with_history}
              hint={`${data.data_quality.patients_without_history} without sufficient history`}
              icon="trend"
              href="/trends"
            />
            <StatCard
              className="rise d7"
              label="Approved models"
              value={data.readiness.approved_models}
              hint={`${data.readiness.registered_models} registry entries · prediction blocked`}
              icon="shield"
              tone="neutral"
              href="/readiness"
            />
            <StatCard
              className="rise d8"
              label="Governed datasets"
              value={data.readiness.datasets_tracked}
              hint={`${data.readiness.datasets_target_approved} with approved clinical target`}
              icon="database"
              tone="neutral"
              href="/governance"
            />
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <div className="space-y-5">
              <SectionCard
                className="rise d2 card-premium"
                title="Workflow pipeline"
                description="Distribution of every orchestration run by current state."
              >
                <Meter
                  label={`Workflow states: ${Object.entries(data.workflows)
                    .filter(([key]) => key !== "total")
                    .map(([key, value]) => `${titleCase(key)} ${value}`)
                    .join(", ")}`}
                  segments={[
                    { value: data.workflows.completed, className: PIPELINE_COLOR.completed, label: "Completed" },
                    { value: data.workflows.needs_review, className: PIPELINE_COLOR.needs_review, label: "Needs review" },
                    { value: data.workflows.running + data.workflows.created, className: PIPELINE_COLOR.running, label: "In progress" },
                    { value: data.workflows.blocked + data.workflows.failed, className: PIPELINE_COLOR.blocked, label: "Blocked or failed" },
                    { value: data.workflows.cancelled, className: PIPELINE_COLOR.cancelled, label: "Cancelled" },
                  ]}
                />
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-4">
                  {(["created", "running", "needs_review", "completed", "blocked", "failed", "cancelled"] as WorkflowStatus[]).map((key) => (
                    <div key={key} className="min-w-0">
                      <dt className="flex items-center gap-1.5 text-[0.68rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        <span className={`h-1.5 w-1.5 rounded-full ${PIPELINE_COLOR[key]}`} aria-hidden="true" />
                        {titleCase(key)}
                      </dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--ink)]">{data.workflows[key]}</dd>
                    </div>
                  ))}
                  <div className="min-w-0">
                    <dt className="text-[0.68rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Total</dt>
                    <dd className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--accent)]">{data.workflows.total}</dd>
                  </div>
                </dl>
              </SectionCard>

              <SectionCard
                className="rise d3"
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
                  <div className="table-wrap scroll-slim">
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
                            <td>
                              <div className="flex items-center gap-2">
                                <span className="w-14 shrink-0 text-xs tabular-nums text-[var(--ink-muted)]">{workflow.stage_counts.completed}/{workflow.stage_counts.total}</span>
                                <span className="h-1 w-16 overflow-hidden rounded-full bg-[var(--surface-3)]">
                                  <span
                                    className="block h-full rounded-full bg-[var(--accent)] transition-[width] duration-500"
                                    style={{ width: `${(workflow.stage_counts.completed / Math.max(1, workflow.stage_counts.total)) * 100}%` }}
                                  />
                                </span>
                              </div>
                            </td>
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
            </div>

            <div className="space-y-5">
              <SectionCard className="rise d3 card-premium" title="Evidence quality" description="Computed by the trend engine from stored observations.">
                <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-5">
                  <RadialGauge
                    value={quality}
                    label="Average data quality score"
                    tone={qualityTone}
                    caption={quality === null ? "No scored patients" : "Average across patients"}
                  />
                  <dl className="w-full space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2 border-b border-[var(--line)] pb-2">
                      <dt className="text-xs text-[var(--ink-muted)]">Warnings</dt>
                      <dd className="text-sm font-semibold tabular-nums text-[var(--ink)]">{data.data_quality.warning_total}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 border-b border-[var(--line)] pb-2">
                      <dt className="text-xs text-[var(--ink-muted)]">Without sufficient history</dt>
                      <dd className="text-sm font-semibold tabular-nums text-[var(--ink)]">{data.data_quality.patients_without_history}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <dt className="text-xs text-[var(--ink-muted)]">With trend history</dt>
                      <dd className="text-sm font-semibold tabular-nums text-[var(--accent)]">{data.patients.with_history}</dd>
                    </div>
                  </dl>
                </div>
                <Link href="/trends" className="btn btn-secondary btn-sm mt-4 w-full">Open trend analysis</Link>
              </SectionCard>

              <SectionCard className="rise d4" title="Readiness & safety posture" description="Honest status of model, dataset and AI capability.">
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

              <SectionCard className="rise d5" title="Recent activity" description="Audit-logged actions, newest first." bodyClassName="p-0">
                {data.recent_activity.length === 0 ? (
                  <EmptyState icon="list" title="No activity recorded" />
                ) : (
                  <ul className="divide-y divide-[var(--line)]">
                    {data.recent_activity.slice(0, 7).map((entry, index) => (
                      <li key={entry.id} className="flex items-start gap-2.5 px-4 py-2.5">
                        <span className={`mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full ${index === 0 ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]" : "bg-[var(--surface-3)] text-[var(--ink-muted)]"}`}>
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

          <SectionCard className="rise d6" title="Platform snapshot" description="Environment facts, not model performance claims.">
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
