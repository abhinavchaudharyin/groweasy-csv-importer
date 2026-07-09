"use client";

interface PreviewTableProps {
  headers: string[];
  rows: Record<string, string>[];
  maxRows?: number;
}

export function PreviewTable({ headers, rows, maxRows = 200 }: PreviewTableProps) {
  const visibleRows = rows.slice(0, maxRows);

  return (
    <div className="overflow-hidden rounded-xl border border-base-700 bg-base-900/60 shadow-panel">
      <div className="thin-scroll max-h-[420px] overflow-auto">
        <table className="w-full min-w-max border-collapse text-left text-sm">
          <thead className="sticky-thead">
            <tr>
              <th className="whitespace-nowrap bg-base-800 px-4 py-3 font-mono text-xs uppercase tracking-wide text-base-600">
                #
              </th>
              {headers.map((h) => (
                <th
                  key={h}
                  className="whitespace-nowrap bg-base-800 px-4 py-3 font-mono text-xs uppercase tracking-wide text-base-600"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, i) => (
              <tr key={i} className="border-t border-base-700/60 odd:bg-base-900/40 even:bg-transparent hover:bg-base-700/30">
                <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-base-600">{i + 1}</td>
                {headers.map((h) => (
                  <td key={h} className="max-w-[240px] truncate whitespace-nowrap px-4 py-2.5 text-paper/90">
                    {row[h] || <span className="text-base-600">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > maxRows && (
        <div className="border-t border-base-700 bg-base-800/60 px-4 py-2 text-xs text-base-600">
          Showing first {maxRows} of {rows.length} rows. All {rows.length} rows will be sent for import.
        </div>
      )}
    </div>
  );
}
