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
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const get = vi.fn();
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: { get: (path: string) => get(path), post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

import Home from "@/app/page";
import { resetFestivalExperienceForTests } from "@/lib/useFestivalExperience";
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
    arc: vi.fn(),
    fill: vi.fn(),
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
});
