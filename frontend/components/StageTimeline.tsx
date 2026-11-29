"use client";

import { useState } from "react";
import type { Stage } from "@/lib/types";
import { duration, formatDateTime, titleCase } from "@/lib/format";
import { Icon } from "./Icon";
import { Badge } from "./ui";

const TONE: Record<Stage["status"], "positive" | "warning" | "danger" | "info" | "neutral"> = {
  completed: "positive",
  running: "info",
  pending: "neutral",
  failed: "danger",
  blocked: "danger",
};

export function StageTimeline({ stages }: { stages: Stage[] }) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <ol className="space-y-0">
      {stages.map((stage, index) => {
        const expanded = open === stage.id;
        const isLast = index === stages.length - 1;
        return (
          <li key={stage.id} className="relative pl-9">
            {!isLast ? <span aria-hidden="true" className="absolute left-[13px] top-7 h-[calc(100%-1rem)] w-px bg-[var(--line)]" /> : null}
            <span
              aria-hidden="true"
              className={`absolute left-0 top-1.5 grid h-[27px] w-[27px] place-items-center rounded-full border text-[0.65rem] font-semibold ${
                stage.status === "completed"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                  : stage.status === "failed" || stage.status === "blocked"
                    ? "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]"
                    : stage.status === "running"
                      ? "border-[var(--info)] bg-[var(--info-soft)] text-[var(--info)]"
                      : "border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--ink-muted)]"
              }`}
            >
              {stage.status === "completed" ? <Icon name="check" size={13} /> : stage.stage_index + 1}
            </span>
            <div className={`pb-4 ${isLast ? "" : ""}`}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-[var(--ink)]">{stage.stage_name}</p>
                <Badge tone={TONE[stage.status]}>{titleCase(stage.status)}</Badge>
                {stage.duration_ms !== null ? <span className="text-[0.7rem] text-[var(--ink-muted)]">{duration(stage.duration_ms)}</span> : null}
              </div>
              <p className="mt-0.5 text-[0.7rem] text-[var(--ink-muted)]">
                Stage {stage.stage_index + 1} · {stage.stage_key}
                {stage.finished_at ? ` · finished ${formatDateTime(stage.finished_at)}` : ""}
              </p>
              {stage.error ? (
                <p role="alert" className="mt-2 rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] px-2.5 py-1.5 text-xs text-[var(--ink-soft)]">{stage.error}</p>
              ) : null}
              {stage.output ? (
                <>
                  <button
                    type="button"
                    className="mt-2 inline-flex items-center gap-1 text-[0.7rem] font-medium text-[var(--accent-strong)] hover:underline"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : stage.id)}
                  >
                    <Icon name={expanded ? "chevron-up" : "chevron-down"} size={13} /> {expanded ? "Hide output" : "Show output"}
                  </button>
                  {expanded ? (
                    <pre className="mono mt-2 max-h-64 overflow-auto rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3 text-[0.7rem] leading-relaxed text-[var(--ink-soft)]">
{JSON.stringify(stage.output, null, 2)}
                    </pre>
                  ) : null}
                </>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
