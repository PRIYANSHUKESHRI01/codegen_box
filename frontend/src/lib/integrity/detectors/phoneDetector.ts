/**
 * Multi-frame smartphone presence detector & bounding-box plausibility filter.
 *
 * Raw object detection on laptop webcams fluctuates frame-to-frame when phones
 * are tilted, dimly lit, or partially obscured by hands. At the same time,
 * single-frame flickers (a dark mug, wallet, or hand gesture) can trip naive
 * single-threshold detectors. Combining geometric box plausibility with fast
 * multi-frame confirmation + brief hysteresis improves both recall and precision.
 */

export interface DetectionBox {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

const MIN_CELL_PHONE_RAW = 0.4;
const MIN_REMOTE_FALLBACK_RAW = 0.54;
const REMOTE_SCORE_FACTOR = 0.85;

// Single-frame instant detection only triggers on an unmistakable foreground phone (>= 0.68).
// Lower detections require multi-frame consensus so background shadows, mugs, or hands never false-alarm.
const HIGH_CONFIDENCE_SCORE = 0.68;
const STRONG_REPEAT_SCORE = 0.54;
const CONFIRM_SCORE = 0.42;
const SUSPECT_SCORE = 0.38;
const CONFIRM_WINDOW_MS = 4_500;
const CONFIRM_MIN_GAP_MS = 400;
const MULTI_FRAME_MIN_SPAN_MS = 700;
const HOLD_MS = 1_100;
const SKIPPED_TICK_HOLD_MS = 6_000;

function overlapFractionOfBox(inner: DetectionBox, outer: DetectionBox): number {
  const x1 = Math.max(inner.originX, outer.originX);
  const y1 = Math.max(inner.originY, outer.originY);
  const x2 = Math.min(inner.originX + inner.width, outer.originX + outer.width);
  const y2 = Math.min(inner.originY + inner.height, outer.originY + outer.height);
  const interW = Math.max(0, x2 - x1);
  const interH = Math.max(0, y2 - y1);
  const innerArea = Math.max(1, inner.width * inner.height);
  return (interW * interH) / innerArea;
}

export function isPlausiblePhoneBox(
  box: DetectionBox | null | undefined,
  frameWidth: number,
  frameHeight: number,
  category: string
): boolean {
  if (!box || frameWidth <= 0 || frameHeight <= 0) return true;

  const w = Math.max(0, box.width);
  const h = Math.max(0, box.height);
  if (w < 18 || h < 24) return false;

  const areaRatio = (w * h) / (frameWidth * frameHeight);
  const aspect = w / Math.max(1, h);

  if (category === "cell phone") {
    return areaRatio >= 0.008 && areaRatio <= 0.45 && aspect >= 0.22 && aspect <= 2.6;
  }

  if (category === "remote") {
    // COCO's EfficientDet often labels a dark vertical phone screen/back as "remote"; restrict to portrait smartphone proportions.
    return areaRatio >= 0.015 && areaRatio <= 0.28 && aspect >= 0.32 && aspect <= 0.72;
  }

  return false;
}

export function scorePhoneCandidate(
  score: number,
  category: string,
  box: DetectionBox | null | undefined,
  frameWidth: number,
  frameHeight: number,
  faceBox?: DetectionBox | null
): number {
  if (!isPlausiblePhoneBox(box, frameWidth, frameHeight, category)) return 0;

  // Suppress medium-confidence false positives overlapping inside the candidate's own face (glasses, beard, mic, shadows).
  if (box && faceBox && score < 0.66 && overlapFractionOfBox(box, faceBox) >= 0.65) {
    return 0;
  }

  if (category === "cell phone" && score >= MIN_CELL_PHONE_RAW) {
    return score;
  }
  if (category === "remote" && score >= MIN_REMOTE_FALLBACK_RAW) {
    return Math.min(1, score * REMOTE_SCORE_FACTOR);
  }
  return 0;
}

export class PhonePresenceTracker {
  private suspectSince: number | null = null;
  private lastSuspectAt = 0;
  private hitCount = 0;
  private lastConfirmedAt = 0;
  private confirmedUntil = 0;
  private lastScore = 0;

