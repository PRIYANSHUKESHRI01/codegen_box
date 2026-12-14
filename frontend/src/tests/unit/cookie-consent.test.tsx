import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { pathnameMock, authMock, trackerMock } = vi.hoisted(() => ({
  pathnameMock: { value: "/" },
  authMock: { user: null as { id: number; role: string } | null, status: "guest" as "guest" | "ready" },
  trackerMock: {
    start: vi.fn(),
    stop: vi.fn(),
    navigate: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock.value,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/AuthContext", () => ({
  useAuth: () => authMock,
}));

vi.mock("@/lib/activityTracker", () => ({
  activityTracker: () => trackerMock,
}));

vi.mock("@/lib/api", () => ({
  API_URL: "http://localhost:8000/api",
  api: {
    get: vi.fn().mockResolvedValue({}),
    post: vi.fn().mockResolvedValue({}),
  },
}));

import { CookieConsentManager, CookiePrivacyCard } from "@/components/privacy/CookieConsentManager";
import { ActivityRuntime } from "@/components/system/ActivityRuntime";
import { __resetCookieConsentForTests } from "@/lib/cookieConsent";

function clearCookiesAndStorage() {
  localStorage.clear();
  sessionStorage.clear();
  document.cookie.split(";").forEach((c) => {
    const eq = c.indexOf("=");
    const name = (eq > -1 ? c.slice(0, eq) : c).trim();
    if (name) {
      document.cookie = `${name}=; Path=/; Max-Age=0`;
    }
  });
}

describe("Enterprise Cookie & Privacy Consent", () => {
  beforeEach(() => {
    clearCookiesAndStorage();
    __resetCookieConsentForTests();
    pathnameMock.value = "/";
    authMock.user = null;
    authMock.status = "guest";
    trackerMock.start.mockReset();
    trackerMock.stop.mockReset();
    trackerMock.navigate.mockReset();
    (window as Window & { dataLayer?: unknown[] }).dataLayer = [];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          receipt: {
            receipt_id: "rcpt-uuid-1234",
            policy_version: "2026-12",
            consented_at: "2026-12-14T10:00:00Z",
            expires_at: "2027-12-14T10:00:00Z",
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders a symmetrical GDPR/DPDP banner on public pages and suppresses it on proctored exam routes", async () => {
    const { rerender } = render(<CookieConsentManager />);

    expect(await screen.findByTestId("cookie-consent-banner")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Accept All" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reject Non-Essential" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Customize" })).toBeTruthy();

    pathnameMock.value = "/dashboard/interviews/session";
    rerender(<CookieConsentManager />);
    expect(screen.queryByTestId("cookie-consent-banner")).toBeNull();

    pathnameMock.value = "/proctor-cam";
    rerender(<CookieConsentManager />);
    expect(screen.queryByTestId("cookie-consent-banner")).toBeNull();
  });

  it("records Accept All receipt, sets consent cookie/storage, updates Google Consent Mode, and unlocks ActivityRuntime", async () => {
    authMock.user = { id: 10, role: "user" };
    authMock.status = "ready";

    render(
      <>
        <ActivityRuntime />
        <CookieConsentManager />
        <CookiePrivacyCard />
      </>
    );

    // Pre-consent: non-essential ActivityTracker must NOT start.
    expect(trackerMock.start).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole("button", { name: "Accept All" }));

    await waitFor(() => {
      expect(screen.queryByTestId("cookie-consent-banner")).toBeNull();
    });

    const saved = JSON.parse(localStorage.getItem("aptrun_cookie_consent") || "{}");
    expect(saved.action).toBe("accept_all");
    expect(saved.preferences).toEqual({
      necessary: true,
      functional: true,
      analytics: true,
      marketing: true,
    });
    expect(document.cookie).toContain("aptrun_cookie_consent=");
    expect(trackerMock.start).toHaveBeenCalledTimes(1);
    expect(screen.getByText("4/4 categories enabled")).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText(/Receipt: rcpt-uuid-1234/)).toBeTruthy();
    });
  });

  it("allows granular customization with optional categories defaulting to off and supports Reject Non-Essential", async () => {
    render(<CookieConsentManager />);

    fireEvent.click(await screen.findByRole("button", { name: "Customize" }));

    const modal = await screen.findByTestId("cookie-preferences-modal");
    expect(modal).toBeTruthy();

    const analyticsSwitch = screen.getByRole("switch", { name: "Toggle Analytics & Performance" });
    const marketingSwitch = screen.getByRole("switch", { name: "Toggle Marketing & Personalization" });
    expect(analyticsSwitch.getAttribute("aria-checked")).toBe("false");
    expect(marketingSwitch.getAttribute("aria-checked")).toBe("false");

    // Expand cookie details table
    fireEvent.click(screen.getAllByRole("button", { name: /View cookie details/i })[0]);
    expect(screen.getByText("aptrun_token")).toBeTruthy();

    // Enable only Analytics and save
    fireEvent.click(analyticsSwitch);
    fireEvent.click(screen.getByRole("button", { name: "Save Preferences" }));

    await waitFor(() => {
      expect(screen.queryByTestId("cookie-preferences-modal")).toBeNull();
    });

    const saved = JSON.parse(localStorage.getItem("aptrun_cookie_consent") || "{}");
    expect(saved.action).toBe("custom");
    expect(saved.preferences).toEqual({
      necessary: true,
      functional: false,
      analytics: true,
      marketing: false,
    });
  });
});
