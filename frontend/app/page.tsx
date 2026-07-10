"use client";

import { useMemo, useState } from "react";
import CsvUploader from "@/components/CsvUploader";
import DataTable from "@/components/DataTable";
import StepBar from "@/components/StepBar";
import ThemeToggle from "@/components/ThemeToggle";
import { processCsv } from "@/lib/api";
import { ProcessResponse, Step } from "@/lib/types";

const CRM_COLUMNS = [
  "created_at",
  "name",
  "email",
  "country_code",
  "mobile_without_country_code",
  "company",
  "city",
  "state",
  "country",
  "lead_owner",
  "crm_status",
  "crm_note",
  "data_source",
  "possession_time",
  "description",
];

export default function Home() {
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Record<string, string>[]>([]);
  const [result, setResult] = useState<ProcessResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const previewCount = previewRows.length;

  function reset() {
    setStep("upload");
    setFile(null);
    setHeaders([]);
    setPreviewRows([]);
    setResult(null);
    setError(null);
  }

  function handleParsed(f: File, h: string[], rows: Record<string, string>[]) {
    setError(null);
    setFile(f);
    setHeaders(h);
    setPreviewRows(rows);
    setStep("preview");
  }

  async function handleConfirm() {
    if (!file) return;
    setError(null);
    setStep("processing");
    try {
      const res = await processCsv(file);
      setResult(res);
      setStep("result");
    } catch (err: any) {
      setError(err.message || "Something went wrong while importing.");
      setStep("preview");
    }
  }

  const resultRows = useMemo(
    () => (result ? (result.records as unknown as Record<string, string>[]) : []),
    [result]
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <div className="mb-1 inline-flex items-center gap-2 rounded-full bg-brand-600/10 px-2.5 py-1 text-[11px] font-mono font-semibold text-brand-700 dark:text-brand-100">
            GrowEasy · CRM Tools
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            AI-powered CSV lead importer
          </h1>
          <p className="mt-1 max-w-xl text-sm text-black/55 dark:text-white/45">
            Upload any lead export — Facebook, Google Ads, a real-estate CRM, or a
            spreadsheet you made by hand — and map it into GrowEasy CRM format
            automatically.
          </p>
        </div>
        <ThemeToggle />
      </header>

      <div className="mb-8">
        <StepBar current={step} />
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {step === "upload" && (
        <section>
          <CsvUploader onParsed={handleParsed} onError={setError} />
        </section>
      )}

      {step === "preview" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <span className="font-semibold">{file?.name}</span>
              <span className="text-black/45 dark:text-white/40">
                {" "}
                · {previewCount} row{previewCount === 1 ? "" : "s"} detected · not
                imported yet
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={reset}
                className="rounded-md border border-black/15 dark:border-white/15 px-4 py-2 text-sm hover:bg-black/5 dark:hover:bg-white/10"
              >
                Choose a different file
              </button>
              <button
                onClick={handleConfirm}
                className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 transition-colors"
              >
                Confirm &amp; import with AI
              </button>
            </div>
          </div>
          <DataTable columns={headers} rows={previewRows} />
        </section>
      )}

      {step === "processing" && (
        <section className="flex flex-col items-center justify-center rounded-xl border border-black/10 dark:border-white/10 py-20 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
          <p className="mt-4 text-sm font-medium">
            Mapping {previewCount} row{previewCount === 1 ? "" : "s"} into CRM
            format…
          </p>
          <p className="mt-1 text-xs text-black/45 dark:text-white/40">
            Sending rows to the AI model in batches. This can take a little while
            for large files.
          </p>
        </section>
      )}

      {step === "result" && result && (
        <section className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Total rows" value={result.totalRows} />
            <Stat label="Imported" value={result.totalImported} accent />
            <Stat label="Skipped" value={result.totalSkipped} warn />
            <Stat
              label="Success rate"
              value={
                result.totalRows
                  ? `${Math.round((result.totalImported / result.totalRows) * 100)}%`
                  : "—"
              }
            />
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold">Imported CRM records</h2>
            <DataTable
              columns={CRM_COLUMNS}
              rows={resultRows}
              emptyLabel="No records were successfully imported."
            />
          </div>

          {result.skippedRecords.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-semibold">
                Skipped rows ({result.skippedRecords.length})
              </h2>
              <div className="max-h-48 overflow-auto rounded-lg border border-black/10 dark:border-white/10">
                <table className="min-w-full text-left text-xs font-mono">
                  <thead className="sticky top-0 bg-[#EEF2EE] dark:bg-[#101815]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Row #</th>
                      <th className="px-3 py-2 font-semibold">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.skippedRecords.map((s) => (
                      <tr key={s.rawIndex} className="odd:bg-black/[0.015] dark:odd:bg-white/[0.02]">
                        <td className="border-t border-black/5 dark:border-white/5 px-3 py-1.5">
                          {s.rawIndex + 1}
                        </td>
                        <td className="border-t border-black/5 dark:border-white/5 px-3 py-1.5 text-amber-700 dark:text-amber-300">
                          {s.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div>
            <button
              onClick={reset}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 transition-colors"
            >
              Import another file
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

function Stat({
  label,
  value,
  accent,
  warn,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="rounded-lg border border-black/10 dark:border-white/10 px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-black/45 dark:text-white/40">
        {label}
      </div>
      <div
        className={[
          "mt-1 font-mono text-xl font-semibold",
          accent ? "text-brand-700 dark:text-brand-200" : "",
          warn ? "text-amber-700 dark:text-amber-300" : "",
        ].join(" ")}
      >
        {value}
      </div>
    </div>
  );
}
