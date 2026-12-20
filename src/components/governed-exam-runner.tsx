"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useExamLockdown } from "@/hooks/use-exam-lockdown";
import { useFaceProctor } from "@/hooks/use-face-proctor";
import type { ProctoringEventType } from "@/modules/assessment-ai/domain";
import { ProctorCamera } from "./proctor-camera";

interface ExamQuestion {
  id: string;
  competencyCode: string;
  bloomsLevel: string;
  stem: string;
  options: string[];
  citationLabel: string;
}

interface StartResponse {
  attemptId: string;
  title: string;
  startedAt: string;
  durationMinutes: number;
  remainingSeconds: number;
  strikeCount: number;
  proctoringStatus: string;
  questions: ExamQuestion[];
  error?: string;
}

interface ExamResult {
  questionCount: number;
  correctCount: number;
  scorePercent: number;
  proctoringStatus?: "CLEAN" | "FLAGGED" | "AUTO_SUBMITTED";
  violationCount?: number;
  autoSubmitted?: boolean;
  overtimeFlagged?: boolean;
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

const MAX_STRIKES = 3;

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function GovernedExamRunner({ questions: initialQuestions }: { questions: ExamQuestion[] }) {
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<ExamQuestion[]>(initialQuestions);
  const [started, setStarted] = useState(false);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(
    Math.max(300, initialQuestions.length * 120)
  );
  const [strikeCount, setStrikeCount] = useState(0);
  const [warningBanner, setWarningBanner] = useState<string | null>(null);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);

  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const attemptIdRef = useRef<string | null>(null);
  attemptIdRef.current = attemptId;
  const submittedRef = useRef(false);