  feed(now: number, score: number | undefined): { active: boolean; score: number } {
    if (score === undefined) {
      const heldAcrossSkippedTicks = this.lastConfirmedAt > 0 && now - this.lastConfirmedAt <= SKIPPED_TICK_HOLD_MS;
      return { active: now <= this.confirmedUntil || heldAcrossSkippedTicks, score: this.lastScore };
    }

    if (score >= HIGH_CONFIDENCE_SCORE) {
      this.lastScore = score;
      this.suspectSince ??= now;
      this.lastSuspectAt = now;
      this.hitCount = Math.max(this.hitCount + 1, 2);
      this.lastConfirmedAt = now;
      this.confirmedUntil = now + HOLD_MS;
      return { active: true, score };
    }

    if (score >= CONFIRM_SCORE) {
      this.lastScore = score;
      if (this.suspectSince !== null && now - this.lastSuspectAt <= CONFIRM_WINDOW_MS) {
        if (now - this.lastSuspectAt >= CONFIRM_MIN_GAP_MS) {
          this.hitCount += 1;
          this.lastSuspectAt = now;
        }
        const span = now - this.suspectSince;
        const confirmedStrongPair = score >= STRONG_REPEAT_SCORE && this.hitCount >= 2 && span >= CONFIRM_MIN_GAP_MS;
        const confirmedMultiFrame = this.hitCount >= 3 && span >= MULTI_FRAME_MIN_SPAN_MS;
        if (confirmedStrongPair || confirmedMultiFrame) {
          this.lastConfirmedAt = now;
          this.confirmedUntil = now + HOLD_MS;
          return { active: true, score };
        }
      } else {
        this.suspectSince = now;
        this.lastSuspectAt = now;
        this.hitCount = 1;
      }
      return { active: now <= this.confirmedUntil, score };
    }

    if (score >= SUSPECT_SCORE) {
      if (this.suspectSince === null || now - this.lastSuspectAt > CONFIRM_WINDOW_MS) {
        this.suspectSince = now;
        this.hitCount = 1;
      } else if (now - this.lastSuspectAt >= CONFIRM_MIN_GAP_MS) {
        this.hitCount += 1;
      }
      this.lastSuspectAt = now;
      this.lastScore = score;
      return { active: now <= this.confirmedUntil, score };
    }

    if (now - this.lastSuspectAt > CONFIRM_WINDOW_MS) {
      this.suspectSince = null;
      this.hitCount = 0;
    }
    if (now > this.confirmedUntil) {
      this.lastConfirmedAt = 0;
      this.lastScore = 0;
    }

    return { active: now <= this.confirmedUntil, score: this.lastScore };
  }

  isSuspect(now: number): boolean {
    return (this.suspectSince !== null && now - this.lastSuspectAt <= CONFIRM_WINDOW_MS) || now <= this.confirmedUntil;
  }

