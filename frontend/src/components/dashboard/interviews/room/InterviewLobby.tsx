"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Camera, CheckCircle2, Loader2, ShieldCheck, Sparkles, UserCheck, type LucideIcon } from "lucide-react";
import { Wordmark } from "@/components/brand/Logo";
import { IntegrityChecklist } from "@/components/proctoring/IntegrityChecklist";
import { StrikeMeter } from "@/components/proctoring/ConsentScreen";
import { checksPass, useIntegrityUi } from "@/lib/integrity/store";
import { captureVideoStill } from "@/lib/integrity/detectors/faceIdentity";
import { loadVision } from "@/lib/integrity/detectors/vision";
import { cn } from "@/lib/utils";
import { AptRunOrb } from "./AptRunOrb";
import { MicStrip } from "./MicStrip";
import { RoomBackdrop } from "./RoomBackdrop";
import { useRoomSignal } from "./roomSignal";
import { useMicLevel } from "./useMicLevel";

export interface LobbyRule {
  icon: LucideIcon;
  /** `warn` is the strike rule: amber, and drawn with the three-strike meter. */
  tone?: "default" | "warn";
  text: ReactNode;
}

export interface InterviewLobbyProps {
  /** "AI Interview" / "Vault AI Interview". */
  sessionLabel: string;
  sessionNote?: string;
  candidateName: string;
  previewVideoRef: RefObject<HTMLVideoElement>;
  /** The same camera-and-microphone stream the interview will use — read here only to show the mic level. */
  cameraStream: MediaStream | null;
  devicePreviewReady: boolean;
  onEnableDevices: () => void;
  onConsent: (verifiedPhoto?: string | null, verifiedDescriptor?: number[] | null) => void;
  starting: boolean;
  blocked: boolean;
  startLabel: string;
  consentError: string | null;
  rules: LobbyRule[];
  /** What is recorded and who can see it, or null when the integrity layer is off. */
  disclosure: ReactNode;
  footer: string;
  /** Leaves the interview without starting it. */
  onLeave?: () => void;
  /** The pill above the heading. Defaults to the interview's; the other proctored surfaces say what they are ("Proctored contest" …). */
  badge?: string;
  /** The line under the heading. */
  intro?: string;
  /** Whether a baseline verification photo is required before Start becomes enabled (default true). */
  requireVerificationPhoto?: boolean;
  /** Optional extra gate card (e.g. Vault AI back-side phone camera QR pairing). */
  extraGateSlot?: ReactNode;
  /** Whether the extra gate check is satisfied (defaults to true when omitted). */
  extraGatePassed?: boolean;
  /** Message shown in the bottom bar when `extraGatePassed` is false. */
  extraGatePendingText?: string;
  /** Number of interview questions already preloaded while on the proctoring lobby. */
  preloadedQuestionsCount?: number;
  /** True once question voice clips have finished preloading. */
  preloadedAudioReady?: boolean;
}

const PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-accent-primary/30 transition-colors hover:bg-accent-primary-hover disabled:pointer-events-none disabled:opacity-50";

/**
 * The room before the room: a camera-and-microphone "green room", the system check and the rules, on the same backdrop and in the same
 * language as the live interview — so pressing Start changes what is on the screen and not the world it is in.
 *
 * It replaces the shared consent page for AI interviews only. That page is built for five different proctored surfaces and sits inside the
 * dashboard (sidebar, header, "AI Interview" title); this one is full-screen, branded, and does two things the old one could not: the
 * candidate sees the microphone move *as they speak* (and the orb with it), so a dead mic is found now rather than after the first answer,
 * and the strike rule is shown where it can't be skimmed past.
 *
 * Nothing here decides anything: the checks, the policy and the consent all come from the engine and the integrity store.
 */
