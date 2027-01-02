import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import React from "react";
import { TpoLaunchpadMonitorPanel } from "@/components/dashboard/tpo/TpoLaunchpadMonitorPanel";

const mockGet = vi.fn();

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    getFile: vi.fn(),
  },
}));

describe("TpoLaunchpadMonitorPanel (Read-Only TPO Tracker)", () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it("renders read-only participation summary and filters attempted vs not-attempted students", async () => {
    mockGet.mockImplementation((path: string) => {
      if (path === "/tpo/launchpad-programs") {
        return Promise.resolve({
          programs: [
            {
              id: 5,
              slug: "lp-2026-tech",
              title: "Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026",
              subtitle: "Tech Track",
              description: null,
              track: "tech",
              status: "published",
              is_open: true,
              duration_days: 21,
              min_readiness_percent: 60,
              passing_score_percent: 60,
              starts_at: "2026-12-21T10:00:00Z",
              ends_at: "2027-01-11T10:00:00Z",
              published_at: "2026-12-21T10:00:00Z",
              read_only: true,
              enrolled_count: 2,
              attempted_count: 1,
              not_started_count: 1,
              in_progress_count: 1,
              completed_count: 0,
            },
          ],
        });
      }
      if (path.startsWith("/tpo/launchpad-programs/lp-2026-tech")) {
        const onlyNotStarted = path.includes("status=enrolled");
        const rows = [
          {
            enrollment_id: 1,
            status: "in_progress",
            rotation_offset: 0,
            assessments_completed: 1,
            program_avg_score: 78,
            readiness_score: 68,
            readiness_qualified: true,
            fully_qualified: false,
            student: { id: 10, name: "Priya Verma", email: "priya@tiet.edu", roll_number: "CS101", branch: "CSE", branch_code: "CSE" },
            assessment_1: { set: 1, status: "completed", overall_score_percent: 78, soft_skill_score_percent: 80, coding_score_percent: 75, interview_score_percent: 79 },
            assessment_2: { set: 2, status: "assigned", overall_score_percent: null, soft_skill_score_percent: null, coding_score_percent: null, interview_score_percent: null },
            assessment_3: { set: 3, status: "assigned", overall_score_percent: null, soft_skill_score_percent: null, coding_score_percent: null, interview_score_percent: null },
          },
          {
            enrollment_id: 2,
            status: "enrolled",
            rotation_offset: 1,
            assessments_completed: 0,
            program_avg_score: null,
            readiness_score: 52,
            readiness_qualified: false,
            fully_qualified: false,
            student: { id: 11, name: "Rohan Das", email: "rohan@tiet.edu", roll_number: "CS102", branch: "CSE", branch_code: "CSE" },
            assessment_1: { set: 2, status: "assigned", overall_score_percent: null, soft_skill_score_percent: null, coding_score_percent: null, interview_score_percent: null },
            assessment_2: { set: 3, status: "assigned", overall_score_percent: null, soft_skill_score_percent: null, coding_score_percent: null, interview_score_percent: null },
            assessment_3: { set: 1, status: "assigned", overall_score_percent: null, soft_skill_score_percent: null, coding_score_percent: null, interview_score_percent: null },
          },
        ];

        return Promise.resolve({
          program: {
            id: 5,
            slug: "lp-2026-tech",
            title: "Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026",
            track: "tech",
            status: "published",
            read_only: true,
          },
          summary: {
            enrolled: 2,
            attempted: 1,
            not_started: 1,
            in_progress: 1,
            completed: 0,
            readiness_qualified: 1,
            fully_qualified: 0,
            avg_program_score: 78,
          },
          branches: [{ code: "CSE", label: "CSE" }],
          rows: onlyNotStarted ? [rows[1]] : rows,
        });
      }
      return Promise.resolve({});
    });

    render(<TpoLaunchpadMonitorPanel mode="full" />);

    await waitFor(() => {
      expect(screen.getByText(/Read-Only College Monitor/i)).toBeTruthy();
      expect(screen.getByText("Priya Verma")).toBeTruthy();
      expect(screen.getByText("Rohan Das")).toBeTruthy();
    });

    // No publish/edit/delete mutation controls in read-only TPO panel
    expect(screen.queryByRole("button", { name: /Publish/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Unpublish/i })).toBeNull();

    // Filter to Not Attempted Yet
    fireEvent.click(screen.getByRole("button", { name: "Not Attempted Yet" }));
    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledWith("/tpo/launchpad-programs/lp-2026-tech?status=enrolled");
    });
  });

  it("hides Launchpad section on TPO overview when college has no activated program", async () => {
    mockGet.mockResolvedValueOnce({ programs: [] });
    const { container } = render(<TpoLaunchpadMonitorPanel mode="overview" />);

    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledWith("/tpo/launchpad-programs?active_only=1");
    });
    expect(container.firstChild).toBeNull();
  });

  it("shows active Launchpad section on TPO overview only for activated published open programs", async () => {
    mockGet.mockResolvedValueOnce({
      programs: [
        {
          id: 5,
          slug: "lp-2026-tech",
          title: "Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026",
          subtitle: "Tech Track",
          description: null,
          track: "tech",
          status: "published",
          is_open: true,
          duration_days: 21,
          min_readiness_percent: 60,
          passing_score_percent: 60,
          starts_at: "2026-12-21T10:00:00Z",
          ends_at: "2027-01-11T10:00:00Z",
          published_at: "2026-12-21T10:00:00Z",
          read_only: true,
          enrolled_count: 10,
          attempted_count: 6,
          not_started_count: 4,
          in_progress_count: 5,
          completed_count: 1,
        },
        {
          id: 6,
          slug: "lp-2026-old-closed",
          title: "Old Closed Program",
          subtitle: null,
          description: null,
          track: "non_tech",
          status: "closed",
          is_open: false,
          duration_days: 5,
          min_readiness_percent: 60,
          passing_score_percent: 60,
          starts_at: null,
          ends_at: null,
          published_at: null,
          read_only: true,
          enrolled_count: 5,
          attempted_count: 0,
          not_started_count: 5,
          in_progress_count: 0,
          completed_count: 0,
        },
      ],
    });

    render(<TpoLaunchpadMonitorPanel mode="overview" />);

    await waitFor(() => {
      expect(screen.getByText(/Active Launchpad Programs for Your College \(1\)/i)).toBeTruthy();
    });
    expect(screen.getByText(/Mellow Vault Multi-Disciplinary/i)).toBeTruthy();
    expect(screen.queryByText(/Old Closed Program/i)).toBeNull();
  });
});
