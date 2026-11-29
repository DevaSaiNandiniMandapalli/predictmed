"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useResource } from "@/lib/hooks";
import type { Paged, PatientSummary } from "@/lib/types";
import { formatDate, formatNumber, relativeTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, ErrorPanel, SkeletonLines, EmptyState, Pagination, StatusBadge, Badge } from "@/components/ui";
import { QualityBadge } from "@/components/DataQuality";

const SORTS = [
  { value: "code", label: "Patient code" },
  { value: "created", label: "Newest first" },
  { value: "records", label: "Most records" },
  { value: "egfr", label: "eGFR (lowest first)" },
];

export default function PatientsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("code");
  const [page, setPage] = useState(1);

  const path = useMemo(() => {
    const params = new URLSearchParams({ status, sort, page: String(page), page_size: "12" });
    if (search.trim()) params.set("search", search.trim());
    return `/api/patients?${params.toString()}`;
  }, [search, status, sort, page]);

  const { data, loading, error, reload } = useResource<Paged<PatientSummary>>(path);

  const change = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Patient management"
        title="Patient directory"
        description="Search registered patients, review their laboratory record counts and data quality, and open a patient profile."
        breadcrumbs={[{ label: "Patient Management" }, { label: "Patients" }]}
        actions={
          <>
            <Link href="/import" className="btn btn-secondary btn-sm"><Icon name="upload" size={14} /> Import data</Link>
            <Link href="/patients/new" className="btn btn-primary btn-sm"><Icon name="plus" size={14} /> Add patient</Link>
          </>
        }
      />

      {error ? <div className="mb-5"><ErrorPanel message={error} onRetry={reload} /></div> : null}

      <SectionCard bodyClassName="p-0">
        <div className="grid gap-3 border-b border-[var(--line)] p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-[1.6fr_1fr_1fr_auto]">
          <div>
            <label htmlFor="patient-search" className="label">Search by patient code</label>
            <div className="relative">
              <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                id="patient-search"
                type="search"
                className="input pl-9"
                placeholder="e.g. PT-1042"
                value={search}
                onChange={(event) => change(setSearch, event.target.value)}
              />
            </div>
          </div>
          <div>
            <label htmlFor="status-filter" className="label">Status</label>
            <select id="status-filter" className="input" value={status} onChange={(event) => change(setStatus, event.target.value)}>
              <option value="all">All patients</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label htmlFor="sort" className="label">Sort</label>
            <select id="sort" className="input" value={sort} onChange={(event) => change(setSort, event.target.value)}>
              {SORTS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <button type="button" className="btn btn-secondary w-full" onClick={reload} disabled={loading}>
              <Icon name="refresh" size={15} /> Refresh
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="p-5"><SkeletonLines rows={6} /></div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            icon="patients"
            title="No patients match these filters"
            description="Adjust the search or filters, or register a new patient record."
            action={<Link href="/patients/new" className="btn btn-secondary btn-sm">Add patient</Link>}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Patient code</th>
                      <th scope="col">Demographics</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="text-right">Records</th>
                      <th scope="col" className="text-right">Latest eGFR</th>
                      <th scope="col">Data quality</th>
                      <th scope="col">Created</th>
                      <th scope="col" className="text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((patient) => (
                      <tr key={patient.id}>
                        <td>
                          <Link href={`/patients/${patient.id}`} className="font-semibold text-[var(--ink)] hover:text-[var(--accent-strong)]">{patient.patient_code}</Link>
                          <p className="text-[0.68rem] text-[var(--ink-muted)]">#{patient.id}</p>
                        </td>
                        <td className="whitespace-nowrap text-xs text-[var(--ink-soft)]">{patient.sex} · born {patient.birth_year}</td>
                        <td><StatusBadge status={patient.status} /></td>
                        <td className="text-right tabular-nums">{patient.record_count}</td>
                        <td className="text-right tabular-nums">
                          {patient.latest_egfr ? (
                            <span>
                              {formatNumber(patient.latest_egfr.value)}
                              {patient.absolute_change !== null ? (
                                <span className={`ml-1.5 text-[0.7rem] ${patient.absolute_change < 0 ? "text-[var(--danger)]" : "text-[var(--positive)]"}`}>
                                  {patient.absolute_change > 0 ? "+" : ""}{formatNumber(patient.absolute_change)}
                                </span>
                              ) : null}
                            </span>
                          ) : <span className="text-[var(--ink-muted)]">—</span>}
                        </td>
                        <td>
                          <Badge tone={patient.data_quality_score >= 80 ? "badge-positive" : patient.data_quality_score >= 60 ? "badge-warning" : "badge-danger"}>
                            {patient.data_quality_score}/100
                          </Badge>
                          {patient.warning_count > 0 ? <span className="ml-1.5 text-[0.7rem] text-[var(--ink-muted)]">{patient.warning_count} warn.</span> : null}
                        </td>
                        <td className="whitespace-nowrap text-xs text-[var(--ink-muted)]" title={patient.created_at ?? ""}>{patient.created_at ? formatDate(patient.created_at) : "—"}</td>
                        <td className="text-right">
                          <Link href={`/patients/${patient.id}`} className="btn btn-ghost btn-sm" aria-label={`Open ${patient.patient_code}`}>
                            <Icon name="arrowRight" size={15} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <ul className="divide-y divide-[var(--line)] md:hidden">
              {data.items.map((patient) => (
                <li key={patient.id}>
                  <Link href={`/patients/${patient.id}`} className="block px-4 py-3.5 hover:bg-[var(--surface-2)]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--ink)]">{patient.patient_code}</p>
                        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{patient.sex} · born {patient.birth_year} · {patient.record_count} records</p>
                      </div>
                      <StatusBadge status={patient.status} />
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <QualityBadge quality={{ score: patient.data_quality_score, status: patient.data_quality_score >= 80 ? "good" : patient.data_quality_score >= 60 ? "fair" : "poor", warning_count: patient.warning_count, warnings: [], sufficient_history: patient.has_history, observation_count: patient.record_count, missing_fields: [] }} />
                      {patient.latest_egfr ? <span className="badge badge-neutral">eGFR {formatNumber(patient.latest_egfr.value)}</span> : <span className="badge badge-neutral">No eGFR</span>}
                      <span className="text-[0.68rem] text-[var(--ink-muted)]">Added {patient.created_at ? relativeTime(patient.created_at) : "—"}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.page_size} onChange={setPage} unit="patients" />
          </>
        )}
      </SectionCard>
    </>
  );
}
