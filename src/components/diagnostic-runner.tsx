"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

interface QuestionItem {
  id: string;
  targetLevel: number;
  stem: string;
  options: string[];
  blueprintTag: string;
}

interface SubmitResponse {
  scorePercent: number;
  correctCount: number;
  questionCount: number;
  derivedLevel: number;
  breakdown: Array<{
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  }>;
}

export function DiagnosticRunner({
  competencyCode,
  questions,
}: {
  competencyCode: string;
  questions: QuestionItem[];
}) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const allAnswered =
    questions.length > 0 && questions.every((q) => selected[q.id] !== undefined);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!allAnswered) return;
    setBusy(true);
    setError(null);
    try {
      const answers = questions.map((q) => ({
        questionId: q.id,
        selectedIndex: selected[q.id] ?? 0,
      }));
      const res = await fetch("/api/diagnostics/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ competencyCode, answers }),
      });
      const body = (await res.json()) as SubmitResponse & { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Submission failed.");
        return;
      }
      setResult(body);
    } catch {
      setError("Network error while submitting diagnostic.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const byId = new Map(result.breakdown.map((b) => [b.questionId, b]));
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-6">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#047857]">
            Diagnostic Evidence Recorded
          </p>
          <p className="mt-1 font-serif text-3xl font-normal text-[#0F1115]">
            Derived Level: L{result.derivedLevel} ({result.correctCount}/{result.questionCount} ·{" "}
            {result.scorePercent}%)
          </p>
          <p className="mt-2 text-sm text-[#2A2E35]">
            A weighted <code className="font-mono text-xs">DIAGNOSTIC</code> entry has been appended
            to your immutable Competency Evidence Ledger and your skill gaps have been recalculated.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/dashboard#gaps"
              className="sk-btn-hot px-5 py-2 text-xs"
            >
              View Updated Gaps
            </Link>
            <Link
              href="/competencies"
              className="inline-flex items-center rounded-full border border-[#0F1115] bg-white px-5 py-2 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
            >
              Open Evidence Ledger
            </Link>
          </div>
        </div>

        <ol className="space-y-4">
          {questions.map((q, idx) => {
            const b = byId.get(q.id);
            return (
              <li
                key={q.id}
                className={`rounded-2xl border p-5 ${
                  b?.isCorrect
                    ? "border-emerald-200 bg-white"
                    : "border-amber-200 bg-amber-50/40"
                }`}
              >
                <p className="text-sm font-semibold text-[#0F1115]">
                  {idx + 1}. {q.stem}
                </p>
                <p className="mt-1 font-mono text-xs font-semibold text-[#2A2E35]">
                  {b?.isCorrect ? "Correct" : "Incorrect"} · Correct option:{" "}
                  {b ? q.options[b.correctIndex] : "—"}
                </p>
                {b?.explanation && (
                  <p className="mt-2 text-xs leading-relaxed text-[#646B75]">{b.explanation}</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {questions.map((q, idx) => (
        <fieldset
          key={q.id}
          className="rounded-2xl border border-[#D7DCE2] bg-white p-5"
        >
          <legend className="text-sm font-semibold text-[#0F1115]">
            <span className="mr-2 rounded-full bg-[#EEF0F2] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#646B75]">
              L{q.targetLevel} · {q.blueprintTag}
            </span>
            {idx + 1}. {q.stem}
          </legend>
          <div className="mt-4 space-y-2">
            {q.options.map((option, optIdx) => {
              const checked = selected[q.id] === optIdx;
              return (
                <label
                  key={optIdx}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors ${
                    checked
                      ? "border-[#FF5A1F] bg-[#FFE1D3]/35 text-[#0F1115]"
                      : "border-[#D7DCE2] bg-[#F7F8FA] text-[#2A2E35] hover:border-[#0F1115]"
                  }`}
                >
                  <input
                    type="radio"
                    name={q.id}
                    value={optIdx}
                    checked={checked}
                    onChange={() => setSelected((prev) => ({ ...prev, [q.id]: optIdx }))}
                    className="sr-only"
                  />
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                      checked
                        ? "bg-[#FF5A1F] text-white"
                        : "border border-[#D7DCE2] bg-white text-[#646B75]"
                    }`}
                    aria-hidden="true"
                  >
                    {String.fromCharCode(65 + optIdx)}
                  </span>
                  <span>{option}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-xs text-[#646B75]">
          Answered {Object.keys(selected).length} of {questions.length} blueprint questions.
        </p>
        <button
          type="submit"
          disabled={!allAnswered || busy}
          className="sk-btn-hot cursor-pointer px-5 py-2.5 text-sm"
        >
          {busy ? "Scoring..." : "Submit Diagnostic"}
        </button>
      </div>
    </form>
  );
}
