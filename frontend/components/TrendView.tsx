"use client";

import type { Trends } from "@/lib/types";
import { formatDate, formatNumber } from "@/lib/format";
import { LineChart, type Series } from "./Chart";
import { EmptyState, KeyValue, SectionCard } from "./ui";
import { QualityBadge } from "./DataQuality";

const CREATININE_COLORS = ["#7c5cf0", "#b45309", "#0e7490"];

export function TrendView({ trends, compact = false, title = "eGFR trend" }: { trends: Trends; compact?: boolean; title?: string }) {
  const egfrSeries: Series[] = [{ key: "egfr", label: "eGFR", unit: "mL/min/1.73m²", points: trends.egfr_points, color: "var(--accent)" }];
  const creatinineSeries: Series[] = trends.creatinine_units.map((unit, index) => ({
    key: `creatinine-${unit}`,
    label: `Creatinine (${unit})`,
    unit,
    points: trends.creatinine_series[unit] ?? [],
    color: CREATININE_COLORS[index % CREATININE_COLORS.length],
  }));

  const table = [...trends.egfr_points].reverse();
  const rows = compact ? table.slice(0, 6) : table;

  const changeTone = (value: number | null) =>
    value === null || value === 0 ? "text-[var(--ink)]" : value < 0 ? "text-[var(--danger)]" : "text-[var(--positive)]";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <QualityBadge quality={trends.data_quality} />
        <span className="badge badge-neutral">{trends.observation_count} observations</span>
        {trends.latest ? <span className="badge badge-neutral">Latest {formatDate(trends.latest.date)}</span> : null}
        {trends.duration_days !== null ? <span className="badge badge-neutral">{trends.duration_days} days observed</span> : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 sm:p-4">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--ink)]">{title}</h3>
            <span className="text-[0.7rem] text-[var(--ink-muted)]">mL/min/1.73m²</span>
          </div>
          {trends.egfr_points.length > 0 ? (
            <LineChart series={egfrSeries} ariaLabel={`eGFR observations for ${trends.patient_code} from ${trends.earliest?.date ?? ""} to ${trends.latest?.date ?? ""}`} height={compact ? 200 : 240} />
          ) : (
            <EmptyState icon="trend" title="No eGFR observations" description="Record laboratory results to build a trend." />
          )}
        </div>

        {creatinineSeries.length > 0 ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 sm:p-4">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--ink)]">Creatinine trend</h3>
              <span className="text-[0.7rem] text-[var(--ink-muted)]">{trends.creatinine_units.join(", ")}</span>
            </div>
            <LineChart series={creatinineSeries} ariaLabel={`Creatinine observations for ${trends.patient_code}, separated by unit`} height={compact ? 200 : 240} />
            <p className="mt-2 text-[0.68rem] leading-relaxed text-[var(--ink-muted)]">
              Series are plotted per unit. PREDICTMED never converts creatinine between units.
            </p>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)]">
        <div className="grid grid-cols-2 gap-3 border-b border-[var(--line)] p-3 sm:grid-cols-4 sm:p-4">
          <div>
            <p className="text-[0.68rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Latest eGFR</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--ink)]">{trends.latest ? formatNumber(trends.latest.value) : "—"}</p>
          </div>
          <div>
            <p className="text-[0.68rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Previous</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--ink)]">{trends.previous ? formatNumber(trends.previous.value) : "—"}</p>
          </div>
          <div>
            <p className="text-[0.68rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Absolute change</p>
            <p className={`mt-0.5 text-lg font-semibold tabular-nums ${changeTone(trends.absolute_change)}`}>
              {trends.absolute_change === null ? "—" : `${trends.absolute_change > 0 ? "+" : ""}${formatNumber(trends.absolute_change)}`}
            </p>
          </div>
          <div>
            <p className="text-[0.68rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Percentage change</p>
            <p className={`mt-0.5 text-lg font-semibold tabular-nums ${changeTone(trends.percentage_change)}`}>
              {trends.percentage_change === null ? "—" : `${trends.percentage_change > 0 ? "+" : ""}${formatNumber(trends.percentage_change)}%`}
            </p>
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon="lab" title="No observations in this window" />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">eGFR observations for {trends.patient_code}, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">Observation date</th>
                  <th scope="col" className="text-right">eGFR</th>
                  <th scope="col">Unit</th>
                  <th scope="col">Source reference</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((point) => (
                  <tr key={`${point.date}-${point.value}`}>
                    <td className="whitespace-nowrap">{formatDate(point.date)}</td>
                    <td className="text-right font-medium tabular-nums">{formatNumber(point.value)}</td>
                    <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{point.unit}</td>
                    <td className="mono text-[0.7rem] text-[var(--ink-muted)]">{point.source_ref}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!compact && trends.data_quality.warnings.length > 0 ? (
        <div className="rounded-xl border border-[var(--warning)] bg-[var(--warning-soft)] p-3">
          <p className="text-xs font-semibold text-[var(--ink)]">Data-quality notes</p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--ink-soft)]">
            {trends.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        </div>
      ) : null}

      {!compact ? (
        <SectionCard title="Measurement intervals" description="Computed from consecutive observation dates." bodyClassName="p-4">
          <KeyValue
            items={[
              { label: "Earliest observation", value: trends.earliest ? formatDate(trends.earliest.date) : "—" },
              { label: "Latest observation", value: trends.latest ? formatDate(trends.latest.date) : "—" },
              { label: "Median interval", value: trends.median_interval_days === null ? "—" : `${trends.median_interval_days} days` },
              { label: "Intervals recorded", value: trends.intervals.length ? trends.intervals.join(", ") + " days" : "—" },
            ]}
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
