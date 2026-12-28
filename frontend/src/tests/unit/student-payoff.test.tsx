import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { existsSync } from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("framer-motion")>()),
  useReducedMotion: () => true,
}));

const get = vi.fn();
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: { get: (p: string) => get(p), post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

import { StudentPayoff } from "@/components/landing/StudentPayoff";
import { VAULT_READINESS_BAR } from "@/data/landing";
import { resetLandingData } from "@/lib/useLandingData";
import { answers, landing } from "./landingFixture";

beforeAll(() => {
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
});
afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  get.mockReset();
  resetLandingData();
});
afterEach(cleanup);

async function renderPayoff(data = landing()) {
  get.mockImplementation(answers(data));
  render(<StudentPayoff />);
  await waitFor(() => expect(get).toHaveBeenCalledWith("/public/landing"));
  await act(async () => {});
}

describe("StudentPayoff", () => {
  it("renders live rewards prizes, shelf brands, contest hour, and links", async () => {
    await renderPayoff();
    const rewards = document.getElementById("rewards")!;
    expect(within(rewards).getByRole("heading", { level: 3 }).textContent).toMatch(/Top the weekly leaderboard\.\s*Win vouchers\./);
    expect(rewards.textContent).toContain("Burger King");
    expect(rewards.textContent).toContain("₹499");
    expect(rewards.textContent).toContain("9:30 PM IST");
    expect(rewards.textContent).toMatch(/from zero each Monday/);
    expect(rewards.textContent).toMatch(/not affiliated with, or endorsed by/i);
    expect(within(rewards).getByRole("link", { name: /Join free and play tonight/i }).getAttribute("href")).toBe("/signup");
    expect(within(rewards).getByRole("link", { name: /How the rewards work/ }).getAttribute("href")).toBe("/rewards");

    for (const img of Array.from(rewards.querySelectorAll("img"))) {
      expect(existsSync(path.resolve(__dirname, "../../../public", (img.getAttribute("src") ?? "").replace(/^\//, "")))).toBe(true);
    }
  });

  it("shows weekly announcement copy and brand shelf when no live voucher drop is active", async () => {
    const data = landing();
    data.rewards = { ...data.rewards!, live: false, prizes: [] };
    await renderPayoff(data);

    const rewards = document.getElementById("rewards")!;
    expect(rewards.textContent).toMatch(/announced on Monday/);
    expect(within(rewards).queryByText(/Rank #1/)).toBeNull();
    expect(within(rewards).getAllByAltText("Amazon").length).toBeGreaterThan(0);
  });

  it("falls back to default vault bar when backend fails", async () => {
    get.mockImplementation(answers(null));
    render(<StudentPayoff />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("/public/landing"));
    await act(async () => {});

    const vault = document.getElementById("vault")!;
    expect(within(vault).getByRole("heading", { level: 3 }).textContent).toContain(`${VAULT_READINESS_BAR}%`);
  });

  it("locks and unlocks Mellow Vault at the server readiness bar and preserves user-control guarantees", async () => {
    await renderPayoff();
    const vault = document.getElementById("vault")!;
    expect(within(vault).getByRole("heading", { level: 3 }).textContent).toContain("65%");

    const slider = within(vault).getByRole("slider", { name: /Your readiness score/i }) as HTMLInputElement;
    const status = within(vault).getByRole("status");

    fireEvent.change(slider, { target: { value: "64" } });
    expect(status.textContent).toContain("Mellow Vault is locked");
    expect(status.textContent).toContain("1 more point to open it");

    fireEvent.change(slider, { target: { value: "65" } });
    expect(status.textContent).toContain("Mellow Vault is unlocked");
    expect(slider.getAttribute("aria-valuetext")).toMatch(/unlocked/);

    const promises = within(vault).getByRole("list", { name: "You stay in control" });
    for (const p of ["Opt-in only", "Hide any time", "Decline any company"]) {
      expect(promises.textContent).toContain(p);
    }

    const visit = within(vault).getByRole("link", { name: /Visit Mellow Vault/ });
    expect(visit.getAttribute("href")).toBe("https://mellowvault.com");
    expect(visit.getAttribute("target")).toBe("_blank");
    expect(visit.getAttribute("rel")).toContain("noopener");
    expect(within(vault).getByRole("link", { name: /How Mellow Vault works/ }).getAttribute("href")).toBe("/vault");
  });
});
