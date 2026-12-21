import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockApiGet = vi.fn();
const mockApiPost = vi.fn();
const mockRouterPush = vi.fn();
const mockRouterPrefetch = vi.fn();
let currentSearchParams = new URLSearchParams("slug=soft-skill-assessment-set-1");
let capturedProctoringOptions: Record<string, unknown> | null = null;
let mockProctoringPhase: "idle" | "consent" | "active" = "consent";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockRouterPush,
    replace: vi.fn(),
    prefetch: mockRouterPrefetch,
  }),
  useSearchParams: () => currentSearchParams,
}));

vi.mock("framer-motion", () => {
  const React = require("react");
  const passthrough = (tag: string) =>
    React.forwardRef(({ children, ...props }: any, ref: any) => {
      const {
        initial: _initial,
        animate: _animate,
        exit: _exit,
        transition: _transition,
        variants: _variants,
        whileHover: _whileHover,
        whileTap: _whileTap,
        pathLength: _pathLength,
        ...rest
      } = props;
      return React.createElement(tag, { ...rest, ref }, children);
    });
  return {
    motion: {
      div: passthrough("div"),
      span: passthrough("span"),
      path: passthrough("path"),
      p: passthrough("p"),
      button: passthrough("button"),
    },
    AnimatePresence: ({ children }: any) => React.createElement(React.Fragment, null, children),
    useReducedMotion: () => true,
  };
});

vi.mock("qrcode", () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue("data:image/png;base64,MOCK_QR"),
  },
}));

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({ status: "ready", user: { id: 1, name: "Student" } }),
}));

vi.mock("@/lib/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, name: "Student" }, loading: false }),
}));

vi.mock("@/lib/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, name: "Student", role: "user" }, status: "ready", loading: false }),
}));

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => mockApiGet(...args),
    post: (...args: unknown[]) => mockApiPost(...args),
    patch: vi.fn().mockResolvedValue({}),
    put: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
  ApiError: class ApiError extends Error {
    status = 400;
    data: unknown = null;
  },
}));

vi.mock("@/lib/toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

const createMockProctoring = (options: Record<string, unknown>) => {
  capturedProctoringOptions = options;
  const [phase, setPhase] = React.useState<"idle" | "consent" | "active">(mockProctoringPhase);
  return {
    phase,
    session: { violation_count: 0, max_violations: 3 },
    lastViolation: null,
    consentError: null,
    previewVideoRef: { current: null },
    devicePreviewReady: true,
    cameraStream: null,
    strikes: 0,
    maxStrikes: 3,
    lockReason: null,
    warning: null,
    busy: false,
    enableDevicePreview: vi.fn().mockResolvedValue(true),
    dismissWarning: vi.fn(),
    grantConsentAndStart: async () => {
      if (typeof options.getStartExtras === "function") {
        options.getStartExtras();
      }
      setPhase("active");
      return true;
    },
    resumeFullscreen: vi.fn(),
    endSession: vi.fn().mockResolvedValue(undefined),
    lockSession: vi.fn().mockResolvedValue(undefined),
    handOffSession: vi.fn(),
    setBaselineIdentity: vi.fn(),
  };
};

vi.mock("@/lib/proctoring/useProctoring", () => ({
  useProctoring: (options: Record<string, unknown>) => createMockProctoring(options),
}));

vi.mock("@/lib/proctoring/useInterviewProctoring", () => ({
  useInterviewProctoring: (options: Record<string, unknown>) => createMockProctoring(options),
}));

vi.mock("@/components/proctoring/ProctoringConsentGate", () => ({
  ProctoringConsentGate: ({
    title,
    startLabel = "Accept & Enter Fullscreen",
    onConsent,
    extraGateSlot,
    extraGatePassed = true,
    extraGatePendingText,
    preloadedQuestionsCount,
  }: any) => (
    <div data-testid="proctoring-consent-gate" data-extra-gate-passed={String(extraGatePassed)}>
      <h2>{title}</h2>
      {typeof preloadedQuestionsCount === "number" && preloadedQuestionsCount > 0 && (
        <div data-testid="preloaded-questions-badge">
          {preloadedQuestionsCount} question{preloadedQuestionsCount === 1 ? "" : "s"} preloaded &amp; ready
        </div>
      )}
      {extraGateSlot}
      {!extraGatePassed && extraGatePendingText && <p>{extraGatePendingText}</p>}
      <button type="button" disabled={!extraGatePassed} onClick={() => onConsent()}>
        {startLabel}
      </button>
    </div>
  ),
}));

vi.mock("@/components/proctoring/ProctoringOverlay", () => ({
  ProctoringOverlay: () => null,
  ProctoringStatusPill: () => <span data-testid="proctoring-status-pill">Proctoring Active</span>,
}));

vi.mock("@/components/proctoring/ProctoringLockedScreen", () => ({
  ProctoringLockedScreen: ({ reason }: any) => <div data-testid="proctoring-locked-screen">{reason}</div>,
}));

vi.mock("@/components/proctoring/ProctoringScreenFrame", () => ({
  ProctoringScreenFrame: ({ children }: any) => <div data-testid="proctoring-screen-frame">{children}</div>,
}));

vi.mock("@/components/proctoring/InterviewSessionHud", () => ({
  InterviewSessionHud: () => null,
  StrikePill: () => null,
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, title }: any) => (
    <div data-testid="dashboard-shell" data-title={title}>
      {children}
    </div>
  ),
}));

