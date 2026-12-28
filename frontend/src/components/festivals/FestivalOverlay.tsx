"use client";

import { ChristmasSnowCanvas } from "./christmas/ChristmasSnowCanvas";
import { NewYearCanvas } from "./new-year/NewYearCanvas";
import { useFestivalExperience } from "@/lib/useFestivalExperience";

/**
 * Renders the currently active landing-page festival canvas layer.
 * Statically imported so snowfall/stardust starts immediately with zero extra async JS chunk latency.
 */
export function FestivalOverlay() {
  const { isChristmas, isNewYear, config, isMotionPaused } = useFestivalExperience();

  if (config.snow_enabled === false) return null;
  if (isChristmas) {
    return <ChristmasSnowCanvas intensity={config.intensity ?? "balanced"} paused={isMotionPaused} />;
  }
  if (isNewYear) {
    return <NewYearCanvas intensity={config.intensity ?? "balanced"} paused={isMotionPaused} />;
  }

  return null;
}
