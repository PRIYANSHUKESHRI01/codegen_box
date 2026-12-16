"use client";

/**
 * Google-Doodle-inspired bespoke vector Santa cap + micro-star accent
 * perched cleanly on the corner of the AptRun monogram in the navbar.
 */
export function ChristmasLogoCap() {
  return (
    <span
      aria-hidden="true"
      data-testid="christmas-logo-cap"
      className="pointer-events-none absolute -left-2 -top-2.5 z-10 h-6 w-6 origin-bottom-right -rotate-12 drop-shadow-[0_2px_4px_rgba(190,18,60,0.28)] transition-transform duration-300 ease-out group-hover:-rotate-[20deg] group-hover:-translate-y-0.5"
    >
      <svg viewBox="0 0 32 32" fill="none" className="h-full w-full">
        <defs>
          <linearGradient id="aptrun-xmas-hat" x1="6" y1="6" x2="25" y2="23" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="45%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#9F1239" />
          </linearGradient>
        </defs>
        {/* Hat body sweeping back */}
        <path
          d="M7 21C7.5 12.2 13.5 6.8 22.5 7.4C24.5 7.5 26.2 9 26.8 11.2C23 11.4 20.8 13.4 20.6 16.5L21 20.8L7 21Z"
          fill="url(#aptrun-xmas-hat)"
        />
        {/* Subtle fold highlight */}
        <path
          d="M11 19C11.6 13.4 15.2 9.6 20.8 9.2"
          stroke="#FDA4AF"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Plush white trim */}
        <rect x="5.2" y="19.2" width="17.8" height="4.4" rx="2.2" fill="#FFFFFF" />
        <rect x="5.2" y="19.2" width="17.8" height="4.4" rx="2.2" stroke="#E2E8F0" strokeWidth="0.6" />
        {/* Pom-pom */}
        <circle cx="26.8" cy="11.8" r="2.9" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
        {/* Tiny champagne sparkle */}
        <path
          d="M27.5 3.5L28.1 5.1L29.7 5.7L28.1 6.3L27.5 7.9L26.9 6.3L25.3 5.7L26.9 5.1L27.5 3.5Z"
          fill="#FBBF24"
        />
      </svg>
    </span>
  );
}
