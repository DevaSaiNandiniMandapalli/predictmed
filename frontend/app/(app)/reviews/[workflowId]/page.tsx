"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useResource } from "@/lib/hooks";
import type { ReviewWorkspace } from "@/lib/types";
import { formatDate, formatDateTime, formatNumber, relativeTime, signed, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, StatusBadge, Badge, Tabs, Field, KeyValue, EmptyState } from "@/components/ui";
import { TrendView } from "@/components/TrendView";
import { DataQualityPanel } from "@/components/DataQuality";
import { ExplanationView } from "@/components/ExplanationView";
import { StageTimeline } from "@/components/StageTimeline";
import { useToast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/Modal";

type TabId = "context" | "trends" | "quality" | "explain" | "evidence" | "decision";

export default function ReviewWorkspacePage() {
  const params = useParams<{ workflowId: string }>();
  const workflowId = Array.isArray(params.workflowId) ? params.workflowId[0] : params.workflowId;
  const { permissions } = useAuth();
  const { push } = useToast();
  const { data, loading, error, reload } = useResource<ReviewWorkspace>(`/api/reviews/${workflowId}`);
  const [tab, setTab] = useState<TabId>("context");
  const [decision, setDecision] = useState<"approved" | "returned">("approved");
  const [comments, setComments] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const tabs = useMemo(() => [
    { id: "context", label: "1 · Patient context" },
    { id: "trends", label: "2 · Laboratory trends" },
    { id: "quality", label: "3 · Data quality" },
    { id: "explain", label: "4 · Explainability" },
    { id: "evidence", label: "5 · Workflow evidence" },
    { id: "decision", label: "6 · Review decision" },
  ], []);

  const submit = async () => {
    const trimmed = comments.trim();
    if (decision === "returned" && !trimmed) {
      setFormError("A comment is required when returning a workflow.");
      setConfirm(false);
      return;
    }
    if (trimmed.length > 4000) {
      setFormError("Comments are limited to 4000 characters.");
      setConfirm(false);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await api(`/api/reviews/${workflowId}`, { method: "POST", body: { decision, comments: trimmed || null } });
      push({ tone: "success", title: decision === "approved" ? "Evidence approved" : "Returned for revision", description: "The decision was recorded in the audit log." });
      reload();
      setTab("evidence");
    } catch (err) {
      const message = errorMessage(err);
      setFormError(message);
      push({ tone: "error", title: "Decision not recorded", description: message });
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  if (loading && !data) return <div className="space-y-4"><SkeletonLines rows={4} /><SkeletonLines rows={10} /></div>;
  if (error || !data) return <ErrorPanel message={error ?? "Review workspace unavailable"} onRetry={reload} />;

  const { workflow, patient, trends, explanation } = data;
  const quality = explanation.data_quality;
  const canReview = data.can_review && (permissions?.can_review ?? false);

  return (
    <>
      <PageHeader
        eyebrow={`Review · workflow #${workflow.id}`}
        title={`${patient.patient_code} · evidence review`}
        description={`Prepared ${relativeTime(workflow.finished_at ?? workflow.created_at)} · ${workflow.stage_counts.completed}/${workflow.stage_counts.total} stages complete · ${patient.record_count} laboratory records`}
        breadcrumbs={[{ label: "Clinical Review", href: "/reviews" }, { label: "Review Queue", href: "/reviews/queue" }, { label: patient.patient_code }]}
        actions={
          <>
            <Link href={`/workflows/${workflow.id}`} className="btn btn-secondary btn-sm"><Icon name="workflow" size={14} /> Run detail</Link>
            <Link href={`/patients/${patient.id}`} className="btn btn-secondary btn-sm"><Icon name="user" size={14} /> Patient profile</Link>
            <StatusBadge status={workflow.status} />
          </>
        }
      />

      {data.evidence_changed ? (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-[var(--warning)] bg-[var(--warning-soft)] px-4 py-3">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-[var(--warning)]" />
          <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
            <strong className="font-semibold text-[var(--ink)]">Evidence changed since this run.</strong> Laboratory data no longer matches the stored
            fingerprint, so approval is refused by the backend until the workflow is re-run. The figures below reflect the current records.
          </p>
        </div>
      ) : null}

      <SectionCard bodyClassName="p-0">
        <Tabs tabs={tabs} active={tab} onChange={(id) => setTab(id as TabId)} />

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="p-4 sm:p-5">
          {tab === "context" ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <h3 className="mb-3 text-sm font-semibold text-[var(--ink)]">Patient context</h3>
                <KeyValue
                  items={[
                    { label: "Patient code", value: patient.patient_code },
                    { label: "Sex", value: titleCase(patient.sex) },
                    { label: "Birth year", value: String(patient.birth_year) },
                    { label: "Status", value: titleCase(patient.status) },
                    { label: "Registered", value: formatDate(patient.created_at) },
                    { label: "Laboratory records", value: String(patient.record_count) },
                    { label: "Latest eGFR", value: patient.latest_egfr ? `${formatNumber(patient.latest_egfr.value)} ${patient.latest_egfr.unit}` : "No observation" },
                    { label: "Data quality score", value: `${formatNumber(patient.data_quality_score)} / 100` },
                  ]}
                />
                {patient.notes ? <p className="mt-3 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3 text-xs leading-relaxed text-[var(--ink-soft)]">{patient.notes}</p> : null}
              </div>
              <div>
                <h3 className="mb-3 text-sm font-semibold text-[var(--ink)]">Evidence used by this run</h3>
                <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3">
                  <p className="text-[0.7rem] uppercase tracking-wide text-[var(--ink-muted)]">Evidence fingerprint</p>
                  <p className="mono mt-1 break-all text-[0.7rem] leading-relaxed text-[var(--ink-soft)]">{workflow.evidence_fingerprint ?? "Not stored for this run"}</p>
                </div>
                <div className="mt-3">
                  <p className="mb-2 text-[0.7rem] uppercase tracking-wide text-[var(--ink-muted)]">Recent observations</p>
                  {patient.labs.length > 0 ? (
                    <div className="table-wrap">
                      <table className="data-table">
                        <caption className="sr-only">Most recent laboratory records for {patient.patient_code}</caption>
                        <thead>
                          <tr><th scope="col">Date</th><th scope="col">eGFR</th><th scope="col">Creatinine</th><th scope="col">Source</th></tr>
                        </thead>
                        <tbody>
                          {[...patient.labs].sort((a, b) => b.observation_date.localeCompare(a.observation_date)).slice(0, 6).map((lab) => (
                            <tr key={lab.id}>
                              <td className="whitespace-nowrap">{formatDate(lab.observation_date)}</td>
                              <td>{lab.egfr === null ? "—" : formatNumber(lab.egfr)}</td>
                              <td className="whitespace-nowrap">{lab.creatinine === null ? "—" : `${formatNumber(lab.creatinine)} ${lab.creatinine_unit ?? ""}`}</td>
                              <td className="text-xs text-[var(--ink-muted)]">{lab.source_ref}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="text-xs text-[var(--ink-muted)]">No laboratory records are stored for this patient.</p>}
                </div>
              </div>
            </div>
          ) : null}

          {tab === "trends" ? (
            <div className="space-y-5">
              <TrendView trends={trends} title="eGFR and creatinine over time" />
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KeyValue items={[{ label: "Observations", value: String(trends.observation_count) }]} />
                <KeyValue items={[{ label: "Latest eGFR", value: trends.latest ? `${formatNumber(trends.latest.value)} ${trends.latest.unit}` : "—" }]} />
                <KeyValue items={[{ label: "Absolute change", value: signed(trends.absolute_change) }]} />
                <KeyValue items={[{ label: "Percentage change", value: trends.percentage_change === null ? "—" : `${signed(trends.percentage_change)}%` }]} />
              </div>
              {trends.notes.length > 0 ? (
                <ul className="space-y-1.5">
                  {trends.notes.map((note) => (
                    <li key={note} className="flex gap-2 text-xs leading-relaxed text-[var(--ink-muted)]"><Icon name="info" size={13} className="mt-0.5 shrink-0" /> {note}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {tab === "quality" ? (
            <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
              <div>
                <p className="mb-3 text-sm font-semibold text-[var(--ink)]">Assessment</p>
                <DataQualityPanel quality={quality} />
              </div>
              <div>
                <p className="mb-3 text-sm font-semibold text-[var(--ink)]">Source references</p>
                {explanation.source_references.length > 0 ? (
                  <ul className="space-y-2">
                    {explanation.source_references.map((source) => (
                      <li key={source.source_ref} className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3">
                        <p className="mono text-xs text-[var(--ink)]">{source.source_ref}</p>
                        <p className="mt-0.5 text-[0.7rem] text-[var(--ink-muted)]">{source.observation_count} observation{source.observation_count === 1 ? "" : "s"} · {formatDate(source.first_date)} → {formatDate(source.last_date)}</p>
                      </li>
                    ))}
                  </ul>
                ) : <EmptyState icon="database" title="No sources recorded" description="No laboratory source reference exists for this patient." />}
              </div>
            </div>
          ) : null}

          {tab === "explain" ? <ExplanationView explanation={explanation} /> : null}

          {tab === "evidence" ? (
            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <p className="mb-3 text-sm font-semibold text-[var(--ink)]">Stage timeline</p>
                {workflow.stages && workflow.stages.length > 0 ? <StageTimeline stages={workflow.stages} /> : <EmptyState icon="workflow" title="No stages" description="This run has no stored stages." />}
              </div>
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-sm font-semibold text-[var(--ink)]">Previous decisions</p>
                  {workflow.reviews && workflow.reviews.length > 0 ? (
                    <ul className="space-y-2">
                      {workflow.reviews.map((review) => (
                        <li key={review.id} className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <Badge tone={review.decision === "approved" ? "positive" : "warning"}>{titleCase(review.decision)}</Badge>
                            <span className="text-[0.7rem] text-[var(--ink-muted)]">{formatDateTime(review.created_at)}</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-soft)]">{review.comments ?? "No comment recorded."}</p>
                          <p className="mt-1 text-[0.7rem] text-[var(--ink-muted)]">{review.reviewer ?? "Unknown reviewer"}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-xs text-[var(--ink-muted)]">No decision has been recorded for this run.</p>}
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold text-[var(--ink)]">Run facts</p>
                  <KeyValue
                    items={[
                      { label: "Run status", value: titleCase(workflow.status) },
                      { label: "Created", value: formatDateTime(workflow.created_at) },
                      { label: "Finished", value: formatDateTime(workflow.finished_at) },
                      { label: "Period", value: `${workflow.date_from ?? "full history"} → ${workflow.date_to ?? "latest"}` },
                      { label: "AI provider", value: "Disabled — deterministic summary only" },
                    ]}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {tab === "decision" ? (
            <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
              <div>
                <h3 className="mb-1 text-sm font-semibold text-[var(--ink)]">Record a decision</h3>
                <p className="mb-4 text-xs leading-relaxed text-[var(--ink-muted)]">
                  A decision closes the review for this evidence. Approval records this evidence as reviewed; returning it sends the case back for
                  more data or a new run. Neither action alters the patient record.
                </p>

                {!canReview ? (
                  <div className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-2)] px-3 py-2.5">
                    <Icon name="lock" size={15} className="mt-0.5 shrink-0 text-[var(--ink-muted)]" />
                    <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
                      {data.can_review
                        ? "Your role cannot record review decisions. Ask an administrator for the reviewer or admin role."
                        : `This run is '${workflow.status.replace(/_/g, " ")}', not awaiting review. Decisions are only accepted while a run needs review.`}
                    </p>
                  </div>
                ) : null}

                <form
                  className="space-y-4"
                  noValidate
                  onSubmit={(event) => { event.preventDefault(); setConfirm(true); }}
                >
                  <fieldset className="space-y-2" disabled={!canReview || busy}>
                    <legend className="label">Decision</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {([
                        { value: "approved" as const, title: "Approve", hint: "Evidence is complete enough to close." },
                        { value: "returned" as const, title: "Return for revision", hint: "Needs more data or a fresh run." },
                      ]).map((option) => (
                        <label
                          key={option.value}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                            decision === option.value ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--line-strong)]"
                          } ${!canReview ? "cursor-not-allowed opacity-60" : ""}`}
                        >
                          <input
                            type="radio"
                            name="decision"
                            value={option.value}
                            checked={decision === option.value}
                            onChange={() => { setDecision(option.value); setFormError(null); }}
                            className="mt-0.5 accent-[var(--accent)]"
                          />
                          <span>
                            <span className="block text-sm font-medium text-[var(--ink)]">{option.title}</span>
                            <span className="block text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">{option.hint}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <Field
                    label={decision === "returned" ? "Comment (required)" : "Comment (optional)"}
                    htmlFor="review-comments"
                    error={formError ?? undefined}
                    hint={`${comments.length}/4000 characters. Stored with the decision and shown in the audit trail.`}
                  >
                    <textarea
                      id="review-comments"
                      className="input min-h-[7.5rem] resize-y"
                      maxLength={4000}
                      disabled={!canReview || busy}
                      value={comments}
                      onChange={(event) => setComments(event.target.value)}
                      placeholder="State what you checked in the record and what, if anything, is missing."
                    />
                  </Field>

                  <div className="flex flex-wrap items-center gap-2">
                    <button type="submit" className="btn btn-primary" disabled={!canReview || busy}>
                      <Icon name="check" size={15} /> {busy ? "Recording…" : decision === "approved" ? "Approve evidence" : "Return for revision"}
                    </button>
                    <button type="button" className="btn btn-secondary" disabled={!canReview || busy} onClick={() => { setDecision("approved"); setComments(""); setFormError(null); }}>
                      Reset
                    </button>
                  </div>
                </form>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-4">
                  <p className="text-[0.7rem] uppercase tracking-wide text-[var(--ink-muted)]">What this decision covers</p>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--ink-soft)]">
                    <li className="flex gap-2"><Icon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" /> The stored evidence fingerprint {workflow.evidence_fingerprint ? "shown in tab 1" : "(none stored)"}</li>
                    <li className="flex gap-2"><Icon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" /> {trends.observation_count} observation{trends.observation_count === 1 ? "" : "s"} and their data-quality warnings</li>
                    <li className="flex gap-2"><Icon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" /> {explanation.calculation_steps.length} documented calculation step{explanation.calculation_steps.length === 1 ? "" : "s"}</li>
                    <li className="flex gap-2"><Icon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" /> {workflow.stage_counts.completed} of 8 workflow stages recorded</li>
                  </ul>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-[var(--line)] p-4">
                  <Icon name="info" size={15} className="mt-0.5 shrink-0 text-[var(--info)]" />
                  <p className="text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
                    This workspace presents organised evidence only. It produces no diagnosis, no CKD stage and no treatment recommendation, and no
                    prediction model was used.
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </SectionCard>

      <ConfirmDialog
        open={confirm}
        title={decision === "approved" ? "Approve this evidence?" : "Return this workflow?"}
        message={
          decision === "approved"
            ? "The review closes as approved and the decision is written to the audit log."
            : "The workflow is sent back for more data. Your comment is stored with the decision."
        }
        confirmLabel={decision === "approved" ? "Approve" : "Return"}
        tone={decision === "approved" ? "primary" : "danger"}
        busy={busy}
        onConfirm={submit}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}
