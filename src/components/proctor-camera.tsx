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
      ? "border-[#047857]"
      : status === "MULTIPLE FACES" || status === "CAMERA LOST"
        ? "border-[#B91C1C]"
        : "border-[#FF5A1F]";

  const badgeClass =
    status === "FACE LOCKED"
      ? "bg-[#047857] text-white"
      : status === "MULTIPLE FACES" || status === "CAMERA LOST"
        ? "bg-[#B91C1C] text-white"
        : "bg-[#FF5A1F] text-white";

  return (
    <div
      className={`fixed bottom-4 right-4 z-40 w-48 overflow-hidden rounded-2xl border-2 bg-[#0F1115] shadow-2xl ${borderClass}`}
      aria-label="Live AI proctoring camera feed"
    >
      <div className="relative h-32 w-full bg-black">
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
      <div className="flex items-center justify-between gap-1 px-2.5 py-1.5 text-[10px] font-bold">
        <span className={`rounded-full px-2 py-0.5 font-mono ${badgeClass}`}>{status}</span>
        <span className="font-mono text-white">
          {strikeCount}/{maxStrikes}
        </span>
      </div>
      {detectorMode && (
        <div className="border-t border-white/10 px-2 py-1 text-center font-mono text-[9px] text-slate-300">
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
