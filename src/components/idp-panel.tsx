"use client";

import Link from "next/link";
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
  prerequisiteCodes: string[];
  sequenceOrder: number;
  scheduledWeekStart: number;
  scheduledWeekEnd: number;
  targetCompetency: string;
  gapJustification: string;
  priority: string;
  needsDiagnostic: boolean;
  batchSummary: string | null;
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

const PRIORITY_STYLES: Record<string, string> = {
  CRITICAL: "border-red-300 bg-red-50 text-[#B91C1C]",
  HIGH: "border-[#FF5A1F]/40 bg-[#FFE1D3] text-[#B8380B]",
  MEDIUM: "border-[#D7DCE2] bg-[#F7F8FA] text-[#0F1115]",
  LOW: "border-[#D7DCE2] bg-white text-[#646B75]",
  MET: "border-emerald-300 bg-emerald-50 text-[#047857]",
};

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
  const [actionId, setActionId] = useState<string | null>(null);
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
      const body = (await res.json()) as {
        error?: string;
        proposal?: { items: unknown[]; deferredCount: number };
      };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to generate IDP." });
        return;
      }
      setNotice({
        kind: "ok",
        text: `Generated logical IDP with ${body.proposal?.items.length ?? 0} scheduled item(s)${
          body.proposal && body.proposal.deferredCount > 0
            ? ` (${body.proposal.deferredCount} chain(s) deferred beyond hour budget)`
            : ""
        }.`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function enrollItem(item: IdpItemView) {
    setActionId(item.id);
    setNotice(null);
    try {
      const res = await fetch("/api/idp/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogItemId: item.catalogItemId, idpItemId: item.id }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to enroll." });
        return;
      }
      setNotice({ kind: "ok", text: `Enrolled in ${item.externalId}.` });
      router.refresh();
    } finally {
      setActionId(null);
    }
  }

  async function markComplete(item: IdpItemView) {
    setActionId(item.id);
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
        text: `Verified ${item.externalId}: appended ${body.evidenceAppended ?? 0} COURSE_COMPLETION ledger entry(s).`,
      });
      router.refresh();
    } finally {
      setActionId(null);
    }
  }

  const maxCapacity = initialPlan
    ? initialPlan.weeklyHourBudget * initialPlan.horizonWeeks
    : weeklyHourBudget * horizonWeeks;
  const utilizationPct =
    initialPlan && maxCapacity > 0
      ? Math.min(100, Math.round((initialPlan.totalPlannedHours / maxCapacity) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {canGenerate && (
        <form
          onSubmit={generatePlan}
          className="flex flex-wrap items-end gap-4 rounded-2xl border border-[#D7DCE2] bg-white p-5"
        >
          <div>
            <label
              htmlFor="weekly-budget"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]"
            >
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
              className="mt-1.5 w-28 rounded-lg border border-[#D7DCE2] bg-[#F7F8FA] px-3 py-1.5 font-mono text-sm text-[#0F1115]"
            />
          </div>

          <div>
            <label
              htmlFor="horizon-weeks"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]"
            >
              Horizon (Weeks)
            </label>
            <input
              id="horizon-weeks"
              type="number"
              min={1}
              max={52}
              value={horizonWeeks}
              onChange={(e) => setHorizonWeeks(Number(e.target.value))}
              className="mt-1.5 w-28 rounded-lg border border-[#D7DCE2] bg-[#F7F8FA] px-3 py-1.5 font-mono text-sm text-[#0F1115]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="sk-btn-hot cursor-pointer px-5 py-2 text-xs"
          >
            {busy ? "Computing..." : initialPlan ? "Regenerate IDP" : "Generate IDP"}
          </button>

          <p className="font-mono text-xs text-[#646B75]">
            Max capacity:{" "}
            <strong className="text-[#0F1115]">
              {(weeklyHourBudget * horizonWeeks).toFixed(1)} hrs
            </strong>
          </p>
        </form>
      )}

      {notice && (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            notice.kind === "err"
              ? "border-red-300 bg-red-50 text-[#B91C1C]"
              : "border-emerald-300 bg-emerald-50 text-[#047857]"
          }`}
        >
          {notice.text}
        </div>
      )}

      {!initialPlan ? (
        <div className="rounded-2xl border border-dashed border-[#D7DCE2] bg-white p-10 text-center text-sm text-[#646B75]">
          No active Individual Development Plan yet. Set your weekly hour budget and click{" "}
          <strong className="text-[#0F1115]">Generate IDP</strong> to build a prerequisite-ordered
          plan from your live skill gaps.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Hour-Budget Utilization Bar */}
          <div className="rounded-2xl border border-[#D7DCE2] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[#646B75]">
                Hour-Budget Utilization:{" "}
                <strong className="text-[#0F1115]">
                  {initialPlan.totalPlannedHours}h / {maxCapacity.toFixed(1)}h
                </strong>{" "}
                ({utilizationPct}%) across {initialPlan.horizonWeeks} weeks
              </span>
              <span className="font-mono text-[11px] text-[#9DA4AE]">
                Generated {initialPlan.generatedAt}
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF0F2]">
              <div
                className="h-full rounded-full bg-[#FF5A1F] transition-all"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#D7DCE2] bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E2E6EC] text-left text-sm">
                <thead className="bg-[#F7F8FA] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                  <tr>
                    <th scope="col" className="px-4 py-3">#</th>
                    <th scope="col" className="px-4 py-3">Weeks</th>
                    <th scope="col" className="px-4 py-3">Course / Batch</th>
                    <th scope="col" className="px-4 py-3">Hours</th>
                    <th scope="col" className="px-4 py-3">Justification &amp; Guidance</th>
                    <th scope="col" className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F2]">
                  {initialPlan.items.map((item) => (
                    <tr key={item.id} className="align-top transition-colors hover:bg-[#F7F8FA]">
                      <td className="px-4 py-3.5 font-mono text-xs text-[#646B75]">
                        {item.sequenceOrder}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="inline-flex rounded-full border border-[#D7DCE2] bg-[#0F1115] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                          W{item.scheduledWeekStart}
                          {item.scheduledWeekEnd > item.scheduledWeekStart
                            ? `–W${item.scheduledWeekEnd}`
                            : ""}
                        </span>
                      </td>
                      <td className="space-y-1 px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              PRIORITY_STYLES[item.priority] ?? ""
                            }`}
                          >
                            {item.priority}
                          </span>
                          <p className="text-sm font-semibold text-[#0F1115]">{item.titleEn}</p>
                        </div>
                        <p className="font-mono text-[11px] text-[#646B75]">
                          {item.externalId} · {item.source} · {item.deliveryFormat}
                        </p>
                        {item.prerequisiteCodes.length > 0 && (
                          <p className="font-mono text-[10px] font-medium text-[#B45309]">
                            Prerequisites: {item.prerequisiteCodes.join(", ")}
                          </p>
                        )}
                        {item.batchSummary && (
                          <p className="font-mono text-[11px] font-semibold text-[#0F1115]">
                            {item.batchSummary}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold tabular-nums text-[#0F1115]">
                        {item.durationHours}h
                      </td>
                      <td className="space-y-2 px-4 py-3.5 text-xs text-[#2A2E35]">
                        <p className="leading-relaxed">{item.gapJustification}</p>
                        {item.needsDiagnostic && (
                          <Link
                            href={`/diagnostics/${encodeURIComponent(item.targetCompetency)}`}
                            className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#B45309] hover:bg-amber-100"
                          >
                            Verify Diagnostic First →
                          </Link>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="flex flex-col gap-1.5">
                          <Link
                            href={`/catalog?item=${encodeURIComponent(item.externalId)}`}
                            className="inline-flex justify-center rounded-full border border-[#D7DCE2] bg-white px-3 py-1 text-xs font-semibold text-[#0F1115] hover:border-[#0F1115]"
                          >
                            Open in Library
                          </Link>

                          {item.status === "COMPLETED" ? (
                            <span className="inline-flex justify-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
                              COMPLETED
                            </span>
                          ) : canVerifyCompletion ? (
                            <button
                              type="button"
                              disabled={actionId === item.id}
                              onClick={() => markComplete(item)}
                              className="sk-btn-dark cursor-pointer px-3 py-1 text-xs"
                            >
                              {actionId === item.id ? "Saving..." : "Verify Complete"}
                            </button>
                          ) : item.status === "ENROLLED" ? (
                            <span className="inline-flex justify-center rounded-full border border-[#FF5A1F]/30 bg-[#FFE1D3] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#B8380B]">
                              ENROLLED
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={actionId === item.id}
                              onClick={() => enrollItem(item)}
                              className="sk-btn-hot cursor-pointer px-3 py-1 text-xs"
                            >
                              {actionId === item.id ? "Enrolling..." : "Enroll"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
