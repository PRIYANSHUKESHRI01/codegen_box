"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { API_URL } from "@/lib/api";
import {
  CURRENT_BUILD_ID,
  RELEASE_SYNC_EVENT,
  type ReleaseSyncDetail,
  checkBuildMetaMismatch,
  checkServerClientVersion,
  cleanReloadQueryParam,
  isChunkLoadError,
  isExamProtectedRoute,
  performHardReload,
  purgeBrowserCaches,
} from "@/lib/releaseSync";

const VERSION_CHECK_THROTTLE_MS = 20_000;
const BACKGROUND_CHECK_INTERVAL_MS = 60_000;

/**
 * Mounted once inside AuthProvider:
 * 1. Auto-recovers from stale Next.js ChunkLoadErrors after a deployment.
 * 2. Detects new frontend builds (`/build-meta.json`) & backend cache/logout epochs.
 * 3. Automatically clears browser caches & reloads cleanly — while safely deferring
 *    soft reloads whenever a student is inside a proctored exam or fullscreen room.
 */
export function ClientReleaseGuard() {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const lastCheckAtRef = useRef(0);
  const pendingSoftUpdateRef = useRef<ReleaseSyncDetail | null>(null);
  const applyingRef = useRef(false);
  const [manualUpdateBanner, setManualUpdateBanner] = useState<ReleaseSyncDetail | null>(null);

  const applyReleaseSync = useCallback(async (detail: ReleaseSyncDetail, forceImmediate = false) => {
    if (applyingRef.current) return;

    const isLogout = detail.mode === "force_logout";
    if (!isLogout && !forceImmediate && detail.mode !== "chunk_error" && isExamProtectedRoute(pathnameRef.current)) {
      pendingSoftUpdateRef.current = detail;
      return;
    }

    applyingRef.current = true;
    try {
      await purgeBrowserCaches({
        clearAuth: isLogout,
        notice: detail.notice,
      });

      const reloaded = performHardReload({
        targetKey: detail.targetKey,
        redirectTo: isLogout ? "/login" : undefined,
        force: forceImmediate,
      });

      if (!reloaded) {
        applyingRef.current = false;
        setManualUpdateBanner(detail);
      }
    } catch {
      applyingRef.current = false;
      setManualUpdateBanner(detail);
    }
  }, []);

  const runVersionProbe = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastCheckAtRef.current < VERSION_CHECK_THROTTLE_MS) return;
    lastCheckAtRef.current = now;

    if (CURRENT_BUILD_ID !== "dev") {
      void checkBuildMetaMismatch();
    }
    void checkServerClientVersion(API_URL);
  }, []);

  useEffect(() => {
    cleanReloadQueryParam();
    runVersionProbe(true);
  }, [runVersionProbe]);

  // Flush any deferred soft update as soon as the student exits an exam route.
  useEffect(() => {
    if (pendingSoftUpdateRef.current && !isExamProtectedRoute(pathname)) {
      const pending = pendingSoftUpdateRef.current;
      pendingSoftUpdateRef.current = null;
      void applyReleaseSync(pending);
      return;
    }
    runVersionProbe(false);
  }, [pathname, applyReleaseSync, runVersionProbe]);

  // Also flush deferred soft update when leaving fullscreen after an exam.
  useEffect(() => {
    const onFullscreenChange = () => {
      if (pendingSoftUpdateRef.current && !isExamProtectedRoute(pathnameRef.current)) {
        const pending = pendingSoftUpdateRef.current;
        pendingSoftUpdateRef.current = null;
        void applyReleaseSync(pending);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [applyReleaseSync]);

  useEffect(() => {
    const onSyncEvent = (event: Event) => {
      const custom = event as CustomEvent<ReleaseSyncDetail>;
      if (!custom.detail) return;
      void applyReleaseSync(custom.detail);
    };

    const onWindowError = (event: ErrorEvent) => {
      if (isChunkLoadError(event.error ?? event.message)) {
        void applyReleaseSync(
          {
            mode: "chunk_error",
            targetKey: `chunk:${CURRENT_BUILD_ID}`,
            notice: "Updating AptRun assets to the latest release...",
          },
          false
        );
      }
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (isChunkLoadError(event.reason)) {
        void applyReleaseSync(
          {
            mode: "chunk_error",
            targetKey: `chunk:${CURRENT_BUILD_ID}`,
            notice: "Updating AptRun assets to the latest release...",
          },
          false
        );
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        runVersionProbe(false);
      }
    };

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        runVersionProbe(false);
      }
    }, BACKGROUND_CHECK_INTERVAL_MS);

    window.addEventListener(RELEASE_SYNC_EVENT, onSyncEvent);
    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener(RELEASE_SYNC_EVENT, onSyncEvent);
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [applyReleaseSync, runVersionProbe]);

  if (!manualUpdateBanner) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] flex items-center gap-3 rounded-2xl border border-indigo-500/35 bg-surface/95 backdrop-blur-md px-4 py-2.5 shadow-[0_18px_40px_-10px_rgba(79,70,229,0.35)]"
    >
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 shrink-0">
        <Sparkles className="h-3.5 w-3.5" />
      </span>
      <span className="text-xs font-semibold text-primary">
        {manualUpdateBanner.notice || "A new AptRun version is ready."}
      </span>
      <button
        type="button"
        onClick={() => void applyReleaseSync(manualUpdateBanner, true)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
      >
        <RefreshCw className="h-3 w-3" />
        Refresh Now
      </button>
      <button
        type="button"
        aria-label="Dismiss update banner"
        onClick={() => setManualUpdateBanner(null)}
        className="rounded-lg p-1 text-text-muted hover:text-primary hover:bg-elevated transition-colors"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
