"use client";

/**
 * Restrained winter pine-emerald & champagne-gold aurora tint + subtle twinkling micro-stars
 * layered inside HeroBackground when Christmas is active.
 */
export function ChristmasHeroAurora({ paused }: { paused: boolean }) {
  const stars = [
    { left: "14%", top: "14%", delay: "0s" },
    { left: "26%", top: "24%", delay: "0.9s" },
    { left: "73%", top: "18%", delay: "0.4s" },
    { left: "86%", top: "28%", delay: "1.3s" },
    { left: "42%", top: "10%", delay: "1.7s" },
    { left: "61%", top: "12%", delay: "0.7s" },
  ];

  return (
    <div aria-hidden="true" data-testid="christmas-hero-aurora" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-28 left-[16%] h-[360px] w-[420px] rounded-full bg-emerald-500/12 blur-[105px] dark:bg-emerald-500/15" />
      <div className="absolute -top-20 right-[14%] h-[340px] w-[400px] rounded-full bg-rose-500/10 blur-[105px] dark:bg-rose-500/12" />
      <div className="absolute left-1/2 top-[16%] h-[240px] w-[480px] -translate-x-1/2 rounded-full bg-amber-300/10 blur-[100px] dark:bg-amber-300/10" />

      {stars.map((s, idx) => (
        <svg
          key={idx}
          viewBox="0 0 16 16"
          className={paused ? "absolute h-3 w-3 opacity-40" : "va-twinkle absolute h-3 w-3"}
          style={{ left: s.left, top: s.top, animationDelay: s.delay }}
        >
          <path
            d="M8 1L9.4 6.6L15 8L9.4 9.4L8 15L6.6 9.4L1 8L6.6 6.6L8 1Z"
            className="fill-amber-400/75 dark:fill-amber-200/80"
          />
        </svg>
      ))}
    </div>
  );
}
