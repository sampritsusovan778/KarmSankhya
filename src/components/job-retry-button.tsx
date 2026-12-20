"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function JobRetryButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onRetry() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${jobId}/retry`, { method: "POST" });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Retry failed.");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => void onRetry()}
        className="cursor-pointer rounded border border-blue-900 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-50"
      >
        {busy ? "Resetting..." : "Retry"}
      </button>
      {error && <p className="text-[10px] text-red-700">{error}</p>}
    </div>
  );
}
