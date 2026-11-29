"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Paged, Workflow } from "@/lib/types";
import { duration, formatDateTime, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, EmptyState, Pagination, StatusBadge } from "@/components/ui";

const TABS = ["completed", "blocked", "failed", "cancelled"] as const;

export default function WorkflowHistoryPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("completed");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useResource<Paged<Workflow>>(`/api/workflows?status=${tab}&page=${page}&page_size=12`);

  return (
    <>
      <PageHeader
        eyebrow="Intelligent workflows"
        title="Workflow history"
        description="Finished runs by outcome, with the time each run took and the reviews recorded against it."
        breadcrumbs={[{ label: "Intelligent Workflows", href: "/workflows" }, { label: "Workflow History" }]}
        actions={<Link href="/workflows" className="btn btn-secondary btn-sm"><Icon name="workflow" size={14} /> All workflows</Link>}
      />

      <SectionCard bodyClassName="p-0">
        <div role="tablist" aria-label="Outcome" className="flex flex-wrap gap-1 border-b border-[var(--line)] p-2">
          {TABS.map((option) => (
            <button
              key={option}
              role="tab"
              type="button"
              aria-selected={tab === option}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${tab === option ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]" : "text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"}`}
              onClick={() => { setTab(option); setPage(1); }}
            >
              {titleCase(option)}
            </button>
          ))}
        </div>

        {loading && !data ? (
          <div className="p-5"><SkeletonLines rows={7} /></div>
        ) : error ? (
          <div className="p-5"><ErrorPanel message={error} onRetry={reload} /></div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState icon="list" title={`No ${tab} runs`} description="Runs appear here once they reach this outcome." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">{titleCase(tab)} workflow runs</caption>
                <thead>
                  <tr>
                    <th scope="col">Run</th>
                    <th scope="col">Patient</th>
                    <th scope="col">Outcome</th>
                    <th scope="col">Duration</th>
                    <th scope="col">Finished</th>
                    <th scope="col">Reviews</th>
                    <th scope="col" className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((workflow) => (
                    <tr key={workflow.id}>
                      <td className="mono text-xs">#{workflow.id}</td>
                      <td><Link href={`/patients/${workflow.patient_id}`} className="font-medium text-[var(--ink)] hover:text-[var(--accent-strong)]">{workflow.patient_code}</Link></td>
                      <td>
                        <div className="flex flex-col gap-1">
                          <StatusBadge status={workflow.status} />
                          {workflow.error ? <span className="max-w-[22ch] truncate text-[0.7rem] text-[var(--ink-muted)]" title={workflow.error}>{workflow.error}</span> : null}
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">
                        {workflow.started_at && workflow.finished_at
                          ? duration(new Date(workflow.finished_at).getTime() - new Date(workflow.started_at).getTime())
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{formatDateTime(workflow.finished_at)}</td>
                      <td className="text-xs text-[var(--ink-muted)]">{workflow.review_count}</td>
                      <td className="text-right"><Link href={`/workflows/${workflow.id}`} className="btn btn-secondary btn-sm">Open</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.page_size} onChange={setPage} unit="runs" />
          </>
        )}
      </SectionCard>
    </>
  );
}
