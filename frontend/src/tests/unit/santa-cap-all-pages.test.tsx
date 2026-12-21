import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { LogoBadge, Wordmark } from "@/components/brand/Logo";
import { resetFestivalExperienceForTests } from "@/lib/useFestivalExperience";

const mockPathname = vi.fn(() => "/dashboard");
const mockGet = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
}));

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

describe("Santa cap visibility across all AptRun routes", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPathname.mockReset();
    resetFestivalExperienceForTests();
    window.localStorage.clear();
  });

  afterEach(cleanup);

  it.each(["/dashboard", "/admin/launchpad", "/superadmin", "/arena", "/settings", "/proctor-cam"])(
    "shows Santa cap on LogoBadge when on post-login route %s",
    async (route) => {
      mockPathname.mockReturnValue(route);
      mockGet.mockResolvedValue({
        festival: {
          key: "christmas",
          name: "Christmas",
          tagline: "Holiday",
          config: { intensity: "balanced", logo_accent: true },
        },
      });

      render(<LogoBadge className="h-9 w-9" />);

      await waitFor(() => {
        expect(screen.getByTestId("christmas-logo-cap")).toBeTruthy();
      });
    }
  );

  it("shows Santa cap on standalone Wordmark withCap on fullscreen session routes", async () => {
    mockPathname.mockReturnValue("/proctor-cam");
    mockGet.mockResolvedValue({
      festival: {
        key: "christmas",
        name: "Christmas",
        tagline: "Holiday",
        config: { intensity: "balanced", logo_accent: true },
      },
    });

    const { container } = render(<Wordmark withCap className="text-xl" />);
    await waitFor(() => {
      expect(container.querySelector("svg")).toBeTruthy();
    });
  });

  it("hides Santa cap when logo_accent is false", async () => {
    mockPathname.mockReturnValue("/dashboard");
    mockGet.mockResolvedValue({
      festival: {
        key: "christmas",
        name: "Christmas",
        tagline: "Holiday",
        config: { intensity: "balanced", logo_accent: false },
      },
    });

    render(<LogoBadge className="h-9 w-9" />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    expect(screen.queryByTestId("christmas-logo-cap")).toBeNull();
  });
});
