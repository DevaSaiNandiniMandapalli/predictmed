"use client";

import { useAuth } from "@/lib/auth";
import { useResource } from "@/lib/hooks";
import { useTheme, type ThemeMode } from "@/lib/theme";
import type { Health } from "@/lib/types";
import { titleCase } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, KeyValue, Badge, SkeletonLines } from "@/components/ui";

const THEMES: { value: ThemeMode; label: string; icon: "sun" | "moon" | "monitor" }[] = [
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
  { value: "system", label: "System", icon: "monitor" },
];

const PERMISSION_LABELS: { key: string; label: string }[] = [
  { key: "can_manage_patients", label: "Manage patients" },
  { key: "can_import_labs", label: "Import laboratory records" },
  { key: "can_run_workflows", label: "Run agentic workflows" },
  { key: "can_review", label: "Record clinical review decisions" },
  { key: "can_view_audit", label: "View audit logs" },
  { key: "can_manage_users", label: "Manage users" },
];

export default function SettingsPage() {
  const { user, permissions, logout } = useAuth();
  const { mode, resolved, setMode } = useTheme();
  const { data: health } = useResource<Health>("/api/health");

  return (
    <>
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Your account, role permissions, appearance and the runtime this session is connected to."
        breadcrumbs={[{ label: "System" }, { label: "Settings" }]}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard title="Account" description="Identity comes from the server-side session; it cannot be edited from the browser.">
          {user ? (
            <KeyValue
              items={[
                { label: "Name", value: user.full_name },
                { label: "Email", value: user.email },
                { label: "Role", value: titleCase(user.role) },
                { label: "Account status", value: user.is_active ? "Active" : "Disabled" },
              ]}
            />
          ) : <SkeletonLines rows={4} />}
          <div className="mt-4 border-t border-[var(--line)] pt-4">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { void logout(); }}>
              <Icon name="logout" size={14} /> Sign out of this session
            </button>
          </div>
        </SectionCard>

        <SectionCard title="Appearance" description="Applies to every page instantly and is remembered on this device.">
          <div className="grid gap-2 sm:grid-cols-3">
            {THEMES.map((theme) => {
              const active = mode === theme.value;
              return (
                <button
                  key={theme.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(theme.value)}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors ${
                    active ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--line-strong)]"
                  }`}
                >
                  <Icon name={theme.icon} size={17} className={active ? "text-[var(--accent-strong)]" : "text-[var(--ink-muted)]"} />
                  <span className="text-sm font-medium text-[var(--ink)]">{theme.label}</span>
                  <span className="text-[0.7rem] text-[var(--ink-muted)]">
                    {theme.value === "system" ? `Follows this device (now ${resolved})` : "Fixed for this device"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
            The interface uses one shared set of design tokens, so charts, tables, dialogs and forms all follow the selected theme. There is no
            per-page colour configuration to keep in sync.
          </p>
        </SectionCard>

        <SectionCard title="Role permissions" description="Enforced by the backend on every request; shown here for transparency." bodyClassName="p-0">
          {permissions ? (
            <ul className="divide-y divide-[var(--line)]">
              {PERMISSION_LABELS.map((permission) => {
                const allowed = Boolean((permissions as unknown as Record<string, unknown>)[permission.key]);
                return (
                  <li key={permission.key} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="text-xs text-[var(--ink-soft)]">{permission.label}</span>
                    <Badge tone={allowed ? "positive" : "neutral"}>{allowed ? "Allowed" : "Not permitted"}</Badge>
                  </li>
                );
              })}
            </ul>
          ) : <div className="p-4"><SkeletonLines rows={6} /></div>}
        </SectionCard>

        <SectionCard title="Session and runtime" description="Read-only facts reported by the API.">
          <KeyValue
            items={[
              { label: "Application", value: health?.app ?? "PREDICTMED" },
              { label: "Version", value: health?.version ?? "—" },
              { label: "Environment", value: health?.environment ?? "—" },
              { label: "System status", value: health ? titleCase(health.status) : "Checking…" },
              { label: "Database", value: health ? (health.database.connected ? `Connected (${health.database.engine})` : "Unavailable") : "Checking…" },
              { label: "AI provider", value: health?.checks.find((check) => check.name === "ai_provider")?.detail ?? "Not configured" },
              { label: "Session storage", value: "Server-side session cookie, HttpOnly" },
              { label: "CSRF protection", value: "Required on every state-changing request" },
            ]}
          />
          <p className="mt-4 text-[0.7rem] leading-relaxed text-[var(--ink-muted)]">
            Password, session and account-management changes are intentionally not available here: this build ships no user administration UI, and
            nothing on this page pretends otherwise.
          </p>
        </SectionCard>
      </div>
    </>
  );
}
