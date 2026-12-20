"use client";

import { useEffect, useState } from "react";
import { Download, Users, X } from "lucide-react";
import { buildCsvDocument } from "@/lib/csv";
import type { RankedTpacNominee, TpacDemandRow } from "@/modules/analytics/domain";

const PRIORITY_BADGES: Record<string, string> = {
  CRITICAL: "border-red-200 bg-red-50 text-red-800",
  HIGH: "border-amber-200 bg-amber-50 text-amber-900",
  MEDIUM: "border-blue-200 bg-blue-50 text-blue-900",
  LOW: "border-slate-200 bg-slate-100 text-slate-700",
};

export function TpacNominationTable({
  rows,
  rankingsByBatch,
}: {
  rows: TpacDemandRow[];
  rankingsByBatch: Record<string, RankedTpacNominee[]>;
}) {
  const [selectedBatch, setSelectedBatch] = useState<TpacDemandRow | null>(null);

  useEffect(() => {
    if (!selectedBatch) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedBatch(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedBatch]);

  function exportCsv(batch: TpacDemandRow) {
    const nominees = rankingsByBatch[batch.batchCode] ?? [];
    const csv = buildCsvDocument(
      [
        "Rank",
        "Official",
        "Employee Code",
        "Division",
        "Cadre",
        "Gap (Levels)",
        "Priority",
        "Recent TPAC (12m)",
        "Score",
        "Recommended Seat",
        "Rationale",
      ],
      nominees.map((n) => [
        n.rank,
        n.fullName,
        n.employeeCode,
        n.divisionCode,
        n.cadre,
        n.gapLevels,
        n.priority,
        n.recentTpacCount,
        n.score,
        n.recommendedSeat ? "YES" : "WAITLIST",
        n.reason,
      ])
    );

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `tpac-nominees-${batch.batchCode}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const activeNominees = selectedBatch
    ? (rankingsByBatch[selectedBatch.batchCode] ?? [])
    : [];

  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h4 className="text-sm font-bold text-slate-900">
            TPAC Seat Demand Forecast &amp; Nomination Pipeline
          </h4>
        </div>
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-2.5">Batch</th>
              <th scope="col" className="px-4 py-2.5">Competency</th>
              <th scope="col" className="px-4 py-2.5 text-right">Open Seats</th>
              <th scope="col" className="px-4 py-2.5 text-right">Demand</th>
              <th scope="col" className="px-4 py-2.5 text-right">Shortfall</th>
              <th scope="col" className="px-4 py-2.5 text-right">Nominees</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-600">
                  No upcoming TPAC batches configured. Add one from Library &amp; TPAC Batches.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const count = rankingsByBatch[row.batchCode]?.length ?? 0;
                return (
                  <tr key={row.batchCode} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <p className="font-mono font-semibold text-slate-900">
                        {row.batchCode}
                      </p>
                      <p className="text-[11px] text-slate-600">{row.courseTitle}</p>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700">
                      {row.competencyCode}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {row.openSeats} / {row.seatCapacity}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {row.estimatedDemand}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                        row.shortfall > 0 ? "text-red-800" : "text-emerald-800"
                      }`}
                    >
                      {row.shortfall}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBatch(row)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-blue-900 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-900 hover:bg-blue-50"
                      >
                        <Users className="h-3 w-3" aria-hidden="true" />
                        View Ranked Nominees ({count})
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {selectedBatch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Ranked nominees for ${selectedBatch.batchCode}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedBatch(null);
          }}
        >
          <div className="max-h-[85vh] w-full max-w-4xl space-y-4 overflow-y-auto rounded-lg bg-white p-5 shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-900">
                  {selectedBatch.batchCode} · {selectedBatch.competencyCode}
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  Ranked TPAC Nominees — {selectedBatch.courseTitle}
                </h3>
                <p className="text-xs text-slate-600">
                  Open seats: <strong>{selectedBatch.openSeats}</strong> · Formula: Priority
                  weight + (Gap × 15) − (Recent TPAC 12m × 12)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportCsv(selectedBatch)}
                  disabled={activeNominees.length === 0}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBatch(null)}
                  aria-label="Close"
                  className="cursor-pointer rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {activeNominees.length === 0 ? (
              <p className="rounded border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-600">
                No eligible officials currently have an unmet gap on {selectedBatch.competencyCode}.
              </p>
            ) : (
              <div className="overflow-x-auto rounded border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" className="px-3 py-2">Rank</th>
                      <th scope="col" className="px-3 py-2">Official</th>
                      <th scope="col" className="px-3 py-2">Division / Cadre</th>
                      <th scope="col" className="px-3 py-2 text-right">Gap</th>
                      <th scope="col" className="px-3 py-2">Priority</th>
                      <th scope="col" className="px-3 py-2 text-right">Recent TPAC</th>
                      <th scope="col" className="px-3 py-2 text-right">Score</th>
                      <th scope="col" className="px-3 py-2">Rationale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeNominees.map((n) => (
                      <tr
                        key={n.userId}
                        className={n.recommendedSeat ? "bg-emerald-50/40" : "bg-white"}
                      >
                        <td className="px-3 py-2 font-mono font-bold text-slate-900">
                          #{n.rank}
                          {n.recommendedSeat && (
                            <span className="ml-1.5 rounded bg-emerald-800 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                              SEAT
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <p className="font-semibold text-slate-900">{n.fullName}</p>
                          <p className="font-mono text-[10px] text-slate-500">{n.employeeCode}</p>
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-700">
                          {n.divisionCode} · {n.cadre}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-red-800">
                          -{n.gapLevels}L
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              PRIORITY_BADGES[n.priority] ?? PRIORITY_BADGES.LOW
                            }`}
                          >
                            {n.priority}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                          {n.recentTpacCount}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-blue-900">
                          {n.score}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-slate-600">{n.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
