import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/marketing-site/TalkToTeamModal", () => ({
  TalkToTeamModal: () => null,
}));
vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("framer-motion")>()),
  useReducedMotion: () => false,
}));
vi.mock("@/components/ui/AnimatedCounter", () => ({
  AnimatedCounter: ({ target }: { target: number }) => <span>{target}</span>,
}));
const mockPathname = vi.fn<() => string>(() => "/");
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock("@/lib/AuthContext", () => ({
  useAuth: () => ({ user: null, status: "ready", login: vi.fn(), logout: vi.fn() }),
}));

const get = vi.fn();
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: { get: (path: string) => get(path), post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

import Home from "@/app/page";
import { AuthChrome } from "@/components/auth/AuthChrome";
import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { PricingPageClient } from "@/components/pricing/PricingPageClient";
import { isFestivalRoute, resetFestivalExperienceForTests } from "@/lib/useFestivalExperience";
import { resetLandingData } from "@/lib/useLandingData";
import { __resetPublicPlansForTests } from "@/lib/usePublicPlans";
import { answers, landing } from "./landingFixture";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    }
  );
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    clearRect: vi.fn(),
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
    stroke: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  get.mockReset();
  mockPathname.mockReset();
  mockPathname.mockReturnValue("/");
  resetLandingData();
  resetFestivalExperienceForTests();
  __resetPublicPlansForTests();
  window.localStorage.clear();
});

afterEach(cleanup);

