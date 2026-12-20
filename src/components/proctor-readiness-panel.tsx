"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Camera, CheckCircle2, AlertTriangle, Maximize2, ShieldCheck } from "lucide-react";
import { useFaceProctor } from "@/hooks/use-face-proctor";

function modeBadgeLabel(mode: "initializing" | "blazeface" | "liveness"): string {
  if (mode === "blazeface") return "BlazeFace AI";
  if (mode === "liveness") return "Local Liveness";
  return "Initializing...";
}

export function ProctorReadinessPanel({
  activeQuestionCount,
}: {
  activeQuestionCount: number;
}) {
  const [fullscreenOk, setFullscreenOk] = useState(false);

  const proctor = useFaceProctor({
    active: false,
    onAnomaly: () => {
      // Pre-flight readiness check does not record strikes.
    },
  });

  useEffect(() => {
    setFullscreenOk(
      typeof document !== "undefined" && Boolean(document.documentElement.requestFullscreen)
    );
  }, []);

  const presenceOk = proctor.cameraReady && proctor.faceCount === 1;
  const canProceed = proctor.cameraReady && presenceOk && fullscreenOk && activeQuestionCount > 0;

  return (
    <section className="space-y-5 rounded-2xl border border-[#D7DCE2] bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
            Pre-Flight Readiness Check
          </p>
          <h2 className="mt-1 font-serif text-2xl font-normal text-[#0F1115]">
            Webcam &amp; System Allowance Verification
          </h2>
          <p className="mt-0.5 text-xs text-[#646B75]">
            Uses the same client-side proctoring pipeline as the exam. Zero video or images are
            uploaded.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {proctor.cameraReady && (
            <span className="rounded-full border border-[#D7DCE2] bg-[#F7F8FA] px-3 py-1 font-mono text-[10px] font-semibold text-[#0F1115]">
              Mode: {modeBadgeLabel(proctor.detectorMode)}
            </span>
          )}
          <button
            type="button"
            onClick={() => void proctor.startCamera()}
            className="sk-btn-dark cursor-pointer px-4 py-2 text-xs"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            {proctor.cameraReady ? "Re-test Webcam" : "Test & Allow Webcam"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        {/* Viewfinder with corner brackets */}
        <div className="relative overflow-hidden rounded-xl border border-[#D7DCE2] bg-[#0F1115] md:col-span-5">
          <video
            ref={proctor.videoRef}
            muted
            playsInline
            className="aspect-video w-full object-cover"
          />
          <canvas
            ref={proctor.canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          {/* Corner Viewfinder Brackets */}
          <span aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l-2 border-t-2 border-[#FF5A1F]" />
          <span aria-hidden="true" className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r-2 border-t-2 border-[#FF5A1F]" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b-2 border-l-2 border-[#FF5A1F]" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b-2 border-r-2 border-[#FF5A1F]" />

          {!proctor.cameraReady && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0F1115]/90 px-4 text-center text-xs text-slate-300">
              <Camera className="h-6 w-6 text-slate-400" aria-hidden="true" />
              <span>Camera preview will appear after permission is granted.</span>
            </div>
          )}
          <span
            className={`absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
              proctor.status === "FACE LOCKED"
                ? "bg-[#047857] text-white"
                : proctor.status === "INITIALIZING"
                  ? "bg-slate-700 text-slate-200"
                  : "bg-[#FF5A1F] text-white"
            }`}
          >
            {proctor.status}
          </span>
        </div>

        <div className="flex flex-col justify-between space-y-4 md:col-span-7">
          <ul className="space-y-2.5 text-xs">
            <li className="flex items-center justify-between rounded-xl border border-[#E2E6EC] bg-[#F7F8FA] px-4 py-3">
              <span className="inline-flex items-center gap-2 font-medium text-[#0F1115]">
                <Camera className="h-4 w-4 text-[#646B75]" aria-hidden="true" />
                Webcam Permission
              </span>
              {proctor.cameraReady ? (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#047857]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Allowed
                </span>
              ) : (
                <span className="font-mono text-[11px] text-[#646B75]">Pending</span>
              )}
            </li>
            <li className="flex items-center justify-between rounded-xl border border-[#E2E6EC] bg-[#F7F8FA] px-4 py-3">
              <span className="inline-flex items-center gap-2 font-medium text-[#0F1115]">
                <ShieldCheck className="h-4 w-4 text-[#646B75]" aria-hidden="true" />
                Single Face / Liveness Check
              </span>
              {presenceOk ? (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#047857]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Locked (
                  {modeBadgeLabel(proctor.detectorMode)})
                </span>
              ) : (
                <span className="font-mono text-[11px] text-[#646B75]">
                  {proctor.cameraReady ? proctor.status : "Pending"}
                </span>
              )}
            </li>
            <li className="flex items-center justify-between rounded-xl border border-[#E2E6EC] bg-[#F7F8FA] px-4 py-3">
              <span className="inline-flex items-center gap-2 font-medium text-[#0F1115]">
                <Maximize2 className="h-4 w-4 text-[#646B75]" aria-hidden="true" />
                Fullscreen API Support
              </span>
              {fullscreenOk ? (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#047857]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Supported
                </span>
              ) : (
                <span className="font-mono text-[11px] font-semibold text-[#B91C1C]">Unsupported</span>
              )}
            </li>
          </ul>

          {proctor.cameraError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-[#B91C1C]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{proctor.cameraError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E6EC] pt-3.5">
            <span className="font-mono text-xs text-[#646B75]">
              Active questions ready: <strong className="text-[#0F1115]">{activeQuestionCount}</strong>
            </span>
            {canProceed ? (
              <Link
                href="/assessments/exam"
                className="sk-btn-hot px-5 py-2 text-xs"
              >
                Proceed to Proctored Exam →
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="cursor-not-allowed rounded-full bg-[#D7DCE2] px-5 py-2 text-xs font-semibold text-[#646B75]"
              >
                Proceed to Proctored Exam
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
