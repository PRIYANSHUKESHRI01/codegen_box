"use client";

import { ChristmasHeroAurora } from "./christmas/ChristmasHeroAurora";
import { NewYearHeroAurora } from "./new-year/NewYearHeroAurora";
import { useFestivalExperience } from "@/lib/useFestivalExperience";

/**
 * Renders the active seasonal hero aurora layer inside public/marketing hero backdrops.
 */
export function FestivalHeroAurora() {
  const { isChristmas, isNewYear, isMotionPaused } = useFestivalExperience();

  if (isChristmas) return <ChristmasHeroAurora paused={isMotionPaused} />;
  if (isNewYear) return <NewYearHeroAurora paused={isMotionPaused} />;

  return null;
}
