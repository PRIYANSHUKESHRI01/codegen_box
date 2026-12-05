"use client";

import { useState } from "react";
import { CheckCircle2, Expand, Smartphone, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PlacementSample {
  id: string;
  src: string;
  badge: string;
  title: string;
  caption: string;
}

export const PLACEMENT_SAMPLES: PlacementSample[] = [
  {
    id: "side-rear",
    src: "/images/proctoring/phone-placement-side-rear.jpg",
    badge: "Step 1 · 45° Side-Rear",
    title: "Place Behind & To Your Side",
    caption: "Position your phone ~1–1.5m behind your shoulder at a 45° angle facing your desk.",
  },
  {
    id: "elevated",
    src: "/images/proctoring/phone-placement-elevated.jpg",
    badge: "Step 2 · Elevated Stand",
    title: "Prop Upright on Stand or Books",
    caption: "Elevate the phone slightly above desk level so your chair or arm never blocks the lens.",
  },
  {
    id: "framing",
    src: "/images/proctoring/phone-camera-view-good.jpg",
    badge: "Step 3 · Ideal Frame",
    title: "Full Screen & Hands Visible",
    caption: "Verify the entire laptop display, keyboard, and desk area fit clearly in the frame.",
  },
];

/**
 * Displays the 3 visual reference photos showing candidates exactly how to position
 * their back-side smartphone camera for Vault AI Interviews.
 */
export function VaultPlacementGuide({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const [zoomed, setZoomed] = useState<PlacementSample | null>(null);

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
            <Smartphone className="h-3.5 w-3.5" aria-hidden />
          </span>
          <h4 className="text-xs font-extrabold tracking-tight text-primary">
            How to Position Your Back-Side Phone Camera
          </h4>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-3 w-3" aria-hidden /> Click any photo to enlarge
        </span>
      </div>

      <div className={cn("grid gap-3", compact ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-3")}>
        {PLACEMENT_SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => setZoomed(sample)}
            className="group flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface/90 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            <div className={cn("relative w-full overflow-hidden bg-slate-950", compact ? "aspect-[16/10]" : "aspect-[4/3]")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sample.src}
                alt={`${sample.title} — ${sample.caption}`}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span className="absolute left-2 top-2 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                {sample.badge}
              </span>
              <span className="absolute right-2 bottom-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white opacity-0 transition-opacity group-hover:opacity-100">
                <Expand className="h-3 w-3" aria-hidden />
              </span>
            </div>
            <div className="p-3 space-y-1">
              <p className="text-xs font-extrabold text-primary">{sample.title}</p>
              <p className="text-[11px] leading-snug text-text-secondary">{sample.caption}</p>
            </div>
          </button>
        ))}
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-5 backdrop-blur-sm"
          onClick={() => setZoomed(null)}
          role="presentation"
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-white/15 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">{zoomed.badge}</span>
                <h5 className="text-sm font-extrabold text-white">{zoomed.title}</h5>
              </div>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                aria-label="Close example photo"
                className="rounded-xl p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoomed.src} alt={zoomed.title} className="max-h-[70vh] w-full object-contain bg-black" />
            <p className="px-5 py-3 text-xs text-slate-300">{zoomed.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}
