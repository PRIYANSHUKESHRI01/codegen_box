"use client";

import { useSyncExternalStore } from "react";
import { api, API_URL } from "@/lib/api";

export type ConsentCategoryKey = "necessary" | "functional" | "analytics" | "marketing";
export type ConsentAction = "accept_all" | "reject_all" | "custom" | "gpc_auto" | "withdraw";
export type ConsentSource = "banner" | "preferences_modal" | "footer_link" | "settings" | "gpc_signal";

export interface CookieConsentPreferences {
  necessary: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
}

export interface CookieInventoryItem {
  name: string;
  provider: string;
  purpose: string;
  retention: string;
}

export interface CookieCategoryMeta {
  key: ConsentCategoryKey;
  title: string;
  required: boolean;
  default: boolean;
  description: string;
  cookies: CookieInventoryItem[];
}

export interface CookieConsentState {
  policyVersion: string;
  visitorId: string;
  receiptId: string | null;
  action: ConsentAction | null;
  preferences: CookieConsentPreferences;
  consentedAt: string | null;
  expiresAt: string | null;
  gpcDetected: boolean;
  dntDetected: boolean;
}

export const CURRENT_POLICY_VERSION = "2026-12";
export const CONSENT_STORAGE_KEY = "aptrun_cookie_consent";
export const CONSENT_COOKIE_NAME = "aptrun_cookie_consent";
export const VISITOR_COOKIE_NAME = "aptrun_cid";
const CONSENT_TTL_SECONDS = 365 * 24 * 60 * 60;

export const DEFAULT_COOKIE_CATEGORIES: CookieCategoryMeta[] = [
  {
    key: "necessary",
    title: "Strictly Necessary",
    required: true,
    default: true,
    description:
      "Essential for authentication, session security, exam proctoring integrity, and storing your privacy choices. Cannot be disabled.",
    cookies: [
      { name: "aptrun_token", provider: "AptRun", purpose: "Encrypted session token for signed-in users.", retention: "30 days" },
      { name: "aptrun_cookie_consent", provider: "AptRun", purpose: "Remembers your cookie consent preferences and receipt ID.", retention: "12 months" },
      { name: "aptrun_cid", provider: "AptRun", purpose: "Anonymous consent-receipt correlation identifier.", retention: "12 months" },
    ],
  },
  {
    key: "functional",
    title: "Functional & Preferences",
    required: false,
    default: false,
    description:
      "Remembers your light/dark display theme, coding editor language preferences, and AptBot support continuity.",
    cookies: [
      { name: "aptrun-theme", provider: "AptRun", purpose: "Stores your light or dark display preference.", retention: "Persistent" },
      { name: "aptrun_editor_prefs", provider: "AptRun", purpose: "Remembers preferred coding language and workspace layout.", retention: "Persistent" },
    ],
  },
  {
    key: "analytics",
    title: "Analytics & Performance",
    required: false,
    default: false,
    description:
      "Helps us measure page reliability, learning engagement, and feature performance so we can improve AptRun.",
    cookies: [
      { name: "aptrun-visit", provider: "AptRun", purpose: "Tracks navigation timing and scroll depth for product reliability.", retention: "Session (30 min idle)" },
      { name: "_ga / _ga_*", provider: "Google / Firebase", purpose: "Aggregated usage and latency telemetry when Google Analytics is active.", retention: "Up to 13 months" },
    ],
  },
  {
    key: "marketing",
    title: "Marketing & Personalization",
    required: false,
    default: false,
    description:
      "Measures campaign effectiveness and tailors relevant placement drives, hackathons, and skill programs.",
    cookies: [
      { name: "aptrun_utm_attribution", provider: "AptRun", purpose: "Attributes campus campaign and referral sign-ups.", retention: "30 days" },
    ],
  },
];