export function InterviewLobby(props: InterviewLobbyProps) {
  const {
    sessionLabel,
    sessionNote,
    candidateName,
    previewVideoRef,
    cameraStream,
    devicePreviewReady,
    onEnableDevices,
    onConsent,
    starting,
    blocked,
    startLabel,
    consentError,
    rules,
    disclosure,
    footer,
    onLeave,
    badge = "Proctored interview",
    intro = "A quick look at your camera, microphone and screen — then we begin.",
    requireVerificationPhoto = true,
    extraGateSlot,
    extraGatePassed = true,
    extraGatePendingText = "Connect your back-side phone camera to start.",
    preloadedQuestionsCount,
    preloadedAudioReady = false,
  } = props;

  const ui = useIntegrityUi();
  const reduceMotion = useReducedMotion() ?? false;
  const signal = useRoomSignal();
  const heard = useMicLevel(cameraStream, devicePreviewReady, signal);

  const [verifiedPhoto, setVerifiedPhoto] = useState<string | null>(null);
  const [verifiedDescriptor, setVerifiedDescriptor] = useState<number[] | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [capturingPhoto, setCapturingPhoto] = useState(false);
  const [slowPhotoNotice, setSlowPhotoNotice] = useState(false);
  const autoDeviceRequestedRef = useRef(false);

  // Automatically start the permission & check sequence on entry:
  // tries camera + microphone right away (stops to ask user if browser permission is needed).
  // Manual actions (Take Verification Photo & Final Start Interview) NEVER auto-trigger.
  useEffect(() => {
    if (devicePreviewReady || blocked || consentError || autoDeviceRequestedRef.current) return;
    autoDeviceRequestedRef.current = true;
    onEnableDevices();
  }, [blocked, consentError, devicePreviewReady, onEnableDevices]);

  // Preload ONLY the lightweight FaceLandmarker singleton as soon as camera preview opens,
  // so clicking "Take Verification Photo" is near-instant (<150ms) even on AWS.
  // Once verification photo is captured, quietly warm object detection too so entering the room has zero lag.
  useEffect(() => {
    if (!devicePreviewReady) return;
    void loadVision("/integrity", "CPU", { includeObjects: false }).catch(() => undefined);
  }, [devicePreviewReady]);

  useEffect(() => {
    if (!devicePreviewReady || !verifiedPhoto) return;
    const t = window.setTimeout(() => {
      void loadVision("/integrity", "CPU", { includeObjects: true }).catch(() => undefined);
    }, 300);
    return () => window.clearTimeout(t);
  }, [devicePreviewReady, verifiedPhoto]);

  const integrity = ui.policy !== null;
  const ready = !integrity || checksPass(ui.checks);
  const photoCaptured = Boolean(verifiedPhoto);
  const canStart = ready && (!requireVerificationPhoto || photoCaptured) && extraGatePassed;
  const missing = ui.checks.filter((c) => c.required && c.status !== "ok" && c.status !== "skipped").map((c) => c.label);
  const firstName = useMemo(() => candidateName.trim().split(/\s+/)[0] || "", [candidateName]);

  const setupSteps = useMemo(
    () => [
      { key: "system", label: "System Checks", done: ready, auto: true, blocked: missing.length > 0 && devicePreviewReady },
      { key: "devices", label: "Camera & Mic", done: devicePreviewReady, auto: true, blocked: blocked || !devicePreviewReady },
      ...(extraGateSlot ? [{ key: "phone", label: "Back Phone QR", done: extraGatePassed, auto: true, blocked: devicePreviewReady && !extraGatePassed }] : []),
      ...(requireVerificationPhoto ? [{ key: "photo", label: "Take Photo (Manual)", done: photoCaptured, auto: false, blocked: false }] : []),
      {
        key: "start",
        label: startLabel.toLowerCase().includes("interview") ? "Start Interview (Manual)" : "Start Test (Manual)",
        done: false,
        auto: false,
        blocked: false,
      },
    ],
    [blocked, devicePreviewReady, extraGatePassed, extraGateSlot, missing.length, photoCaptured, ready, requireVerificationPhoto, startLabel]
  );

  const handleCapturePhoto = async () => {
    setPhotoError(null);
    if (!previewVideoRef.current) {
      setPhotoError("Camera preview is not active. Please enable camera first.");
      return;
    }
    setCapturingPhoto(true);
    setSlowPhotoNotice(false);
    const slowTimer = window.setTimeout(() => setSlowPhotoNotice(true), 1200);
    try {
      const still = captureVideoStill(previewVideoRef.current);
      if (!still) {
        setPhotoError("Unable to capture camera frame. Please ensure camera is active.");
        setCapturingPhoto(false);
        return;
      }
      let descriptor: number[] | null = null;
      try {
        const videoEl = previewVideoRef.current;
        const detectTask = (async () => {
          const vision = await loadVision("/integrity", "CPU", { includeObjects: false });
          const res = vision.analyse(videoEl, false);
          vision.close();
          return res;
        })();
        const timeoutTask = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000));
        const analysis = await Promise.race([detectTask, timeoutTask]);
        if (analysis) {
          if (analysis.faces === 0) {
            setPhotoError("No face detected. Please face the camera directly in good lighting.");
            setCapturingPhoto(false);
            return;
          }
          if (analysis.faces > 1) {
            setPhotoError("Multiple faces detected. Only the candidate should be in frame.");
            setCapturingPhoto(false);
            return;
          }
          descriptor = analysis.faceDescriptor ?? null;
        }
      } catch {
        /* If vision fails or WASM unavailable, still allow captured photo */
      }
      setVerifiedPhoto(still);
      setVerifiedDescriptor(descriptor);
    } catch {
      setPhotoError("Failed to capture verification photo. Please try again.");
    } finally {
      window.clearTimeout(slowTimer);
      setSlowPhotoNotice(false);
      setCapturingPhoto(false);
    }
  };

  const handleConsentClick = () => {
    if (!extraGatePassed) {
      return;
    }
    if (requireVerificationPhoto && !verifiedPhoto) {
      setPhotoError("Please capture your verification photo before starting the interview.");
      return;
    }
    onConsent(verifiedPhoto, verifiedDescriptor);
  };

  const status = !devicePreviewReady
    ? { tone: "idle" as const, text: "First, allow your camera and microphone so we can check your setup." }
    : requireVerificationPhoto && !photoCaptured
      ? { tone: "todo" as const, text: "Click 'Take Verification Photo' first — required before you can start the interview." }
      : !extraGatePassed
        ? { tone: "todo" as const, text: extraGatePendingText }
        : !ready
          ? { tone: "todo" as const, text: missing.length > 0 ? `Still needed: ${missing.join(" · ")}` : "A few checks are still running…" }
          : { tone: "done" as const, text: "Everything checks out. Start when you are ready." };

  const enter = (delay: number) =>
    reduceMotion ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const, delay } };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-primary" data-testid="interview-lobby">
      <RoomBackdrop />

      <header className="relative z-10 flex items-center gap-3 px-5 pt-4 sm:px-8 sm:pt-5">
        <Wordmark withCap className="text-xl sm:text-2xl" />
        <span aria-hidden className="hidden h-6 w-px bg-border-strong sm:block" />
        <div className="hidden min-w-0 sm:block">
          <p className="text-2xs font-extrabold leading-tight text-primary">{sessionLabel}</p>
          {sessionNote && <p className="text-3xs font-semibold leading-tight text-text-muted">{sessionNote}</p>}
        </div>
        {onLeave && (
          <button
            type="button"
            onClick={onLeave}
            className="ml-auto flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface/80 px-3.5 py-2 text-2xs font-bold text-text-secondary shadow-sm transition-colors hover:bg-surface hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Leave
          </button>
        )}
      </header>

      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 pt-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border-subtle bg-surface/80 px-4 py-2.5 text-[11px] shadow-sm">
            <span className="mr-1 font-extrabold uppercase tracking-wider text-text-muted">Auto Setup:</span>
            {setupSteps.map((s, idx) => (
              <div key={s.key} className="inline-flex items-center gap-1.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold",
                    s.done
                      ? "bg-status-success/15 text-status-success"
                      : s.blocked
                        ? "bg-status-warning/20 text-status-warning"
                        : "bg-elevated text-text-secondary"
                  )}
                >
                  {s.done ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : <span>{idx + 1}.</span>}
                  <span>{s.label}</span>
                </span>
                {idx < setupSteps.length - 1 && <span aria-hidden className="text-text-muted">→</span>}
              </div>
            ))}
            {typeof preloadedQuestionsCount === "number" && preloadedQuestionsCount > 0 && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 py-0.5 font-bold text-indigo-600 dark:text-indigo-300">
                <CheckCircle2 className="h-3 w-3" aria-hidden />
                {preloadedQuestionsCount} Questions Preloaded{preloadedAudioReady ? " · Voice Ready" : ""}
              </span>
            )}
          </div>
        </div>
        <div className={cn("mx-auto grid w-full max-w-6xl gap-10 px-5 py-6 sm:px-8 lg:py-8", integrity ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16" : "max-w-2xl")}>
          {/* ── Left: you, and the interviewer waiting for you ─────────────────────────────────────────────── */}
          <section aria-labelledby="lobby-title" className="space-y-6 lg:sticky lg:top-2 lg:self-start">
            <motion.div {...enter(0)} className="flex items-center gap-5">
              <AptRunOrb mode={heard ? "listening" : "idle"} signal={signal} className="w-24 shrink-0 sm:w-28" />
              <div className="min-w-0">
                <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-accent-primary/25 bg-accent-primary/10 px-2.5 py-0.5 text-[0.625rem] font-bold uppercase tracking-wider text-accent-primary">
                  <ShieldCheck className="h-3 w-3" aria-hidden /> {badge}
                </span>
                <h1 id="lobby-title" className="text-2xl font-extrabold tracking-tight text-primary sm:text-3xl">
                  {firstName ? <>Let&apos;s get you set up, {firstName}.</> : <>Let&apos;s get you set up.</>}
                </h1>
                <p className="mt-1 text-sm text-text-secondary">{intro}</p>
              </div>
            </motion.div>

            <motion.div {...enter(0.08)} className="space-y-3">
              {/* Mounted from the start (hidden until a stream attaches) so the preview can attach synchronously. */}
              <div className={devicePreviewReady ? "relative overflow-hidden rounded-[28px] border border-border-subtle bg-slate-950 shadow-card ring-1 ring-black/5" : "hidden"}>
                <video ref={previewVideoRef} muted playsInline autoPlay aria-label="Your camera preview" className="aspect-[4/3] w-full -scale-x-100 object-cover sm:aspect-video" />
                <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="h-[78%] w-[32%] rounded-[50%] border-2 border-dashed border-white/35" />
                </span>
                <span className="absolute left-3.5 top-3.5 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" aria-hidden /> Live preview
                </span>
                <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-10 text-2xs font-semibold text-white">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-status-success" aria-hidden />
                  Make sure your face is clearly visible
                </div>
              </div>

              {!devicePreviewReady && (
                <div className="flex flex-col items-center gap-4 rounded-[28px] border border-dashed border-border-strong bg-surface/60 px-6 py-10 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-primary/10 text-accent-primary">
                    <Camera className="h-7 w-7" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-primary">Camera and microphone</p>
                    <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-text-secondary">
                      Your browser will ask to use both. You&apos;ll see yourself here first, so you can fix the light and framing before anything starts.
                    </p>
                  </div>
                  <button type="button" onClick={onEnableDevices} className={PRIMARY}>
                    {blocked ? "Try again" : "Enable camera & microphone"}
                  </button>
                </div>
              )}

              {devicePreviewReady && (
                <>
                  <MicStrip
                    label={cameraStream?.getAudioTracks()[0]?.label?.trim() || null}
                    signal={signal}
                    live
                    hint={heard ? "Sounds good — we can hear you" : "Say a few words to test it"}
                  />
                  <AnimatePresence>
                    {heard && (
                      <motion.p
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center gap-1.5 px-1 text-2xs font-semibold text-status-success"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Microphone is working
                      </motion.p>
                    )}
                  </AnimatePresence>

                  {/* Verification Photo Card */}
                  <div className="rounded-[24px] border border-border-subtle bg-surface/80 p-4 shadow-sm space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className={cn("flex h-8 w-8 items-center justify-center rounded-xl", verifiedPhoto ? "bg-status-success/15 text-status-success" : "bg-accent-primary/10 text-accent-primary")}>
                          {verifiedPhoto ? <UserCheck className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-primary">Identity Verification Photo</p>
                          <p className="text-3xs text-text-muted">
                            {verifiedPhoto ? "Baseline identity locked for interview matching" : "Take a reference photo before starting"}
                          </p>
                        </div>
                      </div>
                      {verifiedPhoto && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-status-success/15 px-2.5 py-0.5 text-3xs font-extrabold text-status-success">
                          <CheckCircle2 className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </div>

                    {photoError && (
                      <div role="alert" className="rounded-xl border border-status-danger/25 bg-status-danger/10 px-3 py-2 text-2xs text-status-danger">
                        {photoError}
                      </div>
                    )}

                    {verifiedPhoto ? (
                      <div className="flex items-center gap-3">
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-status-success shadow-sm">
                          <img src={verifiedPhoto} alt="Verified candidate reference" className="h-full w-full object-cover -scale-x-100" />
                        </div>
                        <div className="min-w-0 flex-1 text-2xs text-text-secondary leading-relaxed">
                          Your face will be matched continuously during the interview to ensure you remain present.
                        </div>
                        <button
                          type="button"
                          onClick={handleCapturePhoto}
                          disabled={capturingPhoto}
                          className="rounded-full border border-border-strong bg-surface px-3 py-1.5 text-2xs font-semibold text-text-secondary hover:bg-surface-hover hover:text-primary transition-colors"
                        >
                          Retake
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleCapturePhoto}
                          disabled={capturingPhoto}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent-primary py-2.5 text-xs font-bold text-white shadow-md shadow-accent-primary/25 hover:bg-accent-primary-hover transition-colors disabled:opacity-60"
                        >
                          {capturingPhoto ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" /> {slowPhotoNotice ? "Still verifying face…" : "Verifying Face…"}
                            </>
                          ) : (
                            <>
                              <Camera className="h-3.5 w-3.5" /> Take Verification Photo
                            </>
                          )}
                        </button>
                        {capturingPhoto && slowPhotoNotice && (
                          <p role="status" className="text-center text-3xs font-medium text-text-muted leading-relaxed">
                            First-time face model initialization on slower connections may take a few seconds — hang tight.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </motion.div>
          </section>

          {/* ── Right: what we check, and what to expect ───────────────────────────────────────────────────── */}
          <div className="space-y-8">
            {extraGateSlot}
            {integrity && (
              <motion.section {...enter(0.14)} aria-label="System check">
                <IntegrityChecklist onEnableDevices={onEnableDevices} />
              </motion.section>
            )}

            <motion.section {...enter(0.2)} aria-labelledby="lobby-expect" className="space-y-4">
              <h2 id="lobby-expect" className="flex items-center gap-2 text-3xs font-bold uppercase tracking-[0.16em] text-text-muted">
                <Sparkles className="h-3.5 w-3.5 text-accent-primary" aria-hidden /> What to expect
              </h2>
              <ul className="divide-y divide-border-subtle">
                {rules.map((rule, i) => (
                  <li key={i} className="flex items-start gap-3.5 py-3.5 first:pt-0">
                    <span
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                        rule.tone === "warn" ? "bg-status-warning/20 text-status-warning" : "bg-accent-primary/10 text-accent-primary"
                      )}
                    >
                      <rule.icon className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      {rule.tone === "warn" && <StrikeMeter />}
                      <p className="text-[0.8125rem] leading-relaxed text-text-secondary">{rule.text}</p>
                    </div>
                  </li>
                ))}
              </ul>

              {disclosure && (
                <details className="group rounded-2xl border border-border-subtle bg-surface/60">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs font-bold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary [&::-webkit-details-marker]:hidden">
                    What is recorded, and who can see it
                    <span aria-hidden className="text-text-muted transition-transform group-open:rotate-180">⌄</span>
                  </summary>
                  <div className="border-t border-border-subtle px-4 py-3.5">{disclosure}</div>
                </details>
              )}
            </motion.section>
          </div>
        </div>
      </div>

      {/* ── The one button that matters, always in reach, and honest about what is missing ──────────────────── */}
      <div className="relative z-20 border-t border-border-subtle bg-surface/90 px-5 py-3.5 sm:px-8">
        {consentError && (
          <div role="alert" className="mx-auto mb-3 max-w-6xl rounded-xl border border-status-danger/25 bg-status-danger/10 p-3 text-2xs text-status-danger">
            {consentError}
          </div>
        )}
        <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div
              aria-live="polite"
              className={cn(
                "flex flex-wrap items-center gap-2 text-xs font-semibold",
                status.tone === "done" ? "text-status-success" : status.tone === "todo" ? "text-text-secondary" : "text-text-muted"
              )}
            >
              <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", status.tone === "done" ? "bg-status-success" : status.tone === "todo" ? "animate-pulse bg-status-warning" : "bg-text-muted/50")} />
              <span className="truncate">{status.text}</span>
              {devicePreviewReady && requireVerificationPhoto && !photoCaptured && (
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  disabled={capturingPhoto}
                  className="shrink-0 rounded-full bg-accent-primary/15 px-2.5 py-0.5 text-3xs font-bold text-accent-primary hover:bg-accent-primary/25 transition-colors"
                >
                  {capturingPhoto ? "Capturing..." : "Capture now"}
                </button>
              )}
            </div>
            <p className="mt-1 text-3xs leading-snug text-text-muted">{footer}</p>
          </div>

          {devicePreviewReady ? (
            <button type="button" onClick={handleConsentClick} disabled={!canStart || starting} className={cn(PRIMARY, "whitespace-nowrap sm:min-w-[19rem]")}>
              {starting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Starting...
                </>
              ) : requireVerificationPhoto && !photoCaptured ? (
                "Take verification photo to start"
              ) : !extraGatePassed ? (
                "Connect back phone camera to start"
              ) : ready ? (
                startLabel
              ) : (
                "Finish the system check to start"
              )}
            </button>
          ) : (
            <button type="button" onClick={onEnableDevices} className={cn(PRIMARY, "whitespace-nowrap sm:min-w-[19rem]")}>
              {blocked ? "Try Again" : "Enable Camera & Mic to Continue"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
