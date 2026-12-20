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
    <section className="space-y-5 rounded-lg border-2 border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">
            Pre-Flight Readiness Check
          </p>
          <h2 className="mt-1 text-lg font-bold text-slate-900">
            Webcam &amp; System Allowance Verification
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Uses the same client-side proctoring pipeline as the exam. Zero video or images are
            uploaded.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {proctor.cameraReady && (
            <span className="rounded border border-slate-300 bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-800">
              Mode: {modeBadgeLabel(proctor.detectorMode)}
            </span>
          )}
          <button
            type="button"
            onClick={() => void proctor.startCamera()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md border-2 border-blue-900 bg-white px-4 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            {proctor.cameraReady ? "Re-test Webcam" : "Test & Allow Webcam"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        <div className="relative overflow-hidden rounded-md border-2 border-slate-300 bg-slate-950 md:col-span-5">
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
          {!proctor.cameraReady && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/90 px-4 text-center text-xs text-slate-300">
              <Camera className="h-6 w-6 text-slate-400" aria-hidden="true" />
              <span>Camera preview will appear after permission is granted.</span>
            </div>
          )}
          <span
            className={`absolute bottom-2 left-2 rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
              proctor.status === "FACE LOCKED"
                ? "bg-emerald-600 text-white"
                : proctor.status === "INITIALIZING"
                  ? "bg-slate-700 text-slate-200"
                  : "bg-amber-500 text-slate-950"
            }`}
          >
            {proctor.status}
          </span>
        </div>

        <div className="flex flex-col justify-between space-y-4 md:col-span-7">
          <ul className="space-y-2 text-xs">
            <li className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                <Camera className="h-4 w-4 text-slate-600" aria-hidden="true" />
                Webcam Permission
              </span>
              {proctor.cameraReady ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Allowed
                </span>
              ) : (
                <span className="font-medium text-slate-500">Pending</span>
              )}
            </li>
            <li className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                <ShieldCheck className="h-4 w-4 text-slate-600" aria-hidden="true" />
                Single Face / Liveness Check
              </span>
              {presenceOk ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Locked (
                  {modeBadgeLabel(proctor.detectorMode)})
                </span>
              ) : (
                <span className="font-medium text-slate-500">
                  {proctor.cameraReady ? proctor.status : "Pending"}
                </span>
              )}
            </li>
            <li className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                <Maximize2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
                Fullscreen API Support
              </span>
              {fullscreenOk ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Supported
                </span>
              ) : (
                <span className="font-semibold text-red-700">Unsupported</span>
              )}
            </li>
          </ul>

          {proctor.cameraError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{proctor.cameraError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <span className="font-mono text-xs text-slate-600">
              Active questions ready: <strong>{activeQuestionCount}</strong>
            </span>
            {canProceed ? (
              <Link
                href="/assessments/exam"
                className="rounded-md bg-blue-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-950"
              >
                Proceed to Proctored Exam →
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="cursor-not-allowed rounded-md bg-slate-300 px-5 py-2 text-sm font-semibold text-slate-600"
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