const EXAM_AND_PROCTOR_PREFIXES = [
  "/proctor-cam",
  "/dashboard/interviews/session",
  "/dashboard/vault-interviews/session",
  "/dashboard/soft-skills/session",
  "/dashboard/core/session",
];

export function isExamOrProctorRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (EXAM_AND_PROCTOR_PREFIXES.some((p) => pathname.startsWith(p))) return true;
  // Live coding contest problem workspace (/dashboard/contests/<slug>/problems/<id>)
  if (/^\/dashboard\/contests\/[^/]+\/problems\//.test(pathname)) return true;
  return false;
}

export function detectGpcSignal(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

export function detectDntSignal(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return navigator.doNotTrack === "1" || (window as Window & { doNotTrack?: string }).doNotTrack === "1";
}

function generateId(prefix = "cid"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const target = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      try {
        return decodeURIComponent(trimmed.slice(target.length));
      } catch {
        return trimmed.slice(target.length);
      }
    }
  }
  return null;
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === "undefined") return;
  const secure = typeof window !== "undefined" && window.location?.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

function expireCookie(name: string): void {
  if (typeof document === "undefined") return;
  const parts = [`${name}=; Path=/; Max-Age=0; SameSite=Lax`];
  if (typeof window !== "undefined" && window.location?.hostname) {
    const host = window.location.hostname;
    parts.push(`${name}=; Path=/; Domain=${host}; Max-Age=0; SameSite=Lax`);
    const dotDomain = host.includes(".") ? `.${host.replace(/^\.+/, "")}` : null;
    if (dotDomain) parts.push(`${name}=; Path=/; Domain=${dotDomain}; Max-Age=0; SameSite=Lax`);
  }
  parts.forEach((c) => {
    document.cookie = c;
  });
}

export function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "cid_ssr";
  const fromCookie = readCookie(VISITOR_COOKIE_NAME);
  if (fromCookie && /^[A-Za-z0-9_-]{8,64}$/.test(fromCookie)) {
    return fromCookie;
  }
  try {
    const fromStorage = window.localStorage.getItem(VISITOR_COOKIE_NAME);
    if (fromStorage && /^[A-Za-z0-9_-]{8,64}$/.test(fromStorage)) {
      writeCookie(VISITOR_COOKIE_NAME, fromStorage, CONSENT_TTL_SECONDS);
      return fromStorage;
    }
  } catch {
    /* ignore */
  }
  const fresh = generateId("cid");
  writeCookie(VISITOR_COOKIE_NAME, fresh, CONSENT_TTL_SECONDS);
  try {
    window.localStorage.setItem(VISITOR_COOKIE_NAME, fresh);
  } catch {
    /* ignore */
  }
  return fresh;
}

export function syncGoogleConsentMode(prefs: CookieConsentPreferences, isDefault = false): void {
  if (typeof window === "undefined") return;
  const w = window as Window & {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  };
  w.dataLayer = w.dataLayer || [];
  const callGtag =
    typeof w.gtag === "function"
      ? w.gtag
      : (...args: unknown[]) => {
          w.dataLayer?.push(args);
        };

  callGtag("consent", isDefault ? "default" : "update", {
    security_storage: "granted",
    functionality_storage: prefs.functional ? "granted" : "denied",
    personalization_storage: prefs.functional ? "granted" : "denied",
    analytics_storage: prefs.analytics ? "granted" : "denied",
    ad_storage: prefs.marketing ? "granted" : "denied",
    ad_user_data: prefs.marketing ? "granted" : "denied",
    ad_personalization: prefs.marketing ? "granted" : "denied",
  });
}

function enforceCategorySideEffects(prefs: CookieConsentPreferences): void {
  if (typeof window === "undefined") return;
  if (!prefs.analytics) {
    expireCookie("_ga");
    expireCookie("_gid");
    expireCookie("_gat");
    try {
      window.sessionStorage.removeItem("aptrun-visit");
    } catch {
      /* ignore */
    }
  }
  if (!prefs.marketing) {
    expireCookie("aptrun_utm_attribution");
    try {
      window.localStorage.removeItem("aptrun_utm_attribution");
    } catch {
      /* ignore */
    }
  }
}

