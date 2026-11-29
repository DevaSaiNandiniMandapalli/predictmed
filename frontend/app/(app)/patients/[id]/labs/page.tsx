"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useResource } from "@/lib/hooks";
import type { PatientDetail } from "@/lib/types";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, EmptyState, KeyValue } from "@/components/ui";
import { QualityBadge } from "@/components/DataQuality";

export default function PatientLabsPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [unit, setUnit] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const { data, loading, error, reload } = useResource<PatientDetail>(`/api/patients/${id}`);

  const labs = useMemo(() => {
    if (!data?.labs) return [];
    return [...data.labs]
      .filter((lab) => (unit === "all" ? true : lab.creatinine !== null && lab.creatinine_unit === unit))
      .filter((lab) => (from ? lab.observation_date >= from : true))
      .filter((lab) => (to ? lab.observation_date <= to : true))
      .reverse();
  }, [data, unit, from, to]);

  if (loading && !data) return <div className="space-y-4"><SkeletonLines rows={8} /></div>;
  if (error || !data) return <ErrorPanel message={error ?? "Patient not found"} onRetry={reload} />;

  const units = data.trends.creatinine_units;

  return (
    <>
      <PageHeader
        eyebrow={`Patient ${data.patient_code}`}
        title="Laboratory records"
        description="Every stored observation, in its original unit, with the source reference that produced it."
        breadcrumbs={[{ label: "Patients", href: "/patients" }, { label: data.patient_code, href: `/patients/${data.id}` }, { label: "Laboratory records" }]}
        actions={
          <>
            <Link href="/import" className="btn btn-secondary btn-sm"><Icon name="upload" size={14} /> Import CSV</Link>
            <Link href={`/patients/${data.id}/labs/new`} className="btn btn-primary btn-sm"><Icon name="plus" size={14} /> Add result</Link>
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4"><p className="text-[0.7rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Records</p><p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{data.record_count}</p></div>
        <div className="card p-4"><p className="text-[0.7rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">eGFR observations</p><p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{data.trends.egfr_points.length}</p></div>
        <div className="card p-4"><p className="text-[0.7rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Latest eGFR</p><p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{data.latest_egfr ? formatNumber(data.latest_egfr.value) : "—"}</p></div>
        <div className="card p-4"><p className="text-[0.7rem] uppercase tracking-[0.08em] text-[var(--ink-muted)]">Data quality</p><div className="mt-2"><QualityBadge quality={data.trends.data_quality} /></div></div>
      </div>

      <SectionCard bodyClassName="p-0">
        <div className="grid gap-3 border-b border-[var(--line)] p-3 sm:grid-cols-3 sm:p-4">
          <div>
            <label htmlFor="unit-filter" className="label">Creatinine unit</label>
            <select id="unit-filter" className="input" value={unit} onChange={(event) => setUnit(event.target.value)}>
              <option value="all">All records</option>
              {units.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="from-date" className="label">From date</label>
            <input id="from-date" type="date" className="input" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
          </div>
          <div>
            <label htmlFor="to-date" className="label">To date</label>
            <input id="to-date" type="date" className="input" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
          </div>
        </div>

        {labs.length === 0 ? (
          <EmptyState icon="lab" title="No records match these filters" description="Clear the filters, or add the first laboratory result for this patient." action={<Link href={`/patients/${data.id}/labs/new`} className="btn btn-secondary btn-sm">Add result</Link>} />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Laboratory records for {data.patient_code}, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">Observation date</th>
                  <th scope="col" className="text-right">eGFR</th>
                  <th scope="col" className="text-right">Creatinine</th>
                  <th scope="col">Unit</th>
                  <th scope="col">Source reference</th>
                  <th scope="col">Recorded</th>
                </tr>
              </thead>
              <tbody>
                {labs.map((lab) => (
                  <tr key={lab.id}>
                    <td className="whitespace-nowrap">{formatDate(lab.observation_date)}</td>
                    <td className="text-right tabular-nums">{lab.egfr === null ? "—" : formatNumber(lab.egfr)}</td>
                    <td className="text-right tabular-nums">{lab.creatinine === null ? "—" : formatNumber(lab.creatinine)}</td>
                    <td className="text-xs text-[var(--ink-muted)]">{lab.creatinine === null ? "—" : lab.creatinine_unit}</td>
                    <td className="mono text-[0.7rem] text-[var(--ink-muted)]">{lab.source_ref}</td>
                    <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]">{formatDateTime(lab.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <div className="mt-5">
        <SectionCard title="Unit handling" bodyClassName="p-4">
          <KeyValue
            items={[
              { label: "Creatinine units present", value: units.length ? units.join(", ") : "none" },
              { label: "Conversion policy", value: "None. Values are stored and displayed exactly as recorded." },
              { label: "Why this matters", value: "Mixing mg/dL and µmol/L without conversion would produce invalid trends, so series are separated by unit." },
            ]}
          />
        </SectionCard>
      </div>
    </>
  );
}
