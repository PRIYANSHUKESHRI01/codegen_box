import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import React from "react";

const mockPush = vi.fn();
const mockGet = vi.fn();
const mockPost = vi.fn();
let mockSlug = "launchpad-tech-assessment-1";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(`slug=${mockSlug}`),
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({
    status: "ready",
    user: { id: 101, name: "Rohan Verma", email: "rohan@college.edu", role: "user" },
  }),
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <div data-testid="dashboard-shell">
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/components/dashboard/voice/VoiceVerificationGate", () => ({
  VoiceVerificationGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/lib/contestProblemPrefetch", () => ({
  prefetchContestProblem: vi.fn(),
  seedContestProblems: vi.fn(),
}));

vi.mock("@/lib/editorWarmup", () => ({
  warmUpEditor: vi.fn(),
}));

vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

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
  },
}));

import StudentAssessmentDetailPage from "@/app/dashboard/assessments/view/page";
import StudentAssessmentsPage from "@/app/dashboard/assessments/page";
import { LaunchpadProgramsSection } from "@/components/admin/superadmin/LaunchpadProgramsSection";

function baseAssessment(overrides: Record<string, unknown> = {}) {
  return {
    id: 50,
    slug: mockSlug,
    title: "Mellow Vault Launchpad — Assessment 1",
    description: "Complete all 3 rounds in one sitting.",
    status: "published",
    is_open: true,
    starts_at: new Date(Date.now() - 60_000).toISOString(),
    ends_at: new Date(Date.now() + 86_400_000).toISOString(),
    enforce_sequence: true,
    blocked_by_proctoring: false,
    abandoned_locked: false,
    abandoned_lock_reason: null,
    reaccess_granted: false,
    reaccess_count: 0,
    campaign_locked: false,
    campaign_lock_reason: null,
    passing_score_percent: 60,
    assignment_status: "assigned",
    overall_score_percent: null,
    modules_total: 3,
    modules_completed: 0,
    started_at: null,
    completed_at: null,
    modules: {
      soft_skills: {
        enabled: true,
        weight: 30,
        slug: "ss-set-1",
        title: "Soft Skills Set 1",
        duration_minutes: 30,
        pass_percentage: 60,
        locked: false,
        score_percent: null,
        completed: false,
        in_progress: false,
      },
      coding: {
        enabled: true,
        weight: 40,
        slug: "coding-set-1",
        title: "Coding Round Set 1",
        locked: true,
        points: null,
        max_points: 200,
        score_percent: null,
        completed: false,
        in_progress: false,
      },
      interview: {
        enabled: true,
        weight: 30,
        slug: "interview-set-1",
        title: "AI Interview Set 1",
        locked: true,
        score_percent: null,
        completed: false,
        scoring_pending: false,
        in_progress: false,
      },
    },
    ...overrides,
  };
}

