"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { api, ApiError, API_URL } from "@/lib/api";
import { getToken } from "@/lib/auth";
import {
  captureCompressedJpeg,
} from "./captureHelpers";

export type DualCameraSurface = "interview" | "soft_skill" | "contest";

export interface UseVaultDualCameraOptions {
  enabled: boolean;
  /** Proctored surface type (defaults to `"interview"` for Vault & Mock AI Interviews). */
  surface?: DualCameraSurface;
  interviewSlug?: string;
  softSkillSlug?: string;
  contestSlug?: string;
  /** True once the candidate has passed the lobby and entered the live room / test / coding round. */
  interviewLive: boolean;
  /** True once the session is completed or locked. */
  interviewEnded: boolean;
  /** Laptop webcam MediaStream from proctoring. */
  frontCameraStream: MediaStream | null;
  /** Expected session duration in seconds (default 900s / 15m). */
  estimatedDurationSeconds?: number | null;
  /** Optional connected pair_token carried over from the previous Launchpad round so the phone stays paired seamlessly. */
  preferredPairToken?: string | null;
}

export interface UseVaultDualCameraResult {
  loading: boolean;
  error: string | null;
  pairToken: string | null;
  pairCode: string | null;
  qrUrl: string | null;
  qrImageDataUrl: string | null;
  phoneStatus: "pending" | "connected" | "disconnected";
  isPhoneLive: boolean;
  phoneLocked?: boolean;
  phoneLockReason?: string | null;
  cameraLabel: string | null;
  remoteStream: MediaStream | null;
  previewDataUrl: string | null;
  subscribeLiveFrames?: (cb: (bitmap: ImageBitmap) => void) => () => void;
  streamMode?: "p2p" | "realtime" | "connecting";
  scheduledFrontCount: number;
  scheduledBackCount: number;
  suspiciousCount: number;
  regeneratePair: () => Promise<void>;
  triggerSuspiciousCapture: (reason: string, meta?: Record<string, unknown>) => void;
  captureFinalScheduledIfNeeded: () => Promise<void>;
}

interface PairCreateResponse {
  pair_token: string;
  pair_code: string;
  status: "pending" | "connected" | "disconnected";
  is_live: boolean;
  qr_path: string;
  qr_url: string;
  stun_servers: string[];
  expires_at: string;
  scheduled_interval_seconds?: number;
  scheduled_photos_target: number;
  retention_days: number;
}

interface PairStatusResponse {
  pair_token: string;
  status: "pending" | "connected" | "disconnected" | "expired" | "completed";
  is_live: boolean;
  locked?: boolean;
  lock_reason?: string | null;
  camera_label: string | null;
  scheduled_count: number;
  suspicious_count: number;
  preview_data_url: string | null;
  webrtc_phone: { answer?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit[] } | null;
  pending_desktop_capture?: { trigger?: "suspicious"; reason?: string; requested_at?: number } | null;
}

/**
 * Manages Vault AI & Mock AI Interview dual-camera proctoring on the desktop:
 *  - Creates a QR pairing session for the candidate's back-side phone
 *  - Establishes optional WebRTC P2P preview (+ automatic JPEG heartbeat fallback)
 *  - Captures compressed front-webcam & back-phone photos every 30s throughout the session
 *  - Instantly captures front-webcam + triggers back-phone photo on any suspicious activity
 */
