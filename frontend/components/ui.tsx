"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { CountUp } from "./motion";
import { STATUS_TONE, titleCase } from "@/lib/format";

export function Badge({ children, tone = "badge-neutral", icon }: { children: ReactNode; tone?: string; icon?: IconName }) {
  return (
    <span className={`badge ${tone}`}>
      {icon ? <Icon name={icon} size={12} /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = STATUS_TONE[status] ?? "badge-neutral";
  return (
    <span className={`badge ${tone}`}>
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      {label ?? titleCase(status)}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  breadcrumbs,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8">
      {breadcrumbs?.length ? (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-muted)]">
            {breadcrumbs.map((crumb, index) => (
              <li key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
                {index > 0 ? <Icon name="chevronRight" size={12} className="opacity-60" /> : null}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-[var(--ink)] hover:underline underline-offset-2">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-[var(--ink-soft)]">{crumb.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="mb-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">{eyebrow}</p>
          ) : null}
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-[1.7rem]">{title}</h1>
          {description ? <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--ink-muted)]">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export function SectionCard({
  title,
  description,
  actions,
  children,
  className = "",
  bodyClassName = "p-4 sm:p-5",
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title ? (
        <div className="flex flex-col gap-2 border-b border-[var(--line)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--ink)]">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "accent",
  href,
  className = "",
  visual,
  pulse = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: IconName;
  tone?: "accent" | "warning" | "danger" | "info" | "neutral";
  href?: string;
  className?: string;
  visual?: ReactNode;
  pulse?: boolean;
}) {
  const tones: Record<string, string> = {
    accent: "text-[var(--accent)] bg-[var(--accent-soft)]",
    warning: "text-[var(--warning)] bg-[var(--warning-soft)]",
    danger: "text-[var(--danger)] bg-[var(--danger-soft)]",
    info: "text-[var(--info)] bg-[var(--info-soft)]",
    neutral: "text-[var(--ink-muted)] bg-[var(--surface-3)]",
  };
  const body = (
    <div className={`card card-premium hover-lift h-full p-4 sm:p-[1.15rem] ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">{label}</p>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>
          <Icon name={icon} size={16} />
        </span>
      </div>
      <p className="mt-2.5 flex items-baseline gap-2 text-[1.6rem] font-semibold leading-none tabular-nums tracking-tight text-[var(--ink)]">
        {typeof value === "number" ? <CountUp value={value} /> : value}
        {pulse ? <span className="live-dot text-[var(--accent)]" aria-hidden="true" /> : null}
      </p>
      {visual ? <div className="mt-3">{visual}</div> : null}
      {hint ? <p className="mt-1.5 text-[0.72rem] leading-snug text-[var(--ink-muted)]">{hint}</p> : null}
    </div>
  );
  return href ? <Link href={href} className="block rounded-[var(--radius-card)] focus-visible:outline-offset-4">{body}</Link> : body;
}

export function EmptyState({
  icon = "info",
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-muted)]">
        <Icon name={icon} size={20} />
      </span>
      <div>
        <p className="text-sm font-semibold text-[var(--ink)]">{title}</p>
        {description ? <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5">
        <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-[var(--danger)]" />
        <div>
          <p className="text-sm font-semibold text-[var(--ink)]">Request failed</p>
          <p className="text-xs text-[var(--ink-soft)]">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm shrink-0">
          <Icon name="refresh" size={14} /> Retry
        </button>
      ) : null}
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-xs text-[var(--ink-muted)]">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--line-strong)] border-t-[var(--accent)]" />
      <span className="sr-only sm:not-sr-only">{label}</span>
    </span>
  );
}

export function SkeletonLines({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton h-4" style={{ width: `${92 - index * 9}%` }} />
      ))}
    </div>
  );
}

export function SkeletonCard({ height = 88 }: { height?: number }) {
  return <div className="skeleton w-full" style={{ height }} aria-hidden="true" />;
}

export function Pagination({
  page,
  pages,
  total,
  pageSize,
  onChange,
  unit = "records",
}: {
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
  unit?: string;
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3 sm:flex-row">
      <p className="text-xs text-[var(--ink-muted)]">
        Showing <span className="font-medium text-[var(--ink-soft)]">{start}–{end}</span> of{" "}
        <span className="font-medium text-[var(--ink-soft)]">{total}</span> {unit}
      </p>
      <div className="flex items-center gap-1.5">
        <button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <Icon name="chevronLeft" size={14} />
        </button>
        <span className="px-2 text-xs text-[var(--ink-muted)]" aria-live="polite">
          Page {page} of {Math.max(pages, 1)}
        </span>
        <button type="button" className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
          <Icon name="chevronRight" size={14} />
        </button>
      </div>
    </div>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string; badge?: ReactNode }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" aria-label="Section tabs" className="table-wrap border-b border-[var(--line)]">
      <div className="flex min-w-max gap-1 px-1">
        {tabs.map((tab) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              onClick={() => onChange(tab.id)}
              className={`relative flex items-center gap-2 whitespace-nowrap px-3 py-2.5 text-sm font-medium transition-colors ${
                selected ? "text-[var(--accent)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {tab.label}
              {tab.badge !== undefined ? (
                <span className="rounded-full bg-[var(--surface-3)] px-1.5 py-0.5 text-[0.68rem] text-[var(--ink-muted)]">{tab.badge}</span>
              ) : null}
              {selected ? <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-[var(--accent)]" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">
        {label}
        {required ? <span className="ml-0.5 text-[var(--danger)]" aria-hidden="true">*</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1 text-xs text-[var(--danger)]">{error}</p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="mt-1 hint">{hint}</p>
      ) : null}
    </div>
  );
}

export function KeyValue({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-[0.7rem] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)]">{item.label}</dt>
          <dd className="mt-0.5 break-words text-sm text-[var(--ink)]">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
