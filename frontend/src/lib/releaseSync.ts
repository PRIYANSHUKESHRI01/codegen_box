import { clearCatalogCache } from "./catalogCache";
import { clearEverything } from "./impersonation";

export const CURRENT_BUILD_ID = process.env.NEXT_PUBLIC_APP_BUILD_ID?.trim() || "dev";

export const RELEASE_SYNC_EVENT = "aptrun:release-sync-required";

const CACHE_EPOCH_KEY = "aptrun:client-cache-epoch";
const LOGOUT_EPOCH_KEY = "aptrun:client-logout-epoch";
const RELOAD_GUARD_KEY = "aptrun:reload-guard";
const SIGNED_OUT_NOTICE_KEY = "aptrun_signed_out_notice";
const RELOAD_COOLDOWN_MS = 15_000;

export type ReleaseSyncMode = "cache_reload" | "force_logout" | "chunk_error";

export interface ReleaseSyncDetail {
  mode: ReleaseSyncMode;
  targetKey: string;
  notice?: string;
}

const EPHEMERAL_STORAGE_PREFIXES = [
  "aptrun:student-assessments-count:",
  "aptrun:launchpad-overview:",
  "aptrun:dept-scope:",
  "aptrun:contest",
  "aptrun:catalog",
  "aptrun:core:",
  "aptrun:practice:",
  "aptrun:assessments:",
];

const EXAM_PROTECTED_ROUTES = [
  "/dashboard/soft-skills/session",
  "/dashboard/assessments/coding",
  "/dashboard/contests/view",
  "/dashboard/contests/problem",
  "/dashboard/core/session",
  "/dashboard/interviews/session",
  "/dashboard/vault-interviews/session",
  "/dashboard/drills/session",
  "/dashboard/learning-centre/listening/session",
  "/dashboard/learning-centre/speaking/session",
  "/dashboard/learning-centre/vocabulary/session",
  "/dashboard/projects/workspace",
  "/arena/hackathon",
];

function normalizePath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

/**
 * Returns true when the browser is actively inside a timed exam, proctoring sitting,
 * coding contest workspace, or fullscreen mode so automatic soft-updates defer until exit.
 */
export function isExamProtectedRoute(pathname?: string | null): boolean {
  if (typeof document !== "undefined" && document.fullscreenElement) {
    return true;
  }
  const current = normalizePath(pathname || (typeof window !== "undefined" ? window.location.pathname : "") || "/");
  return EXAM_PROTECTED_ROUTES.some((prefix) => current === prefix || current.startsWith(`${prefix}/`));
}

export function isChunkLoadError(err: unknown): boolean {
  const message =
    typeof err === "string"
      ? err
      : err instanceof Error
        ? `${err.name}: ${err.message}`
        : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message?: unknown }).message ?? "")
          : "";

  const lower = message.toLowerCase();
  return (
    lower.includes("chunkloaderror") ||
    lower.includes("loading chunk") ||
    lower.includes("loading css chunk") ||
    lower.includes("failed to fetch dynamically imported module") ||
    lower.includes("importing a module script failed") ||
    lower.includes("error loading dynamically imported module")
  );
}

/**
 * Wipes cached JS/HTTP/UI caches so the next load fetches fresh assets.
 * When `clearAuth` is true (SuperAdmin Force Logout), also removes all session tokens.
 */
export async function purgeBrowserCaches(options: { clearAuth?: boolean; notice?: string } = {}): Promise<void> {
  if (typeof window === "undefined") return;

  const { clearAuth = false, notice } = options;

  try {
    clearCatalogCache();
  } catch {
    /* ignore */
  }

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && EPHEMERAL_STORAGE_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }

  if (clearAuth) {
    try {
      clearEverything();
    } catch {
      /* ignore */
    }
    try {
      document.cookie = "aptrun_token=; path=/; max-age=0; SameSite=Lax";
    } catch {
      /* ignore */
    }
    try {
      const guardRaw = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
      window.sessionStorage.clear();
      if (guardRaw) window.sessionStorage.setItem(RELOAD_GUARD_KEY, guardRaw);
      window.sessionStorage.setItem(
        SIGNED_OUT_NOTICE_KEY,
        notice || "AptRun was refreshed by an administrator. Please sign in again to continue."
      );
    } catch {
      /* ignore */
    }
  }

  try {
    if ("caches" in window && window.caches) {
      const names = await window.caches.keys();
      await Promise.all(names.map((name) => window.caches.delete(name)));
    }
  } catch {
    /* ignore */
  }

  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker?.getRegistrations) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.unregister()));
    }
  } catch {
    /* ignore */
  }
}

export function dispatchReleaseSync(detail: ReleaseSyncDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ReleaseSyncDetail>(RELEASE_SYNC_EVENT, { detail }));
}

function readStoredInt(key: string): number | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredInt(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* ignore */
  }
}

