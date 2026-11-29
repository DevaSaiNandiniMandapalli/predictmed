"use client";

import type { DataQuality } from "@/lib/types";
import { titleCase } from "@/lib/format";
import { Icon } from "./Icon";

const TONES: Record<string, string> = {
  good: "border-[var(--positive)] bg-[var(--positive-soft)] text-[var(--positive)]",
  fair: "border-[var(--warning)] bg-[var(--warning-soft)] text-[var(--warning)]",
  poor: "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]",
};

export function QualityBadge({ quality }: { quality: DataQuality }) {
  return (
    <span className={`badge border ${TONES[quality.status]}`} title={`Data quality score ${quality.score}/100`}>
      <Icon name="activity" size={12} />
      Quality {quality.score}/100 · {titleCase(quality.status)}
    </span>
  );
}

export function DataQualityPanel({ quality }: { quality: DataQuality }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <QualityBadge quality={quality} />
        <span className="badge badge-neutral">{quality.observation_count} observations</span>
        <span className="badge badge-neutral">
          {quality.sufficient_history ? "Sufficient history" : "Insufficient history"}
        </span>
        <span className="badge badge-neutral">{quality.warning_count} warning{quality.warning_count === 1 ? "" : "s"}</span>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>Quality score</span>
          <span className="font-medium text-[var(--ink-soft)]">{quality.score}/100</span>
        </div>
        <div
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={quality.score}
          aria-label="Data quality score"
          className="h-2 overflow-hidden rounded-full bg-[var(--surface-3)]"
        >
          <div
            className={`h-full rounded-full ${quality.status === "good" ? "bg-[var(--positive)]" : quality.status === "fair" ? "bg-[var(--warning)]" : "bg-[var(--danger)]"}`}
            style={{ width: `${Math.max(2, Math.min(100, quality.score))}%` }}
          />
        </div>
      </div>

      {quality.warnings.length > 0 ? (
        <ul className="space-y-2">
          {quality.warnings.map((warning, index) => (
            <li key={`${warning.code}-${index}`} className="flex items-start gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2">
              <Icon name="alert" size={14} className={`mt-0.5 shrink-0 ${warning.severity === "high" ? "text-[var(--danger)]" : "text-[var(--warning)]"}`} />
              <div className="min-w-0">
                <p className="text-xs text-[var(--ink-soft)]">{warning.message}</p>
                <p className="mt-0.5 text-[0.65rem] uppercase tracking-wide text-[var(--ink-muted)]">{warning.code} · {warning.severity}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-[var(--line)] bg-[var(--positive-soft)] px-3 py-2 text-xs text-[var(--ink-soft)]">
          No data-quality warnings were raised for this observation window.
        </p>
      )}

      {quality.missing_fields.length > 0 ? (
        <p className="text-xs text-[var(--ink-muted)]">
          Missing fields: <span className="text-[var(--ink-soft)]">{quality.missing_fields.join(", ")}</span>
        </p>
      ) : null}
    </div>
  );
}
