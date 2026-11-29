"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useResource } from "@/lib/hooks";
import type { AuditEntry, Paged } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, EmptyState, Pagination, Badge } from "@/components/ui";

export default function AuditLogsPage() {
  const { permissions } = useAuth();
  const [page, setPage] = useState(1);
  const isAdmin = permissions?.can_view_audit ?? false;
  const { data, loading, error, reload } = useResource<Paged<AuditEntry>>(isAdmin ? `/api/audit?page=${page}&page_size=20` : "/api/auth/me");

  if (permissions && !isAdmin) {
    return (
      <>
        <PageHeader
          eyebrow="System"
          title="Audit logs"
          description="Security-relevant events recorded by the backend."
          breadcrumbs={[{ label: "System" }, { label: "Audit Logs" }]}
        />
        <div className="card flex items-start gap-3 p-5">
          <Icon name="lock" size={18} className="mt-0.5 shrink-0 text-[var(--ink-muted)]" />
          <div>
            <p className="text-sm font-semibold text-[var(--ink)]">Administrator access required</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
              The audit trail is restricted to the admin role and is enforced by the backend, not this page. Sign in with an administrator account
              to review events.
            </p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="System"
        title="Audit logs"
        description="Append-only record of authentication, patient, laboratory, workflow and review actions."
        breadcrumbs={[{ label: "System" }, { label: "Audit Logs" }]}
        actions={<button type="button" className="btn btn-secondary btn-sm" onClick={reload}><Icon name="refresh" size={14} /> Refresh</button>}
      />

      <SectionCard bodyClassName="p-0">
        {loading && !data ? (
          <div className="p-5"><SkeletonLines rows={9} /></div>
        ) : error ? (
          <div className="p-5"><ErrorPanel message={error} onRetry={reload} /></div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState icon="list" title="No audit events" description="Actions are recorded here as they happen." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Audit log entries, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col">When</th>
                    <th scope="col">Action</th>
                    <th scope="col">Entity</th>
                    <th scope="col">Actor</th>
                    <th scope="col">IP</th>
                    <th scope="col">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((entry) => (
                    <tr key={entry.id}>
                      <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{formatDateTime(entry.created_at)}</td>
                      <td><Badge tone={entry.action.startsWith("auth") ? "info" : entry.action.includes("review") ? "positive" : "neutral"}>{entry.action}</Badge></td>
                      <td className="text-xs text-[var(--ink-soft)]">{entry.entity_type}{entry.entity_id ? ` #${entry.entity_id}` : ""}</td>
                      <td className="text-xs text-[var(--ink-soft)]">{entry.actor}</td>
                      <td className="mono text-[0.7rem] text-[var(--ink-muted)]">{entry.ip_address ?? "—"}</td>
                      <td className="max-w-[26ch] truncate text-[0.7rem] text-[var(--ink-muted)]" title={entry.detail ? JSON.stringify(entry.detail) : undefined}>
                        {entry.detail ? JSON.stringify(entry.detail) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.page_size} onChange={setPage} unit="events" />
          </>
        )}
      </SectionCard>
      <p className="mt-4 text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
        Entries are written by the backend during the action itself. Details are summarised here; no credential, token or password value is stored in
        the audit payload.
      </p>
    </>
  );
}
