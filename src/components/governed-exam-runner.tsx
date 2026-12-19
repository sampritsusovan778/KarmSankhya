"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

interface ExamQuestion {
  id: string;
  competencyCode: string;
  bloomsLevel: string;
  stem: string;
  options: string[];
  citationLabel: string;
}

interface ExamResult {
  questionCount: number;
  correctCount: number;
  scorePercent: number;
  breakdown: Array<{
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanations: string[];
    citationLabel: string;
  }>;
}

export function GovernedExamRunner({ questions }: { questions: ExamQuestion[] }) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [result, setResult] = useState<ExamResult | null>(null);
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
      const res = await fetch("/api/assessments/exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "SME-Governed Competency Assessment", answers }),
      });
      const body = (await res.json()) as ExamResult & { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Submission failed.");
        return;
      }
      setResult(body);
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
            Assessment Recorded &amp; Audited
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            Score: {result.correctCount} / {result.questionCount} ({result.scorePercent}%)
          </p>
          <div className="mt-3">
            <Link
              href="/assessments"
              className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
            >
              Back to Assessments
            </Link>
          </div>
        </div>

        <ol className="space-y-4">
          {questions.map((q, idx) => {
            const b = byId.get(q.id);
            return (
              <li key={q.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                <p className="text-sm font-semibold text-slate-900">
                  {idx + 1}. {q.stem}
                </p>
                <p className="text-xs text-slate-600">Citation: {q.citationLabel}</p>
                <ul className="space-y-1.5 text-xs">
                  {q.options.map((opt, optIdx) => (
                    <li
                      key={optIdx}
                      className={`rounded border p-2 ${
                        b && optIdx === b.correctIndex
                          ? "border-emerald-200 bg-emerald-50"
                          : b && optIdx === b.selectedIndex && !b.isCorrect
                            ? "border-red-200 bg-red-50"
                            : "border-slate-100 bg-slate-50"
                      }`}
                    >
                      <p className="font-semibold">{opt}</p>
                      {b?.explanations[optIdx] && (
                        <p className="mt-0.5 text-slate-600">{b.explanations[optIdx]}</p>
                      )}
                    </li>
                  ))}
                </ul>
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
              {q.competencyCode} · {q.bloomsLevel}
            </span>
            {idx + 1}. {q.stem}
          </legend>
          <div className="mt-3 space-y-2">
            {q.options.map((opt, optIdx) => (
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
                <span>{opt}</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Source: {q.citationLabel}</p>
        </fieldset>
      ))}

      {error && (
        <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-600">
          Answered {Object.keys(selected).length} / {questions.length} ACTIVE questions.
        </p>
        <button
          type="submit"
          disabled={!allAnswered || busy}
          className="rounded bg-blue-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
        >
          {busy ? "Scoring..." : "Submit Assessment"}
        </button>
      </div>
    </form>
  );
}
