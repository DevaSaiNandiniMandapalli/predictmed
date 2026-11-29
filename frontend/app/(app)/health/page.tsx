"use client";

import { useResource } from "@/lib/hooks";
import type { Health } from "@/lib/types";
import { formatDateTime, titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, StatCard, ErrorPanel, SkeletonLines, Badge, KeyValue } from "@/components/ui";

const TONE: Record<string, "positive" | "warning" | "danger" | "neutral" | "info"> = {
  ok: "positive",
  available: "positive",
  degraded: "warning",
  warning: "warning",
  error: "danger",
  disabled: "neutral",
  blocked: "danger",
};

export default function SystemHealthPage() {
  const { data, loading, error, reload } = useResource<Health>("/api/health");

  return (
    <>
      <PageHeader
        eyebrow="System"
        title="System health"
        description="Live status reported by the backend: API availability, database connectivity, AI provider and model registry."
        breadcrumbs={[{ label: "System" }, { label: "System Health" }]}
        actions={<button type="button" className="btn btn-secondary btn-sm" onClick={reload}><Icon name="refresh" size={14} /> Re-check</button>}
      />

      {loading && !data ? (
        <div className="space-y-4"><SkeletonLines rows={3} /><SkeletonLines rows={6} /></div>
      ) : error ? (
        <ErrorPanel message={`The backend health endpoint could not be reached. ${error}`} onRetry={reload} />
      ) : data ? (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Overall status" value={titleCase(data.status)} hint={data.app} icon="activity" tone={data.status === "ok" ? "accent" : "warning"} />
            <StatCard label="Database" value={data.database.connected ? "Connected" : "Unavailable"} hint={data.database.engine} icon="database" tone={data.database.connected ? "accent" : "warning"} />
            <StatCard label="Version" value={data.version} hint={data.environment} icon="building" />
            <StatCard label="Checked" value={formatDateTime(data.time)} hint="Server clock" icon="clock" />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <SectionCard title="Service checks" description="As reported by the API; failures are shown, never hidden." bodyClassName="p-0">
              <ul className="divide-y divide-[var(--line)]">
                {data.checks.map((check) => (
                  <li key={check.name} className="flex items-start justify-between gap-3 p-4">
                    <div>
                      <p className="text-sm font-medium text-[var(--ink)]">{titleCase(check.name.replace(/_/g, " "))}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">{check.detail}</p>
                    </div>
                    <Badge tone={TONE[check.status] ?? "neutral"}>{titleCase(check.status)}</Badge>
                  </li>
                ))}
              </ul>
            </SectionCard>

            <div className="space-y-6">
              <SectionCard title="Runtime facts" bodyClassName="p-4">
                <KeyValue
                  items={[
                    { label: "Application", value: data.app },
                    { label: "Version", value: data.version },
                    { label: "Environment", value: data.environment },
                    { label: "Database engine", value: data.database.engine },
                    { label: "Database error", value: data.database.error ?? "None reported" },
                    { label: "Supported creatinine units", value: data.supported_creatinine_units.join(", ") },
                  ]}
                />
              </SectionCard>
              <div className="flex items-start gap-2 rounded-xl border border-[var(--line)] p-4">
                <Icon name="shield" size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                <p className="text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
                  This endpoint exposes service status only. Credentials, connection strings, secrets and internal configuration are never returned.
                </p>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
