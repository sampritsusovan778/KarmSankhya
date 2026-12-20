"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FilesetResolver, FaceDetector } from "@mediapipe/tasks-vision";
import {
  createFaceDebounceState,
  stepFaceDebounce,
  type FaceDebounceState,
} from "@/modules/assessment-ai/domain";
import { CanvasPresenceMonitor } from "@/lib/proctoring/face-monitor";

export type FaceBadgeStatus =
  | "INITIALIZING"
  | "CAMERA_DENIED"
  | "FACE LOCKED"
  | "NO FACE DETECTED"
  | "MULTIPLE FACES"
  | "DARK FRAME"
  | "CAMERA LOST";

export type DetectorMode = "initializing" | "blazeface" | "liveness";

const DETECT_INTERVAL_MS = 2500;
const MEDIAPIPE_INIT_TIMEOUT_MS = 6000;
const MEDIAPIPE_WASM_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const BLAZEFACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error("MediaPipe initialization timed out"));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function useFaceProctor({
  active,
  onAnomaly,
}: {
  active: boolean;
  onAnomaly: (type: "NO_FACE" | "MULTIPLE_FACES" | "CAMERA_LOST", message: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<FaceDetector | null>(null);
  const canvasMonitorRef = useRef<CanvasPresenceMonitor | null>(null);
  const debounceRef = useRef<FaceDebounceState>(createFaceDebounceState());
  const initPromiseRef = useRef<Promise<FaceDetector | null> | null>(null);
  const onAnomalyRef = useRef(onAnomaly);
  onAnomalyRef.current = onAnomaly;

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelReady, setModelReady] = useState(false);
  const [detectorMode, setDetectorMode] = useState<DetectorMode>("initializing");
  const [faceCount, setFaceCount] = useState(0);
  const [status, setStatus] = useState<FaceBadgeStatus>("INITIALIZING");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const initDetector = useCallback(async (): Promise<FaceDetector | null> => {
    if (detectorRef.current) return detectorRef.current;
    if (initPromiseRef.current) return initPromiseRef.current;

    const loadTask = (async (): Promise<FaceDetector | null> => {
      try {
        const detector = await withTimeout(
          (async () => {
            const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);
            return FaceDetector.createFromOptions(vision, {
              baseOptions: { modelAssetPath: BLAZEFACE_MODEL_URL },
              runningMode: "VIDEO",
              minDetectionConfidence: 0.55,
            });
          })(),
          MEDIAPIPE_INIT_TIMEOUT_MS
        );
        detectorRef.current = detector;
        setModelReady(true);
        setDetectorMode("blazeface");
        return detector;
      } catch {
        // Offline, blocked CDN, timeout, or missing WebGL — degrade cleanly to Local Liveness.
        setModelReady(false);
        setDetectorMode("liveness");
        return null;
      } finally {
        initPromiseRef.current = null;
      }
    })();

    initPromiseRef.current = loadTask;
    return loadTask;
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setStatus("INITIALIZING");
    setDetectorMode((prev) => (prev === "blazeface" ? "blazeface" : "initializing"));
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("No camera API available in this browser.");
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false,
      });
      streamRef.current = stream;
      canvasMonitorRef.current = new CanvasPresenceMonitor();
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        videoRef.current.playsInline = true;
        try {
          await videoRef.current.play();
        } catch {
          // Playback settles after metadata loads.
        }
      }
      setCameraReady(true);
      // Treat active camera stream as immediately live until the first detection cycle refines it.
      setFaceCount(1);
      setStatus("FACE LOCKED");
      void initDetector();
    } catch (err) {
      setCameraReady(false);
      setFaceCount(0);
      setStatus("CAMERA_DENIED");
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setCameraError(
          "Camera permission was denied. Allow Camera access in your browser address bar and retry."
        );
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setCameraError(
          "Your webcam is busy in another app (e.g., Zoom, Teams, Meet). Close it and retry."
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setCameraError(
          "No webcam device was detected on this system. Connect a camera and retry."
        );
      } else {
        setCameraError(
          err instanceof Error
            ? err.message
            : "Camera permission denied or no webcam detected."
        );
      }
    }
  }, [initDetector]);

  // Draw bounding boxes onto synced overlay canvas.
  const drawOverlay = useCallback(
    (
      video: HTMLVideoElement,
      boxes: Array<{ originX: number; originY: number; width: number; height: number }>,
      color: string
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      for (const box of boxes) {
        ctx.strokeRect(box.originX, box.originY, box.width, box.height);
      }
    },
    []
  );

  // Throttled 2,500 ms face/liveness detection loop with multi-frame debounce + cooldown.
  useEffect(() => {
    if (!cameraReady) return;

    const runCheck = () => {
      const video = videoRef.current;
      const stream = streamRef.current;
      const track = stream?.getVideoTracks()[0];

      if (!track || track.readyState !== "live" || track.muted || !track.enabled) {
        setFaceCount(0);
        setStatus("CAMERA LOST");
        if (active) {
          onAnomalyRef.current("CAMERA_LOST", "Webcam stream disconnected or muted.");
        }
        return;
      }

      if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }

      const detector = detectorRef.current;
      if (!detector) {
        const monitor = canvasMonitorRef.current;
        if (!monitor) {
          setFaceCount(1);
          setStatus("FACE LOCKED");
          return;
        }
        void monitor.inspect(video, stream).then((res) => {
          if (res.status === "CAMERA_LOST") {
            setFaceCount(0);
            setStatus("CAMERA LOST");
            if (active) onAnomalyRef.current("CAMERA_LOST", res.detail);
          } else if (res.status === "DARK_FRAME") {
            setFaceCount(0);
            setStatus("DARK FRAME");
            if (active) {
              const step = stepFaceDebounce(debounceRef.current, "NO_FACE", Date.now(), 2, 12_000);
              debounceRef.current = step.nextState;
              if (step.shouldFire) onAnomalyRef.current("NO_FACE", res.detail);
            }
          } else if (res.status === "MULTIPLE_FACES") {
            setFaceCount(2);
            setStatus("MULTIPLE FACES");
            if (active) {
              const step = stepFaceDebounce(
                debounceRef.current,
                "MULTIPLE_FACES",
                Date.now(),
                2,
                12_000
              );
              debounceRef.current = step.nextState;
              if (step.shouldFire) onAnomalyRef.current("MULTIPLE_FACES", res.detail);
            }
          } else if (res.status === "NO_FACE") {
            setFaceCount(0);
            setStatus("NO FACE DETECTED");
            if (active) {
              const step = stepFaceDebounce(debounceRef.current, "NO_FACE", Date.now(), 2, 12_000);
              debounceRef.current = step.nextState;
              if (step.shouldFire) onAnomalyRef.current("NO_FACE", res.detail);
            }
          } else {
            setFaceCount(1);
            setStatus("FACE LOCKED");
            debounceRef.current = stepFaceDebounce(
              debounceRef.current,
              "OK",
              Date.now(),
              2,
              12_000
            ).nextState;
          }
        });
        return;
      }

      try {
        const result = detector.detectForVideo(video, performance.now());
        const detections = result.detections ?? [];
        const count = detections.length;
        setFaceCount(count);

        const boxes = detections
          .map((d) => d.boundingBox)
          .filter((b): b is NonNullable<typeof b> => b !== undefined);

        if (count === 1) {
          setStatus("FACE LOCKED");
          drawOverlay(video, boxes, "#16a34a");
          debounceRef.current = stepFaceDebounce(
            debounceRef.current,
            "OK",
            Date.now(),
            3,
            12_000
          ).nextState;
          return;
        }

        const anomalyType = count === 0 ? "NO_FACE" : "MULTIPLE_FACES";
        setStatus(count === 0 ? "NO FACE DETECTED" : "MULTIPLE FACES");
        drawOverlay(video, boxes, count === 0 ? "#d97706" : "#dc2626");

        if (active) {
          const step = stepFaceDebounce(
            debounceRef.current,
            anomalyType,
            Date.now(),
            3,
            12_000
          );
          debounceRef.current = step.nextState;
          if (step.shouldFire) {
            onAnomalyRef.current(
              anomalyType,
              count === 0
                ? "No face detected for 3 consecutive checks."
                : `${count} faces detected in camera frame.`
            );
          }
        }
      } catch {
        // Single-frame inference errors degrade smoothly without crashing UI.
      }
    };

    const initialTimer = window.setTimeout(runCheck, 600);
    const interval = window.setInterval(runCheck, DETECT_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [cameraReady, active, drawOverlay]);

  // Clean teardown on unmount.
  useEffect(() => {
    return () => {
      stopCamera();
      if (detectorRef.current) {
        detectorRef.current.close();
        detectorRef.current = null;
      }
    };
  }, [stopCamera]);

  return {
    videoRef,
    canvasRef,
    cameraReady,
    cameraError,
    modelReady,
    detectorMode,
    faceCount,
    status,
    startCamera,
    stopCamera,
  };
}
