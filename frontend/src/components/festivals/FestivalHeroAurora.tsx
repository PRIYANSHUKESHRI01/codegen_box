"use client";

import { ChristmasHeroAurora } from "./christmas/ChristmasHeroAurora";
import { useFestivalExperience } from "@/lib/useFestivalExperience";

/**
 * Renders the active seasonal hero aurora layer inside public/marketing hero backdrops.
 */
export function FestivalHeroAurora() {
  const { isChristmas, isMotionPaused } = useFestivalExperience();

  if (!isChristmas) return null;

  return <ChristmasHeroAurora paused={isMotionPaused} />;
}
