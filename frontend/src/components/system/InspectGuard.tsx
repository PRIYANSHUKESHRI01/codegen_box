"use client";

import { useEffect } from "react";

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

/**
 * Global production-only Inspect Shield mounted in RootLayout across every AptRun page.
 * Blocks context-menu "Inspect", DevTools hotkeys, View-Source, and Save-Page shortcuts with
 * zero viewport/extension heuristics so normal users on laptops, desktops, iPads, and phones
 * (at any zoom level, DPI scale, bookmarks bar, or with browser extensions) never experience
 * false-positive lockouts.
 */
export function InspectGuard({ forceEnable }: { forceEnable?: boolean }) {
  const enabled = forceEnable ?? process.env.NODE_ENV === "production";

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

    document.addEventListener("contextmenu", blockContextMenu, true);
    window.addEventListener("keydown", blockKeyShortcuts, true);

    return () => {
      document.removeEventListener("contextmenu", blockContextMenu, true);
      window.removeEventListener("keydown", blockKeyShortcuts, true);
    };
  }, [enabled]);

  return null;
}