describe("landing page seasonal festival animations", () => {
  it("renders Christmas logo cap, header lights, hero aurora, and snow canvas without any greeting pill", async () => {
    get.mockImplementation(
      answers(
        landing({
          festival: {
            key: "christmas",
            name: "Christmas",
            tagline: "Winter Frost & Holiday Cheer",
            config: {
              intensity: "balanced",
              snow_enabled: true,
              logo_accent: true,
              banner_garland: true,
            },
          },
        })
      )
    );

    render(<Home />);
    await waitFor(() => expect(screen.getByTestId("christmas-logo-cap")).toBeTruthy());

    expect(screen.getByTestId("christmas-header-lights")).toBeTruthy();
    expect(screen.getByTestId("christmas-hero-aurora")).toBeTruthy();
    expect(screen.getByTestId("christmas-snow-canvas")).toBeTruthy();
    expect(screen.queryByTestId("christmas-hero-badge")).toBeNull();
    expect(screen.queryByText(/Season's Greetings/i)).toBeNull();
  });

  it("renders no Christmas elements when festival is turned off (null)", async () => {
    get.mockImplementation(answers(landing({ festival: null })));

    render(<Home />);
    await screen.findByLabelText("The platform in numbers");
    await act(async () => {});

    expect(screen.queryByTestId("christmas-logo-cap")).toBeNull();
    expect(screen.queryByTestId("christmas-header-lights")).toBeNull();
    expect(screen.queryByTestId("christmas-hero-aurora")).toBeNull();
    expect(screen.queryByTestId("christmas-snow-canvas")).toBeNull();
  });

  it("respects individual layer flags from SuperAdmin config", async () => {
    get.mockImplementation(
      answers(
        landing({
          festival: {
            key: "christmas",
            name: "Christmas",
            tagline: "Winter Frost & Holiday Cheer",
            config: {
              intensity: "subtle",
              snow_enabled: false,
              logo_accent: false,
              banner_garland: false,
            },
          },
        })
      )
    );

    render(<Home />);
    await waitFor(() => expect(screen.getByTestId("christmas-hero-aurora")).toBeTruthy());

    expect(screen.queryByTestId("christmas-logo-cap")).toBeNull();
    expect(screen.queryByTestId("christmas-header-lights")).toBeNull();
    expect(screen.queryByTestId("christmas-snow-canvas")).toBeNull();
  });

  it("tilts the Santa cap to the left side with the pom-pom on the left", async () => {
    get.mockImplementation(
      answers(
        landing({
          festival: {
            key: "christmas",
            name: "Christmas",
            tagline: "Winter Frost & Holiday Cheer",
            config: {
              intensity: "balanced",
              snow_enabled: true,
              logo_accent: true,
              banner_garland: true,
            },
          },
        })
      )
    );

    render(<Home />);
    const cap = await waitFor(() => screen.getByTestId("christmas-logo-cap"));
    expect(cap.className).toContain("-rotate-[14deg]");
    const pomPom = cap.querySelector("circle");
    expect(pomPom?.getAttribute("cx")).toBe("5.2");
  });

  it("enables festival animations on all pre-auth pages, login, and signup, and disables on post-login routes", () => {
    for (const route of [
      "/",
      "/login",
      "/signup",
      "/aptrun-staff",
      "/about",
      "/blog",
      "/blog/post",
      "/colleges",
      "/contact",
      "/features/ai-interviews",
      "/pricing",
      "/privacy",
      "/recruiters",
      "/rewards",
      "/students",
      "/terms",
      "/vault",
      "/verify",
    ]) {
      expect(isFestivalRoute(route)).toBe(true);
    }

    for (const route of [
      "/dashboard",
      "/dashboard/practice",
      "/admin",
      "/coordinator",
      "/superadmin",
      "/marketing",
      "/arena",
      "/settings",
      "/notifications",
      "/proctor-cam",
    ]) {
      expect(isFestivalRoute(route)).toBe(false);
    }
  });

  it.each(["/login", "/signup"])("renders all Christmas layers on %s via AuthChrome", async (route) => {
    mockPathname.mockReturnValue(route);
    get.mockImplementation(
      answers(
        landing({
          festival: {
            key: "christmas",
            name: "Christmas",
            tagline: "Winter Frost & Holiday Cheer",
            config: {
              intensity: "balanced",
              snow_enabled: true,
              logo_accent: true,
              banner_garland: true,
            },
          },
        })
      )
    );

    render(
      <AuthChrome altLabel="Alt" altHref="/login">
        <div>Form</div>
      </AuthChrome>
    );

    await waitFor(() => expect(screen.getByTestId("christmas-logo-cap")).toBeTruthy());
    expect(screen.getByTestId("christmas-header-lights")).toBeTruthy();
    expect(screen.getByTestId("christmas-hero-aurora")).toBeTruthy();
    expect(screen.getByTestId("christmas-snow-canvas")).toBeTruthy();
  });

  it("renders Christmas animations on public MarketingShell pages (/about) and /pricing", async () => {
    mockPathname.mockReturnValue("/about");
    get.mockImplementation(
      answers(
        landing({
          festival: {
            key: "christmas",
            name: "Christmas",
            tagline: "Winter Frost & Holiday Cheer",
            config: {
              intensity: "balanced",
              snow_enabled: true,
              logo_accent: true,
              banner_garland: true,
            },
          },
        })
      )
    );

    const { unmount } = render(
      <MarketingShell scrollMotion={false}>
        <div>About content</div>
      </MarketingShell>
    );

    await waitFor(() => expect(screen.getByTestId("christmas-logo-cap")).toBeTruthy());
    expect(screen.getByTestId("christmas-header-lights")).toBeTruthy();
    expect(screen.getByTestId("christmas-snow-canvas")).toBeTruthy();
    unmount();

    mockPathname.mockReturnValue("/pricing");
    resetFestivalExperienceForTests();
    render(<PricingPageClient />);

    await waitFor(() => expect(screen.getByTestId("christmas-header-lights")).toBeTruthy());
    expect(screen.getByTestId("christmas-hero-aurora")).toBeTruthy();
    expect(screen.getByTestId("christmas-snow-canvas")).toBeTruthy();
  });

  it("renders New Year canvas (improved snowfall + stardust), gold logo spark, header garland, and hero aurora when active", async () => {
    mockPathname.mockReturnValue("/");
    get.mockImplementation(
      answers(
        landing({
          festival: {
            key: "new_year",
            name: "New Year",
            tagline: "Midnight Sparkle & Fresh Starts",
            config: {
              intensity: "balanced",
              snow_enabled: true,
              logo_accent: true,
              banner_garland: true,
            },
          },
        })
      )
    );

    render(<Home />);

    await waitFor(() => expect(screen.getByTestId("new-year-canvas")).toBeTruthy());
    expect(screen.getByTestId("new-year-header-garland")).toBeTruthy();
    expect(screen.getByTestId("new-year-hero-aurora")).toBeTruthy();
    expect(screen.queryByTestId("new-year-logo-badge")).toBeNull();
    expect(screen.queryByTestId("christmas-logo-cap")).toBeNull();
    expect(screen.queryByTestId("christmas-snow-canvas")).toBeNull();
  });
});
