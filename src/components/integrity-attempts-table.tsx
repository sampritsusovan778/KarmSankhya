"use client";

import { useState } from "react";
import type { ProctoringEvent } from "@/modules/assessment-ai/domain";

interface AttemptSummaryRow {
  id: string;
  title: string;
  status: string;
  candidateName: string;
  employeeCode: string;
  divisionCode: string;
  cadre: string;
  scorePercent: number;
  correctCount: number;
  questionCount: number;
  strikeCount: number;
  proctoringStatus: string;
  autoSubmitted: boolean;
  startedAt: string;
  submittedAt: string | null;
  violationLogs: ProctoringEvent[];
}

const BADGE_STYLES: Record<string, string> = {
  CLEAN: "border-emerald-200 bg-emerald-50 text-emerald-900",
  FLAGGED: "border-amber-200 bg-amber-50 text-amber-900",
  AUTO_SUBMITTED: "border-red-200 bg-red-50 text-red-800",
};

export function IntegrityAttemptsTable({
  attempts,
}: {
  attempts: AttemptSummaryRow[];
}) {
  const [selected, setSelected] = useState<AttemptSummaryRow | null>(null);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3">Official</th>
              <th scope="col" className="px-4 py-3">Assessment</th>
              <th scope="col" className="px-4 py-3 text-right">Score</th>
              <th scope="col" className="px-4 py-3">Integrity</th>
              <th scope="col" className="px-4 py-3 text-right">Strikes</th>
              <th scope="col" className="px-4 py-3">Submitted</th>
              <th scope="col" className="px-4 py-3">Audit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {attempts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                  No proctored assessment attempts recorded in your scope yet.
                </td>
              </tr>
            ) : (
              attempts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-slate-900">{a.candidateName}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {a.employeeCode} · {a.divisionCode} · {a.cadre}
                    </p>
                  </td>
                  <td className="px-4 py-2.5 text-slate-800">{a.title}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                    {a.status === "IN_PROGRESS"
                      ? "In progress"
                      : `${a.scorePercent}% (${a.correctCount}/${a.questionCount})`}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        BADGE_STYLES[a.proctoringStatus] ?? BADGE_STYLES.FLAGGED
                      }`}
                    >
                      {a.proctoringStatus}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                    {a.strikeCount} / 3
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">
                    {a.submittedAt ? a.submittedAt.slice(0, 16).replace("T", " ") : "Active"}
                  </td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => setSelected(a)}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      View Logs ({a.violationLogs.length})
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Violation logs for ${selected.candidateName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Integrity Audit Timeline — {selected.candidateName}
                </h3>
                <p className="mt-0.5 font-mono text-xs text-slate-600">
                  {selected.proctoringStatus} · Strikes: {selected.strikeCount}/3 · Started{" "}
                  {selected.startedAt.slice(0, 19).replace("T", " ")} UTC
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            {selected.violationLogs.length === 0 ? (
              <p className="rounded border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-900">
                No proctoring violations recorded during this session.
              </p>
            ) : (
              <ol className="space-y-2.5">
                {selected.violationLogs.map((ev, idx) => (
                  <li
                    key={`${ev.timestamp}-${idx}`}
                    className="rounded border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-red-800">
                        #{ev.strikeNumber ?? idx + 1} · {ev.type}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600">
                        {ev.timestamp.slice(0, 19).replace("T", " ")} UTC
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{ev.message ?? ev.detail}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
