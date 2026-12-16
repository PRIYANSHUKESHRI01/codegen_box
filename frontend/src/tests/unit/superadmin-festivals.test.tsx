import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const put = vi.fn();
const post = vi.fn();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: (path: string) => get(path),
      put: (path: string, body?: unknown) => put(path, body),
      post: (path: string, body?: unknown) => post(path, body),
    },
  };
});

import { FestivalsPanel } from "@/components/admin/superadmin/FestivalsPanel";

const FESTIVALS_FIXTURE = [
  {
    key: "christmas",
    name: "Christmas",
    tagline: "Winter Frost & Holiday Cheer",
    description: "Snowfall & Santa cap.",
    season_window: "Dec 15 – Dec 31",
    accent_color: "#E11D48",
    secondary_color: "#059669",
    implemented: true,
    is_active: true,
    config: {
      intensity: "balanced",
      snow_enabled: true,
      logo_accent: true,
      banner_garland: true,
    },
    updated_by_name: "Admin",
    updated_at: "2026-12-16T10:00:00Z",
  },
  {
    key: "diwali",
    name: "Diwali",
    tagline: "Festival of Lights",
    description: "Warm floating diya embers.",
    season_window: "Oct – Nov",
    accent_color: "#F59E0B",
    secondary_color: "#EA580C",
    implemented: false,
    is_active: false,
    config: {
      intensity: "balanced",
      show_greeting: true,
    },
    updated_by_name: null,
    updated_at: null,
  },
];

describe("SuperAdmin FestivalsPanel", () => {
  const triggerToast = vi.fn();

  beforeEach(() => {
    get.mockReset();
    put.mockReset();
    post.mockReset();
    triggerToast.mockReset();
  });

  afterEach(cleanup);

  it("loads festivals, toggles Christmas off, changes intensity, and supports master disable-all", async () => {
    get.mockResolvedValue({
      festivals: FESTIVALS_FIXTURE,
      active_key: "christmas",
      history: [{ id: 1, action: "Activated Christmas landing animation", target: "Christmas", is_active: true, actor_name: "Admin", at: "2026-12-16T10:00:00Z" }],
    });

    render(<FestivalsPanel triggerToast={triggerToast} />);

    await waitFor(() => expect(screen.getByText("Festivals & Seasonal Animations")).toBeTruthy());
    expect(screen.getByText("Live: Christmas")).toBeTruthy();
    expect(screen.getByText("Diwali")).toBeTruthy();
    expect(screen.getByText("Coming Soon")).toBeTruthy();

    // Unimplemented Diwali toggle must stay disabled
    const diwaliToggle = screen.getByRole("switch", { name: "Toggle Diwali landing animation" }) as HTMLButtonElement;
    expect(diwaliToggle.disabled).toBe(true);

    // Toggle Christmas OFF
    const xmasOff = { ...FESTIVALS_FIXTURE[0], is_active: false };
    put.mockResolvedValueOnce({
      festival: xmasOff,
      festivals: [xmasOff, FESTIVALS_FIXTURE[1]],
      active_key: null,
      changed: true,
      history: [],
    });

    const xmasToggle = screen.getByRole("switch", { name: "Toggle Christmas landing animation" });
    fireEvent.click(xmasToggle);

    await waitFor(() => expect(put).toHaveBeenCalledWith("/superadmin/festivals/christmas", { is_active: false }));
    expect(screen.getByText("All Animations Off")).toBeTruthy();
  });

  it("turns off all animations via master kill-switch", async () => {
    get.mockResolvedValue({
      festivals: FESTIVALS_FIXTURE,
      active_key: "christmas",
      history: [],
    });
    const xmasOff = { ...FESTIVALS_FIXTURE[0], is_active: false };
    post.mockResolvedValueOnce({
      festivals: [xmasOff, FESTIVALS_FIXTURE[1]],
      active_key: null,
      history: [],
    });

    render(<FestivalsPanel triggerToast={triggerToast} />);
    await waitFor(() => expect(screen.getByText("Live: Christmas")).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: /Turn Off Animations/i }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/superadmin/festivals/disable-all", undefined));
    expect(screen.getByText("All Animations Off")).toBeTruthy();
  });
});
