import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SoftSkillActiveSession, SoftSkillAssessmentSummary } from "@/types/softSkill";

const search = vi.hoisted(() => ({ qs: "slug=soft-skill-set-1&campus_drive=apex-drive-2026&round=1" }));
const get = vi.fn();
const post = vi.fn();
const push = vi.fn();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: { get: (path: string) => get(path), post: (path: string, body?: unknown) => post(path, body) } };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search.qs),
}));

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({ user: { id: 1, name: "Rohan Verma", email: "rohan@aptrun.com" }, status: "ready" }),
}));

vi.mock("@/lib/toast", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock("@/lib/proctoring/useInterviewProctoring", () => ({
  useInterviewProctoring: vi.fn(() => ({
    phase: "consent",
    consentError: null,
    devicePreviewReady: true,
    previewVideoRef: { current: null },
    enableDevicePreview: vi.fn(),
    grantConsentAndStart: vi.fn(),
    cameraStream: null,
    endSession: vi.fn(),
    resumeFullscreen: vi.fn(),
    session: null,
    lastViolation: null,
  })),
}));

vi.mock("@/components/proctoring/ProctoringConsentGate", () => ({
  ProctoringConsentGate: () => null,
}));
vi.mock("@/components/proctoring/InterviewSessionHud", () => ({
  InterviewSessionHud: () => null,
  StrikePill: () => null,
}));
vi.mock("@/components/proctoring/ProctoringLockedScreen", () => ({
  ProctoringLockedScreen: () => null,
}));
vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, title }: { children: React.ReactNode; title?: string }) => (
    <main data-testid="shell" data-title={title}>
      {children}
    </main>
  ),
}));
vi.mock("@/components/ui/SessionLoader", () => ({
  SessionLoader: () => <div>Loading...</div>,
}));

import SoftSkillSessionPage from "@/app/dashboard/soft-skills/session/page";
import SoftSkillResultPage from "@/app/dashboard/soft-skills/view/page";
import { CampusDriveDetailContent } from "@/components/dashboard/drives/CampusDriveDetailContent";

const summary: SoftSkillAssessmentSummary = {
  id: 1,
  slug: "soft-skill-set-1",
  title: "Apex Soft Skills Round 1",
  description: "Aptitude & communication round",
  assessment_type: "tpo_mock",
  is_question_set: true,
  set_number: 1,
  duration_minutes: 30,
  pass_percentage: 60,
  max_attempts: 1,
  question_count: 1,
  category_composition: { aptitude: 1 },
  company: null,
  attempts_taken: 0,
  best_score_percent: 85,
  in_progress: false,
  can_attempt: true,
};

const activeSession: SoftSkillActiveSession = {
  session: {
    id: 101,
    status: "in_progress",
    attempt_number: 1,
    started_at: new Date().toISOString(),
    deadline_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
  },
  assessment: { title: summary.title, pass_percentage: 60 },
  questions: [
    {
      response_id: 201,
      category: "aptitude",
      question_text: "What is 15% of 200?",
      options: ["20", "25", "30", "35"],
      selected_index: null,
    },
  ],
};

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  push.mockReset();
  search.qs = "slug=soft-skill-set-1&campus_drive=apex-drive-2026&round=1";
});

afterEach(cleanup);

