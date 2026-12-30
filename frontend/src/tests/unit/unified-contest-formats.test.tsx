import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockApiGet = vi.fn();
const mockApiPost = vi.fn();
const mockApiDelete = vi.fn();
const mockToast = vi.fn();
let currentUser: any = { id: 1, name: "TPO", role: "admin_tpo", college_id: 7, permissions: ["contests"] };
let mockSearchParams = new URLSearchParams("slug=aptitude-mock-1");

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({ status: "ready", user: currentUser }),
}));

vi.mock("@/lib/auth", () => ({
  userHasPermission: () => true,
  userCanEdit: () => true,
}));

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => mockApiGet(...args),
    post: (...args: unknown[]) => mockApiPost(...args),
    delete: (...args: unknown[]) => mockApiDelete(...args),
  },
  ApiError: class ApiError extends Error {
    status = 400;
  },
}));

vi.mock("@/lib/dialogs", () => ({
  confirmDialog: vi.fn().mockResolvedValue(true),
}));

vi.mock("@/lib/generateMockContestReport", () => ({
  downloadContestExcel: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/toast", () => ({
  useToast: () => mockToast,
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, actionButton, title }: any) => (
    <div data-testid="dashboard-shell">
      {title && <h1>{title}</h1>}
      {actionButton && (
        <button type="button" onClick={actionButton.onClick}>
          {actionButton.label}
        </button>
      )}
      {children}
    </div>
  ),
}));

vi.mock("@/components/branches/BranchAudienceField", () => ({
  AudienceChip: () => null,
  BranchAudienceField: () => null,
  audienceForRequest: () => null,
  EVERYONE: { disciplines: [], branches: [] },
}));

vi.mock("@/components/admin/contests/SimpleQuestionBankPicker", () => ({
  SimpleQuestionBankPicker: ({ problems }: any) => (
    <div data-testid="question-picker" data-count={problems?.length ?? 0} />
  ),
}));

vi.mock("@/components/dashboard/softSkills/QuestionSetPicker", () => ({
  QuestionSetPicker: ({ onSelect, defaultTrack }: any) => (
    <button
      type="button"
      data-testid="mock-set-picker"
      data-track={defaultTrack ?? "all"}
      onClick={() =>
        onSelect({
          id: 77,
          slug: "set-1",
          title: "Curated Set 1",
          label: "Set 1",
          question_count: 25,
          duration_minutes: 30,
        })
      }
    >
      Pick Curated Set 1
    </button>
  ),
}));

vi.mock("@/components/dashboard/softSkills/ManageSoftSkillQuestionsModal", () => ({
  ManageSoftSkillQuestionsModal: ({ assessmentUrl }: any) => (
    <div data-testid="manage-ss-modal" data-url={assessmentUrl} />
  ),
}));

vi.mock("@/components/dashboard/ContestParticipantsModal", () => ({
  ContestParticipantsModal: () => null,
}));

vi.mock("@/components/contests/DailyChallenge", () => ({
  DailyChallengeHero: () => null,
  DailyChallengeLogo: () => null,
}));

vi.mock("@/components/leaderboard/WeeklyRewardsBanner", () => ({
  MyRewards: () => null,
  WeeklyRewardsBanner: () => null,
}));

import MockContestsPage from "@/app/admin/mock-contests/page";
import AdminContestsPage from "@/app/admin/contests/page";
import ContestDetailPage from "@/app/dashboard/contests/view/page";

