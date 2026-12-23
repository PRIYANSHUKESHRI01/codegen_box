"use client";

import { useEffect, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Expand, Sparkles, X } from "lucide-react";
import { campusMonogram, resolvePartnerLogoSrc, type CampusPartnerItem, type CampusPartnerPhoto } from "@/data/campusPartners";
import { cn } from "@/lib/utils";

const CARD_PALETTES = [
  "from-indigo-600/20 via-violet-500/15 to-sky-500/20",
  "from-emerald-600/20 via-teal-500/15 to-cyan-500/20",
  "from-violet-600/20 via-fuchsia-500/15 to-indigo-500/20",
  "from-amber-500/20 via-orange-500/15 to-rose-500/20",
];

const SLIDE_INTERVAL_MS = 2800;

interface PartnerCardMediaProps {
  partner: CampusPartnerItem;
  paletteIndex: number;
  onOpenLightbox: (photos: CampusPartnerPhoto[], initialIndex: number, partnerName: string) => void;
}

/**
 * Top showcase frame on each partner card:
 * - Renders an auto-sliding (~2.8s) horizontal carousel when the college has uploaded team/event photos.
 * - Pauses auto-slide on hover, supports manual prev/next/dot navigation, and opens a lightbox on click.
 * - Renders a refined ambient gradient placeholder until college photos are uploaded.
 */