export function useVaultDualCamera({
  enabled,
  surface = "interview",
  interviewSlug,
  softSkillSlug,
  contestSlug,
  interviewLive,
  interviewEnded,
  frontCameraStream,
  estimatedDurationSeconds,
  preferredPairToken,
}: UseVaultDualCameraOptions): UseVaultDualCameraResult {
  const targetSlug =
    surface === "soft_skill"
      ? (softSkillSlug ?? "")
      : surface === "contest"
        ? (contestSlug ?? "")
        : (interviewSlug ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pairToken, setPairToken] = useState<string | null>(null);
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrImageDataUrl, setQrImageDataUrl] = useState<string | null>(null);
  const [phoneStatus, setPhoneStatus] = useState<"pending" | "connected" | "disconnected">("pending");
  const [isPhoneLive, setIsPhoneLive] = useState(false);
  const [phoneLocked, setPhoneLocked] = useState(false);
  const [phoneLockReason, setPhoneLockReason] = useState<string | null>(null);
  const [cameraLabel, setCameraLabel] = useState<string | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [livePreviewUrl, setLivePreviewUrl] = useState<string | null>(null);
  const [scheduledFrontCount, setScheduledFrontCount] = useState(0);
  const [scheduledBackCount, setScheduledBackCount] = useState(0);
  const [suspiciousCount, setSuspiciousCount] = useState(0);

  const stunServersRef = useRef<string[]>(["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"]);
  const targetPhotosRef = useRef<number>(240);
  const intervalSecondsRef = useRef<number>(30);
  const interviewLiveRef = useRef<boolean>(interviewLive);
  useEffect(() => {
    interviewLiveRef.current = interviewLive;
  }, [interviewLive]);
  const frontVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const rtcStartedForTokenRef = useRef<string | null>(null);
  const rtcRetriesRef = useRef<number>(0);
  const appliedAnswerSdpRef = useRef<string | null>(null);
  const appliedPhoneIceCountRef = useRef(0);
  const liveObjectUrlRef = useRef<string | null>(null);
  const liveSeqRef = useRef<string>("");
  const hasBinaryLiveRef = useRef(false);
  const liveFrameListenersRef = useRef<Set<(bitmap: ImageBitmap) => void>>(new Set());
  const scheduleStartedRef = useRef(false);
  const slotTimersRef = useRef<number[]>([]);
  const scheduledFrontRef = useRef(0);
  const scheduledSlotCounterRef = useRef(0);
  const lastSuspiciousAtRef = useRef<Record<string, number>>({});
  const pairTokenRef = useRef<string | null>(null);


  useEffect(() => {
    pairTokenRef.current = pairToken;
  }, [pairToken]);

  // Attach front webcam stream to a hidden <video> so we can grab compressed stills anytime.

  useEffect(() => {
    if (!enabled || !frontCameraStream) {
      if (frontVideoRef.current) {
        frontVideoRef.current.srcObject = null;
        frontVideoRef.current.remove();
        frontVideoRef.current = null;
      }
      return;
    }

    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.autoplay = true;
    v.style.position = "fixed";
    v.style.left = "-9999px";
    v.style.top = "-9999px";
    v.style.width = "16px";
    v.style.height = "16px";
    v.srcObject = frontCameraStream;
    document.body.appendChild(v);
    void v.play()?.catch?.(() => undefined);
    frontVideoRef.current = v;

    return () => {
      v.srcObject = null;
      v.remove();
      if (frontVideoRef.current === v) frontVideoRef.current = null;
    };
  }, [enabled, frontCameraStream]);

  const closeRtc = useCallback(() => {
    if (dcRef.current) {
      try {
        dcRef.current.close();
      } catch {
        /* ignore */
      }
      dcRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        /* ignore */
      }
      pcRef.current = null;
    }
    rtcStartedForTokenRef.current = null;
    appliedAnswerSdpRef.current = null;
    appliedPhoneIceCountRef.current = 0;
    setRemoteStream(null);
  }, []);

  const createOrFetchPair = useCallback(async () => {
    if (!enabled || !targetSlug) return;
    setLoading(true);
    setError(null);
    try {
      const slugPayload =
        surface === "soft_skill"
          ? { soft_skill_slug: targetSlug }
          : surface === "contest"
            ? { contest_slug: targetSlug }
            : { interview_slug: targetSlug };
      const res = await api.post<PairCreateResponse>("/vault-proctoring/pair-session", {
        surface,
        ...slugPayload,
        ...(preferredPairToken ? { preferred_pair_token: preferredPairToken } : {}),
      });

      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const baseOrigin = origin.replace(/\/+$/, "");
      const fullQrUrl = baseOrigin && res.qr_path ? `${baseOrigin}${res.qr_path}` : res.qr_url;

      stunServersRef.current = res.stun_servers?.length ? res.stun_servers : ["stun:stun.l.google.com:19302"];
      targetPhotosRef.current = res.scheduled_photos_target || 240;
      intervalSecondsRef.current = res.scheduled_interval_seconds || 30;

      setPairToken(res.pair_token);
      setPairCode(res.pair_code);
      setPhoneStatus(res.status ?? "pending");
      setIsPhoneLive(Boolean(res.is_live));
      setQrUrl(fullQrUrl);

      if (fullQrUrl) {
        try {
          const dataUrl = await QRCode.toDataURL(fullQrUrl, {
            width: 260,
            margin: 1,
            color: { dark: "#0f172a", light: "#ffffff" },
          });
          setQrImageDataUrl(dataUrl);
        } catch {
          setQrImageDataUrl(null);
        }
      } else {
        setQrImageDataUrl(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not initialize back-camera QR pairing.");
    } finally {
      setLoading(false);
    }
  }, [enabled, surface, targetSlug, preferredPairToken]);

  useEffect(() => {
    if (!enabled || !targetSlug) return;
    scheduleStartedRef.current = false;
    scheduledFrontRef.current = 0;
    scheduledSlotCounterRef.current = 0;
    void createOrFetchPair();
    return () => {
      closeRtc();
      slotTimersRef.current.forEach((id) => window.clearTimeout(id));
      slotTimersRef.current = [];
    };
  }, [enabled, targetSlug, createOrFetchPair, closeRtc]);

  // Initiate WebRTC offer from desktop once the phone connects (best-effort; previewDataUrl fallback always works).
  const startRtcOffer = useCallback(
    async (token: string) => {
      if (typeof RTCPeerConnection === "undefined" || rtcStartedForTokenRef.current === token) return;
      rtcStartedForTokenRef.current = token;
      try {
        const iceServers: RTCIceServer[] = stunServersRef.current.map((urls) => ({ urls }));
        const pc = new RTCPeerConnection({ iceServers });
        pcRef.current = pc;

        pc.addTransceiver("video", { direction: "recvonly" });
        const dc = pc.createDataChannel("proctor-cmd");
        dcRef.current = dc;

        const outboundIce: RTCIceCandidateInit[] = [];
        let iceFlushTimer: number | null = null;
        const flushIce = () => {
          if (outboundIce.length === 0) return;
          const batch = outboundIce.splice(0, 20);
          void api.post(`/vault-proctoring/pair-session/${encodeURIComponent(token)}/signal`, {
            ice_candidates: batch,
          }).catch(() => undefined);
        };

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            outboundIce.push(ev.candidate.toJSON());
            if (!iceFlushTimer) {
              iceFlushTimer = window.setTimeout(() => {
                iceFlushTimer = null;
                flushIce();
              }, 60);
            }
          }
        };

        pc.ontrack = (ev) => {
          const stream = ev.streams?.[0] ?? new MediaStream([ev.track]);
          setRemoteStream(stream);
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "failed") {
            setRemoteStream(null);
            if (rtcRetriesRef.current < 3 && rtcStartedForTokenRef.current === token) {
              rtcRetriesRef.current += 1;
              window.setTimeout(() => {
                if (rtcStartedForTokenRef.current === token) {
                  rtcStartedForTokenRef.current = null;
                }
              }, 2200);
            }
          } else if (pc.connectionState === "disconnected") {
            setRemoteStream(null);
          }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await api.post(`/vault-proctoring/pair-session/${encodeURIComponent(token)}/signal`, {
          offer: { type: offer.type, sdp: offer.sdp },
          preview_needed: !interviewLiveRef.current,
          interview_live: interviewLiveRef.current,
        });
      } catch {
        /* Fallback live-frame relay handles it transparently */
      }
    },
    []
  );

  // Explicitly notify backend & paired phone when candidate enters the actual live interview room (stops lobby relay & begins random 5-photo timer).
  useEffect(() => {
    if (!enabled || !pairToken) return;
    if (interviewLive) {
      if (liveObjectUrlRef.current) {
        const old = liveObjectUrlRef.current;
        liveObjectUrlRef.current = null;
        setLivePreviewUrl(null);
        URL.revokeObjectURL(old);
      }
      void api.post(`/vault-proctoring/pair-session/${encodeURIComponent(pairToken)}/signal`, {
        interview_live: true,
        preview_needed: false,
      }).catch(() => undefined);
    }
  }, [enabled, pairToken, interviewLive]);

  // Poll phone pairing & WebRTC signaling status (1s in Lobby for quick handshake, 7s in live exam).
  useEffect(() => {
    if (!enabled || !pairToken || interviewEnded) return;
    let cancelled = false;

    const poll = async () => {
      if (cancelled) return;
      try {
        const previewQuery = !interviewLive && !remoteStream && !hasBinaryLiveRef.current ? "1" : "0";
        const res = await api.get<PairStatusResponse>(
          `/vault-proctoring/pair-session/${encodeURIComponent(pairToken)}/status?preview=${previewQuery}`
        );
        if (cancelled) return;

        const mappedStatus =
          res.status === "connected" && res.is_live
            ? "connected"
            : res.status === "disconnected" || (res.status === "connected" && !res.is_live)
              ? "disconnected"
              : "pending";
        setPhoneStatus(mappedStatus);
        setIsPhoneLive(Boolean(res.is_live));
        if (res.locked) {
          setPhoneLocked(true);
          if (res.lock_reason) setPhoneLockReason(res.lock_reason);
        }
        setCameraLabel(res.camera_label);
        setScheduledBackCount(res.scheduled_count);
        if (res.preview_data_url) setPreviewDataUrl(res.preview_data_url);
        if (res.pending_desktop_capture?.trigger === "suspicious" && interviewLive && !interviewEnded) {
          const reason = res.pending_desktop_capture.reason ?? "back_camera_blocked";
          const now = Date.now();
          const last = lastSuspiciousAtRef.current[reason] ?? 0;
          if (now - last >= 5000) {
            lastSuspiciousAtRef.current[reason] = now;
            void uploadFrontPhoto("suspicious", { reason });
          }
        }

        if (res.is_live && rtcStartedForTokenRef.current !== pairToken) {
          void startRtcOffer(pairToken);
        }

        const pc = pcRef.current;
        if (pc && res.webrtc_phone) {
          if (res.webrtc_phone.answer?.sdp && appliedAnswerSdpRef.current !== res.webrtc_phone.answer.sdp) {
            appliedAnswerSdpRef.current = res.webrtc_phone.answer.sdp;
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(res.webrtc_phone.answer));
            } catch {
              /* ignore */
            }
          }
          if (Array.isArray(res.webrtc_phone.ice) && res.webrtc_phone.ice.length > appliedPhoneIceCountRef.current) {
            const fresh = res.webrtc_phone.ice.slice(appliedPhoneIceCountRef.current);
            appliedPhoneIceCountRef.current = res.webrtc_phone.ice.length;
            for (const cand of fresh) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch {
                /* ignore */
              }
            }
          }
        }
      } catch {
        /* ignore transient poll failures */
      }
    };

    void poll();
    const ms = interviewLive ? 3500 : remoteStream ? 2500 : 500;
    const interval = window.setInterval(() => void poll(), ms);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [enabled, pairToken, interviewLive, interviewEnded, remoteStream, startRtcOffer]);

  const subscribeLiveFrames = useCallback((cb: (bitmap: ImageBitmap) => void) => {
    liveFrameListenersRef.current.add(cb);
    return () => {
      liveFrameListenersRef.current.delete(cb);
    };
  }, []);

  // Ultra-smooth double-buffered binary live-frame feed (~16-20 FPS via createImageBitmap -> Canvas)
  // for Lobby placement ONLY when WebRTC P2P is connecting or NAT-blocked. Zero React state churn per frame.
  useEffect(() => {
    if (!enabled || !pairToken || interviewLive || interviewEnded || phoneStatus !== "connected" || remoteStream !== null) {
      return;
    }
    let cancelled = false;
    let timer: number | null = null;
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;

    const pullFrame = async () => {
      if (cancelled) return;
      let nextDelay = 35;
      try {
        const jwt = getToken?.() ?? null;
        const since = liveSeqRef.current ? `?since=${encodeURIComponent(liveSeqRef.current)}` : "";
        const res = await fetch(
          `${API_URL ?? ""}/vault-proctoring/pair-session/${encodeURIComponent(pairToken)}/live-frame${since}`,
          {
            method: "GET",
            signal: ac?.signal,
            headers: {
              Accept: "image/jpeg",
              ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
            },
          }
        );
        if (res.status === 200 && !cancelled) {
          const seq = res.headers.get("X-Frame-Seq") || String(Date.now());
          const blob = await res.blob();
          if (blob.size > 0 && !cancelled) {
            liveSeqRef.current = seq;
            hasBinaryLiveRef.current = true;
            nextDelay = 12;
            const listeners = liveFrameListenersRef.current;
            if (listeners.size > 0 && typeof createImageBitmap === "function") {
              const bitmap = await createImageBitmap(blob).catch(() => null);
              if (bitmap && !cancelled) {
                listeners.forEach((cb) => cb(bitmap));
                bitmap.close();
              } else if (bitmap) {
                bitmap.close();
              }
            } else if (typeof URL?.createObjectURL === "function") {
              const nextUrl = URL.createObjectURL(blob);
              const prevUrl = liveObjectUrlRef.current;
              liveObjectUrlRef.current = nextUrl;
              setLivePreviewUrl(nextUrl);
              if (prevUrl) {
                window.setTimeout(() => URL.revokeObjectURL(prevUrl), 450);
              }
            }
          }
        } else if (res.status === 204) {
          nextDelay = 30;
        }
      } catch {
        nextDelay = 90;
      } finally {
        if (!cancelled) {
          timer = window.setTimeout(() => void pullFrame(), nextDelay);
        }
      }
    };

    void pullFrame();
    return () => {
      cancelled = true;
      ac?.abort();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [enabled, pairToken, interviewLive, interviewEnded, phoneStatus, remoteStream]);

  const uploadFrontPhoto = useCallback(
    async (
      trigger: "scheduled" | "suspicious",
      opts: { reason?: string; slotIndex?: number; meta?: Record<string, unknown> } = {}
    ) => {
      if (!enabled || !targetSlug) return;
      const video = frontVideoRef.current;
      const still = video ? await captureCompressedJpeg(video, 480, 0.52) : null;
      if (!still) {
        if (trigger === "suspicious" && pairTokenRef.current) {
          void api
            .post(`/vault-proctoring/pair-session/${encodeURIComponent(pairTokenRef.current)}/signal`, {
              capture_trigger: "suspicious",
              capture_reason: opts.reason ?? "suspicious_activity",
            })
            .catch(() => undefined);
        }
        return;
      }

      const form = new FormData();
      form.append("image", still.blob, "front-webcam.jpg");
      form.append("surface", surface);
      if (surface === "soft_skill") form.append("soft_skill_slug", targetSlug);
      else if (surface === "contest") form.append("contest_slug", targetSlug);
      else form.append("interview_slug", targetSlug);
      form.append("capture_trigger", trigger);
      form.append("captured_at", String(Date.now()));
      if (pairTokenRef.current) form.append("pair_token", pairTokenRef.current);
      if (opts.reason) form.append("suspicious_reason", opts.reason);
      if (opts.slotIndex) form.append("slot_index", String(opts.slotIndex));
      form.append(
        "meta",
        JSON.stringify({
          width: still.width,
          height: still.height,
          ...(opts.meta ?? {}),
        })
      );

      try {
        const res = await api.postFormData<{ stored: boolean }>("/vault-proctoring/photos", form);
        if (res?.stored) {
          if (trigger === "scheduled") {
            scheduledFrontRef.current += 1;
            setScheduledFrontCount(scheduledFrontRef.current);
          } else {
            setSuspiciousCount((n) => n + 1);
          }
        }
      } catch {
        /* non-fatal */
      }
    },
    [enabled, surface, targetSlug]
  );

  // Capture front & back camera photos every 30 seconds throughout the live interview/assessment.
  useEffect(() => {
    if (!enabled || !interviewLive || interviewEnded || scheduleStartedRef.current) return;
    scheduleStartedRef.current = true;
    let cancelled = false;
    const intervalMs = Math.max(10_000, (intervalSecondsRef.current || 30) * 1000);

    const scheduleNext = () => {
      if (cancelled) return;
      const id = window.setTimeout(() => {
        if (cancelled) return;
        const slotIndex = Math.min(255, scheduledSlotCounterRef.current + 1);
        scheduledSlotCounterRef.current = slotIndex;

        void uploadFrontPhoto("scheduled", { slotIndex });
        try {
          if (dcRef.current?.readyState === "open") {
            dcRef.current.send(JSON.stringify({ cmd: "capture_now", trigger: "scheduled", slotIndex }));
          }
        } catch {
          /* Cache fallback from uploadFrontPhoto covers it */
        }

        scheduleNext();
      }, intervalMs);
      slotTimersRef.current.push(id);
    };

    scheduleNext();
    return () => {
      cancelled = true;
    };
  }, [enabled, interviewLive, interviewEnded, estimatedDurationSeconds, uploadFrontPhoto]);

  // Clear timers & WebRTC once interview finishes.

  useEffect(() => {
    if (!interviewEnded) return;
    slotTimersRef.current.forEach((id) => window.clearTimeout(id));
    slotTimersRef.current = [];
    closeRtc();
  }, [interviewEnded, closeRtc]);

  const triggerSuspiciousCapture = useCallback(
    (reason: string, meta?: Record<string, unknown>) => {
      if (!enabled || !interviewLive || interviewEnded) return;

      const now = Date.now();
      const last = lastSuspiciousAtRef.current[reason] ?? 0;
      if (now - last < 5000) return;
      lastSuspiciousAtRef.current[reason] = now;

      // 1. Instant front webcam capture (also queues backend Cache capture command for back phone)
      void uploadFrontPhoto("suspicious", { reason, meta });

      // 2. Also nudge back phone instantaneously over WebRTC DataChannel (<50ms) when open
      try {
        if (dcRef.current?.readyState === "open") {
          dcRef.current.send(JSON.stringify({ cmd: "capture_now", trigger: "suspicious", reason }));
        }
      } catch {
        /* Cache command from uploadFrontPhoto covers it */
      }
    },
    [enabled, interviewLive, interviewEnded, uploadFrontPhoto]
  );

  const captureFinalScheduledIfNeeded = useCallback(async () => {
    if (!enabled || scheduledFrontRef.current > 0) return;
    const slotIndex = Math.min(255, scheduledSlotCounterRef.current + 1);
    scheduledSlotCounterRef.current = slotIndex;
    await uploadFrontPhoto("scheduled", { slotIndex, meta: { closing: true } });
    try {
      if (dcRef.current?.readyState === "open") {
        dcRef.current.send(JSON.stringify({ cmd: "capture_now", trigger: "scheduled", slotIndex }));
      }
    } catch {
      /* Cache fallback covers it */
    }
  }, [enabled, uploadFrontPhoto]);

  return {
    loading,
    error,
    pairToken,
    pairCode,
    qrUrl,
    qrImageDataUrl,
    phoneStatus,
    isPhoneLive,
    phoneLocked,
    phoneLockReason,
    cameraLabel,
    remoteStream,
    previewDataUrl: livePreviewUrl ?? previewDataUrl,
    subscribeLiveFrames,
    streamMode: remoteStream ? "p2p" : livePreviewUrl || previewDataUrl ? "realtime" : "connecting",
    scheduledFrontCount,
    scheduledBackCount,
    suspiciousCount,
    regeneratePair: createOrFetchPair,
    triggerSuspiciousCapture,
    captureFinalScheduledIfNeeded,
  };
}
