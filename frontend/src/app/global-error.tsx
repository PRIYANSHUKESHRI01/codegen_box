"use client";

import { useEffect, useState } from "react";
import { RefreshCw, AlertTriangle } from "lucide-react";
import { CURRENT_BUILD_ID, isChunkLoadError, performHardReload, purgeBrowserCaches } from "@/lib/releaseSync";

export default function GlobalError({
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
        performHardReload({ targetKey: `global-chunk:${CURRENT_BUILD_ID}` });
      });
    }
  }, [error]);

  const handleHardRefresh = async () => {
    setCleaning(true);
    await purgeBrowserCaches({ clearAuth: false });
    performHardReload({ targetKey: `global-manual:${Date.now()}`, force: true });
  };

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-4 font-sans">
        <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-7 shadow-xl text-center space-y-4">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-extrabold">AptRun needs a quick refresh</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              A recent platform deployment replaced older page chunks. Reload to pull the latest release cleanly.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={cleaning}
              onClick={() => void handleHardRefresh()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cleaning ? "animate-spin" : ""}`} />
              {cleaning ? "Clearing Cache..." : "Clear Cache & Reload"}
            </button>
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
