"use client";

import type { Explanation } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { Icon } from "./Icon";
import { DataQualityPanel } from "./DataQuality";
import { SectionCard } from "./ui";

function renderValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.length ? value.map(renderValue).join(", ") : "none";
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, inner]) => `${key}: ${renderValue(inner)}`)
      .join(" · ");
  }
  return String(value);
}

function FactTable({ data, caption }: { data: Record<string, unknown>; caption: string }) {
  const entries = Object.entries(data);
  if (entries.length === 0) return <p className="text-xs text-[var(--ink-muted)]">Nothing recorded in this section.</p>;
  return (
    <div className="table-wrap">
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Field</th>
            <th scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([key, value]) => (
            <tr key={key}>
              <td className="mono whitespace-nowrap text-[0.72rem] text-[var(--ink-soft)]">{key}</td>
              <td className="text-xs text-[var(--ink)]">{renderValue(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ExplanationView({ explanation, compact = false }: { explanation: Explanation; compact?: boolean }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge badge-neutral"><Icon name="lock" size={12} /> Evidence fingerprint</span>
        <code className="mono rounded-md border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1 text-[0.7rem] text-[var(--ink-soft)]">
          {explanation.evidence_fingerprint}
        </code>
        <span className="badge badge-info">Deterministic · no LLM</span>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Measured values" description="Values taken directly from stored laboratory records." bodyClassName="p-0">
          {explanation.measured.length === 0 ? (
            <p className="p-4 text-xs text-[var(--ink-muted)]">No laboratory records are stored for this patient.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Measured values for {explanation.patient_code}</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col" className="text-right">eGFR</th>
                    <th scope="col" className="text-right">Creatinine</th>
                    <th scope="col">Unit</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {explanation.measured.map((row) => (
                    <tr key={row.record_id}>
                      <td className="whitespace-nowrap">{formatDate(row.date)}</td>
                      <td className="text-right tabular-nums">{row.egfr === null ? "—" : row.egfr}</td>
                      <td className="text-right tabular-nums">{row.creatinine === null ? "—" : row.creatinine}</td>
                      <td className="text-xs text-[var(--ink-muted)]">{row.creatinine === null ? "—" : row.creatinine_unit}</td>
                      <td className="mono text-[0.7rem] text-[var(--ink-muted)]">{row.source_ref}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
        <SectionCard title="Calculated values" description="Derived by the trend engine from the measured observations." bodyClassName="p-0">
          <FactTable data={explanation.calculated} caption={`Calculated values for ${explanation.patient_code}`} />
        </SectionCard>
      </div>

      <SectionCard title="Calculation steps" description="Each step is reproducible from the stored source measurements." bodyClassName="p-4">
        {explanation.calculation_steps.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">No calculation steps were required for this patient.</p>
        ) : (
          <ol className="space-y-3">
            {explanation.calculation_steps.map((step) => (
              <li key={step.order} className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3">
                <div className="flex items-start gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[0.7rem] font-semibold text-[var(--accent-strong)]">{step.order}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[var(--ink)]">{step.title}</p>
                    <p className="mono mt-1.5 break-words rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-[0.7rem] text-[var(--ink-soft)]">{step.expression}</p>
                    <p className="mt-1.5 text-xs text-[var(--ink-soft)]">= <span className="font-medium text-[var(--ink)]">{step.result}</span></p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </SectionCard>

      {explanation.measured_vs_calculated.length > 0 ? (
        <SectionCard title="Measured vs calculated" description="What was recorded, what was derived, and how they relate." bodyClassName="p-0">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Detail</th>
                </tr>
              </thead>
              <tbody>
                {explanation.measured_vs_calculated.map((row) => (
                  <tr key={`${row.field}-${row.kind}`}>
                    <td className="mono whitespace-nowrap text-[0.72rem]">{row.field}</td>
                    <td><span className={`badge ${row.kind === "measured" ? "badge-info" : row.kind === "calculated" ? "badge-accent badge-positive" : "badge-warning"}`}>{row.kind}</span></td>
                    <td className="text-xs text-[var(--ink-soft)]">{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Data quality" description="Every explanation carries the quality status of its inputs." bodyClassName="p-4">
          <DataQualityPanel quality={explanation.data_quality} />
        </SectionCard>

        <SectionCard title="Source references" description="Provenance of the measurements behind this explanation." bodyClassName="p-0">
          {explanation.source_references.length === 0 ? (
            <p className="p-4 text-xs text-[var(--ink-muted)]">No source references are recorded.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col" className="text-right">Records</th>
                    <th scope="col">First</th>
                    <th scope="col">Last</th>
                  </tr>
                </thead>
                <tbody>
                  {explanation.source_references.map((reference) => (
                    <tr key={reference.source_ref}>
                      <td className="mono text-[0.72rem]">{reference.source_ref}</td>
                      <td className="text-right tabular-nums">{reference.observation_count}</td>
                      <td className="whitespace-nowrap text-xs">{formatDate(reference.first_date)}</td>
                      <td className="whitespace-nowrap text-xs">{formatDate(reference.last_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="rounded-xl border border-[var(--line-strong)] bg-[var(--surface-2)] p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--surface-3)] text-[var(--ink-muted)]"><Icon name="lock" size={16} /></span>
          <div>
            <p className="text-sm font-semibold text-[var(--ink)]">Model explainability — {explanation.model_explainability.status.toUpperCase()}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-soft)]">{explanation.model_explainability.reason}</p>
            <p className="mt-1.5 text-[0.68rem] text-[var(--ink-muted)]">
              Feature attributions returned: {explanation.model_explainability.feature_attributions.length}. No SHAP values, no model scores and no risk predictions are shown here.
            </p>
          </div>
        </div>
      </div>

      {!compact ? (
        <SectionCard title="Reproducibility" description="Inputs that make this explanation reproducible." bodyClassName="p-4">
          <FactTable data={explanation.reproducibility} caption="Reproducibility inputs" />
        </SectionCard>
      ) : null}

      {explanation.limitations.length > 0 ? (
        <SectionCard title="Limitations" description="Stated boundaries of this explanation." bodyClassName="p-4">
          <ul className="space-y-2">
            {explanation.limitations.map((limitation) => (
              <li key={limitation} className="flex items-start gap-2 text-xs leading-relaxed text-[var(--ink-soft)]">
                <Icon name="info" size={13} className="mt-0.5 shrink-0 text-[var(--ink-muted)]" />
                {limitation}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  );
}
