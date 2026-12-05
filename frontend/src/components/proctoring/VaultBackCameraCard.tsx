"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UseVaultDualCameraResult } from "@/lib/vaultProctoring/useVaultDualCamera";
import { VaultPlacementGuide } from "./VaultPlacementGuide";

/**
 * Lobby card for Vault AI Interviews ONLY:
 * Displays a modern QR pairing experience + 6-digit fallback code, 3 visual camera-placement examples,
 * and a live alignment preview once paired.
 */
export function VaultBackCameraCard({ dualCam }: { dualCam: UseVaultDualCameraResult }) {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [showExamples, setShowExamples] = useState(false);

  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    if (el.srcObject !== dualCam.remoteStream) {
      el.srcObject = dualCam.remoteStream;
      if (dualCam.remoteStream) void el.play().catch(() => undefined);
    }
  }, [dualCam.remoteStream]);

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
        <div className="grid gap-3.5 sm:grid-cols-[200px_minmax(0,1fr)] items-center">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-status-success/40 bg-slate-950 shadow-md">
            {dualCam.remoteStream ? (
              <video ref={remoteVideoRef} muted playsInline autoPlay className="h-full w-full object-cover" />
            ) : dualCam.previewDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={dualCam.previewDataUrl} alt="Back-side phone camera alignment preview" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-3xs text-text-muted">
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Syncing preview…
              </div>
            )}
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Rear Cam
            </span>
          </div>

          <div className="space-y-2 text-2xs text-text-secondary leading-relaxed">
            <p className="font-bold text-primary flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-status-success" /> Confirm your screen is completely visible
            </p>
            <p>
              Keep your phone propped behind your shoulder angled toward your laptop display, keyboard, and desk. Compressed front &amp; rear snapshots auto-delete after 30 days.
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
