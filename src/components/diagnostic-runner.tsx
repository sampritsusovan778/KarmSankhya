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
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Diagnostic Evidence Recorded
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            Derived Level: L{result.derivedLevel} ({result.correctCount}/{result.questionCount} ·{" "}
            {result.scorePercent}%)
          </p>
          <p className="mt-1 text-sm text-slate-700">
            A weighted <code className="font-mono text-xs">DIAGNOSTIC</code> entry has been appended
            to your immutable Competency Evidence Ledger and your skill gaps have been recalculated.
          </p>
          <div className="mt-4 flex gap-3">
            <Link
              href="/dashboard#gaps"
              className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
            >
              View Updated Gaps
            </Link>
            <Link
              href="/competencies"
              className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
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
                className={`rounded-lg border p-4 ${
                  b?.isCorrect ? "border-emerald-200 bg-white" : "border-amber-200 bg-amber-50/40"
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">
                  {idx + 1}. {q.stem}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-700">
                  {b?.isCorrect ? "Correct" : "Incorrect"} · Correct option:{" "}
                  {b ? q.options[b.correctIndex] : "—"}
                </p>
                {b?.explanation && (
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{b.explanation}</p>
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
        <fieldset key={q.id} className="rounded-lg border border-slate-200 bg-white p-4">
          <legend className="text-sm font-semibold text-slate-900">
            <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
              L{q.targetLevel} · {q.blueprintTag}
            </span>
            {idx + 1}. {q.stem}
          </legend>
          <div className="mt-3 space-y-2">
            {q.options.map((option, optIdx) => (
              <label
                key={optIdx}
                className="flex cursor-pointer items-start gap-2.5 rounded border border-slate-200 p-2.5 text-sm hover:bg-slate-50"
              >
                <input
                  type="radio"
                  name={q.id}
                  value={optIdx}
                  checked={selected[q.id] === optIdx}
                  onChange={() => setSelected((prev) => ({ ...prev, [q.id]: optIdx }))}
                  className="mt-0.5"
                />
                <span className="text-slate-800">{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {error && (
        <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-slate-600">
          Answered {Object.keys(selected).length} of {questions.length} blueprint questions.
        </p>
        <button
          type="submit"
          disabled={!allAnswered || busy}
          className="rounded bg-blue-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
        >
          {busy ? "Scoring..." : "Submit Diagnostic"}
        </button>
      </div>
    </form>
  );
}