function emptyState(policyVersion = CURRENT_POLICY_VERSION): CookieConsentState {
  return {
    policyVersion,
    visitorId: typeof window !== "undefined" ? getOrCreateVisitorId() : "cid_ssr",
    receiptId: null,
    action: null,
    preferences: {
      necessary: true,
      functional: false,
      analytics: false,
      marketing: false,
    },
    consentedAt: null,
    expiresAt: null,
    gpcDetected: detectGpcSignal(),
    dntDetected: detectDntSignal(),
  };
}

function parseStoredConsent(): CookieConsentState | null {
  if (typeof window === "undefined") return null;
  const candidates: string[] = [];
  const fromCookie = readCookie(CONSENT_COOKIE_NAME);
  if (fromCookie) candidates.push(fromCookie);
  try {
    const fromLs = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (fromLs) candidates.push(fromLs);
  } catch {
    /* ignore */
  }

  for (const raw of candidates) {
    try {
      const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
      if (!parsed || typeof parsed !== "object" || !parsed.preferences) continue;
      if (parsed.policyVersion !== CURRENT_POLICY_VERSION) continue;
      if (parsed.expiresAt && Date.parse(parsed.expiresAt) <= Date.now()) continue;

      return {
        policyVersion: CURRENT_POLICY_VERSION,
        visitorId: typeof parsed.visitorId === "string" && parsed.visitorId ? parsed.visitorId : getOrCreateVisitorId(),
        receiptId: typeof parsed.receiptId === "string" ? parsed.receiptId : null,
        action: parsed.action ?? null,
        preferences: {
          necessary: true,
          functional: Boolean(parsed.preferences.functional),
          analytics: Boolean(parsed.preferences.analytics),
          marketing: Boolean(parsed.preferences.marketing),
        },
        consentedAt: typeof parsed.consentedAt === "string" ? parsed.consentedAt : null,
        expiresAt: typeof parsed.expiresAt === "string" ? parsed.expiresAt : null,
        gpcDetected: Boolean(parsed.gpcDetected ?? detectGpcSignal()),
        dntDetected: Boolean(parsed.dntDetected ?? detectDntSignal()),
      };
    } catch {
      /* continue */
    }
  }
  return null;
}

function persistLocalState(state: CookieConsentState): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(state);
  writeCookie(CONSENT_COOKIE_NAME, serialized, CONSENT_TTL_SECONDS);
  writeCookie(VISITOR_COOKIE_NAME, state.visitorId, CONSENT_TTL_SECONDS);
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serialized);
    window.localStorage.setItem(VISITOR_COOKIE_NAME, state.visitorId);
  } catch {
    /* ignore */
  }
}

// ── Reactive External Store ────────────────────────────────────────────────────────────────────────

interface ConsentSnapshot {
  hydrated: boolean;
  decided: boolean;
  bannerVisible: boolean;
  modalOpen: boolean;
  saving: boolean;
  state: CookieConsentState;
  categories: CookieCategoryMeta[];
}

const DEFAULT_SNAPSHOT: ConsentSnapshot = {
  hydrated: false,
  decided: false,
  bannerVisible: false,
  modalOpen: false,
  saving: false,
  state: emptyState(),
  categories: DEFAULT_COOKIE_CATEGORIES,
};

let currentSnapshot: ConsentSnapshot = DEFAULT_SNAPSHOT;
const listeners = new Set<() => void>();

function emitSnapshot(patch: Partial<ConsentSnapshot>): void {
  currentSnapshot = { ...currentSnapshot, ...patch };
  listeners.forEach((fn) => fn());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): ConsentSnapshot {
  return currentSnapshot;
}

