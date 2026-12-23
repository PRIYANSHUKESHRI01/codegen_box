"use client";

import { Eye } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Compact read-only portal badge shown at the top of standalone AptRun Staff sections
 * when the employee has View/Export access without Edit access.
 */
export function ReadOnlyBanner({ section, className }: { section: string; className?: string }) {
  return (
    <div role="status" className={cn("inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-2xs font-bold text-amber-600 dark:text-amber-300", className)}>
      <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden />
      <span>Read-Only Portal · {section}</span>
    </div>
  );
}
