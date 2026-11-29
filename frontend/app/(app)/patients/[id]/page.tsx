"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import type { Explanation, PatientDetail, Workflow } from "@/lib/types";
import { formatDate, formatDateTime, formatNumber, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, Tabs, KeyValue, ErrorPanel, SkeletonLines, EmptyState, StatusBadge, Badge } from "@/components/ui";
import { ConfirmDialog } from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { DataQualityPanel } from "@/components/DataQuality";
import { TrendView } from "@/components/TrendView";
import { ExplanationView } from "@/components/ExplanationView";

export default function PatientDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { permissions } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState("overview");
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useResource<PatientDetail>(`/api/patients/${id}`);
  const workflows = useResource<{ items: Workflow[] }>(`/api/patients/${id}/workflows`);

  const toggleStatus = async () => {
    if (!data) return;
    const nextStatus = data.status === "active" ? "archived" : "active";
    setBusy(true);
    try {
      await api(`/api/patients/${id}`, { method: "PATCH", body: { status: nextStatus } });
      push({ tone: "success", title: `Patient ${nextStatus}`, description: `${data.patient_code} is now ${nextStatus}.` });
      setConfirmArchive(false);
      reload();
    } catch (err) {
      push({ tone: "error", title: "Status change failed", description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return <div className="space-y-4"><SkeletonLines rows={3} /><SkeletonLines rows={8} /></div>;
  }
  if (error || !data) {
    return <ErrorPanel message={error ?? "Patient not found"} onRetry={reload} />;
  }

  const latestLab = data.labs?.length ? data.labs[data.labs.length - 1] : null;
  const order: Array<{ id: string; label: string; badge?: string }> = [
    { id: "overview", label: "Overview" },
    { id: "labs", label: "Laboratory records", badge: String(data.record_count) },
    { id: "trends", label: "Trends" },
    { id: "explanation", label: "Explanation" },
    { id: "workflows", label: "Workflows", badge: String(workflows.data?.items.length ?? 0) },
  ];

  return (
    <>
      <PageHeader
        eyebrow={`Patient ${data.patient_code}`}
        title={data.patient_code}
        description={`${titleCase(data.sex)} · born ${data.birth_year} · ${data.record_count} laboratory records`}
        breadcrumbs={[{ label: "Patients", href: "/patients" }, { label: data.patient_code }]}
        actions={
          <>
            <Link href="/workflows/new" className="btn btn-secondary btn-sm"><Icon name="workflow" size={14} /> New workflow</Link>
            <Link href={`/patients/${data.id}/labs/new`} className="btn btn-primary btn-sm"><Icon name="plus" size={14} /> Add lab result</Link>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <StatusBadge status={data.status} />
        <Badge tone={data.data_quality_score >= 80 ? "badge-positive" : data.data_quality_score >= 60 ? "badge-warning" : "badge-danger"}>
          Data quality {data.data_quality_score}/100
        </Badge>
        <span className="badge badge-neutral">Registered {formatDate(data.created_at)}</span>
        {permissions?.can_manage_patients ? (
          <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={() => setConfirmArchive(true)}>
            <Icon name={data.status === "active" ? "archive" : "refresh"} size={14} />
            {data.status === "active" ? "Archive patient" : "Restore patient"}
          </button>
        ) : null}
      </div>

      <div className="mb-5">
        <Tabs tabs={order} active={tab} onChange={setTab} />
      </div>

      {tab === "overview" ? (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            <SectionCard title="Patient context" description="Only de-identified context is stored for this record." bodyClassName="p-4">
              <KeyValue
                items={[
                  { label: "Patient code", value: <span className="mono">{data.patient_code}</span> },
                  { label: "Sex", value: titleCase(data.sex) },
                  { label: "Birth year", value: data.birth_year },
                  { label: "Status", value: <StatusBadge status={data.status} /> },
                  { label: "Records", value: `${data.record_count}` },
                  { label: "Registered", value: formatDateTime(data.created_at) },
                  { label: "Latest eGFR", value: data.latest_egfr ? `${formatNumber(data.latest_egfr.value)} ${data.latest_egfr.unit}` : "No eGFR recorded" },
                  { label: "Change since previous", value: data.absolute_change === null ? "—" : `${data.absolute_change > 0 ? "+" : ""}${formatNumber(data.absolute_change)} (${formatNumber(data.percentage_change)}%)` },
                ]}
              />
              <div className="mt-4 border-t border-[var(--line)] pt-3">
                <p className="text-[0.7rem] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)]">Notes</p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-soft)]">{data.notes || "No notes recorded for this patient."}</p>
              </div>
            </SectionCard>

            {data.labs?.length ? (
              <SectionCard
                title="Most recent laboratory records"
                description="Newest results are shown first. Full history is available in the Laboratory records tab."
                actions={<Link href={`/patients/${data.id}/labs`} className="btn btn-secondary btn-sm">View history</Link>}
                bodyClassName="p-0"
              >
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col" className="text-right">eGFR</th>
                        <th scope="col" className="text-right">Creatinine</th>
                        <th scope="col">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...data.labs].reverse().slice(0, 5).map((lab) => (
                        <tr key={lab.id}>
                          <td className="whitespace-nowrap">{formatDate(lab.observation_date)}</td>
                          <td className="text-right tabular-nums">{lab.egfr === null ? "—" : formatNumber(lab.egfr)}</td>
                          <td className="text-right tabular-nums">{lab.creatinine === null ? "—" : `${formatNumber(lab.creatinine)} ${lab.creatinine_unit}`}</td>
                          <td className="mono text-[0.7rem] text-[var(--ink-muted)]">{lab.source_ref}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            ) : (
              <SectionCard title="Laboratory records" bodyClassName="p-0">
                <EmptyState
                  icon="lab"
                  title="No laboratory results yet"
                  description="Add a result manually or import a CSV to start trend analysis."
                  action={<Link href={`/patients/${data.id}/labs/new`} className="btn btn-secondary btn-sm">Add lab result</Link>}
                />
              </SectionCard>
            )}
          </div>

          <div className="space-y-5">
            <SectionCard title="Data quality" bodyClassName="p-4">
              <DataQualityPanel quality={data.trends.data_quality} />
            </SectionCard>
            <SectionCard title="Related workflows" bodyClassName="p-0">
              {workflows.loading && !workflows.data ? (
                <div className="p-4"><SkeletonLines rows={3} /></div>
              ) : !workflows.data?.items.length ? (
                <p className="p-4 text-xs text-[var(--ink-muted)]">No workflows have been created for this patient.</p>
              ) : (
                <ul className="divide-y divide-[var(--line)]">
                  {workflows.data.items.slice(0, 5).map((workflow) => (
                    <li key={workflow.id}>
                      <Link href={`/workflows/${workflow.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--surface-2)]">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--ink)]">Workflow #{workflow.id}</p>
                          <p className="mt-0.5 text-[0.7rem] text-[var(--ink-muted)]">{formatDateTime(workflow.created_at)}</p>
                        </div>
                        <StatusBadge status={workflow.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
            {latestLab ? (
              <SectionCard title="Latest source record" bodyClassName="p-4">
                <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
                  The most recent observation ({formatDate(latestLab.observation_date)}) was supplied by{" "}
                  <span className="mono text-[var(--ink)]">{latestLab.source_ref}</span> and recorded {formatDateTime(latestLab.created_at)}.
                </p>
              </SectionCard>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === "labs" ? (
        <SectionCard
          title="Laboratory records"
          description="Stored observations with their original units and source references."
          actions={<Link href={`/patients/${data.id}/labs/new`} className="btn btn-primary btn-sm"><Icon name="plus" size={14} /> Add result</Link>}
          bodyClassName="p-0"
        >
          {!data.labs?.length ? (
            <EmptyState icon="lab" title="No laboratory results" description="Add results to enable trends and explanations." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">All laboratory records for {data.patient_code}</caption>
                <thead>
                  <tr>
                    <th scope="col">Observation date</th>
                    <th scope="col" className="text-right">eGFR</th>
                    <th scope="col" className="text-right">Creatinine</th>
                    <th scope="col">Unit</th>
                    <th scope="col">Source reference</th>
                    <th scope="col">Recorded</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.labs].reverse().map((lab) => (
                    <tr key={lab.id}>
                      <td className="whitespace-nowrap">{formatDate(lab.observation_date)}</td>
                      <td className="text-right tabular-nums">{lab.egfr === null ? "—" : formatNumber(lab.egfr)}</td>
                      <td className="text-right tabular-nums">{lab.creatinine === null ? "—" : formatNumber(lab.creatinine)}</td>
                      <td className="text-xs text-[var(--ink-muted)]">{lab.creatinine === null ? "—" : lab.creatinine_unit}</td>
                      <td className="mono text-[0.7rem] text-[var(--ink-muted)]">{lab.source_ref}</td>
                      <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{formatDateTime(lab.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : null}

      {tab === "trends" ? (
        data.record_count === 0 ? (
          <SectionCard bodyClassName="p-0"><EmptyState icon="trend" title="No observations to analyse" description="Trend analysis requires at least one eGFR observation." /></SectionCard>
        ) : (
          <TrendView trends={data.trends} />
        )
      ) : null}

      {tab === "explanation" ? <ExplanationTab id={id} /> : null}

      {tab === "workflows" ? (
        <SectionCard
          title="Workflows for this patient"
          description="Each workflow prepares a structured evidence summary for human review."
          actions={<Link href="/workflows/new" className="btn btn-secondary btn-sm">Create workflow</Link>}
          bodyClassName="p-0"
        >
          {workflows.error ? <div className="p-4"><ErrorPanel message={workflows.error} onRetry={workflows.reload} /></div> : null}
          {!workflows.data?.items.length ? (
            <EmptyState icon="workflows" title="No workflows" description="Create a workflow to prepare this patient's evidence for review." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Workflow</th>
                    <th scope="col">Status</th>
                    <th scope="col">Stage</th>
                    <th scope="col">Created</th>
                    <th scope="col" className="text-right">Open</th>
                  </tr>
                </thead>
                <tbody>
                  {workflows.data.items.map((workflow) => (
                    <tr key={workflow.id}>
                      <td className="font-medium">#{workflow.id}</td>
                      <td><StatusBadge status={workflow.status} /></td>
                      <td className="text-xs text-[var(--ink-muted)]">{workflow.current_stage} / 8 · {workflow.stage_counts.completed} completed</td>
                      <td className="whitespace-nowrap text-xs">{formatDateTime(workflow.created_at)}</td>
                      <td className="text-right"><Link href={`/workflows/${workflow.id}`} className="btn btn-ghost btn-sm"><Icon name="arrowRight" size={15} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : null}

      <ConfirmDialog
        open={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        onConfirm={toggleStatus}
        busy={busy}
        tone={data.status === "active" ? "danger" : "primary"}
        title={data.status === "active" ? "Archive this patient?" : "Restore this patient?"}
        message={
          data.status === "active"
            ? `${data.patient_code} will be archived. Laboratory records, trends and workflows are retained and remain auditable.`
            : `${data.patient_code} will be returned to active status.`
        }
        confirmLabel={data.status === "active" ? "Archive patient" : "Restore patient"}
      />
    </>
  );
}

function ExplanationTab({ id }: { id: string }) {
  const { data, loading, error, reload } = useResource<Explanation>(`/api/patients/${id}/explanation`);
  if (loading && !data) return <div className="space-y-4"><SkeletonLines rows={6} /></div>;
  if (error || !data) return <ErrorPanel message={error ?? "Explanation unavailable"} onRetry={reload} />;
  return <ExplanationView explanation={data} />;
}
