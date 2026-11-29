"use client";

import Link from "next/link";
import { useResource } from "@/lib/hooks";
import type { Paged, ReviewStats, Workflow } from "@/lib/types";
import { formatDateTime, relativeTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, StatCard, ErrorPanel, SkeletonLines, EmptyState, StatusBadge, Badge } from "@/components/ui";

export default function ReviewDashboardPage() {
  const stats = useResource<ReviewStats>("/api/reviews/stats");
  const pending = useResource<Paged<Workflow>>("/api/reviews?status=pending&page_size=5");
  const reviewed = useResource<Paged<Workflow>>("/api/reviews?status=reviewed&page_size=5");

  const s = stats.data;

  return (
    <>
      <PageHeader
        eyebrow="Clinical review"
        title="Review dashboard"
        description="Evidence prepared by workflow runs, waiting for an authorised human decision. Nothing here is a diagnosis."
        breadcrumbs={[{ label: "Clinical Review" }, { label: "Dashboard" }]}
        actions={
          <>
            <Link href="/reviews/reviewed" className="btn btn-secondary btn-sm"><Icon name="check" size={14} /> Reviewed cases</Link>
            <Link href="/reviews/queue" className="btn btn-primary btn-sm"><Icon name="list" size={14} /> Review queue</Link>
          </>
        }
      />

      {stats.error ? <div className="mb-5"><ErrorPanel message={stats.error} onRetry={stats.reload} /></div> : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending review" value={s?.pending ?? "—"} hint="Evidence awaiting a decision" icon="clock" tone="warning" href="/reviews/queue" />
        <StatCard label="Approved" value={s?.approved ?? "—"} hint="Closed after review" icon="check" tone="accent" href="/reviews/reviewed" />
        <StatCard label="Returned" value={s?.returned ?? "—"} hint="Sent back for more data" icon="refresh" tone="info" href="/reviews/reviewed" />
        <StatCard label="Blocked runs" value={s?.blocked ?? "—"} hint="Cannot produce evidence" icon="alert" tone="danger" href="/workflows?status=blocked" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard title="Waiting for review" description="Oldest evidence does not expire; decide on current data." actions={<Link href="/reviews/queue" className="btn btn-ghost btn-sm">View queue</Link>} bodyClassName="p-0">
          {pending.loading && !pending.data ? (
            <div className="p-4"><SkeletonLines rows={4} /></div>
          ) : pending.error ? (
            <div className="p-4"><ErrorPanel message={pending.error} onRetry={pending.reload} /></div>
          ) : !pending.data || pending.data.items.length === 0 ? (
            <div className="p-4"><EmptyState icon="check" title="Queue is clear" description="No workflow is currently waiting for a review decision." /></div>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {pending.data.items.map((workflow) => (
                <li key={workflow.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <div>
                    <Link href={`/reviews/${workflow.id}`} className="text-sm font-medium text-[var(--ink)] hover:text-[var(--accent-strong)]">{workflow.patient_code}</Link>
                    <p className="text-[0.7rem] text-[var(--ink-muted)]">Run #{workflow.id} · prepared {relativeTime(workflow.finished_at ?? workflow.created_at)}</p>
                    {workflow.evidence_changed ? <Badge tone="warning">Evidence drift</Badge> : null}
                  </div>
                  <Link href={`/reviews/${workflow.id}`} className="btn btn-secondary btn-sm">Review</Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Recently reviewed" description="Decisions recorded against prepared evidence." actions={<Link href="/reviews/reviewed" className="btn btn-ghost btn-sm">All decisions</Link>} bodyClassName="p-0">
          {reviewed.loading && !reviewed.data ? (
            <div className="p-4"><SkeletonLines rows={4} /></div>
          ) : reviewed.error ? (
            <div className="p-4"><ErrorPanel message={reviewed.error} onRetry={reviewed.reload} /></div>
          ) : !reviewed.data || reviewed.data.items.length === 0 ? (
            <div className="p-4"><EmptyState icon="check" title="No decisions yet" description="Approved and returned cases appear here." /></div>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {reviewed.data.items.map((workflow) => (
                <li key={workflow.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Link href={`/workflows/${workflow.id}`} className="text-sm font-medium text-[var(--ink)] hover:text-[var(--accent-strong)]">{workflow.patient_code}</Link>
                      <StatusBadge status={workflow.status} />
                      {workflow.last_review ? <Badge tone={workflow.last_review.decision === "approved" ? "positive" : "warning"}>{workflow.last_review.decision === "approved" ? "Approved" : "Returned"}</Badge> : null}
                    </div>
                    <span className="text-[0.7rem] text-[var(--ink-muted)]">{formatDateTime(workflow.last_review?.created_at ?? workflow.finished_at)}</span>
                  </div>
                  <p className="mt-1 text-[0.7rem] text-[var(--ink-muted)]">{workflow.last_review?.reviewer ?? "Reviewer not recorded"}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
