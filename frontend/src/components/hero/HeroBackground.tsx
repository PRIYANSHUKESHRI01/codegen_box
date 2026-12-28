"use client";

import { useFestivalExperience } from "@/lib/useFestivalExperience";
import { ChristmasHeroAurora } from "@/components/festivals/christmas/ChristmasHeroAurora";
import { NewYearHeroAurora } from "@/components/festivals/new-year/NewYearHeroAurora";

/**
 * Architectural hero backdrop: crisp structural grid + restrained radial spotlight at the horizon
 * so the headline and live product console stay razor-sharp without noisy pastel haze.
 */
export function HeroBackground() {
  const { isChristmas, isNewYear, isMotionPaused } = useFestivalExperience();

  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {/* Subtle architectural grid that fades cleanly outward */}
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.26] [mask-image:radial-gradient(ellipse_62%_52%_at_50%_0%,black,transparent)] dark:opacity-[0.18]" />

      {/* Restrained single top horizon spotlight (Stripe / Vercel style clarity) */}
      <div
        className="absolute inset-x-0 -top-28 mx-auto h-[420px] max-w-5xl rounded-full blur-[90px]"
        style={{
          background:
            "radial-gradient(ellipse 70% 60% at 50% 25%, rgba(var(--accent-primary-rgb), 0.13), rgba(99, 102, 241, 0.06) 55%, transparent 80%)",
        }}
      />

      {isChristmas && <ChristmasHeroAurora paused={isMotionPaused} />}
      {isNewYear && <NewYearHeroAurora paused={isMotionPaused} />}

      <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
}
