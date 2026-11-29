"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Paged, Workflow } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, EmptyState, Pagination, Badge, StatusBadge } from "@/components/ui";

const FILTERS = [
  { value: "reviewed", label: "All reviewed" },
  { value: "returned", label: "Returned only" },
];

export default function ReviewedCasesPage() {
  const [filter, setFilter] = useState("reviewed");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useResource<Paged<Workflow>>(`/api/reviews?status=${filter}&page=${page}&page_size=12`);

  return (
    <>
      <PageHeader
        eyebrow="Clinical review"
        title="Reviewed cases"
        description="Every workflow that carries a recorded human decision, with the reviewer and the evidence fingerprint at the time."
        breadcrumbs={[{ label: "Clinical Review", href: "/reviews" }, { label: "Reviewed Cases" }]}
        actions={<Link href="/reviews/queue" className="btn btn-secondary btn-sm"><Icon name="list" size={14} /> Review queue</Link>}
      />

      <SectionCard bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-3">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filter === option.value ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]" : "text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"}`}
              onClick={() => { setFilter(option.value); setPage(1); }}
            >
              {option.label}
            </button>
          ))}
          <span className="ml-auto text-[0.7rem] text-[var(--ink-muted)]">{data ? `${data.total} case${data.total === 1 ? "" : "s"}` : ""}</span>
        </div>

        {loading && !data ? (
          <div className="p-5"><SkeletonLines rows={7} /></div>
        ) : error ? (
          <div className="p-5"><ErrorPanel message={error} onRetry={reload} /></div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState icon="check" title="No decisions recorded" description="Reviews appear here once a reviewer approves or returns a workflow." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Reviewed workflow cases</caption>
                <thead>
                  <tr>
                    <th scope="col">Patient</th>
                    <th scope="col">Run</th>
                    <th scope="col">Decision</th>
                    <th scope="col">Reviewer</th>
                    <th scope="col">Decided</th>
                    <th scope="col">Run status</th>
                    <th scope="col" className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((workflow) => (
                    <tr key={workflow.id}>
                      <td className="font-medium text-[var(--ink)]">{workflow.patient_code}</td>
                      <td className="mono text-xs">#{workflow.id}</td>
                      <td>
                        {workflow.last_review ? (
                          <div className="flex flex-col gap-1">
                            <Badge tone={workflow.last_review.decision === "approved" ? "positive" : "warning"}>
                              {workflow.last_review.decision === "approved" ? "Approved" : "Returned"}
                            </Badge>
                            {workflow.last_review.comments ? (
                              <span className="max-w-[28ch] truncate text-[0.7rem] text-[var(--ink-muted)]" title={workflow.last_review.comments}>{workflow.last_review.comments}</span>
                            ) : null}
                          </div>
                        ) : <span className="text-xs text-[var(--ink-muted)]">—</span>}
                      </td>
                      <td className="text-xs text-[var(--ink-muted)]">{workflow.last_review?.reviewer ?? "—"}</td>
                      <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{formatDateTime(workflow.last_review?.created_at)}</td>
                      <td><StatusBadge status={workflow.status} /></td>
                      <td className="text-right"><Link href={`/reviews/${workflow.id}`} className="btn btn-secondary btn-sm">Open</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.page_size} onChange={setPage} unit="cases" />
          </>
        )}
      </SectionCard>
    </>
  );
}
