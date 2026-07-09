"use client";

import { useState } from "react";
import { CRM_FIELD_ORDER, type ImportResult } from "@/lib/types";

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "teal" | "clay" | "amber" | "neutral";
}) {
  const toneClasses = {
    teal: "border-teal-500/30 text-teal-400",
    clay: "border-clay-500/30 text-clay-400",
    amber: "border-amber-500/30 text-amber-400",
    neutral: "border-base-600 text-paper",
  }[tone];

  return (
    <div className={`rounded-xl border bg-base-900/60 px-5 py-4 ${toneClasses}`}>
      <div className="font-display text-3xl">{value}</div>
      <div className="mt-1 text-xs uppercase tracking-wide text-base-600">{label}</div>
    </div>
  );
}

export function ResultsTable({ result }: { result: ImportResult }) {
  const [tab, setTab] = useState<"imported" | "skipped">("imported");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total rows" value={result.totalRows} tone="neutral" />
        <StatCard label="Imported" value={result.totalImported} tone="teal" />
        <StatCard label="Skipped" value={result.totalSkipped} tone="clay" />
        <StatCard
          label="Mapping engine"
          value={result.aiProvider === "gemini" ? "Gemini AI" : "Fallback"}
          tone={result.aiProvider === "gemini" ? "amber" : "clay"}
        />
      </div>

      {result.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-400">
          <p className="mb-1 font-medium">Notices</p>
          <ul className="list-inside list-disc space-y-0.5 text-amber-400/90">
            {result.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-2 border-b border-base-700">
        <button
          onClick={() => setTab("imported")}
          className={`px-4 py-2 text-sm font-medium transition-colors ${
            tab === "imported"
              ? "border-b-2 border-teal-400 text-teal-400"
              : "text-base-600 hover:text-paper"
          }`}
        >
          Imported ({result.totalImported})
        </button>
        <button
          onClick={() => setTab("skipped")}
          className={`px-4 py-2 text-sm font-medium transition-colors ${
            tab === "skipped"
              ? "border-b-2 border-clay-400 text-clay-400"
              : "text-base-600 hover:text-paper"
          }`}
        >
          Skipped ({result.totalSkipped})
        </button>
      </div>

      {tab === "imported" ? (
        <div className="overflow-hidden rounded-xl border border-base-700 bg-base-900/60 shadow-panel">
          <div className="thin-scroll max-h-[480px] overflow-auto">
            <table className="w-full min-w-max border-collapse text-left text-sm">
              <thead className="sticky-thead">
                <tr>
                  {CRM_FIELD_ORDER.map((f) => (
                    <th
                      key={f}
                      className="whitespace-nowrap bg-base-800 px-4 py-3 font-mono text-xs uppercase tracking-wide text-base-600"
                    >
                      {f}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.records.map((rec, i) => (
                  <tr key={i} className="border-t border-base-700/60 odd:bg-base-900/40 hover:bg-base-700/30">
                    {CRM_FIELD_ORDER.map((f) => (
                      <td key={f} className="max-w-[220px] truncate whitespace-nowrap px-4 py-2.5 text-paper/90">
                        {f === "crm_status" && rec[f] ? (
                          <span className="rounded-full bg-teal-400/10 px-2 py-0.5 text-xs text-teal-400">
                            {rec[f]}
                          </span>
                        ) : (
                          rec[f] ?? <span className="text-base-600">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                {result.records.length === 0 && (
                  <tr>
                    <td colSpan={CRM_FIELD_ORDER.length} className="px-4 py-8 text-center text-base-600">
                      No records were imported.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-base-700 bg-base-900/60 shadow-panel">
          <div className="thin-scroll max-h-[480px] overflow-auto">
            <table className="w-full min-w-max border-collapse text-left text-sm">
              <thead className="sticky-thead">
                <tr>
                  <th className="whitespace-nowrap bg-base-800 px-4 py-3 font-mono text-xs uppercase tracking-wide text-base-600">
                    Row #
                  </th>
                  <th className="whitespace-nowrap bg-base-800 px-4 py-3 font-mono text-xs uppercase tracking-wide text-base-600">
                    Reason skipped
                  </th>
                  <th className="whitespace-nowrap bg-base-800 px-4 py-3 font-mono text-xs uppercase tracking-wide text-base-600">
                    Raw data
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.skipped.map((s) => (
                  <tr key={s.index} className="border-t border-base-700/60 odd:bg-base-900/40 hover:bg-base-700/30">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-base-600">{s.index + 1}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-clay-400">{s.reason}</td>
                    <td className="max-w-[420px] truncate px-4 py-2.5 text-paper/70">
                      {Object.entries(s.raw)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(" · ")}
                    </td>
                  </tr>
                ))}
                {result.skipped.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-base-600">
                      Nothing was skipped — every row had a usable email or mobile number.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