export function PartnerCardMedia({ partner, paletteIndex, onOpenLightbox }: PartnerCardMediaProps) {
  const photos = (partner.photos ?? []).filter((p) => Boolean(resolvePartnerLogoSrc(p.url)));
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = photos.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  const palette = CARD_PALETTES[paletteIndex % CARD_PALETTES.length];

  if (count === 0) {
    return (
      <div
        className={cn(
          "relative h-44 w-full overflow-hidden border-b border-border-subtle/70 bg-gradient-to-br",
          palette
        )}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(99,102,241,0.16)_1px,transparent_0)] [background-size:18px_18px] opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/25 blur-2xl dark:bg-white/10"
        />
        <div className="relative flex h-full flex-col items-center justify-center px-5 text-center">
          <span className="font-mono text-2xl font-black tracking-tight text-primary/20 select-none">
            {campusMonogram(partner.name, partner.short_code)}
          </span>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-surface/80 px-3 py-1 text-[10.5px] font-bold text-text-secondary shadow-2xs backdrop-blur-md dark:border-white/15">
            <Camera className="h-3 w-3 text-accent-primary" aria-hidden="true" />
            <span>Team &amp; Campus Moments · Coming Soon</span>
          </span>
        </div>
      </div>
    );
  }

  const currentPhoto = photos[safeIndex];

  return (
    <div
      className="group/slider relative h-48 w-full overflow-hidden border-b border-border-subtle/70 bg-slate-950 select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Horizontal sliding track */}
      <div
        className="flex h-full w-full transition-transform duration-700 ease-out"
        style={{ transform: `translateX(-${safeIndex * 100}%)` }}
      >
        {photos.map((photo, idx) => {
          const src = resolvePartnerLogoSrc(photo.url)!;
          return (
            <button
              key={`${photo.url}-${idx}`}
              type="button"
              onClick={() => onOpenLightbox(photos, idx, partner.name)}
              aria-label={`View ${partner.name} team photo ${idx + 1} of ${count}`}
              className="relative h-full w-full shrink-0 cursor-zoom-in focus-visible:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={photo.caption || `${partner.name} collaboration moment ${idx + 1}`}
                loading={idx === 0 ? "eager" : "lazy"}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover/slider:scale-[1.04]"
              />
            </button>
          );
        })}
      </div>

      {/* Bottom caption scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent"
      />

      {/* Top badges: auto-slide indicator + photo count */}
      <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/65 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-md ring-1 ring-white/15">
          <Sparkles className="h-2.5 w-2.5 text-indigo-300" aria-hidden="true" />
          <span>Campus &amp; Team</span>
        </span>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-slate-950/65 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-md ring-1 ring-white/15">
            {safeIndex + 1}/{count}
          </span>
          <button
            type="button"
            onClick={() => onOpenLightbox(photos, safeIndex, partner.name)}
            aria-label={`Open full gallery for ${partner.name}`}
            className="pointer-events-auto inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-950/65 text-white/90 backdrop-blur-md ring-1 ring-white/20 transition-all hover:scale-110 hover:bg-indigo-600"
          >
            <Expand className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Prev / Next arrows (appear on hover when >1 photo) */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev - 1 + count) % count);
            }}
            aria-label="Previous photo"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/60 text-white opacity-0 backdrop-blur-md ring-1 ring-white/20 transition-all duration-200 hover:bg-indigo-600 group-hover/slider:opacity-100 focus-visible:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev + 1) % count);
            }}
            aria-label="Next photo"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/60 text-white opacity-0 backdrop-blur-md ring-1 ring-white/20 transition-all duration-200 hover:bg-indigo-600 group-hover/slider:opacity-100 focus-visible:opacity-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      )}

      {/* Caption + slide dots */}
      <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
        <p className="pointer-events-none truncate text-[11px] font-semibold text-white/95 drop-shadow-sm">
          {currentPhoto?.caption || `${partner.name} × AptRun`}
        </p>
        {count > 1 && (
          <div className="flex shrink-0 items-center gap-1" role="tablist" aria-label="Slide indicators">
            {photos.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Show slide ${idx + 1}`}
                aria-selected={idx === safeIndex}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex(idx);
                }}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  idx === safeIndex ? "w-4 bg-white" : "w-1.5 bg-white/45 hover:bg-white/80"
                )}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface PartnerLightboxProps {
  partnerName: string;
  photos: CampusPartnerPhoto[];
  index: number;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export function PartnerLightbox({ partnerName, photos, index, onChangeIndex, onClose }: PartnerLightboxProps) {
  const count = photos.length;
  const safeIndex = count > 0 ? ((index % count) + count) % count : 0;
  const active = photos[safeIndex];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && count > 1) onChangeIndex((safeIndex - 1 + count) % count);
      else if (e.key === "ArrowRight" && count > 1) onChangeIndex((safeIndex + 1) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, onChangeIndex, onClose, safeIndex]);

  if (!active) return null;
  const src = resolvePartnerLogoSrc(active.url);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${partnerName} gallery viewer`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold">{partnerName}</h3>
            <p className="truncate text-xs text-slate-300">
              {active.caption || "AptRun × Campus Collaboration Gallery"} · {safeIndex + 1} / {count}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gallery"
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative flex h-[60vh] max-h-[540px] w-full items-center justify-center bg-black/50">
          {src && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt={active.caption || partnerName}
              className="max-h-full max-w-full object-contain"
            />
          )}
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={() => onChangeIndex((safeIndex - 1 + count) % count)}
                aria-label="Previous gallery image"
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/75 text-white ring-1 ring-white/20 transition hover:bg-indigo-600"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeIndex((safeIndex + 1) % count)}
                aria-label="Next gallery image"
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/75 text-white ring-1 ring-white/20 transition hover:bg-indigo-600"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {count > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto border-t border-white/10 bg-slate-950/60 px-4 py-2.5">
            {photos.map((photo, idx) => {
              const thumbSrc = resolvePartnerLogoSrc(photo.url);
              if (!thumbSrc) return null;
              return (
                <button
                  key={`${photo.url}-${idx}`}
                  type="button"
                  onClick={() => onChangeIndex(idx)}
                  className={cn(
                    "h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                    idx === safeIndex
                      ? "border-indigo-400 scale-105 shadow-md"
                      : "border-transparent opacity-55 hover:opacity-100"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbSrc} alt="" className="h-full w-full object-cover" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
