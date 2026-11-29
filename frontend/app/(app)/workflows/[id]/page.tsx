"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useResource } from "@/lib/hooks";
import type { Workflow } from "@/lib/types";
import { formatDateTime, relativeTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, StatusBadge, Badge, KeyValue, EmptyState } from "@/components/ui";
import { StageTimeline } from "@/components/StageTimeline";
import { useToast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/Modal";

const RUNNABLE = new Set(["created", "failed", "blocked", "cancelled"]);
const CANCELLABLE = new Set(["created", "running", "needs_review", "failed", "blocked"]);

export default function WorkflowDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { permissions } = useAuth();
  const { push } = useToast();
  const { data, loading, error, reload } = useResource<Workflow>(`/api/workflows/${id}`);
  const [busy, setBusy] = useState<"run" | "cancel" | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const act = async (action: "run" | "cancel") => {
    setBusy(action);
    try {
      await api<Workflow>(`/api/workflows/${id}/${action}`, { method: "POST" });
      push({ tone: "success", title: action === "run" ? "Workflow executed" : "Workflow cancelled", description: "Stage outputs refreshed." });
      reload();
    } catch (err) {
      push({ tone: "error", title: `Could not ${action} workflow`, description: errorMessage(err) });
    } finally {
      setBusy(null);
      setConfirmCancel(false);
    }
  };

  if (loading && !data) return <div className="space-y-4"><SkeletonLines rows={4} /><SkeletonLines rows={9} /></div>;
  if (error || !data) return <ErrorPanel message={error ?? "Workflow not found"} onRetry={reload} />;

  const workflow = data;
  const canRun = permissions?.can_run_workflows && RUNNABLE.has(workflow.status);
  const canCancel = CANCELLABLE.has(workflow.status) && (permissions?.can_run_workflows ?? false);

  return (
    <>
      <PageHeader
        eyebrow={`Workflow #${workflow.id}`}
        title={`Evidence run for ${workflow.patient_code}`}
        description={`Created ${relativeTime(workflow.created_at)} · period ${workflow.date_from ?? "full history"} → ${workflow.date_to ?? "latest"}`}
        breadcrumbs={[{ label: "Intelligent Workflows", href: "/workflows" }, { label: `Workflow #${workflow.id}` }]}
        actions={
          <>
            <Link href={`/patients/${workflow.patient_id}`} className="btn btn-secondary btn-sm"><Icon name="user" size={14} /> Patient</Link>
            {canRun ? (
              <button type="button" className="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => act("run")}>
                <Icon name="refresh" size={14} /> {busy === "run" ? "Running…" : workflow.status === "created" ? "Run now" : "Retry run"}
              </button>
            ) : null}
            {canCancel ? (
              <button type="button" className="btn btn-ghost btn-sm text-[var(--danger)]" disabled={busy !== null} onClick={() => setConfirmCancel(true)}>
                <Icon name="close" size={14} /> Cancel
              </button>
            ) : null}
          </>
        }
      />

      {workflow.evidence_changed ? (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-[var(--warning)] bg-[var(--warning-soft)] px-4 py-3">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-[var(--warning)]" />
          <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
            <strong className="font-semibold text-[var(--ink)]">Evidence changed.</strong> Laboratory records were modified after this run, so the stored
            fingerprint no longer matches the current data. Re-run the workflow before relying on this evidence.
          </p>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          <SectionCard title="Stage execution" description="All eight stages, in execution order." bodyClassName="p-4 sm:p-5">
            {workflow.stages && workflow.stages.length > 0 ? (
              <StageTimeline stages={workflow.stages} />
            ) : (
              <EmptyState icon="workflow" title="Stages not initialised" description="Run the workflow to create and execute its stages." />
            )}
          </SectionCard>

          {workflow.error ? (
            <SectionCard title="Run error" bodyClassName="p-4">
              <p role="alert" className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-soft)]">{workflow.error}</p>
            </SectionCard>
          ) : null}

          <SectionCard title="Review history" description="Human decisions recorded against this evidence." bodyClassName="p-0">
            {workflow.reviews && workflow.reviews.length > 0 ? (
              <ul className="divide-y divide-[var(--line)]">
                {workflow.reviews.map((review) => (
                  <li key={review.id} className="flex flex-wrap items-start justify-between gap-2 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone={review.decision === "approved" ? "positive" : "warning"}>{review.decision === "approved" ? "Approved" : "Returned"}</Badge>
                        <span className="text-xs text-[var(--ink-muted)]">{review.reviewer ?? "Unknown reviewer"}{review.reviewer_role ? ` · ${review.reviewer_role}` : ""}</span>
                      </div>
                      {review.comments ? <p className="mt-1.5 max-w-prose text-xs leading-relaxed text-[var(--ink-soft)]">{review.comments}</p> : <p className="mt-1.5 text-xs italic text-[var(--ink-muted)]">No comment recorded.</p>}
                    </div>
                    <span className="text-[0.7rem] text-[var(--ink-muted)]">{formatDateTime(review.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4"><EmptyState icon="check" title="No decision yet" description="A reviewer decision appears here once recorded." /></div>
            )}
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard title="Run status" bodyClassName="p-4">
            <div className="mb-3 flex items-center gap-2">
              <StatusBadge status={workflow.status} />
              {workflow.evidence_changed ? <Badge tone="warning">Evidence drift</Badge> : null}
            </div>
            <KeyValue
              items={[
                { label: "Patient", value: <Link className="hover:underline" href={`/patients/${workflow.patient_id}`}>{workflow.patient_code}</Link> },
                { label: "Current stage", value: workflow.current_stage ? `Stage ${workflow.current_stage}` : "—" },
                { label: "Started", value: formatDateTime(workflow.started_at) },
                { label: "Finished", value: formatDateTime(workflow.finished_at) },
                { label: "Reviews", value: String(workflow.review_count) },
                { label: "Stages complete", value: `${workflow.stage_counts.completed} of ${workflow.stage_counts.total}` },
              ]}
            />
          </SectionCard>

          <SectionCard title="Evidence fingerprint" bodyClassName="p-4">
            {workflow.evidence_fingerprint ? (
              <>
                <p className="mono break-all rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-2.5 text-[0.7rem] leading-relaxed text-[var(--ink-soft)]">{workflow.evidence_fingerprint}</p>
                <p className="mt-2 text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
                  A hash of the structured patient evidence used by this run. Reviewers see the same value in the review workspace so a decision
                  can be tied to exact inputs.
                </p>
              </>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">A fingerprint is stored once the run reaches evidence preparation.</p>
            )}
          </SectionCard>

          {workflow.status === "needs_review" || (workflow.reviews && workflow.reviews.length > 0) ? (
            <SectionCard title="Clinical review" bodyClassName="p-4">
              <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
                This run prepared an evidence summary for an authorised reviewer. The workspace shows patient context, trends, data quality,
                explainability and the stage timeline before a decision is recorded.
              </p>
              <Link href={`/reviews/${workflow.id}`} className="btn btn-primary btn-sm mt-3 w-full justify-center">
                <Icon name="eye" size={14} /> Open review workspace
              </Link>
            </SectionCard>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this workflow?"
        message="The run stops and is marked cancelled. Its stored stage outputs remain for audit, and it can be retried later."
        confirmLabel="Cancel workflow"
        tone="danger"
        busy={busy === "cancel"}
        onConfirm={() => act("cancel")}
        onClose={() => setConfirmCancel(false)}
      />
    </>
  );
}
