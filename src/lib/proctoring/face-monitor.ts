/**
 * 100% client-side webcam & face-presence monitor (zero external APIs/network calls).
 * Uses the browser's FaceDetector API when available, with a canvas brightness/liveness
 * fallback + video track readyState/mute checks when FaceDetector is unsupported.
 */

export type FaceCheckOutcome =
  | { status: "OK"; faceCount: number; method: "face-detector" | "canvas-liveness"; detail: string }
  | { status: "NO_FACE"; faceCount: 0; method: "face-detector" | "canvas-liveness"; detail: string }
  | { status: "MULTIPLE_FACES"; faceCount: number; method: "face-detector"; detail: string }
  | { status: "CAMERA_LOST"; faceCount: 0; method: "track-state"; detail: string };

interface NativeFaceDetector {
  detect(source: HTMLVideoElement): Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

interface WindowWithFaceDetector extends Window {
  FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => NativeFaceDetector;
}

function createNativeFaceDetector(): NativeFaceDetector | null {
  if (typeof window === "undefined") return null;
  const w = window as WindowWithFaceDetector;
  if (!w.FaceDetector) return null;
  try {
    return new w.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
  } catch {
    return null;
  }
}

export class ClientFaceMonitor {
  private readonly detector: NativeFaceDetector | null;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;

  constructor() {
    this.detector = createNativeFaceDetector();
    this.canvas = document.createElement("canvas");
    this.canvas.width = 64;
    this.canvas.height = 48;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
  }

  hasNativeFaceDetector(): boolean {
    return this.detector !== null;
  }

  async inspectFrame(
    video: HTMLVideoElement,
    stream: MediaStream | null
  ): Promise<FaceCheckOutcome> {
    const track = stream?.getVideoTracks()[0];
    if (!track || track.readyState !== "live" || track.muted || !track.enabled) {
      return {
        status: "CAMERA_LOST",
        faceCount: 0,
        method: "track-state",
        detail: "Webcam stream disconnected, muted, or disabled.",
      };
    }

    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return {
        status: "CAMERA_LOST",
        faceCount: 0,
        method: "track-state",
        detail: "Webcam video frame is unavailable.",
      };
    }

    if (this.detector) {
      try {
        const faces = await this.detector.detect(video);
        if (faces.length === 0) {
          return {
            status: "NO_FACE",
            faceCount: 0,
            method: "face-detector",
            detail: "No face detected in camera frame.",
          };
        }
        if (faces.length > 1) {
          return {
            status: "MULTIPLE_FACES",
            faceCount: faces.length,
            method: "face-detector",
            detail: `${faces.length} faces detected in camera frame.`,
          };
        }
        return {
          status: "OK",
          faceCount: 1,
          method: "face-detector",
          detail: "Single face verified.",
        };
      } catch {
        // Fall through to canvas liveness check if native detector fails on this frame.
      }
    }

    // Fallback: canvas frame brightness + variance check (detects covered/black cameras locally).
    if (!this.ctx) {
      return {
        status: "OK",
        faceCount: 1,
        method: "canvas-liveness",
        detail: "Webcam stream live.",
      };
    }

    this.ctx.drawImage(video, 0, 0, 64, 48);
    const frame = this.ctx.getImageData(0, 0, 64, 48).data;
    let sum = 0;
    let sumSq = 0;
    const pixels = frame.length / 4;
    for (let i = 0; i < frame.length; i += 4) {
      const r = frame[i] ?? 0;
      const g = frame[i + 1] ?? 0;
      const b = frame[i + 2] ?? 0;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      sum += luma;
      sumSq += luma * luma;
    }
    const mean = sum / pixels;
    const variance = sumSq / pixels - mean * mean;

    if (mean < 12 || variance < 25) {
      return {
        status: "NO_FACE",
        faceCount: 0,
        method: "canvas-liveness",
        detail: "Camera appears covered or too dark to verify presence.",
      };
    }

    return {
      status: "OK",
      faceCount: 1,
      method: "canvas-liveness",
      detail: "Live video frame verified (local check).",
    };
  }
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}
