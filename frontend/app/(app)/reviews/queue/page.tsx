"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Paged, Workflow } from "@/lib/types";
import { relativeTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, EmptyState, Pagination, StatusBadge, Badge } from "@/components/ui";

const STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "reviewed", label: "Reviewed" },
  { value: "returned", label: "Returned" },
  { value: "all", label: "All" },
];

export default function ReviewQueuePage() {
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const query = new URLSearchParams({ status, page: String(page), page_size: "10" });
  if (search.trim()) query.set("search", search.trim());
  const { data, loading, error, reload } = useResource<Paged<Workflow>>(`/api/reviews?${query.toString()}`);

  return (
    <>
      <PageHeader
        eyebrow="Clinical review"
        title="Review queue"
        description="Every row is a workflow run whose evidence is ready for a reviewer. Patient codes link to the review workspace."
        breadcrumbs={[{ label: "Clinical Review", href: "/reviews" }, { label: "Review Queue" }]}
        actions={<Link href="/reviews" className="btn btn-secondary btn-sm"><Icon name="dashboard" size={14} /> Dashboard</Link>}
      />

      <SectionCard bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-[var(--line)] p-3 sm:flex-row sm:items-end sm:justify-between sm:p-4">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="rq-search" className="label">Patient code</label>
              <div className="relative">
                <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input id="rq-search" type="search" className="input pl-9" placeholder="PT-1042" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </div>
            </div>
            <div className="sm:w-48">
              <label htmlFor="rq-status" className="label">Queue</label>
              <select id="rq-status" className="input" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                {STATUSES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </div>
          </div>
          <p className="text-[0.7rem] text-[var(--ink-muted)] sm:mb-2">{data ? `${data.total} matching run${data.total === 1 ? "" : "s"}` : "Loading…"}</p>
        </div>

        {loading && !data ? (
          <div className="p-5"><SkeletonLines rows={7} /></div>
        ) : error ? (
          <div className="p-5"><ErrorPanel message={error} onRetry={reload} /></div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState icon="check" title="Nothing in this queue" description="Workflow runs appear here when their status matches the selected queue." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Workflow runs awaiting review</caption>
                <thead>
                  <tr>
                    <th scope="col">Patient</th>
                    <th scope="col">Run</th>
                    <th scope="col">Status</th>
                    <th scope="col">Warnings</th>
                    <th scope="col">Decision</th>
                    <th scope="col">Prepared</th>
                    <th scope="col" className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((workflow) => (
                    <tr key={workflow.id}>
                      <td className="font-medium text-[var(--ink)]">{workflow.patient_code}</td>
                      <td className="mono text-xs">#{workflow.id}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={workflow.status} />
                          {workflow.evidence_changed ? <Badge tone="warning">Drift</Badge> : null}
                        </div>
                      </td>
                      <td className="text-xs text-[var(--ink-muted)]">
                        {workflow.stage_counts.blocked + workflow.stage_counts.failed > 0
                          ? `${workflow.stage_counts.blocked + workflow.stage_counts.failed} blocked/failed`
                          : "None recorded"}
                      </td>
                      <td className="text-xs text-[var(--ink-muted)]">
                        {workflow.last_review ? `${workflow.last_review.decision === "approved" ? "Approved" : "Returned"} · ${workflow.last_review.reviewer ?? "—"}` : "Not reviewed"}
                      </td>
                      <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{relativeTime(workflow.finished_at ?? workflow.created_at)}</td>
                      <td className="text-right">
                        <Link href={`/reviews/${workflow.id}`} className="btn btn-primary btn-sm">
                          {workflow.status === "needs_review" ? "Review" : "Open"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.page_size} onChange={setPage} unit="runs" />
          </>
        )}
      </SectionCard>
      <p className="mt-4 text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
        Queue counts come from the workflow table, filtered by {STATUSES.find((option) => option.value === status)?.label.toLowerCase()} state.
        Warning counts reflect stages that ended blocked or failed for the run.
      </p>
    </>
  );
}
