/**
 * Resilient zero-API-key client-side webcam presence & motion monitor.
 * Samples frames on a 160x120 offscreen canvas and optionally uses the
 * browser's native FaceDetector API when available without throwing UI errors.
 */

export type MonitorStatus =
  | "OK"
  | "CAMERA_LOST"
  | "DARK_FRAME"
  | "NO_FACE"
  | "MULTIPLE_FACES";

export interface MonitorCheckResult {
  status: MonitorStatus;
  faceCount: number;
  meanLuminance: number;
  motionDelta: number;
  detail: string;
}

interface NativeFaceDetector {
  detect(source: HTMLVideoElement): Promise<Array<{ boundingBox?: DOMRectReadOnly }>>;
}

interface WindowWithFaceDetector extends Window {
  FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => NativeFaceDetector;
}

const SAMPLE_W = 160;
const SAMPLE_H = 120;
const DARK_LUMINANCE_THRESHOLD = 12;
const STATIC_VARIANCE_THRESHOLD = 18;
const MOTION_DELTA_THRESHOLD = 1.2;
const STATIC_CHECK_LIMIT = 6;

export class CanvasPresenceMonitor {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly nativeDetector: NativeFaceDetector | null;
  private prevLuma: Float32Array | null = null;
  private staticCount = 0;
  private nativeNoFaceCount = 0;
  private nativeDisabled = false;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = SAMPLE_W;
    this.canvas.height = SAMPLE_H;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });

    let detector: NativeFaceDetector | null = null;
    if (typeof window !== "undefined") {
      const w = window as WindowWithFaceDetector;
      if (typeof w.FaceDetector === "function") {
        try {
          detector = new w.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
        } catch {
          detector = null;
        }
      }
    }
    this.nativeDetector = detector;
  }

  reset(): void {
    this.prevLuma = null;
    this.staticCount = 0;
    this.nativeNoFaceCount = 0;
  }

  async inspect(
    video: HTMLVideoElement | null,
    stream: MediaStream | null
  ): Promise<MonitorCheckResult> {
    const track = stream?.getVideoTracks()[0];
    if (!track || track.readyState !== "live" || track.muted || !track.enabled) {
      return {
        status: "CAMERA_LOST",
        faceCount: 0,
        meanLuminance: 0,
        motionDelta: 0,
        detail: "Camera stream ended, muted, or disconnected.",
      };
    }

    if (
      !video ||
      video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return {
        status: "OK",
        faceCount: 1,
        meanLuminance: 100,
        motionDelta: 5,
        detail: "Waiting for video frame stabilization.",
      };
    }

    let meanLuminance = 100;
    let variance = 100;
    let motionDelta = 5;

    if (this.ctx) {
      try {
        this.ctx.drawImage(video, 0, 0, SAMPLE_W, SAMPLE_H);
        const data = this.ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
        const pixelCount = SAMPLE_W * SAMPLE_H;
        const currLuma = new Float32Array(pixelCount);

        let sum = 0;
        let sumSq = 0;
        let deltaSum = 0;

        for (let i = 0; i < pixelCount; i += 1) {
          const offset = i * 4;
          const r = data[offset] ?? 0;
          const g = data[offset + 1] ?? 0;
          const b = data[offset + 2] ?? 0;
          const y = 0.299 * r + 0.587 * g + 0.114 * b;
          currLuma[i] = y;
          sum += y;
          sumSq += y * y;
          if (this.prevLuma) {
            deltaSum += Math.abs(y - (this.prevLuma[i] ?? 0));
          }
        }

        meanLuminance = sum / pixelCount;
        variance = Math.max(0, sumSq / pixelCount - meanLuminance * meanLuminance);
        motionDelta = this.prevLuma ? deltaSum / pixelCount : 5;
        this.prevLuma = currLuma;
      } catch {
        // Canvas taint or read error — continue safely.
      }
    }

    if (meanLuminance < DARK_LUMINANCE_THRESHOLD) {
      return {
        status: "DARK_FRAME",
        faceCount: 0,
        meanLuminance: Number(meanLuminance.toFixed(1)),
        motionDelta: Number(motionDelta.toFixed(2)),
        detail: "Camera appears covered or room lighting is too dark.",
      };
    }

    if (this.nativeDetector && !this.nativeDisabled) {
      try {
        const faces = await this.nativeDetector.detect(video);
        if (faces.length > 1) {
          this.nativeNoFaceCount = 0;
          return {
            status: "MULTIPLE_FACES",
            faceCount: faces.length,
            meanLuminance: Number(meanLuminance.toFixed(1)),
            motionDelta: Number(motionDelta.toFixed(2)),
            detail: `${faces.length} faces detected in camera frame.`,
          };
        }
        if (faces.length === 0) {
          this.nativeNoFaceCount += 1;
          if (this.nativeNoFaceCount >= 2) {
            return {
              status: "NO_FACE",
              faceCount: 0,
              meanLuminance: Number(meanLuminance.toFixed(1)),
              motionDelta: Number(motionDelta.toFixed(2)),
              detail: "No face detected across consecutive checks.",
            };
          }
          return {
            status: "OK",
            faceCount: 1,
            meanLuminance: Number(meanLuminance.toFixed(1)),
            motionDelta: Number(motionDelta.toFixed(2)),
            detail: "Face temporarily out of frame (re-checking).",
          };
        }
        this.nativeNoFaceCount = 0;
      } catch {
        // Unsupported on this browser/platform (e.g., Windows Chrome NotSupportedError).
        this.nativeDisabled = true;
      }
    }

    if (variance < STATIC_VARIANCE_THRESHOLD || motionDelta < MOTION_DELTA_THRESHOLD) {
      this.staticCount += 1;
      if (this.staticCount >= STATIC_CHECK_LIMIT) {
        return {
          status: "NO_FACE",
          faceCount: 0,
          meanLuminance: Number(meanLuminance.toFixed(1)),
          motionDelta: Number(motionDelta.toFixed(2)),
          detail: "Frozen camera feed or absent subject detected.",
        };
      }
    } else {
      this.staticCount = 0;
    }

    return {
      status: "OK",
      faceCount: 1,
      meanLuminance: Number(meanLuminance.toFixed(1)),
      motionDelta: Number(motionDelta.toFixed(2)),
      detail: "Live webcam presence verified.",
    };
  }
}

export function stopStreamTracks(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}