export function applyObservedEpochs(
  cacheEpoch: number | null | undefined,
  logoutEpoch: number | null | undefined,
  notice?: string | null
): void {
  if (typeof window === "undefined") return;

  if (typeof logoutEpoch === "number" && Number.isFinite(logoutEpoch) && logoutEpoch > 0) {
    const prevLogout = readStoredInt(LOGOUT_EPOCH_KEY);
    if (prevLogout === null) {
      writeStoredInt(LOGOUT_EPOCH_KEY, logoutEpoch);
    } else if (logoutEpoch > prevLogout) {
      writeStoredInt(LOGOUT_EPOCH_KEY, logoutEpoch);
      if (typeof cacheEpoch === "number" && Number.isFinite(cacheEpoch) && cacheEpoch > 0) {
        writeStoredInt(CACHE_EPOCH_KEY, cacheEpoch);
      }
      dispatchReleaseSync({
        mode: "force_logout",
        targetKey: `logout:${logoutEpoch}`,
        notice: notice ?? undefined,
      });
      return;
    }
  }

  if (typeof cacheEpoch === "number" && Number.isFinite(cacheEpoch) && cacheEpoch > 0) {
    const prevCache = readStoredInt(CACHE_EPOCH_KEY);
    if (prevCache === null) {
      writeStoredInt(CACHE_EPOCH_KEY, cacheEpoch);
    } else if (cacheEpoch > prevCache) {
      writeStoredInt(CACHE_EPOCH_KEY, cacheEpoch);
      dispatchReleaseSync({
        mode: "cache_reload",
        targetKey: `cache:${cacheEpoch}`,
        notice: notice ?? undefined,
      });
    }
  }
}

export function observeReleaseHeaders(headers: Headers | null | undefined): void {
  if (typeof window === "undefined" || !headers) return;
  const rawCache = headers.get("X-AptRun-Cache-Epoch");
  const rawLogout = headers.get("X-AptRun-Logout-Epoch");
  if (!rawCache && !rawLogout) return;

  const cacheEpoch = rawCache ? Number.parseInt(rawCache, 10) : null;
  const logoutEpoch = rawLogout ? Number.parseInt(rawLogout, 10) : null;
  applyObservedEpochs(cacheEpoch, logoutEpoch);
}

/**
 * Updates local epoch baselines silently without triggering a reload/logout
 * (used right after the acting SuperAdmin themselves triggers a bump).
 */
export function syncReleaseBaselineFromHeaders(headers: Headers | null | undefined): void {
  if (typeof window === "undefined" || !headers) return;
  const rawCache = headers.get("X-AptRun-Cache-Epoch");
  const rawLogout = headers.get("X-AptRun-Logout-Epoch");
  if (rawCache) {
    const c = Number.parseInt(rawCache, 10);
    if (Number.isFinite(c) && c > 0) writeStoredInt(CACHE_EPOCH_KEY, c);
  }
  if (rawLogout) {
    const l = Number.parseInt(rawLogout, 10);
    if (Number.isFinite(l) && l > 0) writeStoredInt(LOGOUT_EPOCH_KEY, l);
  }
}

export async function checkBuildMetaMismatch(): Promise<void> {
  if (typeof window === "undefined" || CURRENT_BUILD_ID === "dev") return;

  try {
    const res = await fetch(`/build-meta.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json().catch(() => null)) as { buildId?: string } | null;
    const remoteBuild = typeof data?.buildId === "string" ? data.buildId.trim() : "";
    if (!remoteBuild || remoteBuild === "dev") return;

    if (remoteBuild !== CURRENT_BUILD_ID) {
      dispatchReleaseSync({
        mode: "cache_reload",
        targetKey: `build:${remoteBuild}`,
        notice: "A new version of AptRun was deployed. Updating your browser...",
      });
    }
  } catch {
    /* offline or blocked — ignore quietly */
  }
}

export async function checkServerClientVersion(apiBaseUrl: string): Promise<void> {
  if (typeof window === "undefined") return;
  const base = apiBaseUrl.replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/public/client-version?t=${Date.now()}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return;
    const data = (await res.json().catch(() => null)) as {
      cache_epoch?: number;
      force_logout_epoch?: number;
      notice?: string | null;
    } | null;
    if (!data) return;
    applyObservedEpochs(data.cache_epoch, data.force_logout_epoch, data.notice);
  } catch {
    /* ignore */
  }
}

/**
 * Forces the browser to bypass stale HTTP cache and fetch a fresh document.
 * Guarded by `sessionStorage` so a misconfigured CDN/proxy can never trigger a reload loop.
 */
export function performHardReload(options: { targetKey: string; redirectTo?: string; force?: boolean }): boolean {
  if (typeof window === "undefined") return false;
  const { targetKey, redirectTo, force = false } = options;

  if (!force) {
    try {
      const raw = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { key?: string; ts?: number };
        if (parsed?.key === targetKey && typeof parsed.ts === "number" && Date.now() - parsed.ts < RELOAD_COOLDOWN_MS) {
          return false;
        }
      }
    } catch {
      /* ignore */
    }
  }

  try {
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, JSON.stringify({ key: targetKey, ts: Date.now() }));
  } catch {
    /* ignore */
  }

  try {
    const url = new URL(redirectTo || window.location.href, window.location.origin);
    url.searchParams.set("_aptrun_v", String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }

  return true;
}

export function cleanReloadQueryParam(): void {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("_aptrun_v")) return;
    url.searchParams.delete("_aptrun_v");
    const next = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, "", next);
  } catch {
    /* ignore */
  }
}
