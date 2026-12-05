/**
 * Turns a stream of per-frame camera observations into the few findings worth reporting. Pure logic (no browser APIs)
 * so it is fully unit-tested: the models are noisy frame to frame — a blink, a head turn to a keyboard, a shadow — and the
 * only way to make them usable is to require a finding to HOLD for a while before it counts, and to speak about each
 * episode once.
 *
 *   no_face         nobody in the frame for NO_FACE_MS
 *   multiple_faces  two or more faces for MULTI_MS
 *   face_away       head turned / lowered well away from where it started for AWAY_MS
 *   phone_detected  a phone seen in two detections a few seconds apart (one frame is often a false positive)
 *
 * "Away" is measured against the student's own posture, not a fixed angle: the first frames of the attempt set the
 * baseline, so someone who sits off-axis or reads from a laptop below the camera is not flagged for it.
 */

export interface Observation {
  /** ms timestamp of the frame. */
  t: number;
  faces: number;
  /** Normalised head-turn and head-tilt of the first face (see `headPose`), or null when no face / not measurable. */
  yaw: number | null;
  pitch: number | null;
  /** Optional normalised eye-iris offset (-0.5..+0.5) when 478-landmark iris tracking is available. */
  eyeYaw?: number | null;
  eyePitch?: number | null;
  /** Best "cell phone" score from the object detector for this frame, if it ran. */
  phone?: number;
  /** Best prohibited background/secondary object (laptop, external monitor/TV, book) for this frame, if it ran. */
  prohibitedObject?: { category: string; label: string; score: number } | null;
  /** Normalized cosine similarity (0.0 - 1.0) compared to verified photo baseline, or null if baseline not set / no face. */
  faceSimilarity?: number | null;
}

export type Finding =
  | { type: "no_face"; data: { seconds: number } }
  | { type: "multiple_faces"; data: { faces: number; seconds: number } }
  | { type: "face_away"; data: { seconds: number; yaw: number; pitch: number; screenDistance?: number } }
  | { type: "phone_detected"; data: { score: number } }
  | { type: "prohibited_object"; data: { object: string; label: string; score: number } }
  | { type: "face_mismatch"; data: { similarity: number; seconds: number } };

export const NO_FACE_MS = 8_000;
export const MULTI_MS = 4_000;
export const AWAY_MS = 6_000;
export const MISMATCH_MS = 3_000;
const REARM_MS = { no_face: 35_000, multiple_faces: 45_000, face_away: 35_000, phone_detected: 45_000, prohibited_object: 45_000, face_mismatch: 40_000 } as const;

/**
 * L^4 Superellipse (rounded-rectangle) screen-gaze boundary constants.
 * A monitor is rectangular, so looking at Top-Left, Top-Right, Bottom-Left, or Bottom-Right corners
 * stays inside D_4 <= SCREEN_BOUNDARY_LIMIT, while looking off any edge or diagonally past a corner exceeds it.
 */
export const SCREEN_U_MAX = 0.325;
export const SCREEN_V_DOWN_MAX = 0.39;
export const SCREEN_V_UP_MAX = 0.285;
export const SCREEN_BOUNDARY_LIMIT = 1.065;
export const SCREEN_RECOVER_LIMIT = 0.94;
export const SCREEN_SEVERE_LIMIT = 1.24;
const EYE_YAW_WEIGHT = 0.50;
const EYE_PITCH_WEIGHT = 0.35;

const PHONE_SCORE = 0.5;
const OBJECT_SCORE = 0.48;
const PHONE_CONFIRM_GAP_MS = 10_000;
const BASELINE_FRAMES = 8;

/** A face-mesh landmark in normalised image coordinates. */
export interface Point {
  x: number;
  y: number;
}

export interface ScreenGazeEvaluation {
  onScreen: boolean;
  recovered: boolean;
  severeOffScreen: boolean;
  screenDistance: number;
  yawDelta: number;
  signedPitchDelta: number;
  u: number;
  v: number;
}

/**
 * Computes whether a candidate's head pose (+ optional iris gaze) falls inside the rectangular monitor surface
 * (including Top-Left, Top-Right, Bottom-Left, Bottom-Right corners) using an L^4 superellipse distance metric:
 *   D_4(u, v) = (u^4 + v^4)^(1/4)
 */
