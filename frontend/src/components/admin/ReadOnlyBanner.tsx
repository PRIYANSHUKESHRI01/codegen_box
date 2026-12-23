"use client";

import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Consistent read-only banner shown on AptRun Staff operational sections when the
 * employee has View/Export access (`permissions`) without Edit access (`read_only_sections`
 * or global `is_read_only_staff`).
 */
export function ReadOnlyBanner({ section, className }: { section: string; className?: string }) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2.5 rounded-control border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2.5 text-2xs text-amber-700 dark:text-amber-300",
        className
      )}
    >
      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden />
      <span>
        <strong className="font-bold">Read-Only Access ({section})</strong> — Viewing and exports are enabled; creating, editing, publishing, and deleting are disabled for your account.
      </span>
    </div>
  );
}