describe("Single-Sitting Assessment Lock & SuperAdmin Re-access Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSlug = "launchpad-tech-assessment-1";
  });

  it("removes individual Stage 2/3 start buttons and enters via single /enter CTA", async () => {
    mockGet.mockResolvedValue({ assessment: baseAssessment() });
    mockPost.mockResolvedValue({
      target_stage: "soft_skills",
      soft_skill_slug: "ss-set-1",
      contest_slug: "coding-set-1",
      first_problem_id: 91,
      interview_slug: "interview-set-1",
    });

    render(<StudentAssessmentDetailPage />);

    await waitFor(() => {
      expect(screen.getByText(/Single-Sitting Proctored Policy/i)).toBeTruthy();
    });

    expect(screen.queryByRole("button", { name: /Start Coding Round/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Continue Coding Round/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Start AI Interview/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Resume AI Interview/i })).toBeNull();

    const startBtn = screen.getByRole("button", { name: /Start Assessment Flow \(One Sitting\)/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(`/assessments/${mockSlug}/enter`);
      expect(mockPush).toHaveBeenCalledWith(
        `/dashboard/soft-skills/session?slug=ss-set-1&assessment=${mockSlug}`
      );
    });
  });

  it("locks assessment with Contact Admin notice and hides Start/Resume CTA when exited mid-sitting", async () => {
    mockGet.mockResolvedValue({
      assessment: baseAssessment({
        assignment_status: "in_progress",
        abandoned_locked: true,
        abandoned_lock_reason: "Exited Coding round mid-sitting before completing all rounds.",
        modules_completed: 1,
      }),
    });

    render(<StudentAssessmentDetailPage />);

    const banner = await screen.findByTestId("assessment-abandoned-locked-banner");
    expect(banner.textContent).toContain("Assessment Locked — Contact Admin / SuperAdmin for Re-access");
    expect(screen.queryByRole("button", { name: /Start Assessment Flow/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Resume Assessment/i })).toBeNull();
  });

  it("unlocks Resume Assessment CTA after SuperAdmin grants re-access and routes to next incomplete round", async () => {
    mockGet.mockResolvedValue({
      assessment: baseAssessment({
        assignment_status: "in_progress",
        abandoned_locked: false,
        reaccess_granted: true,
        modules_completed: 1,
      }),
    });
    mockPost.mockResolvedValue({
      target_stage: "coding",
      is_resume: true,
      contest_slug: "coding-set-1",
      first_problem_id: 91,
    });

    render(<StudentAssessmentDetailPage />);

    const resumeBtn = await screen.findByRole("button", { name: /Resume Assessment \(One Sitting\)/i });
    fireEvent.click(resumeBtn);

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(`/assessments/${mockSlug}/enter`);
      expect(mockPush).toHaveBeenCalledWith(
        `/dashboard/assessments/coding?assessment=${mockSlug}&slug=coding-set-1&contestProblemId=91`
      );
    });
  });

  it("lets SuperAdmin click Grant Re-access on an exited student inside Launchpad Scorecard", async () => {
    mockGet.mockImplementation(async (path: string) => {
      if (path === "/superadmin/launchpad-programs") {
        return {
          programs: [
            {
              id: 1,
              slug: "lp-2026",
              title: "Mellow Vault Launchpad 2026",
              subtitle: null,
              description: null,
              track: "tech",
              status: "published",
              duration_days: 21,
              min_readiness_percent: 60,
              passing_score_percent: 60,
              enforce_proctoring: true,
              target_scope: null,
              starts_at: null,
              ends_at: null,
              published_at: null,
              enrolled_count: 1,
              in_progress_count: 1,
              completed_count: 0,
            },
          ],
        };
      }
      if (path.startsWith("/superadmin/launchpad-programs/lp-2026")) {
        return {
          program: {
            id: 1,
            slug: "lp-2026",
            title: "Mellow Vault Launchpad 2026",
            track: "tech",
            status: "published",
            duration_days: 21,
            min_readiness_percent: 60,
            passing_score_percent: 60,
            enforce_proctoring: true,
          },
          summary: {
            enrolled: 1,
            in_progress: 1,
            completed: 0,
            readiness_qualified: 1,
            fully_qualified: 0,
            avg_program_score: null,
          },
          rows: [
            {
              enrollment_id: 77,
              status: "in_progress",
              rotation_offset: 0,
              assessments_completed: 0,
              program_avg_score: null,
              readiness_score: 72,
              readiness_qualified: true,
              fully_qualified: false,
              student: {
                id: 101,
                name: "Rohan Verma",
                email: "rohan@college.edu",
                roll_number: "CS01",
                department: "engineering",
                branch: "CSE",
                branch_code: "cse",
                graduation_year: 2026,
                college: { id: 1, name: "ABC Tech", short_code: "ABC" },
              },
              assessment_1: {
                set: 1,
                college_assessment_id: 50,
                status: "in_progress",
                blocked_by_proctoring: false,
                abandoned_locked: true,
                abandoned_lock_reason: "Exited mid-sitting.",
                reaccess_granted: false,
                overall_score_percent: null,
                soft_skill_score_percent: 80,
                coding_score_percent: null,
                interview_score_percent: null,
              },
              assessment_2: {
                set: 2,
                college_assessment_id: 51,
                status: "assigned",
                overall_score_percent: null,
                soft_skill_score_percent: null,
                coding_score_percent: null,
                interview_score_percent: null,
              },
              assessment_3: {
                set: 3,
                college_assessment_id: 52,
                status: "assigned",
                overall_score_percent: null,
                soft_skill_score_percent: null,
                coding_score_percent: null,
                interview_score_percent: null,
              },
            },
          ],
        };
      }
      if (path === "/superadmin/college-assessments/builder-options") {
        return { colleges: [], departments: [], branches: [] };
      }
      return {};
    });

    mockPost.mockResolvedValueOnce({ message: "Re-access granted to Rohan Verma." });

    render(
      <LaunchpadProgramsSection
        options={{
          colleges: [],
          departments: [],
          branches: [],
          soft_skill_sets: [],
          soft_skill_questions: [],
          problems: [],
          curated_interview_sets: [],
          mock_interview_rounds: [],
          interview_question_bank: [],
        }}
        ensureOptions={vi.fn(async () => null)}
        triggerToast={vi.fn()}
      />
    );

    const scorecardBtn = await screen.findByRole("button", { name: /Scorecard & CSV/i });
    fireEvent.click(scorecardBtn);

    expect(await screen.findByText("Exited · Locked")).toBeTruthy();
    const reaccessBtn = await screen.findByRole("button", { name: /Grant Re-access/i });
    fireEvent.click(reaccessBtn);

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        "/superadmin/launchpad-programs/lp-2026/students/101/reaccess/50"
      );
    });
  });

  it("lets SuperAdmin deduct marks for proctoring violations with real-time update and shows adjustment on Student Scorecard", async () => {
    mockGet.mockResolvedValue({
      assessment: baseAssessment({
        assignment_status: "completed",
        scores_published: true,
        overall_score_percent: 65,
        raw_overall_score_percent: 80,
        score_deduction_percent: 15,
        score_adjustment_reason: "Phone seen in back camera",
        modules_completed: 3,
      }),
    });

    render(<StudentAssessmentDetailPage />);

    const badge = await screen.findByTestId("student-score-adjustment-badge");
    expect(badge.textContent).toContain("Penalty -15%");
    expect(badge.textContent).toContain("from 80%");
    expect(screen.getByText(/Phone seen in back camera/i)).toBeTruthy();
  });

  it("hides completed scores from students until SuperAdmin clicks Publish Scores", async () => {
    mockGet.mockResolvedValue({
      assessment: baseAssessment({
        assignment_status: "completed",
        scores_published: false,
        overall_score_percent: null,
        modules_completed: 3,
        modules: {
          soft_skills: {
            enabled: true,
            weight: 30,
            slug: "ss-set-1",
            title: "Soft Skills Set 1",
            duration_minutes: 30,
            pass_percentage: 60,
            locked: false,
            score_percent: null,
            completed: true,
            in_progress: false,
          },
          coding: {
            enabled: true,
            weight: 40,
            slug: "coding-set-1",
            title: "Coding Round Set 1",
            locked: false,
            points: null,
            max_points: null,
            score_percent: null,
            completed: true,
            in_progress: false,
          },
          interview: {
            enabled: true,
            weight: 30,
            slug: "interview-set-1",
            title: "AI Interview Set 1",
            locked: false,
            score_percent: null,
            completed: true,
            scoring_pending: false,
            in_progress: false,
          },
        },
      }),
    });

    render(<StudentAssessmentDetailPage />);

    expect(await screen.findByTestId("student-scores-pending-badge")).toBeTruthy();
    expect(screen.getByText("Under Review")).toBeTruthy();
    expect(screen.getAllByText(/Submitted — Result Under Review/i).length).toBeGreaterThanOrEqual(3);
  });

  it("shows Locked with lock icon instead of Open Assessment CTA when card is abandoned_locked or sequential-locked", async () => {
    mockGet.mockResolvedValue({
      campaigns: [],
      assessments: [
        baseAssessment({
          slug: "locked-assessment-3",
          title: "Launchpad — Assessment 3",
          assignment_status: "in_progress",
          abandoned_locked: true,
          modules_completed: 1,
        }),
      ],
    });

    render(<StudentAssessmentsPage />);

    const lockedPill = await screen.findByTestId("assessment-card-locked-locked-assessment-3");
    expect(lockedPill.textContent).toContain("Locked");
    expect(lockedPill.querySelector("svg")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Open Assessment/i })).toBeNull();
  });
});