export function evaluateScreenGaze(params: {
  yaw: number;
  pitch: number;
  baseYaw: number;
  basePitch: number;
  eyeYaw?: number | null;
  eyePitch?: number | null;
  baseEyeYaw?: number | null;
  baseEyePitch?: number | null;
}): ScreenGazeEvaluation {
  const rawYawDelta = params.yaw - params.baseYaw;
  const yawDelta = Math.abs(rawYawDelta);
  const signedPitchDelta = params.pitch - params.basePitch;

  const eyeYawDelta =
    params.eyeYaw !== undefined && params.eyeYaw !== null
      ? Math.abs(params.eyeYaw - (params.baseEyeYaw ?? 0))
      : 0;
  const rawEyePitchDelta =
    params.eyePitch !== undefined && params.eyePitch !== null
      ? params.eyePitch - (params.baseEyePitch ?? 0)
      : 0;

  // Add iris contribution only when aligned in direction (prevents counter-rotating eyes from masking extreme head turns
  // while detecting pure eye-darting off-screen).
  const sameYawDir = params.eyeYaw === undefined || params.eyeYaw === null || (rawYawDelta * (params.eyeYaw - (params.baseEyeYaw ?? 0))) >= 0;
  const effYaw = yawDelta + (sameYawDir ? EYE_YAW_WEIGHT * eyeYawDelta : 0);

  const u = effYaw / SCREEN_U_MAX;
  let v: number;
  if (signedPitchDelta >= 0) {
    const effDown = signedPitchDelta + Math.max(0, EYE_PITCH_WEIGHT * rawEyePitchDelta);
    v = effDown / SCREEN_V_DOWN_MAX;
  } else {
    const effUp = Math.abs(signedPitchDelta) + Math.max(0, EYE_PITCH_WEIGHT * -rawEyePitchDelta);
    v = effUp / SCREEN_V_UP_MAX;
  }

  const screenDistance = Math.pow(Math.pow(u, 4) + Math.pow(v, 4), 0.25);

  return {
    onScreen: screenDistance <= SCREEN_BOUNDARY_LIMIT,
    recovered: screenDistance <= SCREEN_RECOVER_LIMIT,
    severeOffScreen: screenDistance >= SCREEN_SEVERE_LIMIT,
    screenDistance: round(screenDistance),
    yawDelta: round(yawDelta),
    signedPitchDelta: round(signedPitchDelta),
    u: round(u),
    v: round(v),
  };
}

/**
 * Head turn (yaw) and tilt (pitch) from five face-mesh landmarks, with foreshortening stabilization
 * so turning toward wide screen corners does not hyperbolically inflate yaw.
 *   nose tip (1), left/right cheek (234 / 454), forehead (10), chin (152)
 */
export function headPose(nose: Point, leftCheek: Point, rightCheek: Point, forehead: Point, chin: Point): { yaw: number; pitch: number } | null {
  const width = Math.abs(rightCheek.x - leftCheek.x);
  const height = Math.abs(chin.y - forehead.y);
  if (width < 1e-4 || height < 1e-4) return null;

  const stableWidth = Math.max(width, height * 0.65);

  return {
    yaw: (nose.x - (leftCheek.x + rightCheek.x) / 2) / stableWidth,
    pitch: (nose.y - (forehead.y + chin.y) / 2) / height,
  };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);

  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

export class AttentionRules {
  private noFaceSince: number | null = null;
  private multiSince: number | null = null;
  private awaySince: number | null = null;
  private mismatchSince: number | null = null;
  private firstPhoneAt: number | null = null;
  private firstObjectAt: number | null = null;
  private baseline: { yaw: number; pitch: number; eyeYaw: number; eyePitch: number } | null = null;
  private samples: { yaw: number[]; pitch: number[]; eyeYaw: number[]; eyePitch: number[] } = { yaw: [], pitch: [], eyeYaw: [], eyePitch: [] };
  private lastFired: Partial<Record<Finding["type"], number>> = {};

