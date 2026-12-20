"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function BenchmarkDeleteButton({
  benchmarkId,
  label,
}: {
  benchmarkId: string;
  label: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    setBusy(true);
    try {
      const res = await fetch("/api/competencies/benchmarks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: benchmarkId }),
      });
      if (res.ok) {
        setConfirming(false);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  if (confirming) {
    return (
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onDelete()}
          className="cursor-pointer rounded bg-red-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
        >
          {busy ? "Deleting..." : "Confirm"}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={`Delete benchmark ${label}`}
      onClick={() => setConfirming(true)}
      className="cursor-pointer rounded-full border border-red-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-red-50"
    >
      Delete
    </button>
  );
}