  const submitExam = useCallback(
    async (opts?: { autoSubmitted?: boolean; reason?: string }) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setBusy(true);
      setError(null);
      try {
        const currentSelected = selectedRef.current;
        const answers = activeQuestions.map((q) => ({
          questionId: q.id,
          selectedIndex: currentSelected[q.id] ?? -1,
        }));
        const res = await fetch("/api/assessments/exam/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: attemptIdRef.current ?? undefined,
            title: "SME-Governed Proctored Assessment",
            autoSubmitted: opts?.autoSubmitted ?? false,
            reason: opts?.reason,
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
    [activeQuestions]
  );

  const reportViolation = useCallback(
    async (type: ProctoringEventType, message: string) => {
      if (!attemptIdRef.current || submittedRef.current) return;
      try {
        const res = await fetch("/api/assessments/exam/violation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: attemptIdRef.current,
            type,
            message,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          strikeCount: number;
          shouldAutoSubmit: boolean;
        };
        setStrikeCount(data.strikeCount);
        if (data.shouldAutoSubmit || data.strikeCount >= MAX_STRIKES) {
          setWarningBanner(
            `Strike ${data.strikeCount}/${MAX_STRIKES} — Maximum violations reached. Auto-submitting exam.`
          );
          await submitExam({ autoSubmitted: true, reason: "MAX_STRIKES_AUTO_SUBMIT" });
        } else {
          setWarningBanner(
            `Warning ${data.strikeCount}/${MAX_STRIKES} (${type.replace(/_/g, " ")}): ${message} — Next violation may auto-submit your exam.`
          );
        }
      } catch {
        // Keep exam responsive if transient network drop occurs during violation telemetry.
      }
    },
    [submitExam]
  );

  const faceProctor = useFaceProctor({
    active: started && !result,
    onAnomaly: (type, message) => {
      void reportViolation(type, message);
    },
  });

  const lockdown = useExamLockdown({
    active: started && !result,
    onViolation: (type, message) => {
      void reportViolation(type, message);
    },
  });

  // Auto-start camera preview on mount if webcam permission was already granted on /assessments.
  const autoStartAttemptedRef = useRef(false);
  useEffect(() => {
    if (autoStartAttemptedRef.current || started || result) return;
    autoStartAttemptedRef.current = true;
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    void navigator.permissions
      .query({ name: "camera" as PermissionName })
      .then((perm) => {
        if (perm.state === "granted") {
          void faceProctor.startCamera();
        }
      })
      .catch(() => {
        // Browsers that don't expose camera permission query fall back to explicit click.
      });
  }, [started, result, faceProctor]);

  // Clean teardown of webcam & fullscreen as soon as result arrives.
  useEffect(() => {
    if (result) {
      faceProctor.stopCamera();
      void lockdown.exitFullscreen();
    }
  }, [result, faceProctor, lockdown]);

  // Countdown timer driven by server remainingSeconds.
  useEffect(() => {
    if (!started || result) return;
    const handle = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(handle);
          void submitExam({ autoSubmitted: true, reason: "TIMER_EXPIRED" });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(handle);
  }, [started, result, submitExam]);

  async function handleStartAttempt() {
    if (!faceProctor.cameraReady) return;
    setStarting(true);
    setError(null);
    try {
      await lockdown.enterFullscreen();
      const res = await fetch("/api/assessments/exam/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "SME-Governed Proctored Assessment",
          durationMinutes: Math.max(5, initialQuestions.length * 2),
        }),
      });
      const body = (await res.json()) as StartResponse;
      if (!res.ok) {
        setError(body.error ?? "Failed to start proctored attempt.");
        return;
      }
      setAttemptId(body.attemptId);
      setActiveQuestions(body.questions);
      setRemainingSeconds(body.remainingSeconds);
      setStrikeCount(body.strikeCount);
      setStarted(true);
    } finally {
      setStarting(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const allAnswered =
      activeQuestions.length > 0 && activeQuestions.every((q) => selected[q.id] !== undefined);
    if (!allAnswered || busy) return;
    await submitExam();
  }

  if (result) {
    const byId = new Map(result.breakdown.map((b) => [b.questionId, b]));
    const autoFlagged = result.proctoringStatus === "AUTO_SUBMITTED";
    return (
      <div className="space-y-6">
        <div
          className={`rounded-2xl border p-6 ${
            autoFlagged
              ? "border-red-300 bg-red-50"
              : result.proctoringStatus === "FLAGGED"
                ? "border-amber-300 bg-amber-50"
                : "border-emerald-300 bg-emerald-50"
          }`}
        >
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2A2E35]">
            Proctoring Status: {result.proctoringStatus ?? "CLEAN"} · Strikes:{" "}
            {result.violationCount ?? 0}/{MAX_STRIKES}
            {result.overtimeFlagged ? " · OVERTIME FLAGGED" : ""}
          </p>
          <p className="mt-1 font-serif text-3xl font-normal text-[#0F1115]">
            Score: {result.correctCount} / {result.questionCount} ({result.scorePercent}%)
          </p>
          {autoFlagged ? (
            <p className="mt-2 text-sm font-medium text-red-900">
              This attempt was auto-submitted due to proctoring violations or timer expiry.
              Automated competency evidence has been withheld pending Trainer/SME review.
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
          {activeQuestions.map((q, idx) => {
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

  if (!started) {
    const faceCentered = faceProctor.cameraReady && faceProctor.faceCount === 1;
    return (
      <section className="space-y-5 rounded-2xl border border-[#D7DCE2] bg-white p-6">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
            Edge AI Proctoring Pre-Flight Check
          </p>
          <h2 className="mt-1 font-serif text-2xl font-normal text-[#0F1115]">
            Webcam &amp; Fullscreen Readiness Gate
          </h2>
          <p className="mt-1 text-xs text-[#646B75]">
            Face detection runs <strong>100% locally in your browser</strong>. No webcam frames or
            video are ever uploaded to any server.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="relative h-52 w-full overflow-hidden rounded-xl border border-[#D7DCE2] bg-[#0F1115]">
            <video
              ref={faceProctor.videoRef}
              muted
              playsInline
              className="h-full w-full object-cover"
            />
            <canvas
              ref={faceProctor.canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <span aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l-2 border-t-2 border-[#FF5A1F]" />
            <span aria-hidden="true" className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r-2 border-t-2 border-[#FF5A1F]" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b-2 border-l-2 border-[#FF5A1F]" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b-2 border-r-2 border-[#FF5A1F]" />
            <span className="absolute bottom-2.5 left-3 rounded-full bg-[#0F1115]/85 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
              {faceProctor.status}
            </span>
            {faceProctor.cameraReady && (
              <span className="absolute bottom-2.5 right-3 rounded-full bg-[#0F1115]/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                {faceProctor.detectorMode === "blazeface"
                  ? "BlazeFace AI"
                  : faceProctor.detectorMode === "liveness"
                    ? "Local Liveness"
                    : "Initializing..."}
              </span>
            )}
          </div>

          <div className="space-y-3 text-xs">
            <p className="font-semibold uppercase tracking-wide text-slate-600">
              Diagnostic Checklist
            </p>
            <ul className="space-y-2">
              <li className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <span>Camera Ready</span>
                <span className={faceProctor.cameraReady ? "font-bold text-emerald-700" : "text-slate-500"}>
                  {faceProctor.cameraReady ? "✓ Ready" : "Pending"}
                </span>
              </li>
              <li className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <span>Single Face Centered</span>
                <span className={faceCentered ? "font-bold text-emerald-700" : "text-slate-500"}>
                  {faceCentered ? "✓ Locked" : "Waiting"}
                </span>
              </li>
              <li className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <span>Fullscreen Ready</span>
                <span className="font-semibold text-blue-900">Enforced on Start</span>
              </li>
            </ul>

            {!faceProctor.cameraReady ? (
              <button
                type="button"
                onClick={() => void faceProctor.startCamera()}
                className="w-full rounded border border-blue-900 bg-white px-4 py-2 font-semibold text-blue-900 hover:bg-blue-50"
              >
                Enable Webcam Check
              </button>
            ) : null}

            {faceProctor.cameraError && (
              <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-red-800">
                {faceProctor.cameraError}
              </div>
            )}
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="flex justify-end border-t border-[#E2E6EC] pt-4">
          <button
            type="button"
            disabled={!faceProctor.cameraReady || starting}
            onClick={() => void handleStartAttempt()}
            className="sk-btn-hot cursor-pointer px-6 py-2.5 text-sm"
          >
            {starting ? "Starting Attempt..." : "Enter Fullscreen & Start Proctored Exam"}
          </button>
        </div>
      </section>
    );
  }

  const allAnswered =
    activeQuestions.length > 0 && activeQuestions.every((q) => selected[q.id] !== undefined);
  const examPaused = !lockdown.isFullscreen || lockdown.windowBlurred;

  return (
    <div className="relative select-none space-y-4">
      {warningBanner && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-900"
        >
          {warningBanner}
        </div>
      )}

      {examPaused && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1115]/95 p-4"
        >
          <div className="max-w-md space-y-4 rounded-2xl border border-[#FF5A1F]/50 bg-[#0F1115] p-7 text-center text-white shadow-2xl">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
              Security Interlock Active
            </p>
            <h2 className="font-serif text-2xl font-normal text-white">
              Exam Paused — Fullscreen Lock Required
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              All exam questions are locked while fullscreen is inactive or the window is
              unfocused. Current strikes: <strong className="text-[#FF5A1F]">{strikeCount}/{MAX_STRIKES}</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                lockdown.clearBlur();
                void lockdown.enterFullscreen();
              }}
              className="sk-btn-hot w-full cursor-pointer px-4 py-2.5 text-sm"
            >
              Re-enter Fullscreen &amp; Resume
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={onSubmit}
        className={`space-y-5 ${examPaused ? "pointer-events-none select-none blur-md" : ""}`}
        aria-hidden={examPaused}
      >
        <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-300 bg-white p-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="navigation"
            aria-label="Question jump navigation"
          >
            {activeQuestions.map((q, idx) => {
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
          <div className="flex items-center gap-2 font-mono text-xs font-bold">
            <span
              className={`rounded border px-2 py-1 ${
                strikeCount > 0
                  ? "border-red-300 bg-red-50 text-red-800"
                  : "border-emerald-300 bg-emerald-50 text-emerald-900"
              }`}
            >
              Strikes: {strikeCount}/{MAX_STRIKES}
            </span>
            <span
              aria-live="polite"
              className={`rounded border px-2.5 py-1 ${
                remainingSeconds <= 60
                  ? "border-red-300 bg-red-50 text-red-800"
                  : "border-slate-200 bg-slate-50 text-slate-800"
              }`}
            >
              Time: {formatTimer(remainingSeconds)}
            </span>
          </div>
        </div>

        {activeQuestions.map((q, idx) => (
          <fieldset
            key={q.id}
            id={`q-${idx + 1}`}
            disabled={busy || strikeCount >= MAX_STRIKES}
            className="scroll-mt-20 rounded-lg border border-slate-200 bg-white p-4 disabled:opacity-70"
          >
            <legend className="text-sm font-semibold text-slate-900">
              <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                {q.competencyCode} · {q.bloomsLevel}
              </span>
              {idx + 1}. {q.stem}
            </legend>
            <div className="mt-3.5 space-y-2">
              {q.options.map((opt, optIdx) => {
                const isSelected = selected[q.id] === optIdx;
                return (
                  <label
                    key={optIdx}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors ${
                      isSelected
                        ? "border-[#FF5A1F] bg-[#FFE1D3]/35 text-[#0F1115]"
                        : "border-[#D7DCE2] bg-[#F7F8FA] text-[#2A2E35] hover:border-[#0F1115]"
                    }`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={optIdx}
                      checked={isSelected}
                      onChange={() => setSelected((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className="sr-only"
                    />
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                        isSelected
                          ? "bg-[#FF5A1F] text-white"
                          : "border border-[#D7DCE2] bg-white text-[#646B75]"
                      }`}
                      aria-hidden="true"
                    >
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span>{opt}</span>
                  </label>
                );
              })}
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
            Answered {Object.keys(selected).length} / {activeQuestions.length} shuffled questions.
          </p>
          <button
            type="submit"
            disabled={!allAnswered || busy}
            className="sk-btn-hot cursor-pointer px-6 py-2.5 text-sm"
          >
            {busy ? "Scoring..." : "Submit Assessment"}
          </button>
        </div>
      </form>

      <ProctorCamera
        videoRef={faceProctor.videoRef}
        canvasRef={faceProctor.canvasRef}
        status={faceProctor.status}
        detectorMode={faceProctor.detectorMode}
        strikeCount={strikeCount}
        maxStrikes={MAX_STRIKES}
      />
    </div>
  );
}