describe("Unified Coding / SQL / Soft Skills Contest Flows", () => {
  beforeEach(() => {
    cleanup();
    mockApiGet.mockReset();
    mockApiPost.mockReset();
    mockApiDelete.mockReset();
    mockToast.mockReset();
    mockSearchParams = new URLSearchParams("slug=aptitude-mock-1");
  });

  it("allows College TPO to create and publish a Soft Skills Mock Contest from Mock Contests", async () => {
    currentUser = { id: 10, name: "TPO", role: "admin_tpo", college_id: 7 };
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/tpo/contests") return Promise.resolve({ contests: [] });
      if (url === "/tpo/problems") return Promise.resolve({ problems: [] });
      if (url.startsWith("/tpo/contests/soft-skill-question-bank")) {
        return Promise.resolve({ questions: [], counts: { aptitude: 20, reasoning: 15, english: 15, situational: 10 } });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    mockApiPost.mockResolvedValueOnce({
      contest: {
        id: 201,
        title: "Placement Aptitude Mock",
        slug: "placement-aptitude-mock",
        contest_format: "soft_skills",
        soft_skill_assessment: { assessment_questions_count: 25, duration_minutes: 30, pass_percentage: 60, sessions_count: 0 },
      },
    });

    render(<MockContestsPage />);
    await waitFor(() => expect(screen.getAllByRole("button", { name: /New Mock Contest/i }).length).toBeGreaterThan(0));

    fireEvent.click(screen.getAllByRole("button", { name: /New Mock Contest/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Continue with AptRun Question Bank/i }));
    fireEvent.click(screen.getByRole("button", { name: /Soft Skills/i }));

    const titleInput = screen.getByPlaceholderText(/Placement Aptitude/i);
    fireEvent.change(titleInput, { target: { value: "Placement Aptitude Mock" } });

    fireEvent.click(screen.getByRole("button", { name: /Pick Curated Set 1/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create & Publish/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith(
        "/tpo/contests",
        expect.objectContaining({
          title: "Placement Aptitude Mock",
          contest_format: "soft_skills",
          question_set_id: 77,
          duration_minutes: 30,
          publish: true,
        })
      );
    });
  });

  it("allows SuperAdmin to create a Soft Skills contest and manage its questions", async () => {
    currentUser = { id: 1, name: "SuperAdmin", role: "superadmin", permissions: ["contests"] };
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/admin/contests") {
        return Promise.resolve({
          contests: [
            {
              id: 301,
              title: "National Soft Skills Round",
              slug: "national-soft-skills-round",
              description: null,
              start_at: "2026-12-29T10:00:00Z",
              end_at: "2026-12-29T12:00:00Z",
              is_rated: false,
              status: "draft",
              contest_type: "general",
              contest_format: "soft_skills",
              soft_skill_assessment: {
                id: 88,
                slug: "national-soft-skills-round",
                title: "National Soft Skills Round",
                status: "draft",
                duration_minutes: 45,
                pass_percentage: 60,
                max_attempts: null,
                assessment_questions_count: 25,
                sessions_count: 0,
              },
              finalized_at: null,
              participants_count: 0,
              is_auto_generated: false,
              company: null,
              placement_drive: null,
              owning_college: null,
              visibility_summary: null,
              college_ids: null,
            },
          ],
        });
      }
      if (url === "/problems") {
        return Promise.resolve({
          problems: [
            { id: 1, slug: "two-sum", title: "Two Sum", difficulty: "easy", problem_type: "coding" },
            { id: 2, slug: "emp-sql", title: "Employee SQL", difficulty: "medium", problem_type: "sql" },
          ],
        });
      }
      if (url.startsWith("/admin/contests/soft-skill-question-bank")) {
        return Promise.resolve({ questions: [], counts: { aptitude: 10 } });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    mockApiPost.mockResolvedValueOnce({
      contest: {
        id: 302,
        title: "SuperAdmin Soft Skills",
        slug: "superadmin-soft-skills",
        contest_format: "soft_skills",
        soft_skill_assessment: { assessment_questions_count: 25 },
      },
    });

    render(<AdminContestsPage />);
    await waitFor(() => expect(screen.getByText("National Soft Skills Round")).toBeTruthy());

    // Clicking Questions on a soft_skills contest opens ManageSoftSkillQuestionsModal against /admin/contests/{slug}/soft-skills
    fireEvent.click(screen.getByRole("button", { name: /^Questions$/i }));
    expect(screen.getByTestId("manage-ss-modal").getAttribute("data-url")).toBe(
      "/admin/contests/national-soft-skills-round/soft-skills"
    );

    // Open New Contest modal and create a Soft Skills contest
    fireEvent.click(screen.getByRole("button", { name: /New Contest/i }));
    fireEvent.click(screen.getByRole("button", { name: /Continue with AptRun Question Bank/i }));

    // SQL format filters catalog down to SQL problems (1)
    fireEvent.click(screen.getByRole("button", { name: /^SQL Database queries$/i }));
    await waitFor(() => {
      expect(screen.getByTestId("question-picker").getAttribute("data-count")).toBe("1");
    });

    // Soft Skills format switches to ContestSoftSkillBuilder
    fireEvent.click(screen.getByRole("button", { name: /^Soft Skills Aptitude & Verbal$/i }));
    fireEvent.change(screen.getByPlaceholderText(/Weekly Contest 12/i), {
      target: { value: "SuperAdmin Soft Skills" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Pick Curated Set 1/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create & Publish/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith(
        "/admin/contests",
        expect.objectContaining({
          title: "SuperAdmin Soft Skills",
          contest_format: "soft_skills",
          question_set_id: 77,
          publish: true,
        })
      );
    });
  });

  it("renders Soft Skills contest launch flow for registered students", async () => {
    currentUser = { id: 99, name: "Student", role: "user", college_id: 7 };
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/contests/aptitude-mock-1") {
        return Promise.resolve({
          id: 201,
          title: "Apex Aptitude Mock",
          slug: "aptitude-mock-1",
          description: "Verbal & Aptitude",
          start_at: "2026-12-29T00:00:00Z",
          end_at: "2026-12-30T23:59:00Z",
          is_rated: false,
          has_started: true,
          has_ended: false,
          is_finalized: false,
          is_registered: true,
          problem_count: 0,
          total_points: 0,
          contest_type: "tpo_mock",
          contest_format: "soft_skills",
          soft_skill_assessment: {
            id: 88,
            slug: "apex-aptitude-mock",
            duration_minutes: 45,
            pass_percentage: 60,
            max_attempts: 2,
            question_count: 25,
            in_progress_session_id: null,
            completed_session_ids: [],
            attempts_taken: 0,
            best_score_percent: null,
            passed: false,
            can_attempt: true,
          },
          registration: null,
          company: null,
        });
      }
      return Promise.resolve({});
    });

    render(<ContestDetailPage />);
    await waitFor(() => {
      expect(screen.getByText("Apex Aptitude Mock")).toBeTruthy();
      expect(screen.getAllByText(/Start Soft Skills Test/i).length).toBeGreaterThan(0);
    });

    const launchLink = screen.getAllByRole("link", { name: /Start Soft Skills Test/i })[0];
    expect(launchLink.getAttribute("href")).toBe(
      "/dashboard/soft-skills/session?slug=apex-aptitude-mock&contest=aptitude-mock-1"
    );
  });

  it("lets TPO select Aptitude Only preset, auto-fill hard questions from the question bank, and publish", async () => {
    currentUser = { id: 10, name: "TPO", role: "admin_tpo", college_id: 7 };
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/tpo/contests") return Promise.resolve({ contests: [] });
      if (url === "/tpo/problems") return Promise.resolve({ problems: [] });
      if (url.startsWith("/tpo/contests/soft-skill-question-bank")) {
        return Promise.resolve({
          questions: { data: [], current_page: 1, last_page: 1, total: 0 },
          counts: { aptitude: 183, reasoning: 135, english: 128, situational: 101 },
          difficulty_counts: { hard: 183, medium: 275, easy: 186 },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    mockApiPost.mockResolvedValueOnce({
      contest: {
        id: 299,
        title: "Hard Aptitude Sprint",
        slug: "hard-aptitude-sprint",
        contest_format: "soft_skills",
        soft_skill_assessment: { assessment_questions_count: 25, duration_minutes: 45, pass_percentage: 60, sessions_count: 0 },
      },
    });

    render(<MockContestsPage />);
    await waitFor(() => expect(screen.getAllByRole("button", { name: /New Mock Contest/i }).length).toBeGreaterThan(0));

    fireEvent.click(screen.getAllByRole("button", { name: /New Mock Contest/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Continue with AptRun Question Bank/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Aptitude Only$/i }));

    expect(screen.getByTestId("mock-set-picker").getAttribute("data-track")).toBe("aptitude");

    fireEvent.change(screen.getByPlaceholderText(/Placement Aptitude/i), {
      target: { value: "Hard Aptitude Sprint" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Auto-Fill Bank/i }));
    fireEvent.click(screen.getByRole("button", { name: /hard Only/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create & Publish/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith(
        "/tpo/contests",
        expect.objectContaining({
          title: "Hard Aptitude Sprint",
          contest_format: "soft_skills",
          auto_fill_difficulty: "hard",
          auto_fill_composition: { aptitude: 25, reasoning: 0, english: 0, situational: 0 },
          publish: true,
        })
      );
    });
  });
});