vi.mock("@/components/dashboard/interviews/room/RoomBackdrop", () => ({
  RoomBackdrop: () => null,
}));

vi.mock("react-resizable-panels", () => ({
  Group: ({ children }: any) => <div>{children}</div>,
  Panel: ({ children }: any) => <div>{children}</div>,
  Separator: () => null,
  usePanelRef: () => ({ current: null }),
}));

vi.mock("@/components/practice/ProblemHeaderBar", () => ({
  ProblemHeaderBar: ({ problem, statusSlot, rightSlot }: any) => (
    <div data-testid="problem-header-bar">
      <span>{problem?.title}</span>
      {statusSlot}
      {rightSlot}
    </div>
  ),
}));

vi.mock("@/components/practice/ProblemDescriptionPanel", () => ({
  ProblemDescriptionPanel: ({ problem }: any) => (
    <div data-testid="problem-description">{problem?.title}</div>
  ),
}));

vi.mock("@/components/practice/CodeEditorPanel", () => ({
  CodeEditorPanel: ({ language, availableLanguages }: any) => (
    <div data-testid="code-editor-panel" data-language={language} data-langs={availableLanguages?.join(",")} />
  ),
}));

vi.mock("@/components/practice/ConsolePanel", () => ({
  ConsolePanel: () => <div data-testid="console-panel" />,
}));

import SoftSkillSessionPage from "@/app/dashboard/soft-skills/session/page";
import { ContestProblemWorkspace } from "@/components/coding/ContestProblemWorkspace";