  reset(): void {
    this.suspectSince = null;
    this.lastSuspectAt = 0;
    this.hitCount = 0;
    this.lastConfirmedAt = 0;
    this.confirmedUntil = 0;
    this.lastScore = 0;
  }
}

export type ProhibitedObjectCategory = "laptop" | "tv" | "book";

export interface ProhibitedObjectCandidate {
  category: ProhibitedObjectCategory;
  label: string;
  score: number;
}

const OBJECT_LABELS: Record<ProhibitedObjectCategory, string> = {
  laptop: "Second laptop / computer",
  tv: "External monitor / TV screen",
  book: "Book / written notes",
};

const OBJECT_MIN_RAW: Record<ProhibitedObjectCategory, number> = {
  laptop: 0.42,
  tv: 0.48,
  book: 0.48,
};

const OBJ_HIGH_CONFIDENCE = 0.68;
const OBJ_CONFIRM_SCORE = 0.45;
const OBJ_SUSPECT_SCORE = 0.42;

export function isPlausibleProhibitedObjectBox(
  box: DetectionBox | null | undefined,
  frameWidth: number,
  frameHeight: number,
  category: ProhibitedObjectCategory
): boolean {
  if (!box || frameWidth <= 0 || frameHeight <= 0) return true;

  const w = Math.max(0, box.width);
  const h = Math.max(0, box.height);
  if (w < 24 || h < 24) return false;

  const areaRatio = (w * h) / (frameWidth * frameHeight);
  const aspect = w / Math.max(1, h);

  if (category === "laptop") {
    return areaRatio >= 0.015 && areaRatio <= 0.7 && aspect >= 0.5 && aspect <= 3.0;
  }
  if (category === "tv") {
    return areaRatio >= 0.018 && areaRatio <= 0.65 && aspect >= 0.65 && aspect <= 2.6;
  }
  // book / notes
  return areaRatio >= 0.015 && areaRatio <= 0.55 && aspect >= 0.45 && aspect <= 2.4;
}

/**
 * Scores non-phone COCO detections in the candidate's foreground or background
 * (second laptop, external screen/TV, or open book/notes) while ignoring normal furniture.
 */
export function scoreProhibitedObjectCandidate(
  score: number,
  category: string,
  box: DetectionBox | null | undefined,
  frameWidth: number,
  frameHeight: number
): ProhibitedObjectCandidate | null {
  if (category !== "laptop" && category !== "tv" && category !== "book") {
    return null;
  }
  if (score < OBJECT_MIN_RAW[category]) return null;
  if (!isPlausibleProhibitedObjectBox(box, frameWidth, frameHeight, category)) return null;

  return {
    category,
    label: OBJECT_LABELS[category],
    score,
  };
}

/**
 * Multi-frame tracker for background/secondary prohibited objects (second laptop, TV/monitor, books/notes).
 * Requires either high confidence (>= 0.68) or repeated sightings within 4.5s to suppress background false alarms.
 */
export class ObjectPresenceTracker {
  private suspectSince: number | null = null;
  private lastSuspectAt = 0;
  private lastConfirmedAt = 0;
  private confirmedUntil = 0;
  private lastCandidate: ProhibitedObjectCandidate | null = null;

  feed(
    now: number,
    candidate: ProhibitedObjectCandidate | null | undefined
  ): { active: boolean; candidate: ProhibitedObjectCandidate | null } {
    if (candidate === undefined) {
      const heldAcrossSkippedTicks = this.lastConfirmedAt > 0 && now - this.lastConfirmedAt <= 6_000;
      return {
        active: now <= this.confirmedUntil || heldAcrossSkippedTicks,
        candidate: this.lastCandidate,
      };
    }

    const score = candidate?.score ?? 0;
    if (candidate && score >= OBJ_HIGH_CONFIDENCE) {
      this.lastCandidate = candidate;
      this.suspectSince ??= now;
      this.lastSuspectAt = now;
      this.lastConfirmedAt = now;
      this.confirmedUntil = now + HOLD_MS;
      return { active: true, candidate };
    }

    if (candidate && score >= OBJ_CONFIRM_SCORE) {
      this.lastCandidate = candidate;
      if (this.suspectSince !== null && now - this.lastSuspectAt <= CONFIRM_WINDOW_MS) {
        if (now - this.suspectSince >= CONFIRM_MIN_GAP_MS || now - this.lastSuspectAt >= CONFIRM_MIN_GAP_MS) {
          this.lastConfirmedAt = now;
          this.confirmedUntil = now + HOLD_MS;
          this.lastSuspectAt = now;
          return { active: true, candidate };
        }
      } else {
        this.suspectSince = now;
      }
      this.lastSuspectAt = now;
      return { active: now <= this.confirmedUntil, candidate: this.lastCandidate };
    }

    if (candidate && score >= OBJ_SUSPECT_SCORE) {
      this.suspectSince ??= now;
      this.lastSuspectAt = now;
      this.lastCandidate = candidate;
      return { active: now <= this.confirmedUntil, candidate: this.lastCandidate };
    }

    if (now - this.lastSuspectAt > CONFIRM_WINDOW_MS) {
      this.suspectSince = null;
    }
    if (now > this.confirmedUntil) {
      this.lastConfirmedAt = 0;
      this.lastCandidate = null;
    }

    return { active: now <= this.confirmedUntil, candidate: this.lastCandidate };
  }

  isSuspect(now: number): boolean {
    return (this.suspectSince !== null && now - this.lastSuspectAt <= CONFIRM_WINDOW_MS) || now <= this.confirmedUntil;
  }

  reset(): void {
    this.suspectSince = null;
    this.lastSuspectAt = 0;
    this.lastConfirmedAt = 0;
    this.confirmedUntil = 0;
    this.lastCandidate = null;
  }
}