export function initializeCookieConsent(): void {
  if (typeof window === "undefined" || currentSnapshot.hydrated) return;

  const stored = parseStoredConsent();
  const gpc = detectGpcSignal();
  const dnt = detectDntSignal();

  if (stored) {
    syncGoogleConsentMode(stored.preferences, true);
    enforceCategorySideEffects(stored.preferences);
    emitSnapshot({
      hydrated: true,
      decided: true,
      bannerVisible: false,
      state: stored,
    });
    return;
  }

  // If GPC is active on first visit, respect it immediately on the wire while keeping
  // the user informed (or auto-record non-essential opt-out receipt).
  const initialState = emptyState();
  syncGoogleConsentMode(initialState.preferences, true);
  enforceCategorySideEffects(initialState.preferences);

  emitSnapshot({
    hydrated: true,
    decided: false,
    bannerVisible: true,
    state: {
      ...initialState,
      gpcDetected: gpc,
      dntDetected: dnt,
    },
  });
}

export async function loadCookiePolicyCategories(): Promise<void> {
  try {
    const res = await api.get<{ policy_version?: string; categories?: CookieCategoryMeta[] }>("/public/cookie-consent/policy");
    if (Array.isArray(res?.categories) && res.categories.length > 0) {
      emitSnapshot({ categories: res.categories });
    }
  } catch {
    /* keep built-in fallback */
  }
}

export async function syncAuthenticatedConsent(isSignedIn: boolean): Promise<void> {
  if (!isSignedIn || typeof window === "undefined") return;
  const visitorId = getOrCreateVisitorId();
  try {
    const res = await api.get<{
      latest: {
        receipt_id: string;
        visitor_id: string;
        policy_version: string;
        action: ConsentAction;
        categories: CookieConsentPreferences;
        gpc_detected: boolean;
        dnt_detected: boolean;
        consented_at: string;
        expires_at: string;
      } | null;
      policy_version?: string;
    }>(`/me/cookie-consent?visitor_id=${encodeURIComponent(visitorId)}`);

    if (res?.latest && !currentSnapshot.decided && res.latest.policy_version === CURRENT_POLICY_VERSION) {
      const syncedState: CookieConsentState = {
        policyVersion: res.latest.policy_version,
        visitorId,
        receiptId: res.latest.receipt_id,
        action: res.latest.action,
        preferences: {
          necessary: true,
          functional: Boolean(res.latest.categories?.functional),
          analytics: Boolean(res.latest.categories?.analytics),
          marketing: Boolean(res.latest.categories?.marketing),
        },
        consentedAt: res.latest.consented_at,
        expiresAt: res.latest.expires_at,
        gpcDetected: Boolean(res.latest.gpc_detected),
        dntDetected: Boolean(res.latest.dnt_detected),
      };
      persistLocalState(syncedState);
      syncGoogleConsentMode(syncedState.preferences, false);
      enforceCategorySideEffects(syncedState.preferences);
      emitSnapshot({
        hydrated: true,
        decided: true,
        bannerVisible: false,
        state: syncedState,
      });
    }
  } catch {
    /* non-blocking */
  }
}

