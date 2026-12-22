"use client";

import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useResilientNavigation } from "@/lib/useResilientNavigation";
import { popNavTrailTo, type BackTarget } from "@/lib/backNav";
import { cn } from "@/lib/utils";

/**
 * In-page back link that returns the user to where they navigated from (via session navigation trail,
 * `?from=`, or the ROUTE_TREE fallback). Uses `useResilientNavigation` for stall-free client transitions.
 */
export function BackButton({
  target,
  variant = "icon",
  className,
}: {
  target: BackTarget;
  variant?: "icon" | "pill";
  className?: string;
}) {
  const { go, pending } = useResilientNavigation();
  const label = target.label.startsWith("Back to ") ? target.label : `Back to ${target.label}`;

  return (
    <Link
      href={target.href}
      onClick={(event) => {
        // Let the browser handle modified clicks (new tab / window) and non-primary buttons itself.
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        popNavTrailTo(target.href);
        go(target.href);
      }}
      aria-label={label}
      aria-busy={pending}
      title={label}
      data-testid="back-button"
      className={cn(
        variant === "pill"
          ? "group inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface/90 px-3.5 py-1.5 text-xs font-bold text-text-secondary shadow-subtle transition-all duration-150 hover:-translate-x-0.5 hover:border-accent-primary/40 hover:bg-surface hover:text-primary hover:shadow-sm active:scale-[0.98]"
          : "flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] border border-border-subtle text-text-muted transition-all duration-200 hover:border-accent-primary/30 hover:bg-surface-hover hover:text-accent-primary active:scale-95",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary",
        pending && "cursor-wait",
        className
      )}
    >
      {pending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-primary" aria-hidden />
      ) : (
        <ArrowLeft
          className={cn(
            variant === "pill" ? "h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" : "h-4 w-4"
          )}
          aria-hidden
        />
      )}
      {variant === "pill" && <span>{label}</span>}
    </Link>
  );
}
