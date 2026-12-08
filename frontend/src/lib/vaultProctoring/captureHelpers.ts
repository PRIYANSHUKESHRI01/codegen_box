/**
 * Shared client-side helpers for Vault AI Dual-Camera Proctoring:
 *  - Stratified random schedule generator (5 random timestamps distributed across the interview duration)
 *  - Compact JPEG compression from a live <video> element (~12-28 KB per still)
 *  - Lens occlusion / darkness check
 */

export interface ScheduledSlot {
  slotIndex: number; // 1..5
  offsetMs: number;
}

/**
 * Generates `count` (default 5) stratified random capture offsets inside `[12s .. 92% of duration]`.
 * Guarantees photos are spread randomly across the whole interview rather than clumped together.
 */
export function buildStratifiedRandomSchedule(
  durationSeconds = 900,
  count = 5,
  random: () => number = Math.random
): ScheduledSlot[] {
  const safeDurationMs = Math.max(120_000, Math.min(2_400_000, durationSeconds * 1000));
  const startMs = 12_000;
  const endMs = Math.max(startMs + 60_000, Math.round(safeDurationMs * 0.92));
  const bucketMs = (endMs - startMs) / count;

  const slots: ScheduledSlot[] = [];
  for (let i = 0; i < count; i++) {
    const bucketStart = startMs + i * bucketMs;
    const margin = bucketMs * 0.12;
    const min = bucketStart + margin;
    const max = bucketStart + bucketMs - margin;
    const offsetMs = Math.round(min + random() * Math.max(1000, max - min));
    slots.push({ slotIndex: i + 1, offsetMs });
  }
  return slots;
}

let sharedJpegCanvas: HTMLCanvasElement | null = null;

function getReusableCanvas(width: number, height: number): HTMLCanvasElement {
  if (!sharedJpegCanvas) {
    sharedJpegCanvas = document.createElement("canvas");
  }
  if (sharedJpegCanvas.width !== width) sharedJpegCanvas.width = width;
  if (sharedJpegCanvas.height !== height) sharedJpegCanvas.height = height;
  return sharedJpegCanvas;
}

/**
 * Captures a single frame from a playing <video>, scales it so its longest edge is at most `maxSide`,
 * and encodes a compact JPEG Blob. Reuses a single canvas element to avoid GC churn during high-FPS previewing.
 */
export async function captureCompressedJpeg(
  video: HTMLVideoElement | null,
  maxSide: number,
  quality: number
): Promise<{ blob: Blob; width: number; height: number } | null> {
  if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
  const width = Math.max(2, Math.round(video.videoWidth * scale));
  const height = Math.max(2, Math.round(video.videoHeight * scale));

  const canvas = getReusableCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", quality)
  );
  if (!blob) return null;

  return { blob, width, height };
}

/**
 * Captures a tiny base64 JPEG data URL for transient lobby alignment preview when WebRTC P2P is unavailable.
 */
export function capturePreviewDataUrl(
  video: HTMLVideoElement | null,
  maxSide = 360,
  quality = 0.42
): string | null {
  if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
  const width = Math.max(2, Math.round(video.videoWidth * scale));
  const height = Math.max(2, Math.round(video.videoHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);
  try {
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return null;
  }
}

/**
 * Quick luma/variance check to detect if the phone camera lens is covered or placed face-down.
 */
export function isFrameOccluded(video: HTMLVideoElement | null): boolean {
  if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return false;
  }

  const w = 32;
  const h = 24;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return false;

  ctx.drawImage(video, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let sum = 0;
  let sumSq = 0;
  const n = w * h;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += luma;
    sumSq += luma * luma;
  }
  const mean = sum / n;
  const variance = Math.max(0, sumSq / n - mean * mean);

  // Completely dark (< 10 luma) or flat covered lens (very low variance < 12)
  return mean < 10 || (mean < 28 && variance < 12);
}
