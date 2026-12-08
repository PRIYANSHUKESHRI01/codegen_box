import { headPose, type Point } from "./attention";
import { extractFaceDescriptor } from "./faceIdentity";
import {
  scorePhoneCandidate,
  scoreProhibitedObjectCandidate,
  type ProhibitedObjectCandidate,
} from "./phoneDetector";

/**
 * In-browser face and phone detection with MediaPipe (WebAssembly, served from our own origin — see public/integrity).
 * Loaded lazily the first time an attempt needs it, never at page load, and always optional: if the runtime cannot be
 * fetched, the device is too slow, or WebGL/WASM is unavailable, the attempt carries on and the engine reports
 * `ai_unavailable` (the evidence stills still go to the reviewer, who can see the room for themselves).
 *
 * Nothing here is trusted by the server as proof — a modified browser can say "one face, looking at the screen" — which
 * is exactly why the rest of the system treats these findings as flags that attach a still, not as verdicts.
 */

export interface FrameAnalysis {
  faces: number;
  yaw: number | null;
  pitch: number | null;
  eyeYaw?: number | null;
  eyePitch?: number | null;
  /** Highest "cell phone" confidence, only when the (slower) object detector ran for this frame. */
  phone?: number;
  /** Highest prohibited background/secondary object (laptop, TV/monitor, book), only when object detector ran. */
  prohibitedObject?: ProhibitedObjectCandidate | null;
  /** 24-dimensional normalized facial landmark descriptor for live candidate verification. */
  faceDescriptor?: number[] | null;
}

export interface VisionEngine {
  analyse(video: HTMLVideoElement, withObjects: boolean): FrameAnalysis | null;
  close(): void;
}

const NOSE = 1;
const LEFT_CHEEK = 234;
const RIGHT_CHEEK = 454;
const FOREHEAD = 10;
const CHIN = 152;

/** Extracts normalized eye-iris offset (-0.5..+0.5) when 478-landmark iris points are available. */
function extractEyeGaze(landmarks: Point[]): { eyeYaw: number | null; eyePitch: number | null } {
  if (landmarks.length < 474) return { eyeYaw: null, eyePitch: null };

  const lOuter = landmarks[33];
  const lInner = landmarks[133];
  const lTop = landmarks[159];
  const lBot = landmarks[145];
  const lIris = landmarks[468];

  const rInner = landmarks[362];
  const rOuter = landmarks[263];
  const rTop = landmarks[386];
  const rBot = landmarks[374];
  const rIris = landmarks[473];

  if (!lOuter || !lInner || !lTop || !lBot || !lIris || !rInner || !rOuter || !rTop || !rBot || !rIris) {
    return { eyeYaw: null, eyePitch: null };
  }

  const lW = lInner.x - lOuter.x;
  const rW = rOuter.x - rInner.x;
  const lH = lBot.y - lTop.y;
  const rH = rBot.y - rTop.y;
  if (Math.abs(lW) < 1e-4 || Math.abs(rW) < 1e-4 || lH < 0.004 || rH < 0.004) {
    return { eyeYaw: null, eyePitch: null };
  }

  const lYaw = (lIris.x - lOuter.x) / lW - 0.5;
  const rYaw = (rIris.x - rInner.x) / rW - 0.5;
  const lPitch = (lIris.y - lTop.y) / lH - 0.5;
  const rPitch = (rIris.y - rTop.y) / rH - 0.5;

  return {
    eyeYaw: Math.max(-0.5, Math.min(0.5, (lYaw + rYaw) / 2)),
    eyePitch: Math.max(-0.5, Math.min(0.5, (lPitch + rPitch) / 2)),
  };
}

export type Delegate = "CPU" | "GPU";

export interface LoadVisionOptions {
  /** Skip the 7.25 MB ObjectDetector download when only checking face landmarks (e.g., Lobby photo check). */
  includeObjects?: boolean;
}

type VisionModule = typeof import("@mediapipe/tasks-vision");
type FilesetResolverInstance = Awaited<ReturnType<VisionModule["FilesetResolver"]["forVisionTasks"]>>;
type FaceLandmarkerInstance = Awaited<ReturnType<VisionModule["FaceLandmarker"]["createFromOptions"]>>;

let visionModPromise: Promise<VisionModule> | null = null;
const filesetCache = new Map<string, Promise<FilesetResolverInstance>>();
const faceModelCache = new Map<string, Promise<FaceLandmarkerInstance>>();
const instanceLastTs = new WeakMap<object, number>();

function nextMonotonicTs(instance: object): number {
  const prev = instanceLastTs.get(instance) ?? 0;
  const next = Math.max(prev + 1, Math.round(performance.now()));
  instanceLastTs.set(instance, next);
  return next;
}

function getFileset(base: string): Promise<FilesetResolverInstance> {
  let cached = filesetCache.get(base);
  if (!cached) {
    cached = (async () => {
      visionModPromise ??= import("@mediapipe/tasks-vision");
      const vision = await visionModPromise;
      return vision.FilesetResolver.forVisionTasks(`${base}/wasm`);
    })().catch((err) => {
      filesetCache.delete(base);
      throw err;
    });
    filesetCache.set(base, cached);
  }
  return cached;
}