  /** @returns the findings this frame completes (usually none) */
  feed(o: Observation): Finding[] {
    const out: Finding[] = [];

    // ── nobody there ──
    if (o.faces === 0) {
      this.noFaceSince ??= o.t;
      if (o.t - this.noFaceSince >= NO_FACE_MS && this.armed("no_face", o.t)) {
        out.push({ type: "no_face", data: { seconds: Math.round((o.t - this.noFaceSince) / 1000) } });
      }
    } else {
      this.noFaceSince = null;
    }

    // ── more than one ──
    if (o.faces >= 2) {
      this.multiSince ??= o.t;
      if (o.t - this.multiSince >= MULTI_MS && this.armed("multiple_faces", o.t)) {
        out.push({ type: "multiple_faces", data: { faces: o.faces, seconds: Math.round((o.t - this.multiSince) / 1000) } });
      }
    } else {
      this.multiSince = null;
    }

    // ── looking away from the rectangular monitor surface (all 4 corners permitted) ──
    if (o.faces === 1 && o.yaw !== null && o.pitch !== null) {
      if (this.baseline === null) {
        this.samples.yaw.push(o.yaw);
        this.samples.pitch.push(o.pitch);
        if (o.eyeYaw !== undefined && o.eyeYaw !== null) this.samples.eyeYaw.push(o.eyeYaw);
        if (o.eyePitch !== undefined && o.eyePitch !== null) this.samples.eyePitch.push(o.eyePitch);
        if (this.samples.yaw.length >= BASELINE_FRAMES) {
          this.baseline = {
            yaw: median(this.samples.yaw),
            pitch: median(this.samples.pitch),
            eyeYaw: median(this.samples.eyeYaw),
            eyePitch: median(this.samples.eyePitch),
          };
        }
      } else {
        const gaze = evaluateScreenGaze({
          yaw: o.yaw,
          pitch: o.pitch,
          baseYaw: this.baseline.yaw,
          basePitch: this.baseline.pitch,
          eyeYaw: o.eyeYaw,
          eyePitch: o.eyePitch,
          baseEyeYaw: this.baseline.eyeYaw,
          baseEyePitch: this.baseline.eyePitch,
        });
        if (!gaze.onScreen) {
          this.awaySince ??= o.t;
          if (o.t - this.awaySince >= AWAY_MS && this.armed("face_away", o.t)) {
            out.push({
              type: "face_away",
              data: {
                seconds: Math.round((o.t - this.awaySince) / 1000),
                yaw: gaze.yawDelta,
                pitch: round(Math.abs(gaze.signedPitchDelta)),
                screenDistance: gaze.screenDistance,
              },
            });
          }
        } else if (gaze.recovered) {
          this.awaySince = null;
        }
      }
    } else if (o.faces !== 1) {
      this.awaySince = null;
    }

    // ── face mismatch (different person from registered photo) ──
    if (o.faces === 1 && o.faceSimilarity !== undefined && o.faceSimilarity !== null) {
      if (o.faceSimilarity < 0.82) {
        this.mismatchSince ??= o.t;
        if (o.t - this.mismatchSince >= MISMATCH_MS && this.armed("face_mismatch", o.t)) {
          out.push({
            type: "face_mismatch",
            data: {
              similarity: round(o.faceSimilarity),
              seconds: Math.round((o.t - this.mismatchSince) / 1000),
            },
          });
        }
      } else {
        this.mismatchSince = null;
      }
    } else {
      this.mismatchSince = null;
    }

    // ── a phone, seen twice ──
    if (o.phone !== undefined) {
      // A sighting nobody confirmed within the window was a false alarm; forget it.
      if (this.firstPhoneAt !== null && o.t - this.firstPhoneAt > PHONE_CONFIRM_GAP_MS) this.firstPhoneAt = null;

      if (o.phone >= PHONE_SCORE) {
        if (this.firstPhoneAt === null) {
          this.firstPhoneAt = o.t;
        } else if (o.t - this.firstPhoneAt >= 1000 && this.armed("phone_detected", o.t)) {
          out.push({ type: "phone_detected", data: { score: round(o.phone) } });
          this.firstPhoneAt = null;
        }
      }
    }

    // ── a prohibited background/secondary object (laptop, monitor/TV, book), seen twice ──
    if (o.prohibitedObject !== undefined) {
      if (this.firstObjectAt !== null && o.t - this.firstObjectAt > PHONE_CONFIRM_GAP_MS) this.firstObjectAt = null;

      if (o.prohibitedObject && o.prohibitedObject.score >= OBJECT_SCORE) {
        if (this.firstObjectAt === null) {
          this.firstObjectAt = o.t;
        } else if (o.t - this.firstObjectAt >= 1000 && this.armed("prohibited_object", o.t)) {
          out.push({
            type: "prohibited_object",
            data: {
              object: o.prohibitedObject.category,
              label: o.prohibitedObject.label,
              score: round(o.prohibitedObject.score),
            },
          });
          this.firstObjectAt = null;
        }
      }
    }

    return out;
  }

  /** An episode is reported once, then not again until it has been quiet for the re-arm window. */
  private armed(type: Finding["type"], t: number): boolean {
    const last = this.lastFired[type];
    if (last !== undefined && t - last < REARM_MS[type]) return false;
    this.lastFired[type] = t;

    return true;
  }
}

const round = (n: number) => Math.round(n * 100) / 100;
