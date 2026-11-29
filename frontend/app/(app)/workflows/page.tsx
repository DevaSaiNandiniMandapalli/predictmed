"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Dashboard, Paged, Workflow } from "@/lib/types";
import { relativeTime, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, StatCard, ErrorPanel, SkeletonLines, EmptyState, Pagination, StatusBadge, Badge } from "@/components/ui";

const STATUSES = ["all", "created", "running", "needs_review", "completed", "failed", "blocked", "cancelled"];

export default function WorkflowsPage() {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const query = new URLSearchParams({ status, page: String(page), page_size: "10" });
  if (search.trim()) query.set("search", search.trim());

  const { data, loading, error, reload } = useResource<Paged<Workflow>>(`/api/workflows?${query.toString()}`);
  const summary = useResource<Dashboard>("/api/dashboard");

  const counts = summary.data?.workflows;

  return (
    <>
      <PageHeader
        eyebrow="Intelligent workflows"
        title="Workflows"
        description="Each run retrieves patient context, assesses data quality, computes trends and prepares an evidence summary for human review."
        breadcrumbs={[{ label: "Intelligent Workflows" }, { label: "Workflows" }]}
        actions={
          <>
            <Link href="/workflows/history" className="btn btn-secondary btn-sm"><Icon name="list" size={14} /> History</Link>
            <Link href="/workflows/new" className="btn btn-primary btn-sm"><Icon name="plus" size={14} /> Create workflow</Link>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total workflows" value={counts?.total ?? "—"} hint="All recorded runs" icon="workflow" />
        <StatCard label="Needs review" value={counts?.needs_review ?? "—"} hint="Awaiting a clinical decision" icon="clock" tone="warning" />
        <StatCard label="Completed" value={counts?.completed ?? "—"} hint="Reviewed and closed" icon="check" tone="accent" />
        <StatCard label="Blocked" value={counts?.blocked ?? "—"} hint="Insufficient data to continue" icon="alert" tone="danger" />
      </div>

      <SectionCard bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-[var(--line)] p-3 sm:flex-row sm:items-end sm:justify-between sm:p-4">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="wf-search" className="label">Patient code</label>
              <div className="relative">
                <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input id="wf-search" type="search" className="input pl-9" placeholder="PT-1042" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </div>
            </div>
            <div className="sm:w-52">
              <label htmlFor="wf-status" className="label">Status</label>
              <select id="wf-status" className="input" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                {STATUSES.map((option) => <option key={option} value={option}>{option === "all" ? "All statuses" : titleCase(option)}</option>)}
              </select>
            </div>
          </div>
          <Link href="/workflows/new" className="btn btn-primary btn-sm sm:mb-0.5"><Icon name="plus" size={14} /> New run</Link>
        </div>

        {loading && !data ? (
          <div className="p-5"><SkeletonLines rows={7} /></div>
        ) : error ? (
          <div className="p-5"><ErrorPanel message={error} onRetry={reload} /></div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState icon="workflow" title="No workflows match" description="Adjust the filters, or start an evidence-preparation run for a patient." action={<Link href="/workflows/new" className="btn btn-secondary btn-sm">Create workflow</Link>} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Workflow runs, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Run</th>
                    <th scope="col">Patient</th>
                    <th scope="col">Status</th>
                    <th scope="col">Stages</th>
                    <th scope="col">Period</th>
                    <th scope="col">Created</th>
                    <th scope="col" className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((workflow) => (
                    <tr key={workflow.id}>
                      <td className="mono text-xs">#{workflow.id}</td>
                      <td><Link href={`/patients/${workflow.patient_id}`} className="font-medium text-[var(--ink)] hover:text-[var(--accent-strong)]">{workflow.patient_code}</Link></td>
                      <td><StatusBadge status={workflow.status} /></td>
                      <td className="text-xs text-[var(--ink-muted)]">{workflow.stage_counts.completed}/{workflow.stage_counts.total} complete{workflow.stage_counts.blocked ? ` · ${workflow.stage_counts.blocked} blocked` : ""}</td>
                      <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{workflow.date_from ?? "all"} → {workflow.date_to ?? "all"}</td>
                      <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{relativeTime(workflow.created_at)}</td>
                      <td className="text-right">
                        <Link href={`/workflows/${workflow.id}`} className="btn btn-secondary btn-sm">Open</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.page_size} onChange={setPage} unit="workflows" />
          </>
        )}
      </SectionCard>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
        <Badge tone="neutral">Deterministic</Badge>
        <span>No language model or prediction model is invoked during a run; the evidence summary is assembled from stored records.</span>
      </div>
    </>
  );
}
