"use client";

import { useMemo, useState } from "react";
import { useResource } from "@/lib/hooks";
import { errorMessage } from "@/lib/api";
import type { Paged, PatientSummary } from "@/lib/types";
import { Icon } from "./Icon";
import { Spinner } from "./ui";

export function PatientSelect({
  value,
  onChange,
  id = "patient",
  label = "Patient",
  allowAll = false,
}: {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  label?: string;
  allowAll?: boolean;
}) {
  const [query, setQuery] = useState("");
  const { data, loading, error } = useResource<Paged<PatientSummary>>("/api/patients?page_size=100&status=all&sort=code");

  const patients = useMemo(() => {
    const items = data?.items ?? [];
    const term = query.trim().toLowerCase();
    if (!term) return items;
    return items.filter((patient) => patient.patient_code.toLowerCase().includes(term));
  }, [data, query]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="label mb-0">{label}</label>
        {loading ? <Spinner label="Loading patients" /> : <span className="text-[0.7rem] text-[var(--ink-muted)]">{patients.length} available</span>}
      </div>
      <div className="relative">
        <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
        <input
          type="search"
          className="input pl-9"
          placeholder="Search patient code (e.g. PT-1042)"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search patients by code"
        />
      </div>
      <select id={id} className="input" value={value} onChange={(event) => onChange(event.target.value)} disabled={loading}>
        {allowAll ? <option value="">All patients</option> : <option value="">{loading ? "Loading…" : "Select a patient"}</option>}
        {patients.map((patient) => (
          <option key={patient.id} value={String(patient.id)}>
            {patient.patient_code} · {patient.sex} · born {patient.birth_year} · {patient.record_count} records{patient.status === "archived" ? " (archived)" : ""}
          </option>
        ))}
      </select>
      {error ? <p className="text-xs text-[var(--danger)]">{errorMessage(new Error(error))}</p> : null}
    </div>
  );
}
