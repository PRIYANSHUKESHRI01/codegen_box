"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Power,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  SwitchCamera,
  Wifi,
} from "lucide-react";
import { Wordmark } from "@/components/brand/Logo";
import { VaultPlacementGuide } from "@/components/proctoring/VaultPlacementGuide";
import { API_URL } from "@/lib/api";
import {
  captureCompressedJpeg,
  capturePreviewDataUrl,
  isFrameOccluded,
} from "@/lib/vaultProctoring/captureHelpers";

interface ResolvedPair {
  valid: boolean;
  surface?: "interview" | "soft_skill" | "contest";
  pair_token: string;
  pair_code: string;
  status: string;
  candidate_first_name: string;
  interview_title: string;
  duration_seconds: number;
  scheduled_interval_seconds?: number;
  scheduled_photos_target: number;
  retention_days: number;
  stun_servers: string[];
  expires_at: string;
}

interface HeartbeatResponse {
  ok: boolean;
  interview_active: boolean;
  interview_ended: boolean;
  pending_capture: { trigger?: "scheduled" | "suspicious"; reason?: string; slot_index?: number; requested_at?: number } | null;
  preview_requested: boolean;
  webrtc_desktop: { offer?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit[] } | null;
  scheduled_count: number;
  suspicious_count: number;
}

type CamPhase = "resolving" | "code_entry" | "ready" | "connecting" | "connected" | "ended" | "error";

export default function ProctorCamPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-200">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
        </div>
      }
    >
      <ProctorCamContent />
    </Suspense>
  );
}

