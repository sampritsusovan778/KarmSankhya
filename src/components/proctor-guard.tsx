"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ClientFaceMonitor, stopMediaStream } from "@/lib/proctoring/face-monitor";
import type { ProctoringEvent, ProctoringEventType } from "@/modules/assessment-ai/domain";

const MAX_STRIKES = 3;
const BLUR_DEBOUNCE_MS = 2000;
const FACE_CHECK_INTERVAL_MS = 3000;

interface ProctorGuardProps {
  active: boolean;
  onStartExam: () => void;
  onViolation: (events: ProctoringEvent[]) => void;
  onMaxStrikes: (events: ProctoringEvent[]) => void;
  children: React.ReactNode;
}

export function ProctorGuard({
  active,
  onStartExam,
  onViolation,
  onMaxStrikes,
  children,
}: ProctorGuardProps) {
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const monitorRef = useRef<ClientFaceMonitor | null>(null);
  const eventsRef = useRef<ProctoringEvent[]>([]);
  const lastFocusStrikeRef = useRef<number>(0);
  const consecutiveNoFaceRef = useRef<number>(0);
  const autoSubmittedRef = useRef<boolean>(false);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [faceMessage, setFaceMessage] = useState("Camera not started yet.");
  const [strikes, setStrikes] = useState(0);
  const [lastWarning, setLastWarning] = useState<string | null>(null);
  const [fullscreenLost, setFullscreenLost] = useState(false);
  const [examStarted, setExamStarted] = useState(false);

  const recordViolation = useCallback(
    (type: ProctoringEventType, detail: string) => {
      if (!active || !examStarted || autoSubmittedRef.current) return;
      const evt: ProctoringEvent = {
        type,
        timestamp: new Date().toISOString(),
        detail,
      };
      const next = [...eventsRef.current, evt];
      eventsRef.current = next;
      setStrikes(next.length);
      setLastWarning(`${type.replace(/_/g, " ")}: ${detail}`);
      onViolation(next);

      if (next.length >= MAX_STRIKES) {
        autoSubmittedRef.current = true;
        onMaxStrikes(next);
      }
    },
    [active, examStarted, onViolation, onMaxStrikes]
  );

  const requestCamera = useCallback(async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false,
      });
      streamRef.current = stream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
        await previewVideoRef.current.play().catch(() => undefined);
      }
      if (!monitorRef.current) {
        monitorRef.current = new ClientFaceMonitor();
      }
      setCameraReady(true);
      setFaceMessage(
        monitorRef.current.hasNativeFaceDetector()
          ? "Camera active (FaceDetector API ready)."
          : "Camera active (local liveness check ready)."
      );
    } catch {
      setCameraError(
        "Webcam permission is required to enter a proctored assessment. Please enable camera access and retry."
      );
    }
  }, []);

  // Keep PiP video attached during exam.
  useEffect(() => {
    if (examStarted && pipVideoRef.current && streamRef.current) {
      pipVideoRef.current.srcObject = streamRef.current;
      void pipVideoRef.current.play().catch(() => undefined);
    }
  }, [examStarted]);

  // Stop camera tracks cleanly when exam completes or unmounts.
  useEffect(() => {
    if (!active && examStarted) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
    }
  }, [active, examStarted]);

  useEffect(() => {
    return () => {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  // Client-side face presence check every 3 seconds.
  useEffect(() => {
    if (!active || !examStarted) return;
    const handle = window.setInterval(async () => {
      const video = pipVideoRef.current;
      const monitor = monitorRef.current;
      if (!video || !monitor) return;

      const outcome = await monitor.inspectFrame(video, streamRef.current);
      if (outcome.status === "OK") {
        consecutiveNoFaceRef.current = 0;
        setFaceMessage("Face presence OK");
      } else if (outcome.status === "CAMERA_LOST") {
        setFaceMessage("Camera lost!");
        recordViolation("CAMERA_LOST", outcome.detail);
      } else if (outcome.status === "MULTIPLE_FACES") {
        setFaceMessage("Multiple faces detected!");
        recordViolation("MULTIPLE_FACES", outcome.detail);
      } else {
        consecutiveNoFaceRef.current += 1;
        setFaceMessage(`Face missing (${consecutiveNoFaceRef.current}/2)`);
        if (consecutiveNoFaceRef.current >= 2) {
          consecutiveNoFaceRef.current = 0;
          recordViolation("NO_FACE", outcome.detail);
        }
      }
    }, FACE_CHECK_INTERVAL_MS);

    return () => window.clearInterval(handle);
  }, [active, examStarted, recordViolation]);

  // Browser lockdown listeners (fullscreen, tab switch, blur, clipboard, devtools shortcuts).
  useEffect(() => {
    if (!active || !examStarted) return;

    const onVisibility = () => {
      if (document.hidden) {
        const now = Date.now();
        if (now - lastFocusStrikeRef.current >= BLUR_DEBOUNCE_MS) {
          lastFocusStrikeRef.current = now;
          recordViolation("TAB_SWITCH", "Document became hidden during exam.");
        }
      }
    };

    const onBlur = () => {
      const now = Date.now();
      if (now - lastFocusStrikeRef.current >= BLUR_DEBOUNCE_MS) {
        lastFocusStrikeRef.current = now;
        recordViolation("WINDOW_BLUR", "Browser window lost focus during exam.");
      }
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setFullscreenLost(true);
        recordViolation("FULLSCREEN_EXIT", "Exited fullscreen mode during exam.");
      } else {
        setFullscreenLost(false);
      }
    };

    const onClipboard = (event: Event) => {
      event.preventDefault();
      recordViolation("CLIPBOARD_BLOCKED", `Blocked ${event.type} action.`);
    };

    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const isDevTools =
        event.key === "F12" ||
        (mod && event.shiftKey && (key === "i" || key === "j" || key === "c"));
      const isRestrictedMod = mod && (key === "u" || key === "c" || key === "v" || key === "x");
      if (isDevTools || isRestrictedMod) {
        event.preventDefault();
        recordViolation(
          isDevTools ? "DEVTOOLS_SHORTCUT" : "CLIPBOARD_BLOCKED",
          `Blocked restricted shortcut (${event.key}).`
        );
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("copy", onClipboard);
    document.addEventListener("cut", onClipboard);
    document.addEventListener("paste", onClipboard);
    document.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("copy", onClipboard);
      document.removeEventListener("cut", onClipboard);
      document.removeEventListener("paste", onClipboard);
      document.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [active, examStarted, recordViolation]);

  async function enterFullscreenAndStart() {
    if (!cameraReady) return;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by headless/embed policies; continue with active monitoring.
    }
    setExamStarted(true);
    onStartExam();
  }

  async function reEnterFullscreen() {
    try {
      await document.documentElement.requestFullscreen();
      setFullscreenLost(false);
    } catch {
      // User can retry clicking button.
    }
  }

  if (!active) {
    return <>{children}</>;
  }

  if (!examStarted) {
    return (
      <section className="rounded-lg border border-slate-300 bg-white p-6 space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-900">
            Proctored Assessment Readiness Gate
          </p>
          <h2 className="mt-1 text-xl font-bold text-slate-900">
            Webcam &amp; Browser Lockdown Verification
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Proctoring runs <strong>100% locally in your browser</strong>. No video or images are
            uploaded to any server or external API.
          </p>
        </div>

        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
          <li>Stay in fullscreen mode for the duration of the exam.</li>
          <li>Do not switch tabs, minimize the window, or use copy/paste/DevTools shortcuts.</li>
          <li>Keep your face clearly visible to the webcam.</li>
          <li>
            <strong>{MAX_STRIKES} violations</strong> trigger automatic submission and flag the
            attempt for Trainer/SME review.
          </li>
        </ul>

        <div className="flex flex-wrap items-start gap-4">
          <video
            ref={previewVideoRef}
            muted
            playsInline
            className="h-36 w-48 rounded border border-slate-300 bg-slate-900 object-cover"
          />
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-slate-800">{faceMessage}</p>
            {!cameraReady ? (
              <button
                type="button"
                onClick={requestCamera}
                className="rounded border border-blue-900 bg-white px-4 py-2 font-semibold text-blue-900 hover:bg-blue-50"
              >
                Enable Webcam Check
              </button>
            ) : (
              <span className="inline-block rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-900">
                Webcam verified
              </span>
            )}
            {cameraError && (
              <p role="alert" className="max-w-xs text-red-700">
                {cameraError}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={!cameraReady}
            onClick={enterFullscreenAndStart}
            className="rounded bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
          >
            Enter Fullscreen &amp; Start Proctored Exam
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="relative select-none space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-slate-900 px-4 py-2 text-xs text-white">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold">
            PROCTORED · Strikes: {strikes} / {MAX_STRIKES}
          </span>
          <span className="text-slate-300">{faceMessage}</span>
        </div>
        {fullscreenLost && (
          <button
            type="button"
            onClick={reEnterFullscreen}
            className="rounded bg-amber-500 px-2.5 py-1 font-semibold text-slate-950 hover:bg-amber-400"
          >
            Re-enter Fullscreen
          </button>
        )}
      </div>

      {lastWarning && (
        <div
          role="alert"
          className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800"
        >
          Proctoring warning ({strikes}/{MAX_STRIKES}): {lastWarning}
        </div>
      )}

      {children}

      <div className="fixed bottom-4 right-4 z-40 rounded-md border border-slate-700 bg-slate-900 p-1 shadow-lg">
        <video
          ref={pipVideoRef}
          muted
          playsInline
          className="h-24 w-32 rounded object-cover"
          aria-label="Live proctoring camera preview"
        />
        <p className="mt-0.5 text-center font-mono text-[10px] font-bold text-white">
          Strikes {strikes}/{MAX_STRIKES}
        </p>
      </div>
    </div>
  );
}
