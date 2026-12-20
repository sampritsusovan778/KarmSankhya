"use client";

import type { RefObject } from "react";
import type { DetectorMode, FaceBadgeStatus } from "@/hooks/use-face-proctor";

interface ProctorCameraProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  status: FaceBadgeStatus;
  detectorMode?: DetectorMode;
  strikeCount: number;
  maxStrikes: number;
}

export function ProctorCamera({
  videoRef,
  canvasRef,
  status,
  detectorMode,
  strikeCount,
  maxStrikes,
}: ProctorCameraProps) {
  const borderClass =
    status === "FACE LOCKED"
      ? "border-emerald-500"
      : status === "MULTIPLE FACES" || status === "CAMERA LOST"
        ? "border-red-600"
        : "border-amber-500";

  const badgeClass =
    status === "FACE LOCKED"
      ? "bg-emerald-600 text-white"
      : status === "MULTIPLE FACES" || status === "CAMERA LOST"
        ? "bg-red-600 text-white"
        : "bg-amber-500 text-slate-950";

  return (
    <div
      className={`fixed bottom-4 right-4 z-40 w-44 overflow-hidden rounded-lg border-2 bg-slate-950 shadow-lg ${borderClass}`}
      aria-label="Live AI proctoring camera feed"
    >
      <div className="relative h-32 w-full bg-slate-900">
        <video
          ref={videoRef}
          muted
          playsInline
          className="h-full w-full object-cover"
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      </div>
      <div className="flex items-center justify-between gap-1 px-2 py-1 text-[10px] font-bold">
        <span className={`rounded px-1.5 py-0.5 ${badgeClass}`}>{status}</span>
        <span className="font-mono text-white">
          {strikeCount}/{maxStrikes}
        </span>
      </div>
      {detectorMode && (
        <div className="border-t border-slate-800 px-2 py-0.5 text-center font-mono text-[9px] text-slate-300">
          {detectorMode === "blazeface"
            ? "BlazeFace AI"
            : detectorMode === "liveness"
              ? "Local Liveness"
              : "Loading detector..."}
        </div>
      )}
    </div>
  );
}