export async function saveCookieConsent(
  action: ConsentAction,
  nextPrefs: { functional: boolean; analytics: boolean; marketing: boolean },
  source: ConsentSource = "banner"
): Promise<CookieConsentState> {
  const visitorId = getOrCreateVisitorId();
  const gpcDetected = detectGpcSignal();
  const dntDetected = detectDntSignal();
  const resolvedPrefs: CookieConsentPreferences =
    action === "accept_all"
      ? { necessary: true, functional: true, analytics: true, marketing: true }
      : action === "reject_all" || action === "gpc_auto" || action === "withdraw"
        ? { necessary: true, functional: false, analytics: false, marketing: false }
        : {
            necessary: true,
            functional: Boolean(nextPrefs.functional),
            analytics: Boolean(nextPrefs.analytics),
            marketing: Boolean(nextPrefs.marketing),
          };

  const now = new Date();
  const expires = new Date(now.getTime() + CONSENT_TTL_SECONDS * 1000);
  const optimistic: CookieConsentState = {
    policyVersion: CURRENT_POLICY_VERSION,
    visitorId,
    receiptId: currentSnapshot.state.receiptId ?? generateId("rcpt"),
    action,
    preferences: resolvedPrefs,
    consentedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    gpcDetected,
    dntDetected,
  };

  persistLocalState(optimistic);
  syncGoogleConsentMode(resolvedPrefs, false);
  enforceCategorySideEffects(resolvedPrefs);
  emitSnapshot({
    hydrated: true,
    decided: true,
    bannerVisible: false,
    modalOpen: false,
    saving: true,
    state: optimistic,
  });

  try {
    const pagePath = typeof window !== "undefined" ? window.location.pathname.slice(0, 255) : "/";
    const res = await fetch(`${API_URL}/public/cookie-consent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(typeof window !== "undefined" && window.localStorage.getItem("aptrun_token")
          ? { Authorization: `Bearer ${window.localStorage.getItem("aptrun_token")}` }
          : {}),
      },
      body: JSON.stringify({
        visitor_id: visitorId,
        action,
        functional: resolvedPrefs.functional,
        analytics: resolvedPrefs.analytics,
        marketing: resolvedPrefs.marketing,
        gpc_detected: gpcDetected,
        dnt_detected: dntDetected,
        source,
        page_path: pagePath,
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        receipt?: {
          receipt_id: string;
          policy_version: string;
          consented_at: string;
          expires_at: string;
        };
      };
      if (json?.receipt?.receipt_id) {
        const finalized: CookieConsentState = {
          ...optimistic,
          receiptId: json.receipt.receipt_id,
          policyVersion: json.receipt.policy_version || CURRENT_POLICY_VERSION,
          consentedAt: json.receipt.consented_at || optimistic.consentedAt,
          expiresAt: json.receipt.expires_at || optimistic.expiresAt,
        };
        persistLocalState(finalized);
        emitSnapshot({ saving: false, state: finalized });
        return finalized;
      }
    }
  } catch {
    /* keep optimistic local consent if offline/transiently unreachable */
  }

  emitSnapshot({ saving: false });
  return optimistic;
}

export function openCookiePreferences(): void {
  if (!currentSnapshot.hydrated && typeof window !== "undefined") {
    initializeCookieConsent();
  }
  emitSnapshot({ modalOpen: true });
}

export function closeCookiePreferences(): void {
  emitSnapshot({ modalOpen: false });
}

export function hasConsent(category: ConsentCategoryKey): boolean {
  if (category === "necessary") return true;
  return Boolean(currentSnapshot.state.preferences[category]);
}

export function useCookieConsent() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_SNAPSHOT);
  return {
    ...snap,
    canTrackFunctional: snap.decided && snap.state.preferences.functional,
    canTrackAnalytics: snap.decided && snap.state.preferences.analytics,
    canTrackMarketing: snap.decided && snap.state.preferences.marketing,
    acceptAll: (source: ConsentSource = "banner") =>
      saveCookieConsent("accept_all", { functional: true, analytics: true, marketing: true }, source),
    rejectAll: (source: ConsentSource = "banner") =>
      saveCookieConsent("reject_all", { functional: false, analytics: false, marketing: false }, source),
    saveCustom: (
      prefs: { functional: boolean; analytics: boolean; marketing: boolean },
      source: ConsentSource = "preferences_modal"
    ) => saveCookieConsent("custom", prefs, source),
    openPreferences: openCookiePreferences,
    closePreferences: closeCookiePreferences,
  };
}

/** Testing helper — resets store between Vitest cases. */
export function __resetCookieConsentForTests(): void {
  currentSnapshot = DEFAULT_SNAPSHOT;
}
