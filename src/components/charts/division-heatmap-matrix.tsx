"use client";

import type { HeatmapMatrix } from "@/modules/analytics/domain";
import { formatDomainShort } from "./chart-labels";

interface DivisionHeatmapMatrixProps {
  matrix: HeatmapMatrix;
}

function getCellClass(avgLevel: number): string {
  if (avgLevel >= 4) {
    return "bg-emerald-800 text-white border-emerald-900";
  }
  if (avgLevel >= 3) {
    return "bg-emerald-100 text-emerald-950 border-emerald-300";
  }
  if (avgLevel >= 2) {
    return "bg-amber-100 text-amber-950 border-amber-300";
  }
  return "bg-red-100 text-red-950 border-red-300";
}

export function DivisionHeatmapMatrix({ matrix }: DivisionHeatmapMatrixProps) {
  if (matrix.rows.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Division × FRAC Domain Proficiency Heatmap
        </h3>
        <div className="mt-4 flex h-40 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-600">
          No division competency evidence recorded yet.
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Division × FRAC Domain Proficiency Heatmap
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Mean effective proficiency level (L0–L5) and evidence sample count per cell.
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-700"
          aria-label="Heatmap color scale"
        >
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm border border-red-300 bg-red-100" aria-hidden="true" />
            &lt; L2.0
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm border border-amber-300 bg-amber-100" aria-hidden="true" />
            L2.0–2.9
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm border border-emerald-300 bg-emerald-100" aria-hidden="true" />
            L3.0–3.9
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm border border-emerald-900 bg-emerald-800" aria-hidden="true" />
            L4.0–5.0
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm border border-slate-200 bg-slate-50" aria-hidden="true" />
            No data
          </span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              <th scope="col" className="px-3 py-2.5">
                Division
              </th>
              {matrix.domains.map((domain) => (
                <th key={domain} scope="col" className="px-3 py-2.5 text-center">
                  {formatDomainShort(domain)}
                </th>
              ))}
              <th scope="col" className="px-3 py-2.5 text-right">
                Weighted Avg
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {matrix.rows.map((row) => (
              <tr key={row.divisionCode}>
                <th
                  scope="row"
                  className="whitespace-nowrap px-3 py-2.5 font-mono text-xs font-bold text-slate-900"
                >
                  {row.divisionCode}
                </th>
                {matrix.domains.map((domain) => {
                  const cell = row.cells[domain] ?? null;
                  if (!cell) {
                    return (
                      <td
                        key={domain}
                        className="border border-slate-200 bg-slate-50 px-3 py-2.5 text-center font-mono text-slate-500"
                      >
                        —
                      </td>
                    );
                  }
                  return (
                    <td
                      key={domain}
                      className={`border px-3 py-2.5 text-center font-mono tabular-nums ${getCellClass(
                        cell.avgLevel
                      )}`}
                    >
                      <span className="block text-sm font-bold">
                        L{cell.avgLevel.toFixed(2)}
                      </span>
                      <span className="block text-[10px] opacity-90">
                        n={cell.sampleCount}
                      </span>
                    </td>
                  );
                })}
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                  {row.overallAvgLevel !== null ? (
                    <>
                      <span className="font-bold text-slate-900">
                        L{row.overallAvgLevel.toFixed(2)}
                      </span>
                      <span className="ml-1.5 text-[11px] text-slate-600">
                        (n={row.totalSamples})
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-500">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