describe("Dual-Camera Proctoring, Question Preloading & Campus Drive Submit Flows", () => {
  beforeEach(() => {
    mockApiGet.mockReset();
    mockApiPost.mockReset();
    mockRouterPush.mockReset();
    mockRouterPrefetch.mockReset();
    capturedProctoringOptions = null;
    mockProctoringPhase = "consent";
  });

  afterEach(() => {
    cleanup();
  });

  it("hides passing marks for server-flagged campus drive soft skills, pairs dual camera, preloads questions, and gates start until phone is live", async () => {
    currentSearchParams = new URLSearchParams("slug=soft-skill-assessment-set-1");

    let phoneIsLive = false;

    mockApiGet.mockImplementation((url: string) => {
      if (url === "/soft-skills/soft-skill-assessment-set-1") {
        return Promise.resolve({
          assessment: {
            id: 10,
            slug: "soft-skill-assessment-set-1",
            title: "Round 1: Soft Skills",
            description: "Campus drive communication & aptitude screening",
            difficulty: "mellow",
            duration_minutes: 30,
            question_count: 2,
            pass_percentage: 60,
            is_campus_drive: true,
            best_score_percent: null,
            max_attempts: 1,
            attempts_taken: 0,
            remaining_attempts: 1,
            can_attempt: true,
            in_progress: false,
            category_composition: { aptitude: 1, reasoning: 1 },
            dual_camera_required: true,
          },
          in_progress_session_id: null,
          completed_session_ids: [],
          proctoring_required: true,
          dual_camera_required: true,
        });
      }
      if (url.startsWith("/vault-proctoring/pair-session/") && url.includes("/status")) {
        return Promise.resolve({
          pair_token: "pair-tok-soft",
          surface: "soft_skill",
          status: phoneIsLive ? "connected" : "pending",
          is_live: phoneIsLive,
          camera_label: phoneIsLive ? "Back Camera" : null,
          photo_count: 0,
          target_photos_per_camera: 5,
          front_count: 0,
          back_count: 0,
          locked: false,
          lock_reason: null,
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    mockApiPost.mockImplementation((url: string) => {
      if (url === "/soft-skills/soft-skill-assessment-set-1/start") {
        return Promise.resolve({
          session: {
            id: 99,
            status: "in_progress",
            started_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + 1800_000).toISOString(),
            remaining_seconds: 1800,
            current_question_index: 0,
            proctoring_required: true,
            dual_camera_required: true,
          },
          proctoring_required: true,
          dual_camera_required: true,
          assessment: {
            id: 10,
            slug: "soft-skill-assessment-set-1",
            title: "Round 1: Soft Skills",
            duration_minutes: 30,
            question_count: 2,
            pass_percentage: 60,
            is_campus_drive: true,
            category_composition: { aptitude: 1, reasoning: 1 },
          },
          questions: [
            { response_id: 1, category: "aptitude", question_text: "Preloaded Q1?", options: ["A", "B"], selected_index: null },
            { response_id: 2, category: "reasoning", question_text: "Preloaded Q2?", options: ["C", "D"], selected_index: null },
          ],
        });
      }
      if (url === "/vault-proctoring/pair-session") {
        return Promise.resolve({
          pair_token: "pair-tok-soft",
          pair_code: "654321",
          qr_url: "https://example.com/proctor-cam?token=pair-tok-soft",
          status: "pending",
          is_live: false,
          expires_at: new Date(Date.now() + 3600_000).toISOString(),
        });
      }
      return Promise.resolve({});
    });

    render(<SoftSkillSessionPage />);

    await waitFor(() => {
      expect(screen.getByText("Round 1: Soft Skills")).toBeTruthy();
    });

    // Never show passing marks or best score on Campus Drive assessments
    expect(screen.queryByText("To Qualify")).toBeNull();
    expect(screen.queryByText("60%")).toBeNull();
    expect(screen.queryByText("Best Score")).toBeNull();
    expect(screen.queryByText("85%")).toBeNull();

    // Start session to enter proctoring gate with preloaded questions & dual camera card
    fireEvent.click(screen.getByRole("button", { name: /Begin Assessment/i }));

    await waitFor(() => {
      expect(screen.getByTestId("proctoring-consent-gate")).toBeTruthy();
      expect(screen.getByTestId("preloaded-questions-badge").textContent).toContain("2 questions preloaded & ready");
      expect(screen.getByText(/Back-Side Phone Camera/i)).toBeTruthy();
      expect(screen.getByText(/654321/)).toBeTruthy();
    });

    expect(mockApiPost).toHaveBeenCalledWith("/vault-proctoring/pair-session", {
      surface: "soft_skill",
      soft_skill_slug: "soft-skill-assessment-set-1",
    });

    // Gate button is disabled until back camera connects
    const startBtn = screen.getByRole("button", { name: /Begin Assessment/i }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(true);

    // Simulate phone connecting on next pair-status poll
    phoneIsLive = true;

    await waitFor(
      () => {
        expect((screen.getByRole("button", { name: /Begin Assessment/i }) as HTMLButtonElement).disabled).toBe(false);
      },
      { timeout: 5000 }
    );

    // Entering test shows live Back Cam indicator and preloaded Q1 without another fetch
    fireEvent.click(screen.getByRole("button", { name: /Begin Assessment/i }));

    await waitFor(() => {
      expect(screen.getByText("Preloaded Q1?")).toBeTruthy();
      expect(screen.getByText("Back Cam Live")).toBeTruthy();
    });

    expect(typeof capturedProctoringOptions?.getStartExtras).toBe("function");
    expect((capturedProctoringOptions?.getStartExtras as () => Record<string, unknown>)()).toEqual({
      pair_token: "pair-tok-soft",
    });
  });

  it("preloads coding problems on the dual-camera proctoring gate, pairs with surface='contest', and shows green-tick submitted screen on finish", async () => {
    currentSearchParams = new URLSearchParams("slug=coding-round-1&contestProblemId=501&campus_drive=acme-drive&round=2");
    let phoneIsLive = false;

    const preloadDetail = {
      id: 501,
      serial_number: 1,
      slug: "two-sum-drive",
      title: "Two Sum Drive",
      difficulty: "easy",
      description: "Find two numbers.",
      examples: [{ input: "[2,7,11,15], 9", output: "[0,1]" }],
      constraints: ["2 <= nums.length <= 10^4"],
      starter_code: { python: "def solve():\n    pass\n", javascript: "function solve() {}\n" },
      case_counts: { samples: 1, total: 4 },
      hints: [],
      tags: ["array"],
      companies: null,
      acceptance_rate: 75,
      total_submissions: 10,
      solved: false,
    };

    mockApiGet.mockImplementation((url: string) => {
      if (url === "/contests/coding-round-1?include_details=1") {
        return Promise.resolve({
          id: 77,
          slug: "coding-round-1",
          title: "Acme Coding Round",
          description: "Solve within 45 minutes",
          start_at: new Date(Date.now() - 60_000).toISOString(),
          end_at: new Date(Date.now() + 2700_000).toISOString(),
          status: "live",
          dual_camera_required: true,
          problems: [
            {
              id: 501,
              points: 100,
              solved: false,
              problem: {
                id: 501,
                serial_number: 1,
                slug: "two-sum-drive",
                title: "Two Sum Drive",
                difficulty: "easy",
              },
            },
          ],
          problem_details: [
            {
              id: 501,
              points: 100,
              problem: preloadDetail,
            },
          ],
        });
      }
      if (url === "/contests/coding-round-1/problems/501") {
        return Promise.resolve({
          contest_problem_id: 501,
          contest: {
            id: 77,
            slug: "coding-round-1",
            title: "Acme Coding Round",
            status: "live",
            start_at: new Date(Date.now() - 60_000).toISOString(),
            end_at: new Date(Date.now() + 2700_000).toISOString(),
          },
          problem: preloadDetail,
          user_code: null,
        });
      }
      if (url.startsWith("/vault-proctoring/pair-session/") && url.includes("/status")) {
        return Promise.resolve({
          pair_token: "pair-tok-contest",
          surface: "contest",
          status: phoneIsLive ? "connected" : "pending",
          is_live: phoneIsLive,
          camera_label: phoneIsLive ? "Rear Cam" : null,
          photo_count: 0,
          target_photos_per_camera: 5,
          front_count: 0,
          back_count: 0,
          locked: false,
          lock_reason: null,
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    mockApiPost.mockImplementation((url: string) => {
      if (url === "/vault-proctoring/pair-session") {
        return Promise.resolve({
          pair_token: "pair-tok-contest",
          pair_code: "112233",
          qr_url: "https://example.com/proctor-cam?token=pair-tok-contest",
          status: "pending",
          is_live: false,
          expires_at: new Date(Date.now() + 3600_000).toISOString(),
        });
      }
      if (url === "/campus-drives/acme-drive/rounds/2/finish") {
        return Promise.resolve({ ok: true });
      }
      return Promise.resolve({});
    });

    render(<ContestProblemWorkspace mode="contest" />);

    await waitFor(() => {
      expect(screen.getByTestId("proctoring-consent-gate")).toBeTruthy();
      expect(screen.getByTestId("preloaded-questions-badge").textContent).toContain("1 question preloaded & ready");
      expect(screen.getByText(/112233/)).toBeTruthy();
    });

    expect(mockApiGet).toHaveBeenCalledWith("/contests/coding-round-1?include_details=1");
    expect(mockApiPost).toHaveBeenCalledWith("/vault-proctoring/pair-session", {
      surface: "contest",
      contest_slug: "coding-round-1",
    });

    const enterArenaBtn = screen.getByRole("button", { name: /Start Coding Assessment/i }) as HTMLButtonElement;
    expect(enterArenaBtn.disabled).toBe(true);

    phoneIsLive = true;

    await waitFor(
      () => {
        expect((screen.getByRole("button", { name: /Start Coding Assessment/i }) as HTMLButtonElement).disabled).toBe(false);
      },
      { timeout: 5000 }
    );

    fireEvent.click(screen.getByRole("button", { name: /Start Coding Assessment/i }));

    await waitFor(() => {
      const descriptions = screen.getAllByTestId("problem-description");
      expect(descriptions[0]?.textContent).toContain("Two Sum Drive");
      expect(screen.getByText("Back Cam Live")).toBeTruthy();
    });

    const finishButtons = screen.getAllByRole("button", { name: /Finish & Return to Drive/i });
    fireEvent.click(finishButtons[0]);

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith("/campus-drives/acme-drive/rounds/2/finish", {});
      const submittedScreen = screen.getByTestId("campus-drive-coding-submitted-screen");
      expect(submittedScreen).toBeTruthy();
      expect(submittedScreen.textContent).toContain("Coding Round Submitted");
      expect(submittedScreen.querySelector("svg")).toBeTruthy();
      expect(submittedScreen.textContent).not.toMatch(/pass/i);
    });
  });

  it("does NOT enable back-side phone camera when opening Soft Skills from practice section", async () => {
    currentSearchParams = new URLSearchParams("slug=soft-skill-practice-set-1");

    mockApiGet.mockImplementation((url: string) => {
      if (url === "/soft-skills/soft-skill-practice-set-1") {
        return Promise.resolve({
          assessment: {
            id: 11,
            slug: "soft-skill-practice-set-1",
            title: "Soft Skill Assessment - Set 1",
            description: "Practice aptitude set",
            difficulty: "mellow",
            duration_minutes: 30,
            question_count: 1,
            pass_percentage: 60,
            is_campus_drive: false,
            is_placement_drive: false,
            best_score_percent: null,
            max_attempts: null,
            attempts_taken: 0,
            remaining_attempts: null,
            can_attempt: true,
            in_progress: false,
            category_composition: { aptitude: 1 },
            dual_camera_required: false,
          },
          in_progress_session_id: null,
          completed_session_ids: [],
          proctoring_required: true,
          dual_camera_required: false,
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    mockApiPost.mockImplementation((url: string) => {
      if (url === "/soft-skills/soft-skill-practice-set-1/start") {
        return Promise.resolve({
          session: {
            id: 101,
            status: "in_progress",
            started_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + 1800_000).toISOString(),
            remaining_seconds: 1800,
            current_question_index: 0,
            proctoring_required: true,
            dual_camera_required: false,
          },
          proctoring_required: true,
          dual_camera_required: false,
          assessment: {
            id: 11,
            slug: "soft-skill-practice-set-1",
            title: "Soft Skill Assessment - Set 1",
            pass_percentage: 60,
            is_campus_drive: false,
            is_placement_drive: false,
          },
          questions: [
            { response_id: 1, category: "aptitude", question_text: "Practice Q1?", options: ["A", "B"], selected_index: null },
          ],
        });
      }
      return Promise.resolve({});
    });

    render(<SoftSkillSessionPage />);

    await waitFor(() => {
      expect(screen.getByText("Soft Skill Assessment - Set 1")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Begin Assessment/i }));

    await waitFor(() => {
      expect(screen.getByTestId("proctoring-consent-gate")).toBeTruthy();
    });

    expect(screen.queryByText(/Back-Side Phone Camera/i)).toBeNull();
    expect(mockApiPost).not.toHaveBeenCalledWith("/vault-proctoring/pair-session", expect.anything());
    const startBtn = screen.getByRole("button", { name: /Begin Assessment/i }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(false);
  });

  it("does NOT enable back-side phone camera for AptRun Daily Challenge coding contest", async () => {
    currentSearchParams = new URLSearchParams("slug=aptrun-daily-1&contestProblemId=601");

    const dailyProblem = {
      id: 601,
      serial_number: 2,
      slug: "daily-sum",
      title: "Daily Challenge Problem",
      difficulty: "easy",
      description: "Compute sum.",
      examples: [{ input: "1 2", output: "3" }],
      constraints: ["1 <= n <= 10^4"],
      starter_code: { python: "def solve():\n    pass\n" },
      case_counts: { samples: 1, total: 3 },
      hints: [],
      tags: ["math"],
      companies: null,
      acceptance_rate: 80,
      total_submissions: 20,
      solved: false,
    };

    mockApiGet.mockImplementation((url: string) => {
      if (url === "/contests/aptrun-daily-1?include_details=1") {
        return Promise.resolve({
          id: 88,
          slug: "aptrun-daily-1",
          title: "AptRun Daily Challenge",
          description: "Daily coding challenge",
          contest_type: "daily",
          is_placement_drive: false,
          dual_camera_required: false,
          start_at: new Date(Date.now() - 60_000).toISOString(),
          end_at: new Date(Date.now() + 2700_000).toISOString(),
          status: "live",
          problems: [
            {
              id: 601,
              points: 100,
              solved: false,
              problem: {
                id: 601,
                serial_number: 2,
                slug: "daily-sum",
                title: "Daily Challenge Problem",
                difficulty: "easy",
              },
            },
          ],
          problem_details: [
            {
              id: 601,
              points: 100,
              problem: dailyProblem,
            },
          ],
        });
      }
      if (url === "/contests/aptrun-daily-1/problems/601") {
        return Promise.resolve({
          problem: dailyProblem,
          points: 100,
          dual_camera_required: false,
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    render(<ContestProblemWorkspace mode="contest" />);

    await waitFor(() => {
      expect(screen.getByTestId("proctoring-consent-gate")).toBeTruthy();
    });

    expect(screen.queryByText(/Back-Side Phone Camera/i)).toBeNull();
    expect(mockApiPost).not.toHaveBeenCalledWith("/vault-proctoring/pair-session", expect.anything());
    const startBtn = screen.getByRole("button", { name: /Accept & Enter Fullscreen/i }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(false);
  });

  it("preloads all 3 questions on the proctoring gate for TPO mock / general contests with full proctoring, no back camera, and working left-side Q1-Q3 toggle", async () => {
    currentSearchParams = new URLSearchParams("slug=tpo-mock-contest-1&contestProblemId=701");

    const q1 = {
      id: 701,
      serial_number: 1,
      slug: "mock-q1-array",
      title: "Mock Array Sum",
      difficulty: "easy",
      description: "Find array sum.",
      examples: [{ input: "3\n1 2 3", output: "6" }],
      constraints: ["1 <= n <= 10^4"],
      starter_code: { python: "def solve():\n    pass\n" },
      case_counts: { samples: 1, total: 5 },
      hints: [],
      tags: ["array"],
      companies: null,
      acceptance_rate: 72,
      total_submissions: 14,
      solved: false,
    };
    const q2 = {
      id: 702,
      serial_number: 2,
      slug: "mock-q2-strings",
      title: "Mock String Palindrome",
      difficulty: "medium",
      description: "Check palindrome.",
      examples: [{ input: "aba", output: "YES" }],
      constraints: ["1 <= |s| <= 10^4"],
      starter_code: { python: "def solve():\n    pass\n" },
      case_counts: { samples: 1, total: 6 },
      hints: [],
      tags: ["strings"],
      companies: null,
      acceptance_rate: 61,
      total_submissions: 9,
      solved: false,
    };
    const q3 = {
      id: 703,
      serial_number: 3,
      slug: "mock-q3-graphs",
      title: "Mock Shortest Hop",
      difficulty: "hard",
      description: "Find shortest hop.",
      examples: [{ input: "2 1\n1 2", output: "1" }],
      constraints: ["1 <= n <= 10^4"],
      starter_code: { python: "def solve():\n    pass\n" },
      case_counts: { samples: 1, total: 8 },
      hints: [],
      tags: ["graph"],
      companies: null,
      acceptance_rate: 44,
      total_submissions: 5,
      solved: false,
    };

    mockApiGet.mockImplementation((url: string) => {
      if (url === "/contests/tpo-mock-contest-1?include_details=1") {
        return Promise.resolve({
          id: 99,
          slug: "tpo-mock-contest-1",
          title: "TPO Weekly Mock #1",
          description: "Full proctored mock coding contest",
          contest_type: "tpo_mock",
          is_placement_drive: false,
          dual_camera_required: false,
          start_at: new Date(Date.now() - 60_000).toISOString(),
          end_at: new Date(Date.now() + 3600_000).toISOString(),
          status: "live",
          problems: [
            { id: 701, points: 100, solved: false, problem: { id: 701, serial_number: 1, slug: "mock-q1-array", title: "Mock Array Sum", difficulty: "easy" } },
            { id: 702, points: 100, solved: false, problem: { id: 702, serial_number: 2, slug: "mock-q2-strings", title: "Mock String Palindrome", difficulty: "medium" } },
            { id: 703, points: 100, solved: false, problem: { id: 703, serial_number: 3, slug: "mock-q3-graphs", title: "Mock Shortest Hop", difficulty: "hard" } },
          ],
          problem_details: [
            { id: 701, points: 100, problem: q1 },
            { id: 702, points: 100, problem: q2 },
            { id: 703, points: 100, problem: q3 },
          ],
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    render(<ContestProblemWorkspace mode="contest" />);

    await waitFor(() => {
      expect(screen.getByTestId("proctoring-consent-gate")).toBeTruthy();
      expect(screen.getByTestId("preloaded-questions-badge").textContent).toContain("3 questions preloaded & ready");
    });

    expect(screen.queryByText(/Back-Side Phone Camera/i)).toBeNull();
    expect(mockApiPost).not.toHaveBeenCalledWith("/vault-proctoring/pair-session", expect.anything());
    expect(capturedProctoringOptions?.requireScreenShare).toBe(true);
    expect(capturedProctoringOptions?.requireChromium).toBe(true);

    const startBtn = screen.getByRole("button", { name: /Accept & Enter Fullscreen/i }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(false);

    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(screen.getAllByTestId("problem-description")[0].textContent).toBe("Mock Array Sum");
      expect(screen.getByText("AI Proctor Active")).toBeTruthy();
      expect(screen.getByText("0/3 Solved")).toBeTruthy();
    });

    // Switch directly to Q2 and Q3 via the left-side question toggle without hitting network again
    fireEvent.click(screen.getByRole("button", { name: /Q2.*Mock String Palindrome/i }));
    await waitFor(() => {
      expect(screen.getAllByTestId("problem-description")[0].textContent).toBe("Mock String Palindrome");
    });

    fireEvent.click(screen.getByRole("button", { name: /Q3.*Mock Shortest Hop/i }));
    await waitFor(() => {
      expect(screen.getAllByTestId("problem-description")[0].textContent).toBe("Mock Shortest Hop");
    });

    expect(mockApiGet).toHaveBeenCalledTimes(1);
    expect(mockApiGet).toHaveBeenCalledWith("/contests/tpo-mock-contest-1?include_details=1");
  });
});
