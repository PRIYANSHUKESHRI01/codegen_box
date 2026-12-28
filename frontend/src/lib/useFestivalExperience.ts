"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { api } from "@/lib/api";
import type { LandingFestival, LandingFestivalConfig } from "@/types/landing";

const MOTION_STORAGE_KEY = "aptrun-festival-motion";
const FESTIVAL_CACHE_KEY = "aptrun-festival-cache";
const MOTION_EVENT = "aptrun:festival-motion";
const STALE_AFTER_MS = 15_000;

declare global {
  interface Window {
    __aptrunFestivalPreload?: Promise<{ festival?: LandingFestival | null } | null>;
  }
}

const DEFAULT_CONFIG: LandingFestivalConfig = {
  intensity: "balanced",
  snow_enabled: true,
  logo_accent: true,
  banner_garland: true,
};

interface FestivalStoreState {
  festival: LandingFestival | null;
  resolved: boolean;
}

const INITIAL_STORE: FestivalStoreState = { festival: null, resolved: false };
let storeState: FestivalStoreState = INITIAL_STORE;
let fetchedAt = 0;
let inFlight: Promise<void> | null = null;
const storeListeners = new Set<() => void>();

function emitStore(next: FestivalStoreState) {
  storeState = next;
  storeListeners.forEach((l) => l());
}

