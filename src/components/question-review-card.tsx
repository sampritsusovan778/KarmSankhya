"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface ReviewItem {
  id: string;
  competencyCode: string;
  stem: string;
  options: string[];
  correctIndex: number;
  explanations: string[];
  bloomsLevel: string;
  status: string;
  citationLabel: string;
  sourceExcerpt: string;
  verifiedByEmail: string | null;
  reviewNote: string | null;
}

const NEXT_ACTIONS: Record<string, Array<{ status: string; label: string; primary?: boolean }>> = {
  DRAFT: [
    { status: "APPROVED", label: "Approve", primary: true },
    { status: "RETIRED", label: "Retire" },
  ],
  APPROVED: [
    { status: "ACTIVE", label: "Publish to Active", primary: true },
    { status: "DRAFT", label: "Return to Draft" },
    { status: "RETIRED", label: "Retire" },
  ],
  ACTIVE: [{ status: "RETIRED", label: "Retire" }],
  RETIRED: [],
};

export function QuestionReviewCard({
  item,
  telemetry,
}: {
  item: ReviewItem;
  telemetry?: { attempts: number; difficultyIndex: number; discriminationIndex: number; healthLabel: string };
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [stem, setStem] = useState(item.stem);
  const [reviewNote, setReviewNote] = useState(item.reviewNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function transition(nextStatus: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/assessments/questions/${item.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nextStatus,
          stem: stem.trim() !== item.stem ? stem.trim() : undefined,
          reviewNote: reviewNote.trim() || undefined,
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Transition failed.");
        return;
      }
      setEditing(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const actions = NEXT_ACTIONS[item.status] ?? [];

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
            {item.status}
          </span>
          <span className="font-mono font-semibold text-blue-900">{item.competencyCode}</span>
          <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-900">
            {item.bloomsLevel}
          </span>
          <span className="text-slate-600">{item.citationLabel}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {(item.status === "DRAFT" || item.status === "APPROVED") && (
            <button
              type="button"
              onClick={() => setEditing((prev) => !prev)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {editing ? "Cancel Edit" : "Edit Stem / Note"}
            </button>
          )}
          {actions.map((action) => (
            <button
              key={action.status}
              type="button"
              disabled={busy}
              onClick={() => transition(action.status)}
              className={`rounded px-3 py-1 text-xs font-semibold disabled:opacity-60 ${
                action.primary
                  ? "bg-blue-900 text-white hover:bg-blue-950"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {editing ? (
        <div className="space-y-2 rounded border border-blue-200 bg-blue-50/40 p-3">
          <label htmlFor={`stem-${item.id}`} className="block text-xs font-semibold text-slate-700">
            Question Stem
          </label>
          <textarea
            id={`stem-${item.id}`}
            rows={2}
            value={stem}
            onChange={(e) => setStem(e.target.value)}
            className="block w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-900"
          />
          <label htmlFor={`note-${item.id}`} className="block text-xs font-semibold text-slate-700">
            SME Review Note (recorded in audit log on next transition)
          </label>
          <input
            id={`note-${item.id}`}
            type="text"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="Cite rubric check, wording fix, or retirement reason"
            className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
          />
          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={busy || stem.trim().length < 10}
              onClick={() => transition(item.status)}
              className="rounded bg-blue-900 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
            >
              Save Draft Edits
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm font-semibold text-slate-900">{item.stem}</p>
      )}

      {item.reviewNote && !editing && (
        <p className="text-xs text-slate-600">
          <strong>SME note:</strong> {item.reviewNote}
        </p>
      )}

      <ul className="space-y-1.5 text-xs">
        {item.options.map((opt, idx) => (
          <li
            key={idx}
            className={`rounded border p-2 ${
              idx === item.correctIndex
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            <p className="font-semibold">
              {idx === item.correctIndex ? "✓ " : ""}
              {opt}
            </p>
            {item.explanations[idx] && (
              <p className="mt-0.5 text-slate-600">{item.explanations[idx]}</p>
            )}
          </li>
        ))}
      </ul>

      <details className="text-xs text-slate-600">
        <summary className="cursor-pointer font-medium text-blue-900 hover:underline">
          Inspect source provenance chunk
        </summary>
        <blockquote className="mt-2 rounded border-l-2 border-blue-900 bg-slate-50 p-3 text-slate-700">
          {item.sourceExcerpt}
        </blockquote>
      </details>

      {telemetry && (
        <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-2 text-[11px] font-mono text-slate-600">
          <span>Attempts: {telemetry.attempts}</span>
          <span>Difficulty (p): {telemetry.difficultyIndex}</span>
          <span>Discrimination (D): {telemetry.discriminationIndex}</span>
          <span>Health: {telemetry.healthLabel}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs text-red-800">
          {error}
        </div>
      )}
    </article>
  );
}
