"use client";

import { useCallback, useState } from "react";
import Papa from "papaparse";
import { UploadZone } from "@/components/UploadZone";
import { PreviewTable } from "@/components/PreviewTable";
import { ResultsTable } from "@/components/ResultsTable";
import { PipelineStepper, type Stage } from "@/components/PipelineStepper";
import { importCsv } from "@/lib/api";
import type { ImportResult, ParsedCsv } from "@/lib/types";

export default function Home() {
  const [stage, setStage] = useState<Stage>("upload");
  const [parsed, setParsed] = useState<ParsedCsv | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const handleFileSelected = useCallback((selected: File) => {
    setUploadError(null);
    setProcessingError(null);

    if (!selected.name.toLowerCase().endsWith(".csv")) {
      setUploadError("That doesn't look like a .csv file. Please choose a CSV export.");
      return;
    }

    Papa.parse<Record<string, string>>(selected, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (!results.data.length) {
          setUploadError("This CSV has no data rows.");
          return;
        }
        setFile(selected);
        setParsed({
          fileName: selected.name,
          headers: results.meta.fields ?? [],
          rows: results.data,
        });
        setStage("preview");
      },
      error: (err) => {
        setUploadError(`Could not read this file: ${err.message}`);
      },
    });
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!file) return;
    setStage("processing");
    setProcessingError(null);
    try {
      const res = await importCsv(file);
      setResult(res);
      setStage("results");
    } catch (err) {
      setProcessingError((err as Error).message);
      setStage("preview");
    }
  }, [file]);

  const handleReset = useCallback(() => {
    setStage("upload");
    setParsed(null);
    setFile(null);
    setResult(null);
    setUploadError(null);
    setProcessingError(null);
  }, []);

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
      <header className="mb-10 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber-400">GrowEasy · CRM Tooling</p>
            <h1 className="mt-2 font-display text-3xl text-paper sm:text-4xl">CSV Importer</h1>
            <p className="mt-2 max-w-xl text-sm text-base-600">
              Upload a CSV in whatever shape it arrives — Facebook, Google Ads, a spreadsheet a teammate made by
              hand — and AI maps it onto the GrowEasy lead schema before anything touches your CRM.
            </p>
          </div>
          {stage !== "upload" && (
            <button
              onClick={handleReset}
              className="whitespace-nowrap rounded-lg border border-base-600 px-4 py-2 text-sm text-base-600 transition-colors hover:border-paper/40 hover:text-paper"
            >
              Start over
            </button>
          )}
        </div>
        <PipelineStepper stage={stage} />
      </header>

      {stage === "upload" && (
        <section>
          <UploadZone onFileSelected={handleFileSelected} error={uploadError} />
        </section>
      )}

      {(stage === "preview" || stage === "processing") && parsed && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl text-paper">{parsed.fileName}</h2>
              <p className="text-sm text-base-600">
                {parsed.rows.length} row{parsed.rows.length === 1 ? "" : "s"} · {parsed.headers.length} column
                {parsed.headers.length === 1 ? "" : "s"} detected · nothing sent to AI yet
              </p>
            </div>
            <button
              onClick={handleConfirm}
              disabled={stage === "processing"}
              className="flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 font-medium text-base-950 transition-colors hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {stage === "processing" ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-base-950/30 border-t-base-950" />
                  Mapping with AI…
                </>
              ) : (
                "Confirm & import"
              )}
            </button>
          </div>

          {processingError && (
            <p className="rounded-lg border border-clay-500/40 bg-clay-500/10 px-4 py-3 text-sm text-clay-400">
              {processingError}
            </p>
          )}

          <PreviewTable headers={parsed.headers} rows={parsed.rows} />
        </section>
      )}

      {stage === "results" && result && (
        <section className="space-y-5">
          <div>
            <h2 className="font-display text-xl text-paper">Import complete</h2>
            <p className="text-sm text-base-600">
              {parsed?.fileName} · mapped by {result.aiProvider === "gemini" ? "Gemini AI" : "the heuristic fallback"}
            </p>
          </div>
          <ResultsTable result={result} />
        </section>
      )}
    </main>
  );
}
