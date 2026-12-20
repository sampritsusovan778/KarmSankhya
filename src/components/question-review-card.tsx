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

const BLOOMS_OPTIONS = [
  "REMEMBER",
  "UNDERSTAND",
  "APPLY",
  "ANALYZE",
  "EVALUATE",
  "CREATE",
] as const;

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

function padToFour(arr: string[]): string[] {
  return [arr[0] ?? "", arr[1] ?? "", arr[2] ?? "", arr[3] ?? ""];
}

const LIFECYCLE_STEPS = ["DRAFT", "APPROVED", "ACTIVE", "RETIRED"] as const;

export function QuestionReviewCard({
  item,
  telemetry,
}: {
  item: ReviewItem;
  telemetry?: {
    attempts: number;
    difficultyIndex: number;
    discriminationIndex: number;
    healthLabel: string;
  };
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [stem, setStem] = useState(item.stem);
  const [options, setOptions] = useState<string[]>(() => padToFour(item.options));
  const [correctIndex, setCorrectIndex] = useState(item.correctIndex);
  const [explanations, setExplanations] = useState<string[]>(() =>
    padToFour(item.explanations)
  );
  const [bloomsLevel, setBloomsLevel] = useState(item.bloomsLevel);
  const [reviewNote, setReviewNote] = useState(item.reviewNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canEditContent = item.status === "DRAFT" || item.status === "APPROVED";
  const allOptionsValid = options.every((o) => o.trim().length > 0);
  const allExplanationsValid = explanations.every((e) => e.trim().length > 0);

  async function transition(nextStatus: string) {
    setBusy(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        nextStatus,
        reviewNote: reviewNote.trim() || undefined,
      };
      if (canEditContent && editing) {
        payload.stem = stem.trim();
        payload.options = options.map((o) => o.trim());
        payload.correctIndex = correctIndex;
        payload.explanations = explanations.map((e) => e.trim());
        payload.bloomsLevel = bloomsLevel;
      }

      const res = await fetch(`/api/assessments/questions/${item.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
    <article className="space-y-3.5 rounded-2xl border border-[#D7DCE2] bg-white p-5">
      {/* Visual Lifecycle Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] pb-3">
        <ol className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]" aria-label="Question lifecycle">
          {LIFECYCLE_STEPS.map((step, i) => {
            const currentIdx = LIFECYCLE_STEPS.indexOf(
              item.status as (typeof LIFECYCLE_STEPS)[number]
            );
            const active = item.status === step;
            const passed = currentIdx > i && item.status !== "RETIRED";
            return (
              <li key={step} className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    active
                      ? step === "ACTIVE"
                        ? "bg-[#047857] text-white"
                        : step === "RETIRED"
                          ? "bg-[#64748B] text-white"
                          : "bg-[#FF5A1F] text-white"
                      : passed
                        ? "bg-[#0F1115] text-white"
                        : "bg-[#EEF0F2] text-[#9DA4AE]"
                  }`}
                >
                  {step}
                </span>
                {i < LIFECYCLE_STEPS.length - 1 && (
                  <span className="text-[#D7DCE2]" aria-hidden="true">→</span>
                )}
              </li>
            );
          })}
        </ol>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono font-semibold text-[#0F1115]">{item.competencyCode}</span>
          <span className="rounded-full bg-[#FFE1D3] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#B8380B]">
            {item.bloomsLevel}
          </span>
          <span className="font-mono text-[10px] text-[#646B75]">{item.citationLabel}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {canEditContent && (
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="cursor-pointer rounded-full border border-[#D7DCE2] bg-white px-3 py-1 text-xs font-semibold text-[#0F1115] hover:border-[#0F1115]"
          >
            {editing ? "Cancel Edit" : "Edit MCQ"}
          </button>
        )}
        {actions.map((action) => (
          <button
            key={action.status}
            type="button"
            disabled={busy}
            onClick={() => transition(action.status)}
            className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold disabled:opacity-60 ${
              action.primary
                ? "bg-[#FF5A1F] text-white hover:bg-[#E54B12]"
                : "border border-[#D7DCE2] bg-white text-[#2A2E35] hover:border-[#0F1115]"
            }`}
          >
            {action.label}
          </button>
        ))}
      </div>

      {editing ? (
        <div className="space-y-3 rounded border border-blue-200 bg-blue-50/40 p-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-3">
              <label
                htmlFor={`stem-${item.id}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Question Stem
              </label>
              <textarea
                id={`stem-${item.id}`}
                rows={2}
                value={stem}
                onChange={(e) => setStem(e.target.value)}
                className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor={`blooms-${item.id}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Bloom&apos;s Level
              </label>
              <select
                id={`blooms-${item.id}`}
                value={bloomsLevel}
                onChange={(e) => setBloomsLevel(e.target.value)}
                className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
              >
                {BLOOMS_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              Options &amp; Distractor Explanations (select the correct answer)
            </p>
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`space-y-1.5 rounded border p-2.5 ${
                  correctIndex === idx
                    ? "border-emerald-300 bg-emerald-50/60"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    id={`correct-${item.id}-${idx}`}
                    type="radio"
                    name={`correct-${item.id}`}
                    checked={correctIndex === idx}
                    onChange={() => setCorrectIndex(idx)}
                    className="h-3.5 w-3.5 text-emerald-700"
                  />
                  <label
                    htmlFor={`correct-${item.id}-${idx}`}
                    className="text-[11px] font-semibold text-slate-700"
                  >
                    Option {String.fromCharCode(65 + idx)}
                    {correctIndex === idx ? " (Correct)" : ""}
                  </label>
                </div>
                <input
                  type="text"
                  aria-label={`Option ${String.fromCharCode(65 + idx)} text`}
                  value={options[idx] ?? ""}
                  onChange={(e) => {
                    const next = [...options];
                    next[idx] = e.target.value;
                    setOptions(next);
                  }}
                  placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                  className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  aria-label={`Option ${String.fromCharCode(65 + idx)} explanation`}
                  value={explanations[idx] ?? ""}
                  onChange={(e) => {
                    const next = [...explanations];
                    next[idx] = e.target.value;
                    setExplanations(next);
                  }}
                  placeholder="Explanation shown to learner after submission"
                  className="block w-full rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-800"
                />
              </div>
            ))}
          </div>

          <div>
            <label
              htmlFor={`note-${item.id}`}
              className="block text-xs font-semibold text-slate-700"
            >
              SME Review Note (recorded in audit log)
            </label>
            <input
              id={`note-${item.id}`}
              type="text"
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Cite rubric check, wording fix, or retirement reason"
              className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={
                busy ||
                stem.trim().length < 10 ||
                !allOptionsValid ||
                !allExplanationsValid
              }
              onClick={() => transition(item.status)}
              className="cursor-pointer rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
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

      {!editing && (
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
      )}

      <details className="text-xs text-slate-600">
        <summary className="cursor-pointer font-medium text-blue-900 hover:underline">
          Inspect source provenance chunk
        </summary>
        <blockquote className="mt-2 rounded border-l-2 border-blue-900 bg-slate-50 p-3 text-slate-700">
          {item.sourceExcerpt}
        </blockquote>
      </details>

      {telemetry && (
        <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-600">
          <span>Attempts: {telemetry.attempts}</span>
          <span>Difficulty (p): {telemetry.difficultyIndex}</span>
          <span>Discrimination (D): {telemetry.discriminationIndex}</span>
          <span>Health: {telemetry.healthLabel}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs text-red-800"
        >
          {error}
        </div>
      )}
    </article>
  );
}
