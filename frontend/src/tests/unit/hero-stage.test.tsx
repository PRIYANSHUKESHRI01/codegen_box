import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("framer-motion")>()),
  useReducedMotion: () => true,
}));

vi.mock("@/components/marketing-site/TalkToTeamModal", () => ({
  TalkToTeamModal: ({ open, defaultAudience }: { open: boolean; defaultAudience: string }) =>
    open ? <div role="dialog" aria-label="Talk to our team" data-audience={defaultAudience} /> : null,
}));

const get = vi.fn();
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: { get: (p: string) => get(p), post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

vi.mock("@/components/ui/AnimatedCounter", () => ({
  AnimatedCounter: ({ target, group }: { target: number; group?: boolean }) => (
    <span>{group ? target.toLocaleString("en-IN") : target}</span>
  ),
}));

import { Hero } from "@/components/hero/Hero";
import { ProofBand } from "@/components/landing/ProofBand";
import { AudienceShowcase } from "@/components/landing/AudienceShowcase";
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

describe("Hero", () => {
  it("renders executive hero headline, demo trigger, student entry, and workspace stage cards", async () => {
    get.mockImplementation(answers(landing()));
    render(<Hero />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("/public/landing"));
    await act(async () => {});

    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toMatch(/placement-ready/i);
    expect(h1.textContent).toMatch(/Every drive, one platform/i);

    expect(screen.getByRole("link", { name: /I'm a student/i }).getAttribute("href")).toBe("/signup");

    fireEvent.click(screen.getByRole("button", { name: /Book a demo/i }));
    expect(screen.getByRole("dialog", { name: "Talk to our team" }).getAttribute("data-audience")).toBe("institution");

    const hero = screen.getByRole("region", { name: "AptRun" });
    expect(within(hero).getByText("One console for every drive")).toBeTruthy();
    expect(within(hero).getByText("AptRun Daily Challenge")).toBeTruthy();
    expect(within(hero).getByText("Burger King")).toBeTruthy();
    expect(within(hero).getByText("₹499")).toBeTruthy();
    expect(within(hero).getByText("Mellow Vault opens at 65%")).toBeTruthy();

    fireEvent.click(within(hero).getByRole("button", { name: /Coding & AI Prep/i }));
    await waitFor(() => expect(within(hero).getByText(/Practice Arena & AI Interview/i)).toBeTruthy());

    fireEvent.click(within(hero).getByRole("button", { name: /Mellow Vault/i }));
    await waitFor(() => expect(within(hero).getByText(/Mellow Vault Discovery/i)).toBeTruthy());

    fireEvent.click(within(hero).getByRole("button", { name: /Drive Console/i }));
    await waitFor(() => expect(within(hero).getByText("One console for every drive")).toBeTruthy());
  });
});

describe("ProofBand", () => {
  it("renders company marquee and depth matrix while omitting empty banks", async () => {
    const data = landing();
    data.stats!.depth.company_questions = 0;
    get.mockImplementation(answers(data));

    render(<ProofBand />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("/public/landing"));
    await act(async () => {});

    const proof = screen.getByLabelText("The platform in numbers");
    for (const expected of ["2,105", "5,200", "4,225", "19 languages"]) {
      expect(proof.textContent).toContain(expected);
    }
    expect(proof.textContent).not.toContain("Company prep questions");
    expect(proof.textContent).not.toMatch(/\b0\b/);

    const strip = screen.getByLabelText("Companies with prep packs on AptRun");
    expect(within(strip).getAllByAltText("Infosys").length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("Usage")).toBeNull();
  });

  it("renders adoption usage bar when backend provides adoption metrics", async () => {
    const data = landing();
    data.stats!.adoption = {
      students: 12400,
      colleges: 62,
      contests_held: null,
      solutions_judged: null,
      vouchers_sent: 118,
    };
    get.mockImplementation(answers(data));

    render(<ProofBand />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("/public/landing"));
    await act(async () => {});

    const usage = screen.getByLabelText("Usage");
    expect(usage.textContent).toContain("12,400 students");
    expect(usage.textContent).toContain("62 colleges");
    expect(usage.textContent).toContain("118 vouchers sent");
  });
});

describe("AudienceShowcase", () => {
  it("renders placement cell capabilities and switches cleanly to student learning grid", async () => {
    get.mockImplementation(answers(landing()));
    render(<AudienceShowcase />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("/public/landing"));
    await act(async () => {});

    const panel = document.getElementById("audience-panel")!;
    expect(within(panel).getByText("Engineering")).toBeTruthy();
    expect(within(panel).getByText("Management")).toBeTruthy();
    expect(panel.textContent).toContain("4 departments");
    expect(panel.textContent).toContain("31 branches");

    fireEvent.click(within(panel).getByRole("button", { name: /Drives with real eligibility/i }));
    expect(panel.textContent).toContain("Interactive Eligibility Builder");
    expect(panel.textContent).toContain("334 / 420");

    fireEvent.click(within(panel).getByRole("button", { name: /Proctored, defensible scores/i }));
    expect(panel.textContent).toContain("PROCTOR TELEMETRY STREAM");

    fireEvent.click(screen.getByRole("tab", { name: /For students/i }));
    await waitFor(() => expect(panel.textContent).toMatch(/Practise daily\. Compete weekly\. Get found\./));

    expect(panel.textContent).toContain("2,105");
    expect(panel.textContent).toContain("5,200");
    expect(panel.textContent).toContain("65%");
    expect(within(panel).getByRole("link", { name: /Create student account/i }).getAttribute("href")).toBe("/signup");
  });
});
