"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader, SectionCard, Field, ErrorPanel, EmptyState, Badge } from "@/components/ui";
import { PatientSelect } from "@/components/PatientSelect";
import { useToast } from "@/components/Toast";

type ParsedRow = { date: string; egfr: number | null; creatinine: number | null; unit: string; issue?: string };

const DATE_KEYS = ["observation_date", "date", "observed_at", "collection_date"];
const EGFR_KEYS = ["egfr", "egfr_ml_min", "gfr"];
const CREAT_KEYS = ["creatinine", "creatinine_value", "scr"];
const UNIT_KEYS = ["creatinine_unit", "unit", "units"];

function splitLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') { cell += '"'; index += 1; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) {
      cells.push(cell);
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells.map((value) => value.trim());
}

function findIndex(header: string[], keys: string[]): number {
  return header.findIndex((name) => keys.includes(name.trim().toLowerCase()));
}

function normaliseUnit(raw: string): string | null {
  const value = raw.trim().toLowerCase();
  if (!value) return "umol/L";
  if (["umol/l", "µmol/l", "μmol/l", "umol", "µmol"].includes(value)) return "umol/L";
  if (["mg/dl", "mgdl", "mg/dℓ"].includes(value)) return "mg/dL";
  return null;
}

export default function ImportPage() {
  const { permissions: can } = useAuth();
  const { push } = useToast();
  const [patientId, setPatientId] = useState("");
  const [sourceRef, setSourceRef] = useState("csv-import");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [headerIssue, setHeaderIssue] = useState<string | null>(null);
  const [dryRun, setDryRun] = useState<{ accepted: number; duplicates: unknown[]; invalid: unknown[]; total: number } | null>(null);
  const [result, setResult] = useState<{ imported: number; duplicates: unknown[]; invalid: unknown[]; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const invalidCount = useMemo(() => rows.filter((row) => row.issue).length, [rows]);

  const resetFile = () => {
    setRows([]);
    setFileName("");
    setDryRun(null);
    setResult(null);
    setHeaderIssue(null);
    setError(null);
  };

  const onFile = async (file: File | undefined) => {
    resetFile();
    if (!file) return;
    if (file.size > 2_000_000) {
      setHeaderIssue("File is larger than 2 MB. Split the export before importing.");
      return;
    }
    if (!/\.csv$/i.test(file.name)) {
      setHeaderIssue("Only .csv files are accepted.");
      return;
    }
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (lines.length < 2) {
      setHeaderIssue("The file needs a header row and at least one data row.");
      return;
    }
    if (lines.length - 1 > 5000) {
      setHeaderIssue("The file has more than 5,000 data rows; the backend limit is 5,000 per import.");
      return;
    }
    const header = splitLine(lines[0]).map((name) => name.toLowerCase());
    const dateIndex = findIndex(header, DATE_KEYS);
    const egfrIndex = findIndex(header, EGFR_KEYS);
    const creatIndex = findIndex(header, CREAT_KEYS);
    const unitIndex = findIndex(header, UNIT_KEYS);
    if (dateIndex === -1 || (egfrIndex === -1 && creatIndex === -1)) {
      setHeaderIssue("Could not find a date column plus an eGFR or creatinine column. Expected headers such as observation_date, egfr, creatinine, creatinine_unit.");
      return;
    }

    const parsed: ParsedRow[] = lines.slice(1).map((line) => {
      const cells = splitLine(line);
      const date = (cells[dateIndex] ?? "").slice(0, 10);
      const egfrRaw = egfrIndex === -1 ? "" : cells[egfrIndex] ?? "";
      const creatRaw = creatIndex === -1 ? "" : cells[creatIndex] ?? "";
      const unitRaw = unitIndex === -1 ? "umol/L" : cells[unitIndex] ?? "";
      const egfr = egfrRaw === "" ? null : Number(egfrRaw);
      const creatinine = creatRaw === "" ? null : Number(creatRaw);
      const unit = normaliseUnit(unitRaw);
      let issue: string | undefined;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) issue = "Invalid observation date (expected YYYY-MM-DD)";
      else if (egfr === null && creatinine === null) issue = "No eGFR or creatinine value";
      else if (egfr !== null && (!Number.isFinite(egfr) || egfr <= 0 || egfr > 200)) issue = "eGFR outside 0–200";
      else if (creatinine !== null && (!Number.isFinite(creatinine) || creatinine <= 0 || creatinine > 5000)) issue = "Creatinine outside 0–5000";
      else if (unit === null) issue = `Unrecognised creatinine unit "${unitRaw}"`;
      return { date, egfr, creatinine, unit: unit ?? unitRaw, issue };
    });
    setFileName(file.name);
    setRows(parsed);
  };

  const payload = () => ({
    source_ref: sourceRef.trim() || "csv-import",
    rows: rows
      .filter((row) => !row.issue)
      .map((row) => ({
        observation_date: row.date,
        egfr: row.egfr,
        creatinine: row.creatinine,
        creatinine_unit: row.unit,
        source_ref: sourceRef.trim() || "csv-import",
      })),
  });

  const validate = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await api<typeof dryRun>(`/api/patients/${patientId}/labs/import`, {
        method: "POST",
        body: { ...payload(), dry_run: true },
      });
      setDryRun(response);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await api<typeof result>(`/api/patients/${patientId}/labs/import`, {
        method: "POST",
        body: { ...payload(), dry_run: false },
      });
      setResult(response);
      setDryRun(null);
      push({ tone: "success", title: "Import complete", description: `${response?.imported ?? 0} observations stored with source reference ${sourceRef || "csv-import"}.` });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!can?.can_import_labs) {
    return (
      <>
        <PageHeader title="Data import" description="Import longitudinal laboratory observations from a CSV export." breadcrumbs={[{ label: "Patient Management" }, { label: "Data Import" }]} />
        <ErrorPanel message="Import is restricted: your role cannot add laboratory records. Ask an administrator for the analyst or admin role." />
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Patient management"
        title="Data import"
        description="Upload an export, review every row before anything is stored, then confirm. Units and source references are preserved exactly."
        breadcrumbs={[{ label: "Patient Management" }, { label: "Data Import" }]}
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <SectionCard title="1 · Target patient and file">
            <div className="grid gap-4 sm:grid-cols-2">
              <PatientSelect value={patientId} onChange={(value) => { setPatientId(value); setDryRun(null); setResult(null); }} label="Import into patient" />
              <Field label="Source reference" htmlFor="import-source" hint="Stored on every imported row, so provenance is traceable.">
                <input id="import-source" className="input mono" value={sourceRef} maxLength={128} onChange={(event) => setSourceRef(event.target.value)} />
              </Field>
            </div>
            <div className="mt-4">
              <label htmlFor="csv-file" className="label">CSV file</label>
              <input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                className="input file:mr-3 file:rounded-md file:border-0 file:bg-[var(--surface-3)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--ink-soft)]"
                onChange={(event) => onFile(event.target.files?.[0])}
              />
              <p className="hint mt-1.5">Headers: observation_date, egfr, creatinine, creatinine_unit (optional), max 5,000 rows, 2 MB.</p>
            </div>
            {headerIssue ? <div role="alert" className="mt-3 rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--ink-soft)]">{headerIssue}</div> : null}
          </SectionCard>

          {rows.length > 0 ? (
            <SectionCard
              title="2 · Preview and validate"
              description={`${fileName} · ${rows.length} data rows · ${invalidCount} need attention`}
              actions={<Badge tone={invalidCount ? "warning" : "positive"}>{rows.length - invalidCount} importable</Badge>}
              bodyClassName="p-0"
            >
              <div className="table-wrap max-h-80 overflow-y-auto">
                <table className="data-table">
                  <caption className="sr-only">Parsed CSV rows awaiting validation</caption>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Date</th>
                      <th scope="col" className="text-right">eGFR</th>
                      <th scope="col" className="text-right">Creatinine</th>
                      <th scope="col">Unit</th>
                      <th scope="col">Check</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={`${row.date}-${index}`}>
                        <td className="text-xs text-[var(--ink-muted)]">{index + 1}</td>
                        <td className="whitespace-nowrap">{/^\d{4}-\d{2}-\d{2}$/.test(row.date) ? formatDate(row.date) : row.date || "—"}</td>
                        <td className="text-right tabular-nums">{row.egfr ?? "—"}</td>
                        <td className="text-right tabular-nums">{row.creatinine ?? "—"}</td>
                        <td className="text-xs text-[var(--ink-muted)]">{row.unit}</td>
                        <td>{row.issue ? <Badge tone="danger">{row.issue}</Badge> : <Badge tone="positive">Valid</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] p-4">
                <button type="button" className="btn btn-primary" disabled={!patientId || busy || invalidCount === rows.length} onClick={validate}>
                  {busy ? "Checking…" : <><Icon name="check" size={15} /> Validate with backend</>}
                </button>
                {dryRun ? (
                  <button type="button" className="btn btn-primary" disabled={busy || dryRun.accepted === 0} onClick={commit}>
                    {busy ? "Importing…" : <><Icon name="upload" size={15} /> Import {dryRun.accepted} rows</>}
                  </button>
                ) : null}
                <button type="button" className="btn btn-ghost" onClick={resetFile}>Clear</button>
                {!patientId ? <span className="text-xs text-[var(--ink-muted)]">Select a patient first.</span> : null}
              </div>
            </SectionCard>
          ) : null}

          {error ? <ErrorPanel message={error} /> : null}

          {dryRun ? (
            <SectionCard title="Backend validation result" bodyClassName="p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3"><p className="text-xs text-[var(--ink-muted)]">Accepted</p><p className="mt-1 text-xl font-semibold">{dryRun.accepted}</p></div>
                <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3"><p className="text-xs text-[var(--ink-muted)]">Duplicates</p><p className="mt-1 text-xl font-semibold">{dryRun.duplicates.length}</p></div>
                <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3"><p className="text-xs text-[var(--ink-muted)]">Rejected</p><p className="mt-1 text-xl font-semibold">{dryRun.invalid.length}</p></div>
              </div>
              {dryRun.duplicates.length > 0 ? (
                <p className="mt-3 text-xs text-[var(--ink-soft)]">Duplicates are rows whose date already exists for this patient with the same source reference. They are skipped, never overwritten.</p>
              ) : null}
            </SectionCard>
          ) : null}

          {result ? (
            <SectionCard title="Import summary" bodyClassName="p-4">
              <p className="text-sm text-[var(--ink-soft)]">
                Stored <strong className="text-[var(--ink)]">{result.imported}</strong> of {result.total} rows ·
                skipped {result.duplicates.length} duplicates · rejected {result.invalid.length} rows.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/patients/${patientId}/labs`} className="btn btn-secondary btn-sm">View laboratory records</Link>
                <Link href={`/patients/${patientId}`} className="btn btn-secondary btn-sm">Open patient</Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetFile}>Import another file</button>
              </div>
            </SectionCard>
          ) : null}

          {rows.length === 0 && !headerIssue ? (
            <SectionCard bodyClassName="p-0">
              <EmptyState icon="upload" title="No file selected" description="Choose a CSV export to preview it here before anything is written to the database." />
            </SectionCard>
          ) : null}
        </div>

        <SectionCard title="How import behaves" bodyClassName="p-4">
          <ul className="space-y-3 text-xs leading-relaxed text-[var(--ink-soft)]">
            <li className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" /> Nothing is stored until you press Import; validation uses the backend&apos;s own rules in dry-run mode.</li>
            <li className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" /> Creatinine units must be µmol/L or mg/dL. Unrecognised units are rejected rather than guessed.</li>
            <li className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" /> Rows with the same date and source reference as an existing record are reported as duplicates and skipped.</li>
            <li className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" /> Every import writes an audit entry with counts and the source reference.</li>
            <li className="flex gap-2"><Icon name="info" size={14} className="mt-0.5 shrink-0 text-[var(--ink-muted)]" /> Column mapping is automatic from header names; rename headers in your export if they differ.</li>
          </ul>
        </SectionCard>
      </div>
    </>
  );
}
