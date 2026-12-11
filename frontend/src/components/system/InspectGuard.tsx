"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { isMobilePhoneDevice } from "@/lib/device/largerScreen";

const DEVTOOLS_DIMENSION_THRESHOLD = 160;
const DEBUGGER_TIMING_THRESHOLD_MS = 120;

export function isInspectShortcut(e: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">): boolean {
  const key = (e.key || "").toUpperCase();
  const code = (e.code || "").toUpperCase();

  // F12
  if (key === "F12" || code === "F12") return true;

  const hasCtrlOrMeta = e.ctrlKey || e.metaKey;

  // Ctrl+Shift+I / J / C / K / M / E (DevTools, Console, Picker, Network) or Cmd+Option+... (macOS)
  if (hasCtrlOrMeta && (e.shiftKey || e.altKey)) {
    if (["I", "J", "C", "K", "M", "E"].includes(key) || ["KEYI", "KEYJ", "KEYC", "KEYK", "KEYM", "KEYE"].includes(code)) {
      return true;
    }
  }

  // Ctrl+U / Cmd+U / Cmd+Option+U (View Source) & Ctrl+S / Cmd+S (Save Page HTML)
  if (hasCtrlOrMeta && !e.shiftKey) {
    if (key === "U" || code === "KEYU" || key === "S" || code === "KEYS") {
      return true;
    }
  }

  // ContextMenu key or Shift+F10 (opens browser context menu with "Inspect" via keyboard) & Firefox Shift+F7/F5
  if (key === "CONTEXTMENU" || code === "CONTEXTMENU") {
    return true;
  }
  if (e.shiftKey && !hasCtrlOrMeta && (key === "F10" || code === "F10" || key === "F7" || code === "F7" || key === "F5" || code === "F5")) {
    return true;
  }

  return false;
}

export function isDevToolsViewportOpen(): boolean {
  if (typeof window === "undefined") return false;
  // Mobile/tablet browsers have dynamic toolbars, notches, and address bars that make
  // outerHeight - innerHeight > 160 constantly; never trigger DevTools viewport heuristics on mobile.
  if (isMobilePhoneDevice()) return false;
  if (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0 && window.innerWidth < 1024) {
    return false;
  }
  if (window.outerWidth <= 0 || window.outerHeight <= 0) return false;

  const scale = window.visualViewport?.scale ?? 1;
  if (scale !== 1) return false;

  const widthDiff = window.outerWidth - window.innerWidth;
  const heightDiff = window.outerHeight - window.innerHeight;
  return widthDiff > DEVTOOLS_DIMENSION_THRESHOLD || heightDiff > DEVTOOLS_DIMENSION_THRESHOLD;
}

/**
 * Global production-only Inspect & DevTools Shield mounted in RootLayout across every AptRun page.
 * Blocks context menus, DevTools/View-Source shortcuts, and masks the viewport if DevTools is opened.
 */
export function InspectGuard({ forceEnable }: { forceEnable?: boolean }) {
  const enabled = forceEnable ?? process.env.NODE_ENV === "production";
  const [devtoolsOpen, setDevtoolsOpen] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const blockContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const blockKeyShortcuts = (e: KeyboardEvent) => {
      if (isInspectShortcut(e)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
      }
    };

    let probeHits = 0;
    const probeTarget = /./;
    try {
      probeTarget.toString = () => {
        probeHits += 1;
        return "";
      };
    } catch {
      // Ignore if RegExp.prototype is frozen
    }

    const isMobileEnv = () =>
      isMobilePhoneDevice() ||
      (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0 && window.innerWidth < 1024);

    // Lightweight O(1) viewport check for window resize (zero allocations, zero jank)
    const checkViewportResize = () => {
      if (isMobileEnv()) {
        setDevtoolsOpen(false);
        return;
      }
      if (isDevToolsViewportOpen()) {
        setDevtoolsOpen(true);
      } else {
        setDevtoolsOpen((prev) => (prev ? false : prev));
      }
    };

    // Periodic check for both docked and undocked DevTools (paused on hidden tabs)
    const checkDevTools = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      if (isMobileEnv()) {
        setDevtoolsOpen(false);
        return;
      }

      let detected = isDevToolsViewportOpen();

      // Undocked DevTools console-inspection probe using reusable RegExp (zero DOM/Image allocation)
      if (!detected) {
        try {
          const before = probeHits;
          globalThis["console"]?.debug?.(probeTarget);
          if (probeHits > before) {
            detected = true;
          }
        } catch {
          // Ignore probe errors in restricted environments
        }
      }

      if (!detected) {
        const start = performance.now();
        // eslint-disable-next-line no-debugger
        debugger;
        if (performance.now() - start > DEBUGGER_TIMING_THRESHOLD_MS) {
          detected = true;
        }
      }

      if (detected) {
        try {
          globalThis["console"]?.clear?.();
        } catch {
          // Ignore console restriction errors
        }
      }
      setDevtoolsOpen(detected);
    };

    document.addEventListener("contextmenu", blockContextMenu, true);
    window.addEventListener("keydown", blockKeyShortcuts, true);
    window.addEventListener("resize", checkViewportResize, { passive: true });

    checkDevTools();
    const intervalId = window.setInterval(checkDevTools, 2500);

    return () => {
      document.removeEventListener("contextmenu", blockContextMenu, true);
      window.removeEventListener("keydown", blockKeyShortcuts, true);
      window.removeEventListener("resize", checkViewportResize);
      window.clearInterval(intervalId);
    };
  }, [enabled]);

  if (!enabled || !devtoolsOpen) {
    return null;
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Developer tools blocked"
      className="fixed inset-0 z-[2147483647] flex flex-col items-center justify-center bg-slate-950/98 px-6 text-center text-white backdrop-blur-md select-none"
    >
      <div className="max-w-md space-y-4 rounded-2xl border border-rose-500/40 bg-slate-900 p-8 shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-500/15 text-rose-400">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-extrabold tracking-tight text-white">
          Inspection Disabled on AptRun
        </h2>
        <p className="text-sm leading-relaxed text-slate-300">
          Developer Tools and page inspection are restricted to protect platform integrity. Please close Developer Tools to continue using AptRun.
        </p>
      </div>
    </div>
  );
}