describe("Campus Drive Round 1 Soft Skills submission UX", () => {
  it("hides score immediately on Campus Drive submit and shows animated Test Submitted green tick screen", async () => {
    get.mockResolvedValueOnce({
      assessment: summary,
      in_progress_session_id: null,
      completed_session_ids: [],
      proctoring_required: false,
    });
    post.mockImplementation((path: string) => {
      if (path === "/soft-skills/soft-skill-set-1/start") return Promise.resolve(activeSession);
      if (path === "/soft-skills/sessions/201/answer" || path === "/soft-skills/sessions/101/answer") {
        return Promise.resolve({ saved: true });
      }
      if (path === "/soft-skills/sessions/101/submit") {
        return Promise.resolve({
          session: { id: 101, status: "completed", attempt_number: 1, hide_score: true },
        });
      }
      return Promise.resolve({});
    });

    render(<SoftSkillSessionPage />);

    expect(await screen.findByText("Apex Soft Skills Round 1")).toBeTruthy();
    expect(screen.queryByText("Best Score")).toBeNull();
    expect(screen.queryByText("85%")).toBeNull();
    expect(screen.getByText("Results Withheld")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Begin Assessment/i }));

    expect(await screen.findByText("What is 15% of 200?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /30/ }));
    fireEvent.click(screen.getByRole("button", { name: /Finish & Submit/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Confirm & Submit/i }));

    const doneScreen = await screen.findByTestId("campus-drive-submitted-screen");
    expect(doneScreen.textContent).toContain("Test Submitted");
    expect(doneScreen.textContent).toContain("Placement Drive · Round 1");
    expect(doneScreen.querySelector("svg path")).toBeTruthy();
    expect(screen.queryByText(/85%/)).toBeNull();
    expect(screen.queryByText(/60%/)).toBeNull();

    expect(post).toHaveBeenCalledWith("/soft-skills/sessions/101/submit", {
      campus_drive_slug: "apex-drive-2026",
      minimal: true,
    });
    expect(push).not.toHaveBeenCalledWith(expect.stringContaining("/dashboard/soft-skills/view"));

    fireEvent.click(screen.getByRole("button", { name: /Back to Placement Drive/i }));
    expect(push).toHaveBeenCalledWith("/dashboard/drives?campusDrive=apex-drive-2026");
  });

  it("keeps standard Soft Skills test navigating to score result view as before", async () => {
    search.qs = "slug=soft-skill-set-1";
    get.mockResolvedValueOnce({
      assessment: summary,
      in_progress_session_id: null,
      completed_session_ids: [],
      proctoring_required: false,
    });
    post.mockImplementation((path: string) => {
      if (path === "/soft-skills/soft-skill-set-1/start") return Promise.resolve(activeSession);
      if (path === "/soft-skills/sessions/101/submit") {
        return Promise.resolve({ session: { id: 101, status: "completed", score_percent: 100, passed: true } });
      }
      return Promise.resolve({});
    });

    render(<SoftSkillSessionPage />);

    expect(await screen.findByText("Best Score")).toBeTruthy();
    expect(screen.getByText("60%")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Begin Assessment/i }));
    expect(await screen.findByText("What is 15% of 200?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Finish & Submit/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Confirm & Submit/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard/soft-skills/view?sessionId=101"));
  });

  it("renders Test Submitted without score when opening /dashboard/soft-skills/view for a hidden campus drive session", async () => {
    search.qs = "sessionId=101";
    get.mockResolvedValueOnce({
      session: {
        id: 101,
        assessment_title: "Apex Soft Skills Round 1",
        assessment_slug: "soft-skill-set-1",
        attempt_number: 1,
        hide_score: true,
        score_percent: 0,
        pass_percentage: 0,
        passed: false,
        category_breakdown: {},
        completed_at: new Date().toISOString(),
        proctoring: null,
        results: [],
      },
    });

    render(<SoftSkillResultPage />);
    expect(await screen.findByText("Test Submitted")).toBeTruthy();
    expect(screen.queryByText(/Question Review/i)).toBeNull();
  });

  it("shows Submitted badge without marks for completed Soft Skills round on CampusDriveDetailContent", async () => {
    get.mockResolvedValueOnce({
      server_now: "2026-12-08T10:00:00Z",
      campus_drives: [
        {
          id: 1,
          slug: "apex-drive-2026",
          title: "Apex Campus Drive",
          description: null,
          company_name: "Apex Corp",
          college_name: "Apex Institute",
          branch_codes: ["cse"],
          study_years: [4],
          status: "published",
          passing_marks: 60,
          starts_at: "2026-12-08T09:00:00Z",
          registration_starts_at: null,
          registration_ends_at: null,
          ends_at: null,
          is_registered: true,
          registered_at: "2026-12-08T08:00:00Z",
          registration_open: true,
          registration_status: "open",
          can_participate: true,
          drive_ended: false,
          drive_active: true,
          rounds: [
            {
              assignment_id: 501,
              round_number: 1,
              title: "Round 1 · Soft Skills Paper",
              round_type: "soft_skills",
              max_marks: 100,
              pass_marks: 40,
              duration_minutes: 30,
              scheduled_at: null,
              ends_at: null,
              window_open: true,
              drive_ended: false,
              can_resume: true,
              assigned_set_label: "Set 1",
              assigned_set_number: 1,
              status: "completed",
              marks_obtained: null,
              score_percent: null,
              passed: null,
              locked: false,
              soft_skill_slug: "soft-skill-set-1",
              contest_slug: null,
              interview_slug: null,
            },
          ],
        },
      ],
    });

    render(<CampusDriveDetailContent driveSlug="apex-drive-2026" />);
    expect(await screen.findByText("Submitted")).toBeTruthy();
    expect(screen.queryByText(/Scored/i)).toBeNull();
  });
});