function ProctorCamContent() {
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get("t") ?? "";
  const codeParam = searchParams.get("code") ?? "";
  const apiBase = API_URL;

  const [phase, setPhase] = useState<CamPhase>(tokenParam || codeParam ? "resolving" : "code_entry");
  const [manualCode, setManualCode] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pair, setPair] = useState<ResolvedPair | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [interviewActive, setInterviewActive] = useState(false);
  const [scheduledUploaded, setScheduledUploaded] = useState(0);
  const [suspiciousUploaded, setSuspiciousUploaded] = useState(0);
  const [occludedWarning, setOccludedWarning] = useState(false);
  const [rtcState, setRtcState] = useState<"idle" | "connecting" | "p2p" | "relay">("idle");
  const [showExamples, setShowExamples] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const appliedOfferSdpRef = useRef<string | null>(null);
  const appliedDesktopIceCountRef = useRef(0);
  const pendingPhoneIceRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingAnswerRef = useRef<RTCSessionDescriptionInit | null>(null);
  const rtcFlushTimerRef = useRef<number | null>(null);
  const scheduleStartedRef = useRef(false);
  const slotTimersRef = useRef<number[]>([]);
  const lastCaptureAtRef = useRef<number>(0);
  const lastScheduledAtRef = useRef<number>(0);
  const uploadedScheduledSlotsRef = useRef<Set<number>>(new Set());
  const scheduledSlotCounterRef = useRef<number>(0);
  const pairTokenRef = useRef<string>("");
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const previewRequestedRef = useRef<boolean>(true);
  const interviewActiveRef = useRef<boolean>(false);
  const isFlippingRef = useRef<boolean>(false);

  useEffect(() => {
    interviewActiveRef.current = interviewActive;
  }, [interviewActive]);

  const stopMediaAndRtc = useCallback(() => {
    if (rtcFlushTimerRef.current !== null) {
      window.clearTimeout(rtcFlushTimerRef.current);
      rtcFlushTimerRef.current = null;
    }
    slotTimersRef.current.forEach((id) => window.clearTimeout(id));
    slotTimersRef.current = [];
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        /* ignore */
      }
      pcRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => undefined);
      wakeLockRef.current = null;
    }
  }, []);

  const flushRtcSignalsSoon = useCallback(() => {
    const token = pairTokenRef.current;
    if (!token) return;
    if (rtcFlushTimerRef.current !== null) return;
    rtcFlushTimerRef.current = window.setTimeout(async () => {
      rtcFlushTimerRef.current = null;
      const body: Record<string, unknown> = {};
      if (pendingAnswerRef.current) {
        body.webrtc_answer = pendingAnswerRef.current;
        pendingAnswerRef.current = null;
      }
      if (pendingPhoneIceRef.current.length > 0) {
        body.ice_candidates = pendingPhoneIceRef.current.splice(0, 30);
      }
      if (Object.keys(body).length === 0) return;
      try {
        await fetch(`${apiBase}/proctor-cam/${encodeURIComponent(token)}/heartbeat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body),
        });
      } catch {
        /* next periodic heartbeat retries */
      }
    }, 100);
  }, [apiBase]);

  const resolvePairing = useCallback(
    async (opts: { token?: string; code?: string }) => {
      setPhase("resolving");
      setErrorMsg(null);
      try {
        const qs = opts.token
          ? `t=${encodeURIComponent(opts.token)}`
          : `code=${encodeURIComponent((opts.code ?? "").replace(/\D+/g, ""))}`;
        const res = await fetch(`${apiBase}/proctor-cam/resolve?${qs}`, {
          headers: { Accept: "application/json" },
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setErrorMsg(data?.message ?? "Invalid or expired QR pairing link.");
          setPhase(res.status === 410 ? "ended" : "error");
          return;
        }
        pairTokenRef.current = data.pair_token;
        setPair(data as ResolvedPair);
        setPhase("ready");
      } catch {
        setErrorMsg("Could not reach AptRun server. Check your internet connection and try again.");
        setPhase("error");
      }
    },
    [apiBase]
  );

  useEffect(() => {
    if (tokenParam) {
      void resolvePairing({ token: tokenParam });
    } else if (codeParam) {
      void resolvePairing({ code: codeParam });
    }
    return () => {
      stopMediaAndRtc();
    };
  }, [tokenParam, codeParam, resolvePairing, stopMediaAndRtc]);

  const uploadPhoto = useCallback(
    async (trigger: "scheduled" | "suspicious", opts: { reason?: string; slotIndex?: number } = {}) => {
      const token = pairTokenRef.current;
      const video = videoRef.current;
      if (!token || !video) return;

      const now = Date.now();
      if (trigger === "suspicious" && now - lastCaptureAtRef.current < 2500) return;
      if (trigger === "scheduled") {
        if (opts.slotIndex && uploadedScheduledSlotsRef.current.has(opts.slotIndex)) return;
        if (opts.slotIndex) uploadedScheduledSlotsRef.current.add(opts.slotIndex);
        lastScheduledAtRef.current = now;
      }
      lastCaptureAtRef.current = now;

      const still = await captureCompressedJpeg(video, 640, 0.55);
      if (!still) return;

      const form = new FormData();
      form.append("image", still.blob, "back-phone.jpg");
      form.append("capture_trigger", trigger);
      form.append("captured_at", String(now));
      if (opts.reason) form.append("suspicious_reason", opts.reason);
      if (opts.slotIndex) form.append("slot_index", String(Math.min(255, opts.slotIndex)));
      form.append(
        "meta",
        JSON.stringify({
          width: still.width,
          height: still.height,
          facing: facingMode,
          rtc: rtcState,
        })
      );

      try {
        const res = await fetch(`${apiBase}/proctor-cam/${encodeURIComponent(token)}/photo`, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: form,
        });
        if (res.ok) {
          const body = await res.json().catch(() => null);
          if (body?.stored) {
            if (trigger === "scheduled") setScheduledUploaded((n) => n + 1);
            else setSuspiciousUploaded((n) => n + 1);
          }
        }
      } catch {
        /* retry next tick */
      }
    },
    [apiBase, facingMode, rtcState]
  );

  // Backup 30s periodic capture in case desktop WebRTC/heartbeat signaling is delayed;
  // deduplicated by slotIndex & lastScheduledAtRef so synced desktop commands take precedence.
  useEffect(() => {
    if (!interviewActive || !pair || scheduleStartedRef.current || phase !== "connected") return;
    scheduleStartedRef.current = true;
    let cancelled = false;
    const intervalMs = Math.max(10_000, (pair.scheduled_interval_seconds || 30) * 1000);

    const scheduleBackup = (delayMs: number) => {
      if (cancelled) return;
      const id = window.setTimeout(() => {
        if (cancelled) return;
        if (Date.now() - lastScheduledAtRef.current >= intervalMs - 3000) {
          const nextSlot = Math.min(255, Math.max(scheduledSlotCounterRef.current + 1, uploadedScheduledSlotsRef.current.size + 1));
          scheduledSlotCounterRef.current = nextSlot;
          void uploadPhoto("scheduled", { slotIndex: nextSlot });
        }
        scheduleBackup(intervalMs);
      }, delayMs);
      slotTimersRef.current.push(id);
    };

    scheduleBackup(intervalMs + 5000);
    return () => {
      cancelled = true;
    };
  }, [interviewActive, pair, phase, uploadPhoto]);

  const handleOfferFromDesktop = useCallback(
    async (desktopSignal: { offer?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit[] }) => {
      if (!pair || !streamRef.current || !desktopSignal.offer?.sdp) return;

      if (appliedOfferSdpRef.current !== desktopSignal.offer.sdp) {
        appliedOfferSdpRef.current = desktopSignal.offer.sdp;
        appliedDesktopIceCountRef.current = 0;
        if (pcRef.current) {
          try {
            pcRef.current.close();
          } catch {
            /* ignore */
          }
        }

        try {
          setRtcState("connecting");
          const iceServers: RTCIceServer[] = (pair.stun_servers?.length ? pair.stun_servers : ["stun:stun.l.google.com:19302"]).map(
            (urls) => ({ urls })
          );
          const pc = new RTCPeerConnection({ iceServers });
          pcRef.current = pc;

          streamRef.current.getVideoTracks().forEach((track) => {
            const sender = pc.addTrack(track, streamRef.current!);
            try {
              const params = sender.getParameters();
              params.degradationPreference = "maintain-framerate";
              if (!params.encodings || params.encodings.length === 0) {
                params.encodings = [{}];
              }
              params.encodings[0].maxBitrate = 450_000;
              params.encodings[0].maxFramerate = 24;
              void sender.setParameters(params).catch(() => undefined);
            } catch {
              /* optional */
            }
          });

          pc.ondatachannel = (ev) => {
            const ch = ev.channel;
            ch.onmessage = (msg) => {
              try {
                const payload = JSON.parse(String(msg.data));
                if (payload?.cmd === "capture_now") {
                  void uploadPhoto(payload.trigger === "scheduled" ? "scheduled" : "suspicious", {
                    reason: payload.reason,
                    slotIndex: payload.slotIndex,
                  });
                }
              } catch {
                /* ignore */
              }
            };
          };

          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              pendingPhoneIceRef.current.push(ev.candidate.toJSON());
              flushRtcSignalsSoon();
            }
          };

          pc.onconnectionstatechange = () => {
            if (pc.connectionState === "connected") {
              setRtcState("p2p");
            } else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
              setRtcState("relay");
            }
          };

          await pc.setRemoteDescription(new RTCSessionDescription(desktopSignal.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          pendingAnswerRef.current = { type: answer.type, sdp: answer.sdp };
          flushRtcSignalsSoon();
        } catch {
          setRtcState("relay");
        }
      }

      const pc = pcRef.current;
      if (pc && Array.isArray(desktopSignal.ice) && desktopSignal.ice.length > appliedDesktopIceCountRef.current) {
        const fresh = desktopSignal.ice.slice(appliedDesktopIceCountRef.current);
        appliedDesktopIceCountRef.current = desktopSignal.ice.length;
        for (const cand of fresh) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {
            /* ignore */
          }
        }
      }
    },
    [pair, uploadPhoto]
  );

  const startCameraAndConnect = useCallback(
    async (mode: "environment" | "user" = facingMode) => {
      if (!pair) return;
      setErrorMsg(null);
      setPhase("connecting");

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera access is not supported on this browser. Please open this link in Chrome or Safari over HTTPS.");
        }

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 640, max: 960 },
            height: { ideal: 480, max: 720 },
            frameRate: { ideal: 24, max: 30 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }

        // Smoothly hot-swap track on active WebRTC connection when flipping camera without tearing down P2P.
        const newVideoTrack = stream.getVideoTracks()[0];
        if (newVideoTrack && pcRef.current) {
          const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "video");
          if (sender) {
            void sender.replaceTrack(newVideoTrack).catch(() => undefined);
          }
        }

        try {
          const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
          if (nav.wakeLock?.request) {
            wakeLockRef.current = await nav.wakeLock.request("screen");
          }
        } catch {
          /* optional */
        }

        const track = stream.getVideoTracks()[0];
        if (track) {
          track.addEventListener("ended", () => {
            if (isFlippingRef.current) return;
            const token = pairTokenRef.current;
            if (token && interviewActiveRef.current) {
              try {
                navigator.sendBeacon?.(`${apiBase}/proctor-cam/${encodeURIComponent(token)}/disconnect`);
              } catch {
                /* ignore */
              }
            }
          });
        }
        const settings = track?.getSettings();
        const res = await fetch(`${apiBase}/proctor-cam/${encodeURIComponent(pair.pair_token)}/connect`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            camera_label: track?.label || `Phone ${mode} camera`,
            device_meta: {
              facing_mode: mode,
              width: settings?.width ?? null,
              height: settings?.height ?? null,
              ua: navigator.userAgent.slice(0, 140),
            },
          }),
        });

        if (!res.ok) {
          const d = await res.json().catch(() => null);
          throw new Error(d?.message ?? "Failed to connect phone camera to AptRun.");
        }

        setPhase("connected");
        setRtcState("relay");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not access camera. Please allow camera permission and try again.";
        setErrorMsg(msg);
        setPhase("ready");
      }
    },
    [apiBase, facingMode, pair]
  );

  useEffect(() => {
    if (phase !== "connected" || !pair) return;
    let cancelled = false;
    let occludedStreak = 0;
    let beatCount = 0;

    const sendBeat = async () => {
      if (cancelled) return;
      beatCount += 1;

      const video = videoRef.current;
      const occluded = isFrameOccluded(video);
      if (occluded) {
        occludedStreak += 1;
        setOccludedWarning(true);
        if (occludedStreak === 2 && interviewActiveRef.current) {
          void uploadPhoto("suspicious", { reason: "back_camera_blocked" });
        }
      } else {
        occludedStreak = 0;
        setOccludedWarning(false);
      }

      // Binary `/live-frame` handles smooth Lobby streaming; only embed base64 snapshot on the initial beat or as sparse backup.
      const sendPreview = beatCount === 1 || (!interviewActiveRef.current && previewRequestedRef.current && rtcState !== "p2p" && beatCount % 6 === 0);
      const previewUrl = sendPreview ? capturePreviewDataUrl(video, 320, 0.42) : null;

      const body: Record<string, unknown> = {
        camera_label: streamRef.current?.getVideoTracks()[0]?.label || undefined,
      };
      if (previewUrl) body.preview_data_url = previewUrl;
      if (pendingAnswerRef.current) {
        body.webrtc_answer = pendingAnswerRef.current;
        pendingAnswerRef.current = null;
      }
      if (pendingPhoneIceRef.current.length > 0) {
        body.ice_candidates = pendingPhoneIceRef.current.splice(0, 20);
      }

      try {
        const res = await fetch(`${apiBase}/proctor-cam/${encodeURIComponent(pair.pair_token)}/heartbeat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body),
        });

        if (res.status === 410) {
          stopMediaAndRtc();
          setPhase("ended");
          return;
        }
        if (!res.ok) return;

        const data = (await res.json()) as HeartbeatResponse;
        if (cancelled) return;

        previewRequestedRef.current = Boolean(data.preview_requested);
        if (data.interview_ended) {
          stopMediaAndRtc();
          setPhase("ended");
          return;
        }
        if (data.interview_active && !interviewActiveRef.current) {
          setInterviewActive(true);
        }
        if (data.pending_capture) {
          const trigger = data.pending_capture.trigger === "scheduled" ? "scheduled" : "suspicious";
          void uploadPhoto(trigger, {
            reason: trigger === "suspicious" ? (data.pending_capture.reason ?? "suspicious_activity") : undefined,
            slotIndex: data.pending_capture.slot_index,
          });
        }
        if (data.webrtc_desktop?.offer) {
          void handleOfferFromDesktop(data.webrtc_desktop);
        }
      } catch {
        /* transient */
      }
    };

    void sendBeat();
    // Fast 600ms signaling beat while WebRTC handshakes in Lobby; relaxes to 3.5s once live interview starts.
    const interval = window.setInterval(() => void sendBeat(), interviewActive ? 3500 : 600);

    const onUnload = () => {
      try {
        navigator.sendBeacon?.(`${apiBase}/proctor-cam/${encodeURIComponent(pair.pair_token)}/disconnect`);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("pagehide", onUnload);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("pagehide", onUnload);
    };
  }, [apiBase, phase, pair, interviewActive, rtcState, handleOfferFromDesktop, stopMediaAndRtc, uploadPhoto]);

  // High-FPS (~16-18 FPS) real-time Lobby placement stream when direct P2P WebRTC isn't active yet.
  // Automatically paces to network speed without artificial sleep and stops immediately once P2P connects or interview goes live.
  useEffect(() => {
    if (phase !== "connected" || !pair || interviewActive || rtcState === "p2p") return;
    let cancelled = false;
    let timer: number | null = null;
    const TARGET_INTERVAL_MS = 55;

    const pushFrame = async () => {
      if (cancelled || interviewActiveRef.current) return;
      const t0 = performance.now();
      const video = videoRef.current;
      try {
        const still = await captureCompressedJpeg(video, 280, 0.46);
        if (still && !cancelled) {
          const form = new FormData();
          form.append("frame", still.blob, "live.jpg");
          const res = await fetch(`${apiBase}/proctor-cam/${encodeURIComponent(pair.pair_token)}/live-frame`, {
            method: "POST",
            headers: { Accept: "application/json" },
            body: form,
          });
          if (res.ok) {
            const json = (await res.json().catch(() => null)) as { preview_stop?: boolean } | null;
            if (json?.preview_stop) {
              setInterviewActive(true);
              return;
            }
          }
        }
      } catch {
        /* self-paced next frame */
      } finally {
        if (!cancelled && !interviewActiveRef.current) {
          const elapsed = performance.now() - t0;
          const waitMs = Math.max(8, Math.round(TARGET_INTERVAL_MS - elapsed));
          timer = window.setTimeout(() => void pushFrame(), waitMs);
        }
      }
    };

    void pushFrame();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [apiBase, phase, pair, interviewActive, rtcState]);

  const handleFlipCamera = () => {
    const next = facingMode === "environment" ? "user" : "environment";
    isFlippingRef.current = true;
    setFacingMode(next);
    if (phase === "connected") {
      void startCameraAndConnect(next).finally(() => {
        isFlippingRef.current = false;
      });
    } else {
      isFlippingRef.current = false;
    }
  };

  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [completing, setCompleting] = useState(false);

  const handleCompleteCamera = async () => {
    if (!pair || completing) return;
    if (interviewActive && !confirmDisconnect) {
      setConfirmDisconnect(true);
      return;
    }
    setCompleting(true);
    try {
      await fetch(`${apiBase}/proctor-cam/${encodeURIComponent(pair.pair_token)}/disconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
      }).catch(() => undefined);
    } finally {
      stopMediaAndRtc();
      setConfirmDisconnect(false);
      setCompleting(false);
      setPhase("ended");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.18),_transparent_60%)] text-slate-100">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-slate-950/80 px-4 py-3 backdrop-blur-md">
        <Wordmark withCap className="text-lg text-white" />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-[11px] font-bold text-indigo-200 shadow-sm">
          <ShieldCheck className="h-3.5 w-3.5 text-indigo-300" />
          {pair?.surface === "soft_skill"
            ? "Assessment Back Camera"
            : pair?.surface === "contest"
              ? "Coding Round Back Camera"
              : "Vault Back Camera"}
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-4 px-4 py-5">
        {phase === "resolving" && (
          <div className="flex flex-col items-center gap-3.5 rounded-3xl border border-white/10 bg-slate-900/75 p-9 text-center shadow-2xl backdrop-blur-md">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-white">Verifying secure pairing link…</p>
              <p className="text-xs text-slate-400">Connecting your device to your AptRun session</p>
            </div>
          </div>
        )}

        {phase === "code_entry" && (
          <div className="space-y-5 rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/25 to-violet-500/25 border border-indigo-400/30 text-indigo-300">
                <Smartphone className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-white">Connect Back Camera</h1>
                <p className="text-xs text-slate-400">Enter the 6-digit pairing code shown on your laptop.</p>
              </div>
            </div>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={6}
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.replace(/\D+/g, "").slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-2xl border border-white/15 bg-slate-950/90 px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.4em] text-white outline-none transition-colors focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/25"
            />
            <button
              type="button"
              disabled={manualCode.length !== 6}
              onClick={() => void resolvePairing({ code: manualCode })}
              className="w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-indigo-600/30 transition active:scale-[0.99] disabled:opacity-40"
            >
              Verify &amp; Pair Phone
            </button>
          </div>
        )}

        {phase === "error" && (
          <div className="space-y-4 rounded-3xl border border-rose-500/30 bg-rose-950/25 p-7 text-center shadow-2xl backdrop-blur-md">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h1 className="text-base font-extrabold text-white">Pairing Unavailable</h1>
            <p className="text-xs leading-relaxed text-slate-300">{errorMsg}</p>
            <button
              type="button"
              onClick={() => setPhase("code_entry")}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-5 py-3 text-xs font-bold text-slate-100 transition hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Enter Code Manually
            </button>
          </div>
        )}

        {(phase === "ready" || phase === "connecting" || phase === "connected") && pair && (
          <>
            <div className="space-y-3 rounded-3xl border border-white/10 bg-slate-900/80 p-4.5 shadow-xl backdrop-blur-md">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                    <Sparkles className="h-3 w-3" /> {pair.candidate_first_name} ·{" "}
                    {pair.surface === "soft_skill"
                      ? "Dual-Camera Assessment Proctoring"
                      : pair.surface === "contest"
                        ? "Dual-Camera Coding Proctoring"
                        : "Vault AI Proctoring"}
                  </p>
                  <h1 className="mt-1 text-sm font-extrabold text-white line-clamp-2">{pair.interview_title}</h1>
                </div>
                {phase === "connected" ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300 shadow-sm">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200">
                    Ready to Link
                  </span>
                )}
              </div>

              <div className="rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-950/60 to-slate-900/60 p-3.5 text-xs leading-relaxed text-slate-200">
                <strong className="text-white">Angle setup:</strong> Prop your phone slightly behind &amp; to your side so your{" "}
                <strong className="text-indigo-300">full laptop screen, keyboard, and hands</strong> remain clearly framed.
              </div>

              <button
                type="button"
                onClick={() => setShowExamples((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-1.5 text-xs font-bold text-indigo-200 transition hover:bg-white/10"
              >
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${showExamples ? "rotate-180" : ""}`} />
                {showExamples ? "Hide placement photos" : "See 3 placement guide photos"}
              </button>

              {showExamples && <VaultPlacementGuide compact className="pt-1" />}
            </div>

            {errorMsg && (
              <div className="rounded-2xl border border-rose-500/35 bg-rose-950/35 p-3.5 text-xs font-medium text-rose-200">
                {errorMsg}
              </div>
            )}

            {occludedWarning && phase === "connected" && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-amber-400/45 bg-amber-950/45 p-3.5 text-xs font-semibold text-amber-100 shadow-lg">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                Camera lens looks covered or dark — point it clearly toward your laptop desk.
              </div>
            )}

            <div className={phase === "connected" ? "relative overflow-hidden rounded-3xl border border-emerald-400/40 bg-black shadow-[0_20px_50px_-12px_rgba(16,185,129,0.28)]" : "hidden"}>
              <video ref={videoRef} muted playsInline autoPlay className="aspect-[4/3] w-full object-cover" />

              {/* Precision alignment reticle corners */}
              <div className="pointer-events-none absolute inset-4">
                <span className="absolute left-0 top-0 h-5 w-5 rounded-tl-xl border-l-2 border-t-2 border-emerald-300/80" />
                <span className="absolute right-0 top-0 h-5 w-5 rounded-tr-xl border-r-2 border-t-2 border-emerald-300/80" />
                <span className="absolute bottom-8 left-0 h-5 w-5 rounded-bl-xl border-b-2 border-l-2 border-emerald-300/80" />
                <span className="absolute bottom-8 right-0 h-5 w-5 rounded-br-xl border-b-2 border-r-2 border-emerald-300/80" />
              </div>

              <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/75 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-md">
                <span className={`h-2 w-2 animate-pulse rounded-full ${interviewActive ? "bg-rose-500" : "bg-emerald-400"}`} />
                {interviewActive ? "LIVE PROCTORING" : "ALIGN LAPTOP IN FRAME"}
              </div>
              <button
                type="button"
                onClick={handleFlipCamera}
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/75 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-md transition active:scale-95"
              >
                <SwitchCamera className="h-3.5 w-3.5" /> Flip
              </button>

              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-transparent px-4 py-3 text-[11px] font-semibold text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                  {rtcState === "p2p" ? "Direct P2P + Cloud Sync" : "Encrypted Sync Active"}
                </span>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.round((scheduledUploaded / Math.max(1, pair.scheduled_photos_target)) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="tabular-nums text-white">
                    {scheduledUploaded}/{pair.scheduled_photos_target}
                    {suspiciousUploaded > 0 ? ` (+${suspiciousUploaded})` : ""}
                  </span>
                </div>
              </div>
            </div>

            {phase !== "connected" ? (
              <button
                type="button"
                disabled={phase === "connecting"}
                onClick={() => void startCameraAndConnect("environment")}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 py-4 text-sm font-extrabold text-white shadow-xl shadow-indigo-600/35 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              >
                {phase === "connecting" ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" /> Starting Back Camera…
                  </>
                ) : (
                  <>
                    <Camera className="h-5 w-5" /> Allow Camera &amp; Start Proctoring
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-3">
                <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 text-center text-xs text-slate-300 backdrop-blur-md space-y-1">
                  <p className="font-bold text-white">
                    {interviewActive
                      ? "Recording actively — keep your phone steady & plugged in"
                      : "Camera linked! Click Start on your laptop now."}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Snapshots are encrypted &amp; auto-deleted after {pair.retention_days} days.
                  </p>
                </div>

                {confirmDisconnect && (
                  <div className="rounded-2xl border border-amber-400/40 bg-amber-950/40 p-3.5 text-center text-xs text-amber-100 space-y-2.5">
                    <p className="font-semibold">
                      Your laptop {pair.surface === "soft_skill" ? "assessment" : pair.surface === "contest" ? "coding round" : "interview"} still appears active. Disconnecting early will flag your proctoring timeline. Finish disconnecting?
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDisconnect(false)}
                        className="rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200"
                      >
                        Keep Camera Running
                      </button>
                      <button
                        type="button"
                        disabled={completing}
                        onClick={() => void handleCompleteCamera()}
                        className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-md"
                      >
                        {completing ? "Stopping…" : "Yes, Complete & Stop"}
                      </button>
                    </div>
                  </div>
                )}

                {!confirmDisconnect && (
                  <button
                    type="button"
                    disabled={completing}
                    onClick={() => void handleCompleteCamera()}
                    className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold transition active:scale-[0.98] ${
                      interviewActive
                        ? "border border-white/15 bg-slate-900/90 text-slate-100 hover:bg-slate-800"
                        : "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/25 hover:brightness-105"
                    }`}
                  >
                    {completing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Completing…
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" /> Complete &amp; Disconnect Camera
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {phase === "ended" && (
          <div className="space-y-5 rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-emerald-950/35 to-slate-900/90 p-7 text-center shadow-2xl backdrop-blur-md">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-400 shadow-inner">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-extrabold text-white">Proctoring Completed</h1>
              <p className="text-xs leading-relaxed text-slate-300">
                Your back-side camera session finished cleanly ({scheduledUploaded} scheduled{suspiciousUploaded > 0 ? ` + ${suspiciousUploaded} alert` : ""} snapshot{scheduledUploaded + suspiciousUploaded === 1 ? "" : "s"} synced). You can safely close this tab now.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  try {
                    window.close();
                  } catch {
                    /* mobile browsers may block window.close() */
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 transition active:scale-[0.98]"
              >
                <Power className="h-4 w-4" /> Complete &amp; Close
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
