"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface IdpItemView {
  id: string;
  catalogItemId: string;
  externalId: string;
  source: string;
  titleEn: string;
  provider: string;
  durationHours: number;
  deliveryFormat: string;
  sequenceOrder: number;
  scheduledWeekStart: number;
  scheduledWeekEnd: number;
  targetCompetency: string;
  gapJustification: string;
  status: string;
}

interface IdpPlanView {
  id: string;
  weeklyHourBudget: number;
  horizonWeeks: number;
  totalPlannedHours: number;
  generatedAt: string;
  items: IdpItemView[];
}

export function IdpPanel({
  initialPlan,
  canVerifyCompletion,
  canGenerate,
  targetUserId,
}: {
  initialPlan: IdpPlanView | null;
  canVerifyCompletion: boolean;
  canGenerate: boolean;
  targetUserId: string;
}) {
  const router = useRouter();
  const [weeklyHourBudget, setWeeklyHourBudget] = useState(
    initialPlan?.weeklyHourBudget ?? 4
  );
  const [horizonWeeks, setHorizonWeeks] = useState(initialPlan?.horizonWeeks ?? 8);
  const [busy, setBusy] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function generatePlan(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/idp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weeklyHourBudget, horizonWeeks }),
      });
      const body = (await res.json()) as { error?: string; proposal?: { items: unknown[]; deferredCount: number } };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to generate IDP." });
        return;
      }
      setNotice({
        kind: "ok",
        text: `Generated IDP with ${body.proposal?.items.length ?? 0} scheduled item(s)${
          body.proposal && body.proposal.deferredCount > 0
            ? ` (${body.proposal.deferredCount} deferred beyond hour budget)`
            : ""
        }.`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function markComplete(item: IdpItemView) {
    setCompletingId(item.id);
    setNotice(null);
    try {
      const res = await fetch("/api/idp/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catalogItemId: item.catalogItemId,
          idpItemId: item.id,
          targetUserId,
        }),
      });
      const body = (await res.json()) as { error?: string; evidenceAppended?: number };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to record completion." });
        return;
      }
      setNotice({
        kind: "ok",
        text: `Completed ${item.externalId}: appended ${body.evidenceAppended ?? 0} COURSE_COMPLETION ledger entry(s) and updated gaps.`,
      });
      router.refresh();
    } finally {
      setCompletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {canGenerate && (
        <form
          onSubmit={generatePlan}
          className="flex flex-wrap items-end gap-4 rounded-lg border border-slate-200 bg-white p-4"
        >
        <div>
          <label htmlFor="weekly-budget" className="block text-xs font-semibold text-slate-700">
            Weekly Hour Budget
          </label>
          <input
            id="weekly-budget"
            type="number"
            min={1}
            max={40}
            step={0.5}
            value={weeklyHourBudget}
            onChange={(e) => setWeeklyHourBudget(Number(e.target.value))}
            className="mt-1 w-28 rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="horizon-weeks" className="block text-xs font-semibold text-slate-700">
            Horizon (Weeks)
          </label>
          <input
            id="horizon-weeks"
            type="number"
            min={1}
            max={52}
            value={horizonWeeks}
            onChange={(e) => setHorizonWeeks(Number(e.target.value))}
            className="mt-1 w-28 rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
        >
          {busy ? "Computing..." : initialPlan ? "Regenerate IDP" : "Generate IDP"}
        </button>

        <p className="text-xs text-slate-600">
          Max capacity:{" "}
          <span className="font-mono font-semibold">
            {(weeklyHourBudget * horizonWeeks).toFixed(1)} hrs
          </span>
        </p>
      </form>
      )}

      {notice && (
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

      {!initialPlan ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No active Individual Development Plan yet. Set your weekly hour budget and click{" "}
          <strong>Generate IDP</strong> to build a prerequisite-ordered plan from your live skill
          gaps.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Planned:{" "}
              <strong className="font-mono text-slate-900">
                {initialPlan.totalPlannedHours}h
              </strong>{" "}
              / {(initialPlan.weeklyHourBudget * initialPlan.horizonWeeks).toFixed(1)}h across{" "}
              {initialPlan.horizonWeeks} weeks
            </span>
            <span className="font-mono">Generated {initialPlan.generatedAt}</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">#</th>
                  <th scope="col" className="px-4 py-3">Weeks</th>
                  <th scope="col" className="px-4 py-3">Course / Batch</th>
                  <th scope="col" className="px-4 py-3">Hours</th>
                  <th scope="col" className="px-4 py-3">Gap Justification</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {initialPlan.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {item.sequenceOrder}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-800">
                      W{item.scheduledWeekStart}
                      {item.scheduledWeekEnd > item.scheduledWeekStart
                        ? `–W${item.scheduledWeekEnd}`
                        : ""}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{item.titleEn}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {item.externalId} · {item.source} · {item.deliveryFormat}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-800">
                      {item.durationHours}h
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{item.gapJustification}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {item.status === "COMPLETED" ? (
                        <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                          COMPLETED
                        </span>
                      ) : canVerifyCompletion ? (
                        <button
                          type="button"
                          disabled={completingId === item.id}
                          onClick={() => markComplete(item)}
                          className="rounded border border-blue-800 bg-white px-2.5 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-60"
                        >
                          {completingId === item.id ? "Saving..." : "Verify Complete"}
                        </button>
                      ) : (
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {item.status} (webhook/SME verified)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