function writeFestivalCache(festival: LandingFestival | null) {
  if (typeof window === "undefined") return;
  try {
    if (festival) {
      window.localStorage.setItem(FESTIVAL_CACHE_KEY, JSON.stringify(festival));
    } else {
      window.localStorage.removeItem(FESTIVAL_CACHE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

function readFestivalCache(): LandingFestival | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(FESTIVAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LandingFestival;
    if (parsed && typeof parsed.key === "string" && parsed.config) {
      return parsed;
    }
  } catch {
    // Ignore malformed cache.
  }
  return null;
}

export function clearFestivalCache(): void {
  storeState = INITIAL_STORE;
  fetchedAt = 0;
  inFlight = null;
  if (typeof window !== "undefined") {
    delete window.__aptrunFestivalPreload;
    writeFestivalCache(null);
  }
}

/**
 * Fast-path fetch for `/public/festival` (single lightweight query/cache on backend).
 * Reuses any `<head>` preload initiated during HTML parse, and updates localStorage warm cache.
 */
export function refreshFestival(): Promise<void> {
  if (inFlight) return inFlight;

  const preload = typeof window !== "undefined" ? window.__aptrunFestivalPreload : undefined;
  if (typeof window !== "undefined") {
    delete window.__aptrunFestivalPreload;
  }

  const req = preload
    ? preload.then((res) => (res && "festival" in res ? res : api.get<{ festival?: LandingFestival | null }>("/public/festival")))
    : api.get<{ festival?: LandingFestival | null }>("/public/festival");

  inFlight = req
    .then((res) => {
      if (!res || typeof res !== "object" || !("festival" in res)) return;
      const nextFestival = res.festival ?? null;
      fetchedAt = Date.now();
      writeFestivalCache(nextFestival);
      emitStore({ festival: nextFestival, resolved: true });
    })
    .catch(() => {
      if (!storeState.resolved) {
        emitStore({ ...storeState, resolved: true });
      }
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

const onFestivalTabVisible = () => {
  if (document.visibilityState === "visible" && Date.now() - fetchedAt > STALE_AFTER_MS) {
    void refreshFestival();
  }
};

function subscribeFestival(listener: () => void): () => void {
  storeListeners.add(listener);

  if (storeListeners.size === 1) {
    if (typeof window !== "undefined" && !storeState.resolved) {
      const warm = readFestivalCache();
      if (warm) {
        storeState = { festival: warm, resolved: false };
      }
    }
    if (!storeState.resolved || Date.now() - fetchedAt > STALE_AFTER_MS) {
      void refreshFestival();
    }
    document.addEventListener("visibilitychange", onFestivalTabVisible);
  }

  return () => {
    storeListeners.delete(listener);
    if (storeListeners.size === 0) {
      document.removeEventListener("visibilitychange", onFestivalTabVisible);
    }
  };
}

const getSnapshot = () => storeState;
const getServerSnapshot = () => INITIAL_STORE;

function readStoredPause(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MOTION_STORAGE_KEY) === "paused";
  } catch {
    return false;
  }
}

export function resetFestivalExperienceForTests(): void {
  storeState = INITIAL_STORE;
  fetchedAt = 0;
  inFlight = null;
  if (typeof window !== "undefined") {
    delete window.__aptrunFestivalPreload;
  }
}

const PUBLIC_FESTIVAL_EXACT_ROUTES = new Set([
  "/",
  "/login",
  "/signup",
  "/aptrun-staff",
  "/about",
  "/colleges",
  "/contact",
  "/pricing",
  "/privacy",
  "/recruiters",
  "/rewards",
  "/students",
  "/terms",
  "/vault",
  "/verify",
]);

const PUBLIC_FESTIVAL_PREFIX_ROUTES = ["/blog", "/features"];

/**
 * True for every visitor-facing route before sign-in/sign-up (landing, marketing,
 * pricing, blog, verify, legal) as well as the login and sign-up pages themselves.
 */
export function isFestivalRoute(pathname: string | null | undefined): boolean {
  if (pathname === null || pathname === undefined || pathname === "") return true;
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (PUBLIC_FESTIVAL_EXACT_ROUTES.has(normalized)) return true;
  return PUBLIC_FESTIVAL_PREFIX_ROUTES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export interface FestivalExperienceState {
  festival: LandingFestival | null;
  isLandingRoute: boolean;
  isFestivalRoute: boolean;
  isChristmas: boolean;
  isNewYear: boolean;
  /** True on ANY route (public, auth, dashboard, admin, arena) while Christmas + logo_accent is active. */
  isChristmasLogoActive: boolean;
  /** True on ANY route while New Year + logo_accent is active. */
  isNewYearLogoActive: boolean;
  config: LandingFestivalConfig;
  osReducedMotion: boolean;
  userPaused: boolean;
  isMotionPaused: boolean;
  setMotionPaused: (paused: boolean) => void;
  toggleMotionPaused: () => void;
}

export function useChristmasLogoActive(): boolean {
  const store = useSyncExternalStore(subscribeFestival, getSnapshot, getServerSnapshot);

  return store.festival?.key === "christmas" && store.festival?.config?.logo_accent !== false;
}

export function useNewYearLogoActive(): boolean {
  const store = useSyncExternalStore(subscribeFestival, getSnapshot, getServerSnapshot);

  return store.festival?.key === "new_year" && store.festival?.config?.logo_accent !== false;
}

/**
 * Coordinates the active seasonal festival theme across all public pre-auth pages,
 * login, and sign-up with:
 *   1. Instant warm-start from localStorage on repeat visits (0ms paint).
 *   2. `<head>` preload + lightweight `/public/festival` fast-path fetch.
 *   3. Synchronization with SuperAdmin toggles on tab focus.
 *   4. OS `prefers-reduced-motion` and visitor pause preference.
 */
export function useFestivalExperience(): FestivalExperienceState {
  const pathname = usePathname();
  const isLandingRoute = pathname === "/" || pathname === null || pathname === "";
  const festivalRoute = isFestivalRoute(pathname);
  const store = useSyncExternalStore(subscribeFestival, getSnapshot, getServerSnapshot);
  const osReducedMotion = !!useReducedMotion();
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    setUserPaused(readStoredPause());
    const sync = () => setUserPaused(readStoredPause());
    window.addEventListener(MOTION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(MOTION_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setMotionPaused = useCallback((paused: boolean) => {
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, paused ? "paused" : "active");
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
    setUserPaused(paused);
    window.dispatchEvent(new Event(MOTION_EVENT));
  }, []);

  const toggleMotionPaused = useCallback(() => {
    setMotionPaused(!readStoredPause());
  }, [setMotionPaused]);

  const festival = festivalRoute ? store.festival : null;
  const isChristmas = festival?.key === "christmas";
  const isNewYear = festival?.key === "new_year";
  const isChristmasLogoActive =
    store.festival?.key === "christmas" && store.festival?.config?.logo_accent !== false;
  const isNewYearLogoActive =
    store.festival?.key === "new_year" && store.festival?.config?.logo_accent !== false;
  const config: LandingFestivalConfig = {
    ...DEFAULT_CONFIG,
    ...(festival?.config ?? {}),
  };

  return {
    festival,
    isLandingRoute,
    isFestivalRoute: festivalRoute,
    isChristmas,
    isNewYear,
    isChristmasLogoActive,
    isNewYearLogoActive,
    config,
    osReducedMotion,
    userPaused,
    isMotionPaused: osReducedMotion || userPaused,
    setMotionPaused,
    toggleMotionPaused,
  };
}
