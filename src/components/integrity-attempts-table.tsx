"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  CLEAN: "border-emerald-200 bg-emerald-50 text-[#047857]",
  FLAGGED: "border-[#FF5A1F]/40 bg-[#FFE1D3] text-[#B8380B]",
  AUTO_SUBMITTED: "border-red-200 bg-red-50 text-[#B91C1C]",
  REVIEWED_APPROVED: "border-emerald-300 bg-emerald-100 text-[#047857]",
  INVALIDATED: "border-[#D7DCE2] bg-[#EEF0F2] text-[#0F1115]",
};

export function IntegrityAttemptsTable({
  attempts,
}: {
  attempts: AttemptSummaryRow[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<AttemptSummaryRow | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  async function resolveAttempt(decision: "APPROVE_CREDIT" | "INVALIDATE") {
    if (!selected) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/assessments/attempts/${selected.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNote: reviewNote.trim(),
        }),
      });
      const body = (await res.json()) as {
        error?: string;
        attempt?: { proctoringStatus: string };
        derivedEvidence?: Array<{ competencyCode: string; derivedLevel: number }>;
      };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to resolve attempt." });
        return;
      }
      const evSummary =
        body.derivedEvidence && body.derivedEvidence.length > 0
          ? ` Credited: ${body.derivedEvidence.map((d) => `${d.competencyCode} L${d.derivedLevel}`).join(", ")}.`
          : "";
      setNotice({
        kind: "ok",
        text: `Attempt marked ${body.attempt?.proctoringStatus ?? decision}.${evSummary}`,
      });
      setSelected(null);
      setReviewNote("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const canResolve =
    selected !== null &&
    (selected.proctoringStatus === "FLAGGED" ||
      selected.proctoringStatus === "AUTO_SUBMITTED");

  return (
    <div className="space-y-3">
      {notice && !selected && (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={`rounded border px-3 py-2 text-xs font-medium ${
            notice.kind === "err"
              ? "border-red-300 bg-red-50 text-red-800"
              : "border-emerald-300 bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[#D7DCE2] bg-white">
        <table className="min-w-full divide-y divide-[#E2E6EC] text-left text-xs">
          <thead className="sticky top-0 bg-[#F7F8FA] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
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
                      onClick={() => {
                        setSelected(a);
                        setReviewNote("");
                        setNotice(null);
                      }}
                      className="cursor-pointer rounded-full border border-[#D7DCE2] bg-white px-3 py-1 text-[11px] font-semibold text-[#0F1115] hover:border-[#0F1115]"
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
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="max-h-[85vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-lg bg-white p-5 shadow-xl">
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
                className="cursor-pointer rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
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

            {canResolve && (
              <div className="space-y-3 rounded-md border border-blue-200 bg-blue-50/40 p-4">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                    SME Integrity Resolution
                  </h4>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Approve credit to release withheld Competency Evidence Ledger entries, or
                    invalidate this attempt. Recorded permanently in the audit trail.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="attempt-resolution-note"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Review Note (min 5 characters)
                  </label>
                  <textarea
                    id="attempt-resolution-note"
                    rows={2}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Document reason for approving credit or invalidating the attempt..."
                    className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>

                {notice && (
                  <div
                    role="alert"
                    className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs text-red-800"
                  >
                    {notice.text}
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy || reviewNote.trim().length < 5}
                    onClick={() => resolveAttempt("INVALIDATE")}
                    className="cursor-pointer rounded border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50"
                  >
                    Invalidate Attempt
                  </button>
                  <button
                    type="button"
                    disabled={busy || reviewNote.trim().length < 5}
                    onClick={() => resolveAttempt("APPROVE_CREDIT")}
                    className="cursor-pointer rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    Approve Credit
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