function getSharedFaceLandmarker(base: string, delegate: Delegate): Promise<FaceLandmarkerInstance> {
  const key = `${base}|${delegate}`;
  let cached = faceModelCache.get(key);
  if (!cached) {
    cached = (async () => {
      const fileset = await getFileset(base);
      const vision = await (visionModPromise ??= import("@mediapipe/tasks-vision"));
      return vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}/models/face_landmarker.task`, delegate },
        runningMode: "VIDEO",
        numFaces: 4,
        minFaceDetectionConfidence: 0.4,
        minFacePresenceConfidence: 0.4,
        minTrackingConfidence: 0.4,
      });
    })().catch((err) => {
      faceModelCache.delete(key);
      throw err;
    });
    faceModelCache.set(key, cached);
  }
  return cached;
}

/** Loads the models on ONE delegate. Reuses cached WASM + FaceLandmarker singletons across Lobby -> Live room so photo capture & room start are fast. */
export async function loadVision(base = "/integrity", delegate: Delegate = "CPU", opts?: LoadVisionOptions): Promise<VisionEngine> {
  const includeObjects = opts?.includeObjects ?? true;
  const faces = await getSharedFaceLandmarker(base, delegate);

  let objects: Awaited<ReturnType<VisionModule["ObjectDetector"]["createFromOptions"]>> | null = null;
  if (includeObjects) {
    try {
      const fileset = await getFileset(base);
      const vision = await (visionModPromise ??= import("@mediapipe/tasks-vision"));
      objects = await vision.ObjectDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}/models/efficientdet_lite0.tflite`, delegate },
        runningMode: "VIDEO",
        scoreThreshold: 0.34,
        maxResults: 10,
      });
    } catch {
      objects = null; // faces still work without the phone detector
    }
  }

  return {
    analyse(video, withObjects) {
      if (video.readyState < 2 || video.videoWidth === 0) return null;

      const result = faces.detectForVideo(video, nextMonotonicTs(faces));
      const list = result.faceLandmarks ?? [];
      let yaw: number | null = null;
      let pitch: number | null = null;
      let eyeYaw: number | null = null;
      let eyePitch: number | null = null;
      let faceDescriptor: number[] | null = null;

      if (list.length >= 1) {
        const l = list[0];
        const pose = l[NOSE] && l[LEFT_CHEEK] && l[RIGHT_CHEEK] && l[FOREHEAD] && l[CHIN] ? headPose(l[NOSE], l[LEFT_CHEEK], l[RIGHT_CHEEK], l[FOREHEAD], l[CHIN]) : null;
        yaw = pose?.yaw ?? null;
        pitch = pose?.pitch ?? null;
        const gaze = extractEyeGaze(l);
        eyeYaw = gaze.eyeYaw;
        eyePitch = gaze.eyePitch;
        faceDescriptor = extractFaceDescriptor(l);
      }

      const out: FrameAnalysis = { faces: list.length, yaw, pitch, eyeYaw, eyePitch, faceDescriptor };

      if (withObjects && objects) {
        let best = 0;
        let bestObject: ProhibitedObjectCandidate | null = null;
        const fw = video.videoWidth;
        const fh = video.videoHeight;

        let faceBox: { originX: number; originY: number; width: number; height: number } | null = null;
        if (list.length >= 1) {
          const l = list[0];
          const lc = l[LEFT_CHEEK];
          const rc = l[RIGHT_CHEEK];
          const fhPt = l[FOREHEAD];
          const chPt = l[CHIN];
          if (lc && rc && fhPt && chPt) {
            const minX = Math.max(0, Math.min(lc.x, rc.x) * fw - fw * 0.04);
            const maxX = Math.min(fw, Math.max(lc.x, rc.x) * fw + fw * 0.04);
            const minY = Math.max(0, Math.min(fhPt.y, chPt.y) * fh - fh * 0.06);
            const maxY = Math.min(fh, Math.max(fhPt.y, chPt.y) * fh + fh * 0.05);
            faceBox = {
              originX: minX,
              originY: minY,
              width: Math.max(1, maxX - minX),
              height: Math.max(1, maxY - minY),
            };
          }
        }

        for (const d of objects.detectForVideo(video, nextMonotonicTs(objects)).detections) {
          for (const c of d.categories) {
            const candidate = scorePhoneCandidate(c.score, c.categoryName, d.boundingBox, fw, fh, faceBox);
            if (candidate > best) best = candidate;

            const objCandidate = scoreProhibitedObjectCandidate(c.score, c.categoryName, d.boundingBox, fw, fh);
            if (objCandidate && (!bestObject || objCandidate.score > bestObject.score)) {
              bestObject = objCandidate;
            }
          }
        }
        out.phone = best;
        out.prohibitedObject = bestObject;
      }

      return out;
    },
    close() {
      // Keep the shared FaceLandmarker cached so transitioning Lobby -> Live room stays instant; close only private ObjectDetector.
      objects?.close();
    },
  };
}
