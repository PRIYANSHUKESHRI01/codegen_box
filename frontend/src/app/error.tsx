"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, AlertTriangle } from "lucide-react";
import { CURRENT_BUILD_ID, isChunkLoadError, performHardReload, purgeBrowserCaches } from "@/lib/releaseSync";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [cleaning, setCleaning] = useState(false);

  useEffect(() => {
    if (isChunkLoadError(error)) {
      void purgeBrowserCaches({ clearAuth: false }).then(() => {
        performHardReload({ targetKey: `err-chunk:${CURRENT_BUILD_ID}` });
      });
    }
  }, [error]);

  const handleHardRefresh = async () => {
    setCleaning(true);
    await purgeBrowserCaches({ clearAuth: false });
    performHardReload({ targetKey: `manual:${Date.now()}`, force: true });
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full rounded-3xl border border-border-subtle bg-surface p-7 shadow-xl text-center space-y-4">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 border border-amber-500/25">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-primary">Something went out of sync</h2>
          <p className="text-xs text-text-secondary leading-relaxed">
            If AptRun was just updated while this tab was open, clearing your cached view will load the latest version immediately.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            disabled={cleaning}
            onClick={() => void handleHardRefresh()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent-primary px-4 py-2 text-xs font-bold text-white hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${cleaning ? "animate-spin" : ""}`} />
            {cleaning ? "Clearing Cache..." : "Clear Cache & Reload"}
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated px-4 py-2 text-xs font-bold text-primary hover:bg-surface-hover transition-colors cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle px-4 py-2 text-xs font-semibold text-text-secondary hover:text-primary transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
