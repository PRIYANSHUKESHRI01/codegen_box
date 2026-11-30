import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ContestSummary } from "@/types/liveContest";

const net = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/useAuthGuard", () => ({ useAuthGuard: () => ({ status: "ready", user: { id: 1, name: "Alex" } }) }));
vi.mock("@/lib/api", () => ({ api: { get: net.get } }));
vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/contests/DailyChallenge", () => ({
  DailyChallengeHero: () => null,
  DailyChallengeLogo: () => <span />,
}));
vi.mock("@/components/leaderboard/WeeklyRewardsBanner", () => ({
  WeeklyRewardsBanner: () => null,
  MyRewards: () => null,
}));
vi.mock("@/components/ui/SessionLoader", () => ({ SessionLoader: () => <div>LOADING</div> }));

import ContestsListPage from "@/app/dashboard/contests/page";

function makePastContest(n: number): ContestSummary {
  const day = String(30 - n).padStart(2, "0");
  return {
    id: n,
    title: `Past Contest ${n}`,
    slug: `past-contest-${n}`,
    description: "Timed contest round",
    start_at: `2026-10-${day}T10:00:00Z`,
    end_at: `2026-10-${day}T12:00:00Z`,
    is_rated: true,
    has_started: true,
    has_ended: true,
    is_finalized: true,
    is_registered: false,
    problem_count: 3,
    total_points: 300,
    contest_type: "general",
    registration: null,
    company: null,
  };
}

describe("Student Contests page — Past contests limit", () => {
  beforeEach(() => {
    net.get.mockReset();
  });
  afterEach(cleanup);

  it("shows 6 past contest cards by default and toggles all cards via View all / View less", async () => {
    const contests = Array.from({ length: 9 }, (_, i) => makePastContest(i + 1));
    net.get.mockResolvedValue({ contests });

    render(<ContestsListPage />);

    await waitFor(() => expect(screen.getByText("Past Contest 1")).toBeTruthy());
    for (let i = 1; i <= 6; i++) {
      expect(screen.getByText(`Past Contest ${i}`)).toBeTruthy();
    }
    expect(screen.queryByText("Past Contest 7")).toBeNull();
    expect(screen.queryByText("Past Contest 9")).toBeNull();

    const expandBtn = screen.getByRole("button", { name: /View all \(9\)/i });
    fireEvent.click(expandBtn);

    expect(screen.getByText("Past Contest 7")).toBeTruthy();
    expect(screen.getByText("Past Contest 9")).toBeTruthy();

    const collapseBtn = screen.getAllByRole("button", { name: /View less/i })[0];
    fireEvent.click(collapseBtn);

    expect(screen.queryByText("Past Contest 7")).toBeNull();
    expect(screen.queryByText("Past Contest 9")).toBeNull();
  });

  it("omits View all / View less toggle when there are 6 or fewer past contests", async () => {
    const contests = Array.from({ length: 5 }, (_, i) => makePastContest(i + 1));
    net.get.mockResolvedValue({ contests });

    render(<ContestsListPage />);

    await waitFor(() => expect(screen.getByText("Past Contest 1")).toBeTruthy());
    expect(screen.getByText("Past Contest 5")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /View all/i })).toBeNull();
  });
});
