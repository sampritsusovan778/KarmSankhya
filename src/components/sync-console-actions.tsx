"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SyncConsoleActions() {
  const router = useRouter();
  const [busy, setBusy] = useState<"sync" | "jobs" | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function enqueueReconcile() {
    setBusy("sync");
    setNotice(null);
    try {
      const res = await fetch("/api/integrations/igot/sync", { method: "POST" });
      const body = (await res.json()) as { error?: string; job?: { id: string } };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Failed to enqueue reconciliation." });
        return;
      }
      setNotice({
        kind: "ok",
        text: `Enqueued IGOT_RECONCILE job (${body.job?.id ?? "pending"}).`,
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function runPendingJobs() {
    setBusy("jobs");
    setNotice(null);
    try {
      const res = await fetch("/api/jobs/process", { method: "POST" });
      const body = (await res.json()) as { error?: string; processedCount?: number };
      if (!res.ok) {
        setNotice({ kind: "err", text: body.error ?? "Job worker execution failed." });
        return;
      }
      setNotice({
        kind: "ok",
        text: `Processed ${body.processedCount ?? 0} pending job(s).`,
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy !== null}
          onClick={enqueueReconcile}
          className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
        >
          {busy === "sync" ? "Enqueueing..." : "Enqueue iGOT Reconciliation"}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={runPendingJobs}
          className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
        >
          {busy === "jobs" ? "Running..." : "Run Pending Jobs"}
        </button>
      </div>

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
    </div>
  );
}
