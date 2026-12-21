"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface ChristmasLogoCapProps {
  /** Override `data-testid`, or pass `false` to omit (e.g., secondary footer lockups). */
  testId?: string | false;
  className?: string;
}

/**
 * Google-Doodle-inspired bespoke vector Santa cap + micro-star accent
 * perched on the top-left post of the AptRun monogram and tilted to the left.
 */
export function ChristmasLogoCap({ testId = "christmas-logo-cap", className }: ChristmasLogoCapProps = {}) {
  const gradientId = useId();

  return (
    <span
      aria-hidden="true"
      {...(testId ? { "data-testid": testId } : {})}
      className={cn(
        "pointer-events-none absolute -left-1 -top-3 z-10 h-6 w-6 origin-[56%_67%] -rotate-[14deg] drop-shadow-[0_2px_4px_rgba(190,18,60,0.28)] transition-transform duration-300 ease-out group-hover:-rotate-[22deg] group-hover:-translate-y-0.5",
        className
      )}
    >
      <svg viewBox="0 0 32 32" fill="none" className="h-full w-full">
        <defs>
          <linearGradient id={gradientId} x1="26" y1="6" x2="7" y2="23" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="45%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#9F1239" />
          </linearGradient>
        </defs>
        {/* Hat body sweeping back and draping to the left */}
        <path
          d="M25 21C24.5 12.2 18.5 6.8 9.5 7.4C7.5 7.5 5.8 9 5.2 11.2C9 11.4 11.2 13.4 11.4 16.5L11 20.8L25 21Z"
          fill={`url(#${gradientId})`}
        />
        {/* Subtle fold highlight */}
        <path
          d="M21 19C20.4 13.4 16.8 9.6 11.2 9.2"
          stroke="#FDA4AF"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Plush white trim */}
        <rect x="9" y="19.2" width="17.8" height="4.4" rx="2.2" fill="#FFFFFF" />
        <rect x="9" y="19.2" width="17.8" height="4.4" rx="2.2" stroke="#E2E8F0" strokeWidth="0.6" />
        {/* Pom-pom on the left tip */}
        <circle cx="5.2" cy="11.8" r="2.9" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
        {/* Tiny champagne sparkle */}
        <path
          d="M4.5 3.5L5.1 5.1L6.7 5.7L5.1 6.3L4.5 7.9L3.9 6.3L2.3 5.7L3.9 5.1L4.5 3.5Z"
          fill="#FBBF24"
        />
      </svg>
    </span>
  );
}
