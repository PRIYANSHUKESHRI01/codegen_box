"use client";

import { cn } from "@/lib/utils";

const BULB_TONES = [
  "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]",
  "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]",
  "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.75)]",
  "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.75)]",
];

/**
 * Refined, ultra-slim jewel hairline tucked neatly along the top edge of the Navbar.
 * Minimal 4px warm-glow pins spaced across the bar — evocative without cluttering navigation.
 */
export function ChristmasHeaderLights({ paused }: { paused: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-testid="christmas-header-lights"
      className="pointer-events-none absolute inset-x-0 top-0 z-10 overflow-hidden"
    >
      <div className="h-[1.5px] w-full bg-gradient-to-r from-emerald-500/45 via-amber-400/55 via-rose-500/45 to-sky-400/45" />
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 sm:px-10">
        {Array.from({ length: 16 }).map((_, idx) => (
          <span
            key={idx}
            className={cn(
              "relative -mt-[1px] block h-1.5 w-1.5 rounded-full transition-opacity",
              idx % 2 === 1 && "hidden sm:block",
              BULB_TONES[idx % BULB_TONES.length],
              !paused && "xmas-bulb-twinkle"
            )}
            style={!paused ? { animationDelay: `${(idx % 5) * 0.55}s` } : undefined}
          />
        ))}
      </div>
    </div>
  );
}
