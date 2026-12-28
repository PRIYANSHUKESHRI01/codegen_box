"use client";

import { ThemeSwitch } from "./ThemeSwitch";

interface ThemeToggleProps {
  className?: string;
  showLabels?: boolean;
  compact?: boolean;
}

/**
 * Legacy export kept for compatibility; delegates to the unified single-button ThemeSwitch.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  return <ThemeSwitch className={className} />;
}
