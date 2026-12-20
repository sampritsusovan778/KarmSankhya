"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, AlertTriangle, Maximize2, ShieldCheck } from "lucide-react";
import {
  CanvasPresenceMonitor,
  stopStreamTracks,
  type MonitorStatus,
} from "@/lib/proctoring/face-monitor";

export function ProctorReadinessPanel({
  activeQuestionCount,
}: {
  activeQuestionCount: number;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const monitorRef = useRef<CanvasPresenceMonitor | null>(null);

  const [cameraOk, setCameraOk] = useState(false);
  const [frameOk, setFrameOk] = useState(false);
  const [fullscreenOk, setFullscreenOk] = useState(false);
  const [status, setStatus] = useState<MonitorStatus | "IDLE">("IDLE");
  const [message, setMessage] = useState(
    "Click 'Test & Allow Webcam' to verify camera permission and live video frames."
  );
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    setFullscreenOk(
      typeof document !== "undefined" && Boolean(document.documentElement.requestFullscreen)
    );
    return () => {
      stopStreamTracks(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!cameraOk) return;
    const handle = window.setInterval(async () => {
      const monitor = monitorRef.current;
      if (!monitor) return;
      const result = await monitor.inspect(videoRef.current, streamRef.current);
      setStatus(result.status);
      setMessage(result.detail);
      setFrameOk(result.status === "OK");
    }, 2500);
    return () => window.clearInterval(handle);
  }, [cameraOk]);

  const runWebcamCheck = useCallback(async () => {
    setChecking(true);
    setErrorDetail(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorDetail(
          "Your browser does not expose webcam access (getUserMedia). Open this portal in a modern Chrome/Edge window over localhost or HTTPS."
        );
        return;
      }

      stopStreamTracks(streamRef.current);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        try {
          await video.play();
        } catch {
          // Video autoplay may settle after metadata loads.
        }
      }

      monitorRef.current = new CanvasPresenceMonitor();
      setCameraOk(true);
      setStatus("OK");
      setFrameOk(true);
      setMessage("Camera active — verifying live frame brightness and presence.");
    } catch (err) {
      setCameraOk(false);
      setFrameOk(false);
      setStatus("CAMERA_LOST");
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setErrorDetail(
          "Camera permission was denied. Click the camera/lock icon in your browser address bar, set Camera to Allow, and retry."
        );
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setErrorDetail(
          "Your webcam is busy in another app (e.g., Zoom, Teams, Meet). Close the other app and click retry."
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setErrorDetail(
          "No webcam device was detected on this system. Connect a camera and retry."
        );
      } else {
        setErrorDetail(
          "Unable to initialize webcam. Verify browser camera permissions and try again."
        );
      }
    } finally {
      setChecking(false);
    }
  }, []);

  const canProceed = cameraOk && frameOk && fullscreenOk && activeQuestionCount > 0;

  return (
    <section className="rounded-lg border-2 border-slate-200 bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">
            Pre-Flight Readiness Check
          </p>
          <h2 className="mt-1 text-lg font-bold text-slate-900">
            Webcam &amp; System Allowance Verification
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Checks run 100% locally in your browser. Zero video or images are uploaded.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runWebcamCheck()}
          disabled={checking}
          className="inline-flex items-center gap-2 rounded-md border-2 border-blue-900 bg-white px-4 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-60"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          {checking ? "Checking..." : cameraOk ? "Re-test Webcam" : "Test & Allow Webcam"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        <div className="relative overflow-hidden rounded-md border-2 border-slate-300 bg-slate-950 md:col-span-5">
          <video
            ref={videoRef}
            muted
            playsInline
            className="aspect-video w-full object-cover"
          />
          {!cameraOk && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/90 px-4 text-center text-xs text-slate-300">
              <Camera className="h-6 w-6 text-slate-400" aria-hidden="true" />
              <span>Camera preview will appear after permission is granted.</span>
            </div>
          )}
          <span
            className={`absolute bottom-2 left-2 rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
              status === "OK"
                ? "bg-emerald-600 text-white"
                : status === "IDLE"
                  ? "bg-slate-700 text-slate-200"
                  : "bg-amber-500 text-slate-950"
            }`}
          >
            {status}
          </span>
        </div>

        <div className="flex flex-col justify-between space-y-4 md:col-span-7">
          <ul className="space-y-2 text-xs">
            <li className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                <Camera className="h-4 w-4 text-slate-600" aria-hidden="true" />
                Webcam Permission
              </span>
              {cameraOk ? (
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
                Live Frame &amp; Lighting Liveness
              </span>
              {frameOk ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Verified
                </span>
              ) : (
                <span className="font-medium text-slate-500">
                  {cameraOk ? status : "Waiting"}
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

          <p className="text-xs text-slate-600">{message}</p>

          {errorDetail && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorDetail}</span>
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
