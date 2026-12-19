"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { ProctoringEvent } from "@/modules/assessment-ai/domain";
import { ProctorGuard } from "./proctor-guard";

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
  proctoringStatus?: "CLEAN" | "FLAGGED" | "AUTO_SUBMITTED";
  violationCount?: number;
  autoSubmitted?: boolean;
  derivedEvidence?: Array<{
    competencyCode: string;
    derivedLevel: number;
    scorePercent: number;
  }>;
  breakdown: Array<{
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanations: string[];
    citationLabel: string;
  }>;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function GovernedExamRunner({ questions }: { questions: ExamQuestion[] }) {
  const initialSeconds = Math.max(300, questions.length * 120);
  const [examActive, setExamActive] = useState(false);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);
  const [timedOut, setTimedOut] = useState(false);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const proctorEventsRef = useRef<ProctoringEvent[]>([]);
  const submittedRef = useRef(false);

  const submitAnswers = useCallback(
    async (opts?: { autoSubmitted?: boolean; events?: ProctoringEvent[] }) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setBusy(true);
      setError(null);
      try {
        const currentSelected = selectedRef.current;
        const answers = questions.map((q) => ({
          questionId: q.id,
          selectedIndex: currentSelected[q.id] ?? -1,
        }));
        const res = await fetch("/api/assessments/exam", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "SME-Governed Competency Assessment",
            autoSubmitted: opts?.autoSubmitted ?? false,
            proctoringEvents: opts?.events ?? proctorEventsRef.current,
            answers,
          }),
        });
        const body = (await res.json()) as ExamResult & { error?: string };
        if (!res.ok) {
          submittedRef.current = false;
          setError(body.error ?? "Submission failed.");
          return;
        }
        setResult(body);
      } finally {
        setBusy(false);
      }
    },
    [questions]
  );

  // Single interval timer runs only after proctored exam starts.
  useEffect(() => {
    if (!examActive || result) return;
    const handle = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(handle);
          setTimedOut(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(handle);
  }, [examActive, result]);

  useEffect(() => {
    if (timedOut && !result && !busy) {
      void submitAnswers({ autoSubmitted: true });
    }
  }, [timedOut, result, busy, submitAnswers]);

  const allAnswered =
    questions.length > 0 && questions.every((q) => selected[q.id] !== undefined);
  const inputsLocked = timedOut || busy;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!allAnswered || inputsLocked) return;
    await submitAnswers();
  }

  if (result) {
    const byId = new Map(result.breakdown.map((b) => [b.questionId, b]));
    const autoFlagged = result.proctoringStatus === "AUTO_SUBMITTED";
    return (
      <div className="space-y-6">
        <div
          className={`rounded-lg border p-5 ${
            autoFlagged
              ? "border-red-300 bg-red-50"
              : result.proctoringStatus === "FLAGGED"
                ? "border-amber-300 bg-amber-50"
                : "border-emerald-300 bg-emerald-50"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-800">
            Proctoring Status: {result.proctoringStatus ?? "CLEAN"} · Violations:{" "}
            {result.violationCount ?? 0}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            Score: {result.correctCount} / {result.questionCount} ({result.scorePercent}%)
          </p>
          {autoFlagged ? (
            <p className="mt-2 text-sm font-medium text-red-900">
              This attempt was auto-submitted due to repeated proctoring violations. Automated
              competency evidence update has been withheld pending Trainer/SME review.
            </p>
          ) : (
            result.derivedEvidence &&
            result.derivedEvidence.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2 text-xs">
                {result.derivedEvidence.map((ev) => (
                  <li
                    key={ev.competencyCode}
                    className="rounded border border-emerald-300 bg-white px-2 py-0.5 font-mono font-semibold text-emerald-900"
                  >
                    {ev.competencyCode} → L{ev.derivedLevel} ({ev.scorePercent}%)
                  </li>
                ))}
              </ul>
            )
          )}
          <div className="mt-3 flex gap-2">
            <Link
              href="/assessments"
              className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
            >
              Back to Assessments
            </Link>
            <Link
              href="/dashboard#gaps"
              className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              View Updated Gaps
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
                <p className="text-xs text-slate-600">
                  Citation: {q.citationLabel}
                  {b?.selectedIndex === -1 ? " · Unanswered (graded incorrect)" : ""}
                </p>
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
    <ProctorGuard
      active={!result}
      onStartExam={() => setExamActive(true)}
      onViolation={(events) => {
        proctorEventsRef.current = events;
      }}
      onMaxStrikes={(events) => {
        proctorEventsRef.current = events;
        void submitAnswers({ autoSubmitted: true, events });
      }}
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-300 bg-white p-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="navigation"
            aria-label="Question jump navigation"
          >
            {questions.map((q, idx) => {
              const answered = selected[q.id] !== undefined;
              return (
                <a
                  key={q.id}
                  href={`#q-${idx + 1}`}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded border text-xs font-semibold ${
                    answered
                      ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                      : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {idx + 1}
                </a>
              );
            })}
          </div>
          <div
            aria-live="polite"
            className={`rounded border px-2.5 py-1 font-mono text-xs font-bold ${
              remainingSeconds <= 60
                ? "border-red-300 bg-red-50 text-red-800"
                : "border-slate-200 bg-slate-50 text-slate-800"
            }`}
          >
            Time left: {formatTimer(remainingSeconds)}
          </div>
        </div>

        {questions.map((q, idx) => (
          <fieldset
            key={q.id}
            id={`q-${idx + 1}`}
            disabled={inputsLocked}
            className="scroll-mt-20 rounded-lg border border-slate-200 bg-white p-4 disabled:opacity-70"
          >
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
                    disabled={inputsLocked}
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
            disabled={!allAnswered || inputsLocked}
            className="rounded bg-blue-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
          >
            {busy ? "Scoring..." : timedOut ? "Submitting..." : "Submit Assessment"}
          </button>
        </div>
      </form>
    </ProctorGuard>
  );
}
