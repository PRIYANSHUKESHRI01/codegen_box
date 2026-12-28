"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { HpCard, HpSkeleton, HpSkeletonCards, HpSkeletonRows, hpBtn } from "@/components/portal/kit";
import { cn } from "@/lib/utils";

export function LearningCentreError({
  title = "Couldn’t load this section",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <HpCard spotlight={false} role="alert" className={cn("p-8 sm:p-10 text-center space-y-4", className)}>
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-status-danger/25 bg-status-danger/10 text-status-danger">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-extrabold text-primary">{title}</h3>
        <p className="mx-auto max-w-md text-xs font-medium text-text-secondary">{message}</p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className={hpBtn("secondary", "sm")}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Try again
        </button>
      )}
    </HpCard>
  );
}

export function LearningCentreSkeleton({ variant = "cards" }: { variant?: "cards" | "list" | "vocabulary" }) {
  if (variant === "list") {
    return (
      <div className="space-y-4" role="status" aria-label="Loading">
        <HpCard spotlight={false} className="p-5 space-y-3">
          <div className="flex items-center gap-3">
            <HpSkeleton className="h-12 w-12 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <HpSkeleton className="h-4 w-48" />
              <HpSkeleton className="h-3 w-72 max-w-full" />
            </div>
          </div>
        </HpCard>
        <HpSkeletonRows rows={5} />
      </div>
    );
  }

  if (variant === "vocabulary") {
    return (
      <div className="space-y-6" role="status" aria-label="Loading">
        <div className="grid gap-4 lg:grid-cols-3">
          <HpCard spotlight={false} className="p-6 space-y-4 lg:col-span-2">
            <div className="flex items-center gap-5">
              <HpSkeleton className="h-28 w-28 rounded-full shrink-0" />
              <div className="flex-1 space-y-2.5">
                <HpSkeleton className="h-6 w-56 max-w-full" />
                <HpSkeleton className="h-4 w-80 max-w-full" />
                <HpSkeleton className="h-11 w-44 rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <HpSkeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
          </HpCard>
          <HpCard spotlight={false} className="p-5 space-y-3">
            <HpSkeleton className="h-4 w-28" />
            <HpSkeleton className="h-8 w-40" />
            <HpSkeleton className="h-4 w-full" />
            <HpSkeleton className="h-12 w-full rounded-xl" />
          </HpCard>
        </div>
        <HpSkeletonCards count={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      <HpCard spotlight={false} className="p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-4">
          <HpSkeleton className="h-14 w-14 rounded-2xl shrink-0" />
          <div className="flex-1 space-y-2.5">
            <HpSkeleton className="h-4 w-32 rounded-full" />
            <HpSkeleton className="h-7 w-72 max-w-full" />
            <HpSkeleton className="h-4 w-96 max-w-full" />
          </div>
        </div>
      </HpCard>
      <HpSkeletonCards count={6} />
    </div>
  );
}
