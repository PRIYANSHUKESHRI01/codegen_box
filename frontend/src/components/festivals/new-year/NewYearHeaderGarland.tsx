"use client";

import { cn } from "@/lib/utils";

const SPARK_TONES = [
  "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]",
  "bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.75)]",
  "bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.8)]",
  "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]",
];

/**
 * Ultra-slim champagne-gold & midnight-indigo celebration hairline tucked along the top edge of the Navbar.
 */
export function NewYearHeaderGarland({ paused }: { paused: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-testid="new-year-header-garland"
      className="pointer-events-none absolute inset-x-0 top-0 z-10 overflow-hidden"
    >
      <div className="h-[1.5px] w-full bg-gradient-to-r from-amber-400/60 via-indigo-500/55 to-emerald-400/50" />
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 sm:px-10">
        {Array.from({ length: 16 }).map((_, idx) => (
          <span
            key={idx}
            className={cn(
              "relative -mt-[1px] block h-1.5 w-1.5 rounded-full transition-opacity",
              idx % 2 === 1 && "hidden sm:block",
              SPARK_TONES[idx % SPARK_TONES.length],
              !paused && "xmas-bulb-twinkle"
            )}
            style={!paused ? { animationDelay: `${(idx % 5) * 0.5}s` } : undefined}
          />
        ))}
      </div>
    </div>
  );
}
