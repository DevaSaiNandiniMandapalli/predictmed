"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useResource } from "@/lib/hooks";
import type { LabRecord, Paged } from "@/lib/types";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, EmptyState, Pagination } from "@/components/ui";

type LabRow = LabRecord & { patient_code: string };

export default function LabsPage() {
  const [search, setSearch] = useState("");
  const [unit, setUnit] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const path = useMemo(() => {
    const params = new URLSearchParams({ unit, page: String(page), page_size: "15" });
    if (search.trim()) params.set("search", search.trim());
    if (from) params.set("date_from", from);
    if (to) params.set("date_to", to);
    return `/api/labs?${params.toString()}`;
  }, [search, unit, from, to, page]);

  const { data, loading, error, reload } = useResource<Paged<LabRow>>(path);

  const reset = () => {
    setSearch("");
    setUnit("all");
    setFrom("");
    setTo("");
    setPage(1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Patient management"
        title="Laboratory records"
        description="A cross-patient view of stored observations. Values and units are shown exactly as recorded."
        breadcrumbs={[{ label: "Patient Management" }, { label: "Laboratory Records" }]}
        actions={<Link href="/import" className="btn btn-primary btn-sm"><Icon name="upload" size={14} /> Import CSV</Link>}
      />

      {error ? <div className="mb-5"><ErrorPanel message={error} onRetry={reload} /></div> : null}

      <SectionCard bodyClassName="p-0">
        <div className="grid gap-3 border-b border-[var(--line)] p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <div>
            <label htmlFor="lab-search" className="label">Patient code</label>
            <div className="relative">
              <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input id="lab-search" type="search" className="input pl-9" placeholder="PT-1042" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            </div>
          </div>
          <div>
            <label htmlFor="lab-unit" className="label">Creatinine unit</label>
            <select id="lab-unit" className="input" value={unit} onChange={(event) => { setUnit(event.target.value); setPage(1); }}>
              <option value="all">All units</option>
              <option value="umol/L">µmol/L</option>
              <option value="mg/dL">mg/dL</option>
            </select>
          </div>
          <div>
            <label htmlFor="lab-from" className="label">From</label>
            <input id="lab-from" type="date" className="input" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} />
          </div>
          <div>
            <label htmlFor="lab-to" className="label">To</label>
            <input id="lab-to" type="date" className="input" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1); }} />
          </div>
          <div className="flex items-end">
            <button type="button" className="btn btn-secondary w-full" onClick={reset}><Icon name="refresh" size={15} /> Reset</button>
          </div>
        </div>

        {loading && !data ? (
          <div className="p-5"><SkeletonLines rows={8} /></div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState icon="lab" title="No laboratory records match" description="Try clearing the filters, or import observations for a patient." action={<Link href="/import" className="btn btn-secondary btn-sm">Import CSV</Link>} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Laboratory observations across all patients, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Patient</th>
                    <th scope="col">Observation date</th>
                    <th scope="col" className="text-right">eGFR</th>
                    <th scope="col" className="text-right">Creatinine</th>
                    <th scope="col">Unit</th>
                    <th scope="col">Source reference</th>
                    <th scope="col">Recorded</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((lab) => (
                    <tr key={lab.id}>
                      <td><Link href={`/patients/${lab.patient_id}`} className="font-medium text-[var(--ink)] hover:text-[var(--accent-strong)]">{lab.patient_code}</Link></td>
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
            <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.page_size} onChange={setPage} unit="observations" />
          </>
        )}
      </SectionCard>
    </>
  );
}
