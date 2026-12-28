"use client";

/**
 * Refined midnight-indigo & champagne-gold celebration aurora + twinkling 4-point starlets
 * layered inside HeroBackground when the New Year festival is active.
 */
export function NewYearHeroAurora({ paused }: { paused: boolean }) {
  const stars = [
    { left: "12%", top: "14%", delay: "0s", size: "h-3.5 w-3.5" },
    { left: "24%", top: "24%", delay: "0.7s", size: "h-2.5 w-2.5" },
    { left: "75%", top: "16%", delay: "0.3s", size: "h-3.5 w-3.5" },
    { left: "88%", top: "26%", delay: "1.1s", size: "h-2.5 w-2.5" },
    { left: "40%", top: "9%", delay: "1.5s", size: "h-3 w-3" },
    { left: "62%", top: "11%", delay: "0.5s", size: "h-3 w-3" },
  ];

  return (
    <div aria-hidden="true" data-testid="new-year-hero-aurora" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-28 left-[14%] h-[360px] w-[420px] rounded-full bg-amber-400/14 blur-[105px] dark:bg-amber-400/16" />
      <div className="absolute -top-20 right-[14%] h-[340px] w-[400px] rounded-full bg-indigo-500/14 blur-[105px] dark:bg-indigo-500/16" />
      <div className="absolute left-1/2 top-[14%] h-[240px] w-[480px] -translate-x-1/2 rounded-full bg-emerald-400/10 blur-[100px] dark:bg-emerald-400/10" />

      {stars.map((s, idx) => (
        <svg
          key={idx}
          viewBox="0 0 16 16"
          className={`${paused ? "absolute opacity-45" : "va-twinkle absolute"} ${s.size}`}
          style={{ left: s.left, top: s.top, animationDelay: s.delay }}
        >
          <path
            d="M8 1L9.4 6.6L15 8L9.4 9.4L8 15L6.6 9.4L1 8L6.6 6.6L8 1Z"
            className="fill-amber-400/85 dark:fill-amber-200/85"
          />
        </svg>
      ))}
    </div>
  );
}
