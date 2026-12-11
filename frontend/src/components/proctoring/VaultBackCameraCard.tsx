"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Loader2,
  Maximize2,
  Minimize2,
  QrCode,
  RefreshCw,
  Smartphone,
  Sparkles,
  Video,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UseVaultDualCameraResult } from "@/lib/vaultProctoring/useVaultDualCamera";
import { VaultPlacementGuide } from "./VaultPlacementGuide";

/**
 * Lobby card for Vault AI and proctored Mock AI Interviews:
 * Displays a modern QR pairing experience + 6-digit fallback code, 3 visual camera-placement examples,
 * and a live alignment preview once paired.
 */
export function VaultBackCameraCard({
  dualCam,
  subjectLabel = "interview",
}: {
  dualCam: UseVaultDualCameraResult;
  subjectLabel?: string;
}) {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasCanvasStream, setHasCanvasStream] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    if (el.srcObject !== dualCam.remoteStream) {
      el.srcObject = dualCam.remoteStream;
      if (dualCam.remoteStream) void el.play().catch(() => undefined);
    }
  }, [dualCam.remoteStream]);

  useEffect(() => {
    if (dualCam.remoteStream || !dualCam.subscribeLiveFrames) {
      setHasCanvasStream(false);
      return;
    }
    return dualCam.subscribeLiveFrames((bitmap) => {
      const canvas = liveCanvasRef.current;
      if (!canvas) return;
      if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      setHasCanvasStream(true);
    });
  }, [dualCam.remoteStream, dualCam.subscribeLiveFrames]);

  const handleCopy = () => {
    if (!dualCam.qrUrl || !navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(dualCam.qrUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const connected = dualCam.isPhoneLive && dualCam.phoneStatus === "connected";
  const disconnected = dualCam.phoneStatus === "disconnected";

  return (
    <section
      aria-label="Back-side phone camera setup"
      className={cn(
        "relative overflow-hidden rounded-[24px] border p-4 sm:p-5 shadow-sm transition-all space-y-4",
        connected
          ? "border-status-success/45 bg-gradient-to-br from-status-success/[0.08] via-surface to-surface"
          : disconnected
            ? "border-status-warning/45 bg-gradient-to-br from-status-warning/[0.08] via-surface to-surface"
            : "border-indigo-500/30 bg-gradient-to-br from-indigo-500/[0.06] via-surface to-surface"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm ring-1 ring-inset",
              connected
                ? "bg-status-success/15 text-status-success ring-status-success/30"
                : disconnected
                  ? "bg-status-warning/15 text-status-warning ring-status-warning/30"
                  : "bg-gradient-to-br from-indigo-500 to-violet-600 text-white ring-white/25"
            )}
          >
            {connected ? <CheckCircle2 className="h-5 w-5" /> : disconnected ? <WifiOff className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-extrabold tracking-tight text-primary sm:text-sm">
                Back-Side Phone Camera
              </p>
              <span className="rounded-full bg-indigo-500/12 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                Required
              </span>
            </div>
            <p className="mt-0.5 text-3xs leading-snug text-text-muted">
              {connected
                ? `Connected${dualCam.cameraLabel ? ` · ${dualCam.cameraLabel}` : ""}`
                : disconnected
                  ? "Phone camera disconnected — reconnect or keep phone browser open"
                  : "Scan QR with your phone & place it behind you so your screen is completely visible"}
            </p>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-3xs font-extrabold",
            connected
              ? "bg-status-success/15 text-status-success"
              : disconnected
                ? "bg-status-warning/15 text-status-warning"
                : "bg-elevated text-text-secondary border border-border-subtle"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              connected ? "animate-pulse bg-status-success" : disconnected ? "bg-status-warning" : "animate-pulse bg-indigo-500"
            )}
          />
          {connected ? "Live" : disconnected ? "Reconnecting" : "Waiting"}
        </span>
      </div>

      {dualCam.error && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-status-danger/25 bg-status-danger/10 px-3 py-2 text-2xs text-status-danger">
          <span>{dualCam.error}</span>
          <button type="button" onClick={() => void dualCam.regeneratePair()} className="font-bold underline shrink-0">
            Retry
          </button>
        </div>
      )}

      {connected ? (
        <div className={cn("grid gap-4 items-center", expanded ? "grid-cols-1" : "sm:grid-cols-[290px_minmax(0,1fr)]")}>
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border-2 border-emerald-500/45 bg-slate-950 shadow-[0_12px_30px_-8px_rgba(16,185,129,0.28)]",
              expanded ? "aspect-video w-full" : "aspect-[4/3] w-full"
            )}
          >
            {dualCam.remoteStream ? (
              <video ref={remoteVideoRef} muted playsInline autoPlay className="h-full w-full object-cover" />
            ) : (
              <>
                <canvas
                  ref={liveCanvasRef}
                  aria-label={hasCanvasStream ? "Back-side phone camera live preview" : undefined}
                  className={cn("h-full w-full object-cover", !hasCanvasStream && "hidden")}
                />
                {!hasCanvasStream && (
                  dualCam.previewDataUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={dualCam.previewDataUrl}
                      decoding="async"
                      alt="Back-side phone camera alignment preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-3xs text-slate-400">
                      <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                      <span>Establishing live camera stream…</span>
                    </div>
                  )
                )}
              </>
            )}

            {/* Alignment guide corner brackets */}
            <div className="pointer-events-none absolute inset-3">
              <span className="absolute left-0 top-0 h-3.5 w-3.5 rounded-tl border-l-2 border-t-2 border-emerald-300/75" />
              <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-tr border-r-2 border-t-2 border-emerald-300/75" />
              <span className="absolute bottom-5 left-0 h-3.5 w-3.5 rounded-bl border-b-2 border-l-2 border-emerald-300/75" />
              <span className="absolute bottom-5 right-0 h-3.5 w-3.5 rounded-br border-b-2 border-r-2 border-emerald-300/75" />
            </div>

            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-sm">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
              REC · LIVE
            </span>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? "Shrink phone camera preview" : "Expand phone camera preview"}
              title={expanded ? "Compact view" : "Expand view"}
              className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-1 text-[10px] font-bold text-white backdrop-blur-sm hover:bg-black/85"
            >
              {expanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
              {expanded ? "Compact" : "Expand"}
            </button>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 py-2 text-[10px] font-semibold text-slate-200">
              <span className="inline-flex items-center gap-1">
                <Video className="h-3 w-3 text-emerald-400" />
                {dualCam.remoteStream
                  ? "HD Live Video (P2P)"
                  : hasCanvasStream || dualCam.streamMode === "realtime"
                    ? "Live Real-Time Feed"
                    : "Syncing Feed"}
              </span>
              <span className="text-emerald-300">Keep screen inside frame</span>
            </div>
          </div>

          <div className="space-y-2.5 text-2xs text-text-secondary leading-relaxed">
            <p className="font-bold text-primary flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-status-success" /> Live Phone Camera Feed Active — Confirm your screen is completely visible
            </p>
            <p>
              Adjust your phone behind &amp; beside your shoulder until your <strong className="text-primary">entire laptop screen, keyboard, and hands</strong> appear clearly inside the green alignment brackets.
            </p>
            <p className="text-[11px] text-text-muted">
              Dual-camera monitoring stays active during your {subjectLabel}. Keep your phone plugged in and unobstructed.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-[164px_minmax(0,1fr)] items-center">
          <div className="mx-auto flex h-[164px] w-[164px] items-center justify-center overflow-hidden rounded-2xl border border-indigo-500/25 bg-white p-2.5 shadow-md ring-4 ring-indigo-500/5">
            {dualCam.loading ? (
              <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
            ) : dualCam.qrImageDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={dualCam.qrImageDataUrl} alt="QR code to pair back-side phone camera" className="h-full w-full object-contain" />
            ) : (
              <QrCode className="h-10 w-10 text-slate-400" />
            )}
          </div>

          <div className="space-y-3 text-2xs text-text-secondary">
            <ol className="space-y-1.5">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300">1</span>
                <span>Open your phone camera and scan the QR code.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300">2</span>
                <span>Tap <strong className="text-primary">Allow Camera &amp; Connect</strong> on your phone.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300">3</span>
                <span>Place phone behind &amp; beside you showing your full laptop screen.</span>
              </li>
            </ol>

            {dualCam.pairCode && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="rounded-xl border border-border-subtle bg-elevated px-3 py-1.5 font-mono text-xs font-extrabold tracking-widest text-primary">
                  Code: {dualCam.pairCode}
                </span>
                {dualCam.qrUrl && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-surface px-2.5 py-1.5 text-3xs font-bold text-text-secondary hover:text-primary transition-colors"
                  >
                    {copied ? <Check className="h-3 w-3 text-status-success" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied" : "Copy link"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void dualCam.regeneratePair()}
                  className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-surface px-2 py-1.5 text-3xs font-bold text-text-secondary hover:text-primary transition-colors"
                  title="Refresh QR code"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Placement Examples Toggle */}
      <div className="border-t border-border-subtle pt-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowExamples((v) => !v)}
            className="inline-flex items-center gap-1.5 text-2xs font-bold text-indigo-600 hover:text-indigo-500 dark:text-indigo-300"
          >
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showExamples && "rotate-180")} />
            {showExamples ? "Hide camera placement examples" : "See 3 camera placement examples"}
          </button>
        </div>

        {showExamples && <VaultPlacementGuide compact />}
      </div>
    </section>
  );
}
