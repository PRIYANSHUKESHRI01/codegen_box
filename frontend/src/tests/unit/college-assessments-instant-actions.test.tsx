import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { CollegeAssessmentsPanel } from "@/components/admin/superadmin/CollegeAssessmentsPanel";
import type { CollegeAssessmentBuilderOptions } from "@/types/collegeAssessment";

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock("@/lib/api", () => ({
  API_URL: "http://127.0.0.1:8000/api",
  ApiError: class ApiError extends Error {
    status: number;
    constructor(message: string, status = 500) {
      super(message);
      this.status = status;
    }
  },
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: vi.fn(),
    delete: vi.fn(),
    getFile: vi.fn(),
  },
}));

const sampleOptions: CollegeAssessmentBuilderOptions = {
  colleges: [
    { id: 1, name: "Tech Institute", short_code: "TIET", city: "Patiala", students_count: 120, departments: ["ENG"] },
  ],
  departments: [{ code: "ENG", name: "Engineering", short: "Engg" }],
  branches: [
    { code: "CSE", name: "Computer Science", short: "CSE", discipline_code: "engineering", department_code: "ENG" },
  ],
  soft_skill_sets: [],
  soft_skill_questions: [],
  problems: [],
  curated_interview_sets: [],
  mock_interview_rounds: [],
  interview_question_bank: [],
};

describe("CollegeAssessmentsPanel & LaunchpadProgramsSection instant button responsiveness", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it("opens New Launchpad Campaign and Create Assessment modals instantaneously even while builder-options is still loading", async () => {
    let resolveOptions!: (val: CollegeAssessmentBuilderOptions) => void;
    const deferredOptions = new Promise<CollegeAssessmentBuilderOptions>((resolve) => {
      resolveOptions = resolve;
    });

    mockGet.mockImplementation((path: string) => {
      if (path === "/superadmin/college-assessments") {
        return Promise.resolve({
          assessments: [
            {
              id: 10,
              slug: "tiet-campus-test",
              title: "TIET CSE Assessment",
              description: null,
              status: "published",
              starts_at: null,
              ends_at: null,
              published_at: "2026-12-21T10:00:00Z",
              enforce_sequence: true,
              passing_score_percent: 60,
              target_scope: { college_ids: [1] },
              target_colleges: [{ id: 1, name: "Tech Institute", short_code: "TIET" }],
              include_soft_skills: true,
              soft_skill_weight: 30,
              include_coding: true,
              coding_weight: 40,
              include_interview: true,
              interview_weight: 30,
              assigned_count: 10,
              in_progress_count: 2,
              completed_count: 5,
              avg_overall_score: 74,
              created_at: null,
            },
          ],
        });
      }
      if (path === "/superadmin/launchpad-programs") {
        return Promise.resolve({
          programs: [
            {
              id: 5,
              slug: "launchpad-tech-tiet",
              title: "Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026",
              subtitle: "Tech Track",
              description: null,
              track: "tech",
              status: "published",
              duration_days: 21,
              min_readiness_percent: 60,
              passing_score_percent: 60,
              enforce_proctoring: true,
              target_scope: { college_ids: [1] },
              target_colleges: [{ id: 1, name: "Tech Institute", short_code: "TIET" }],
              starts_at: "2026-12-21T10:00:00Z",
              ends_at: "2027-01-11T10:00:00Z",
              published_at: "2026-12-21T10:00:00Z",
              enrolled_count: 15,
              in_progress_count: 3,
              completed_count: 1,
            },
          ],
        });
      }
      if (path === "/superadmin/college-assessments/builder-options") {
        return deferredOptions;
      }
      if (path.startsWith("/superadmin/college-assessments/students")) {
        return Promise.resolve({ students: [], total: 0 });
      }
      return Promise.resolve({});
    });

    render(<CollegeAssessmentsPanel triggerToast={vi.fn()} />);

    const launchpadBtn = await screen.findByRole("button", { name: /New Launchpad Campaign/i });
    const createBtn = screen.getByRole("button", { name: /Create Assessment/i });
    const refreshBtn = screen.getByRole("button", { name: /Refresh/i });

    await waitFor(() => {
      expect(screen.getAllByText(/Tech Institute \(TIET\)/i).length).toBeGreaterThanOrEqual(2);
    });

    const publishedTabs = screen.getAllByRole("button", { name: /Published \(1\)/i });
    expect(publishedTabs.length).toBe(2);
    fireEvent.click(publishedTabs[0]);
    expect(screen.getAllByText(/Tech Institute \(TIET\)/i).length).toBeGreaterThanOrEqual(2);

    expect(launchpadBtn.className).toContain("cursor-pointer");
    expect(createBtn.className).toContain("cursor-pointer");
    expect(refreshBtn.className).toContain("cursor-pointer");

    // 1. Click New Launchpad Campaign while builder-options is STILL pending -> opens modal immediately!
    fireEvent.click(launchpadBtn);
    expect(screen.getByText(/Publish Launchpad 2026 Program & Start Countdown/i)).toBeTruthy();
    expect(screen.getByText(/Loading colleges, departments, branches/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));

    // 2. Click Create Assessment while builder-options is STILL pending -> opens modal immediately!
    fireEvent.click(createBtn);
    expect(screen.getByText(/Create Multi-Pillar College Assessment/i)).toBeTruthy();

    // 3. Resolve builder-options -> modal body populates immediately with Track Presets & Colleges
    resolveOptions(sampleOptions);
    await waitFor(() => {
      expect(screen.getByText(/1-Click Assessment Track Preset/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));

    // 4. Refresh reloads both lists
    const prevCalls = mockGet.mock.calls.length;
    fireEvent.click(refreshBtn);
    await waitFor(() => {
      expect(mockGet.mock.calls.length).toBeGreaterThan(prevCalls);
    });
  });
});
