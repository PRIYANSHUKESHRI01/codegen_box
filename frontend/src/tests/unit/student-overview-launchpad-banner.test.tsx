import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { LaunchpadOverviewBanner } from "@/components/dashboard/home/LaunchpadOverviewBanner";

const mockGet = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

describe("LaunchpadOverviewBanner on Student Dashboard Overview", () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it("renders published Launchpad 2026 campaign with Assessment 1-3 progress and countdown directly on Overview", async () => {
    mockGet.mockImplementation((path: string) => {
      if (path === "/assessments/campaigns") {
        return Promise.resolve({
          campaigns: [
            {
              id: 5,
              slug: "launchpad-2026-tech",
              title: "Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026",
              subtitle: "Tech Track · Software Development & Web Engineering",
              description: null,
              track: "tech",
              status: "published",
              is_open: true,
              duration_days: 21,
              starts_at: "2026-12-21T10:00:00Z",
              ends_at: "2027-01-11T10:00:00Z",
              enforce_proctoring: true,
              min_readiness_percent: 60,
              passing_score_percent: 60,
              readiness_score_percent: 65,
              readiness_met: true,
              assessments_completed: 0,
              assessments_total: 3,
              program_avg_score: null,
              qualified: false,
              enrollment_status: "enrolled",
              assessments: [
                {
                  number: 1,
                  set_number: 2,
                  slug: "lp-a1-s2",
                  title: "Assessment 1 (Set 2)",
                  status: "completed",
                  locked: false,
                  blocked_by_proctoring: true,
                  lock_reason: null,
                  overall_score_percent: 0,
                  soft_skill_score_percent: null,
                  coding_score_percent: null,
                  interview_score_percent: null,
                  include_soft_skills: true,
                  include_coding: true,
                  include_interview: true,
                },
                {
                  number: 2,
                  set_number: 3,
                  slug: "lp-a2-s3",
                  title: "Assessment 2 (Set 3)",
                  status: "assigned",
                  locked: false,
                  blocked_by_proctoring: false,
                  lock_reason: null,
                  overall_score_percent: null,
                  soft_skill_score_percent: null,
                  coding_score_percent: null,
                  interview_score_percent: null,
                  include_soft_skills: true,
                  include_coding: true,
                  include_interview: true,
                },
                {
                  number: 3,
                  set_number: 1,
                  slug: "lp-a3-s1",
                  title: "Assessment 3 (Set 1)",
                  status: "assigned",
                  locked: true,
                  blocked_by_proctoring: false,
                  lock_reason: "Complete Assessment 2 first",
                  overall_score_percent: null,
                  soft_skill_score_percent: null,
                  coding_score_percent: null,
                  interview_score_percent: null,
                  include_soft_skills: true,
                  include_coding: true,
                  include_interview: true,
                },
              ],
            },
          ],
        });
      }
      if (path === "/assessments") {
        return Promise.resolve({ assessments: [] });
      }
      return Promise.resolve({});
    });

    render(<LaunchpadOverviewBanner enabled mode="overview" />);

    await waitFor(() => {
      expect(screen.getByText(/Launchpad 2026 · Live/i)).toBeTruthy();
      expect(
        screen.getByText(/Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026/i)
      ).toBeTruthy();
      expect(screen.getByRole("link", { name: /Start Assessment 2/i })).toBeTruthy();
      expect(screen.getByText(/Blocked · 0%/i)).toBeTruthy();
      expect(screen.getByText("1").className).toContain("bg-rose-600");
    });
  });
});
