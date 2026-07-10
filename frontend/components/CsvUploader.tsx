"use client";

import Papa from "papaparse";
import { useCallback, useRef, useState } from "react";

interface Props {
  onParsed: (file: File, headers: string[], rows: Record<string, string>[]) => void;
  onError: (message: string) => void;
}

export default function CsvUploader({ onParsed, onError }: Props) {
  const [dragActive, setDragActive] = useState(false);
  const [parsing, setParsing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.name.toLowerCase().endsWith(".csv")) {
        onError("Please upload a .csv file.");
        return;
      }
      setParsing(true);
      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (h) => h.trim(),
        complete: (result) => {
          setParsing(false);
          const headers = result.meta.fields ?? [];
          const rows = (result.data ?? []).filter((r) =>
            Object.values(r).some((v) => (v ?? "").toString().trim() !== "")
          );
          if (!headers.length || !rows.length) {
            onError("Couldn't find any data rows in that CSV. Please check the file.");
            return;
          }
          onParsed(file, headers, rows);
        },
        error: (err) => {
          setParsing(false);
          onError(err.message || "Failed to parse CSV.");
        },
      });
    },
    [onParsed, onError]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleFile(file);
      }}
      onClick={() => inputRef.current?.click()}
      className={[
        "cursor-pointer rounded-xl border-2 border-dashed p-12 text-center transition-colors",
        dragActive
          ? "border-brand-600 bg-brand-500/10"
          : "border-black/15 dark:border-white/15 hover:border-brand-600/60",
      ].join(" ")}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-brand-600/10 text-brand-700 dark:text-brand-100 font-mono text-lg font-bold">
        CSV
      </div>
      <p className="mt-4 text-sm font-medium">
        {parsing ? "Reading file…" : "Drop a CSV file here, or click to browse"}
      </p>
      <p className="mt-1 text-xs text-black/50 dark:text-white/40">
        Facebook exports, Google Ads exports, real-estate CRM sheets, manual
        spreadsheets — any column layout works.
      </p>
    </div>
  );
}
