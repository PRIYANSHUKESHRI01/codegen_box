"use client";

/* eslint-disable @next/next/no-img-element -- static export: next/image's optimiser is unavailable, and these are small pre-sized PNGs */
import { ChristmasLogoCap } from "@/components/festivals/christmas/ChristmasLogoCap";
import { useChristmasLogoActive } from "@/lib/useFestivalExperience";
import { cn } from "@/lib/utils";

/**
 * AptRun brand assets (public/brand/). Every logo surface in the app reads
 * from here so the mark and wordmark can never drift between places.
 *
 *  - aptrun-monogram.png  the blue "#" grid with the yellow roof/arrow chevron
 *  - aptrun-wordmark.png  the blue + yellow "aptRun" wordmark
 *
 * Both are transparent PNGs cut from the master artwork in the repo root
 * ("aptRun Monogram.png" / "aptRun Logo.png"). The blue and yellow hold their
 * contrast on light and dark surfaces alike, so there is a single file for
 * each and no theme swapping. The artwork is only 288px / 404px wide: if you
 * ever need it larger than that, re-export it from the master, don't stretch it.
 */
const MARK = { src: "/brand/aptrun-monogram.png", width: 288, height: 288 };
const WORDMARK = { src: "/brand/aptrun-wordmark.png", width: 404, height: 132 };

interface LogoMarkProps {
  /** Tailwind size classes for the icon, e.g. "w-9 h-9". The artwork is contained inside that box. */
  className?: string;
}

/** The AptRun icon: the blue "#" grid with the yellow chevron. Reads on light and dark backgrounds unchanged. */
export function LogoMark({ className }: LogoMarkProps) {
  return (
    <img
      src={MARK.src}
      width={MARK.width}
      height={MARK.height}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn("shrink-0 select-none object-contain", className)}
    />
  );
}

interface LogoBadgeProps {
  /** Tailwind size classes for the mark, e.g. "w-9 h-9". Also accepts hover/transition utility classes. */
  className?: string;
  /** Render seasonal Santa cap automatically when Christmas festival logo_accent is active. */
  showSantaCap?: boolean;
  /** Optional override or `false` (for secondary footers) for `data-testid="christmas-logo-cap"`. */
  capTestId?: string | false;
}

/** Branded AptRun monogram badge with seasonal Santa cap support across all pages. */
export function LogoBadge({ className, showSantaCap = true, capTestId }: LogoBadgeProps) {
  const isChristmasLogoActive = useChristmasLogoActive();

  return (
    <span className="relative inline-flex shrink-0">
      {showSantaCap && isChristmasLogoActive && <ChristmasLogoCap testId={capTestId} />}
      <LogoMark className={className} />
    </span>
  );
}

interface WordmarkProps {
  /**
   * Text-sizing classes. The image is sized in `em`, so it scales with the
   * font-size you give it (e.g. "text-lg") exactly like the old text lockup.
   */
  className?: string;
  /** Show seasonal Santa cap on standalone Wordmark headers that omit LogoBadge. */
  withCap?: boolean;
}

/** The "aptRun" wordmark. Same artwork on light and dark surfaces. */
export function Wordmark({ className, withCap = false }: WordmarkProps) {
  const isChristmasLogoActive = useChristmasLogoActive();

  return (
    <span role="img" aria-label="AptRun" className={cn("relative inline-flex items-center", className)}>
      {withCap && isChristmasLogoActive && (
        <ChristmasLogoCap testId={false} className="-left-2 -top-2.5 h-5 w-5" />
      )}
      <img
        src={WORDMARK.src}
        width={WORDMARK.width}
        height={WORDMARK.height}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="block h-[1.75em] w-auto select-none"
      />
    </span>
  );
}
