import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";

vi.mock("@/lib/api", () => ({
  API_URL: "http://127.0.0.1:8000/api",
}));

import {
  RELEASE_SYNC_EVENT,
  applyObservedEpochs,
  isChunkLoadError,
  isExamProtectedRoute,
  observeReleaseHeaders,
  purgeBrowserCaches,
  syncReleaseBaselineFromHeaders,
} from "@/lib/releaseSync";
import { ClientReleaseGuard } from "@/components/system/ClientReleaseGuard";

const mockPathname = vi.fn(() => "/dashboard");

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
}));

describe("Client Release Sync & Automatic Browser Cache Busting", () => {
  const originalLocation = window.location;

  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockPathname.mockReturnValue("/dashboard");

    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalLocation,
        href: "http://localhost:3000/dashboard",
        pathname: "/dashboard",
        origin: "http://localhost:3000",
        replace: vi.fn(),
        reload: vi.fn(),
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    vi.restoreAllMocks();
  });

  it("detects Next.js ChunkLoadError variants reliably", () => {
    expect(isChunkLoadError(new Error("ChunkLoadError: Loading chunk 8421 failed."))).toBe(true);
    expect(isChunkLoadError("Failed to fetch dynamically imported module /_next/static/chunks/foo.js")).toBe(true);
    expect(isChunkLoadError(new Error("Regular validation error"))).toBe(false);
  });

  it("purges ephemeral AptRun UI caches while preserving auth tokens unless clearAuth=true", async () => {
    window.localStorage.setItem("aptrun_token", "tok_123");
    window.localStorage.setItem("aptrun_user", JSON.stringify({ id: 1 }));
    window.localStorage.setItem("aptrun-theme", "dark");
    window.localStorage.setItem("aptrun:student-assessments-count:1", "3");
    window.localStorage.setItem("aptrun:launchpad-overview:1", "{}");

    await purgeBrowserCaches({ clearAuth: false });

    expect(window.localStorage.getItem("aptrun_token")).toBe("tok_123");
    expect(window.localStorage.getItem("aptrun-theme")).toBe("dark");
    expect(window.localStorage.getItem("aptrun:student-assessments-count:1")).toBeNull();
    expect(window.localStorage.getItem("aptrun:launchpad-overview:1")).toBeNull();

    await purgeBrowserCaches({ clearAuth: true, notice: "Session reset" });
    expect(window.localStorage.getItem("aptrun_token")).toBeNull();
    expect(window.localStorage.getItem("aptrun_user")).toBeNull();
    expect(window.sessionStorage.getItem("aptrun_signed_out_notice")).toBe("Session reset");
  });

  it("dispatches cache_reload when X-AptRun-Cache-Epoch increases, and silent baseline sync ignores acting admin", () => {
    const events: string[] = [];
    const listener = (e: Event) => {
      events.push((e as CustomEvent).detail.mode);
    };
    window.addEventListener(RELEASE_SYNC_EVENT, listener);

    // Baseline observation should not reload
    observeReleaseHeaders(new Headers({ "X-AptRun-Cache-Epoch": "1", "X-AptRun-Logout-Epoch": "1" }));
    expect(events).toEqual([]);

    // Silent baseline bump from SuperAdmin's own click should not trigger reload/logout
    syncReleaseBaselineFromHeaders(new Headers({ "X-AptRun-Cache-Epoch": "2", "X-AptRun-Logout-Epoch": "2" }));
    expect(events).toEqual([]);

    // Next bump from another deploy/admin DOES dispatch
    observeReleaseHeaders(new Headers({ "X-AptRun-Cache-Epoch": "3", "X-AptRun-Logout-Epoch": "2" }));
    expect(events).toEqual(["cache_reload"]);

    // Logout epoch bump dispatches force_logout
    applyObservedEpochs(3, 3, "Forced refresh");
    expect(events).toEqual(["cache_reload", "force_logout"]);

    window.removeEventListener(RELEASE_SYNC_EVENT, listener);
  });

  it("defers soft cache reload during active proctored exam routes and flushes on navigation away", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ cache_epoch: 1, force_logout_epoch: 1 }), { status: 200 })
    );

    mockPathname.mockReturnValue("/dashboard/soft-skills/session");
    expect(isExamProtectedRoute("/dashboard/soft-skills/session")).toBe(true);

    const { rerender } = render(<ClientReleaseGuard />);

    window.localStorage.setItem("aptrun:client-cache-epoch", "1");
    window.localStorage.setItem("aptrun:student-assessments-count:9", "2");

    applyObservedEpochs(2, 1, "Updated");

    // During exam route, it MUST NOT hard-reload immediately
    expect(window.location.replace).not.toHaveBeenCalled();

    // Once user navigates back to dashboard, deferred cache purge & hard reload execute
    mockPathname.mockReturnValue("/dashboard");
    rerender(<ClientReleaseGuard />);

    await waitFor(() => {
      expect(window.localStorage.getItem("aptrun:student-assessments-count:9")).toBeNull();
      expect(window.location.replace).toHaveBeenCalledTimes(1);
    });
  });

  it("automatically wipes auth & caches and redirects to /login on force_logout", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ cache_epoch: 1, force_logout_epoch: 1 }), { status: 200 })
    );

    render(<ClientReleaseGuard />);

    window.localStorage.setItem("aptrun_token", "tok_live");
    window.localStorage.setItem("aptrun:client-cache-epoch", "1");
    window.localStorage.setItem("aptrun:client-logout-epoch", "1");

    applyObservedEpochs(2, 2, "Emergency reset");

    await waitFor(() => {
      expect(window.localStorage.getItem("aptrun_token")).toBeNull();
      expect(window.location.replace).toHaveBeenCalledWith(expect.stringContaining("/login?_aptrun_v="));
    });
  });
});
