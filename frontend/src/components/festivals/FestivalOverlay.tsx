"use client";

import { ChristmasSnowCanvas } from "./christmas/ChristmasSnowCanvas";
import { useFestivalExperience } from "@/lib/useFestivalExperience";

/**
 * Renders the currently active landing-page festival canvas layer.
 * Statically imported so snowfall starts immediately with zero extra async JS chunk latency.
 */
export function FestivalOverlay() {
  const { isChristmas, config, isMotionPaused } = useFestivalExperience();

  if (!isChristmas) return null;
  if (config.snow_enabled === false) return null;

  return <ChristmasSnowCanvas intensity={config.intensity ?? "balanced"} paused={isMotionPaused} />;
}
