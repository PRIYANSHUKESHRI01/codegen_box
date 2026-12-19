import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CorePracticePage from "@/app/dashboard/core/practice/page";
import type { CoreHomeAvailable } from "@/types/core";

const pushMock = vi.fn();
const endMock = vi.fn();
const apiPostMock = vi.fn();
let currentQuery = "subject=7";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/lib/useQueryParams", () => ({
  useQueryParams: () => ({
    params: new URLSearchParams(currentQuery),
    ready: true,
  }),
}));

vi.mock("@/lib/departments", () => ({
  useDomainPrepCopy: () => ({
    label: "Core Prep",
    subtitle: "Technical practice and timed tests for your branch.",
    yours: "your branch",
    testsLabel: "Core Prep Tests",
    testsSubtitle: "Timed proctored tests.",
    engineering: true,
  }),
}));

vi.mock("@/lib/api", () => ({
  api: {
    post: (...args: unknown[]) => apiPostMock(...args),
  },
  ApiError: class extends Error {
    status: number;
    errors?: Record<string, string[]>;
    constructor(message: string, status = 400) {
      super(message);
      this.status = status;
    }
  },
}));

const sampleHome: CoreHomeAvailable = {
  available: true,
  live: true,
  discipline: { code: "cse", name: "Computer Science & Engineering", short: "CSE" },
  track_focus: "core_first",
  plan: {
    practice_limit: 50,
    practice_used_today: 4,
    tests_access: true,
    free_test_tries: null,
    free_test_tries_used: null,
  },
  summary: { answered: 10, accuracy: 80, topics_mastered: 2, topics_total: 10, tests_taken: 1, avg_test_percent: 80 },
  week: { questions: { current: 10, target: 60 }, tests: { current: 1, target: 1 } },
  subjects: [
    { id: 7, code: "DBMS", name: "Database Management Systems", questions: 50, attempts: 5, accuracy: 80, topics_total: 5, topics_mastered: 2 },
  ],
  weakest_topics: [],
  tests_available: 1,
  in_progress: null,
  recent_results: [],
};

vi.mock("@/components/core/CoreStudentShell", () => ({
  CoreStudentShell: ({
    children,
  }: {
    children: (home: CoreHomeAvailable, reload: () => Promise<void>) => React.ReactNode;
  }) => <div data-testid="core-shell">{children(sampleHome, async () => {})}</div>,
}));

vi.mock("@/components/proctoring/StudyProctorGate", () => ({
  StudyProctorGate: ({
    children,
  }: {
    children: (sitting: { sittingId: number | null; end: () => void; restart: () => void; sittingRefused: (e: unknown) => boolean }) => React.ReactNode;
  }) => (
    <div data-testid="proctor-gate">
      {children({
        sittingId: 99,
        end: endMock,
        restart: vi.fn(),
        sittingRefused: () => false,
      })}
    </div>
  ),
}));

vi.mock("@/components/brand/Logo", () => ({
  Wordmark: () => <span>aptRun</span>,
}));

describe("<CorePracticePage> Studio UI", () => {
  beforeEach(() => {
    currentQuery = "subject=7";
    pushMock.mockReset();
    endMock.mockReset();
    apiPostMock.mockReset();
  });

  it("renders proctored studio bar, filter controls, options, answer verification, and End practice exit", async () => {
    apiPostMock.mockImplementation(async (url: string) => {
      if (url === "/core/practice/next") {
        return {
          question: {
            id: 42,
            type: "mcq_single",
            stem: "Which operation in relational algebra combines two relations having the same attributes and removes duplicates?",
            image_url: null,
            options: [
              { id: "a", text: "Natural join" },
              { id: "b", text: "Difference" },
              { id: "c", text: "Cartesian product" },
              { id: "d", text: "Union" },
            ],
            difficulty: "medium",
            subject: "Database Management Systems",
            topic: "Relational Algebra and SQL",
            numeric_unit: null,
          },
          practice_used_today: 4,
          practice_limit: 50,
        };
      }
      if (url === "/core/practice/42/answer") {
        return {
          correct: true,
          selected: ["d"],
          numeric_value: null,
          key: { correct: ["d"] },
          explanation: "Union combines compatible relations and eliminates duplicate tuples automatically.",
          practice_used_today: 5,
          practice_limit: 50,
        };
      }
      return {};
    });

    render(<CorePracticePage />);

    await waitFor(() => {
      expect(screen.getByText(/Which operation in relational algebra/i)).toBeInTheDocument();
    });

    expect(screen.getByText("Core Prep · Practice Studio")).toBeInTheDocument();
    expect(screen.getByText("46 of 50 left today")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /New questions/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Single Choice")).toBeInTheDocument();
    // Subject cannot be changed mid-session; only the locked subject pill appears
    expect(screen.queryByLabelText("Subject")).toBeNull();
    expect(screen.getByTitle("End practice to switch subjects")).toHaveTextContent("Database Management Systems");

    // Select option D (Union) and check answer
    fireEvent.click(screen.getByRole("radio", { name: /Union/i }));
    const checkBtn = screen.getByRole("button", { name: /Check answer/i });
    expect(checkBtn).toBeEnabled();
    fireEvent.click(checkBtn);

    await waitFor(() => {
      expect(screen.getByText("Correct!")).toBeInTheDocument();
    });

    expect(screen.getByText(/Union combines compatible relations/i)).toBeInTheDocument();
    expect(screen.getByText("1 solved")).toBeInTheDocument();
    expect(screen.getByText("100% right")).toBeInTheDocument();
    expect(screen.getByText("45 of 50 left today")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Next question/i })).toBeInTheDocument();

    // End practice exits cleanly back to Subject Question Sets when scoped to a subject
    fireEvent.click(screen.getByRole("button", { name: /End practice/i }));
    expect(endMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/dashboard/core/subject?id=7");
  });

  it("supports ordered 10-question Set Mode and renders Set Completed summary card", async () => {
    currentQuery = "subject=7&set=101";

    let call = 0;
    apiPostMock.mockImplementation(async (url: string) => {
      if (url === "/core/practice/next") {
        call += 1;
        if (call === 1) {
          return {
            question: {
              id: 99,
              type: "mcq_single",
              stem: "Which schedule is strict yet not conflict-serializable?",
              image_url: null,
              options: [
                { id: "a", text: "Schedule with RW cycle" },
                { id: "b", text: "Serial schedule" },
              ],
              difficulty: "hard",
              subject: "Database Management Systems",
              topic: "Transactions and concurrency",
              numeric_unit: null,
            },
            set_progress: {
              id: 101,
              set_number: 1,
              title: "Transactions & Serializability",
              focus_topic: "Precedence graphs",
              subject_id: 7,
              subject_name: "Database Management Systems",
              current_run: 1,
              total: 10,
              answered_in_run: 9,
              correct_in_run: 8,
              current_position: 10,
              run_completed: false,
              completed: false,
              last_score_percent: null,
              best_score_percent: null,
              next_set: { id: 102, set_number: 2, title: "Lock-Based Protocols" },
            },
            practice_used_today: 9,
            practice_limit: 50,
          };
        }
        return {
          question: null,
          set_progress: {
            id: 101,
            set_number: 1,
            title: "Transactions & Serializability",
            focus_topic: "Precedence graphs",
            subject_id: 7,
            subject_name: "Database Management Systems",
            current_run: 1,
            total: 10,
            answered_in_run: 10,
            correct_in_run: 9,
            current_position: 10,
            run_completed: true,
            completed: true,
            last_score_percent: 90,
            best_score_percent: 90,
            next_set: { id: 102, set_number: 2, title: "Lock-Based Protocols" },
          },
          practice_used_today: 10,
          practice_limit: 50,
        };
      }
      if (url === "/core/practice/99/answer") {
        return {
          correct: true,
          selected: ["a"],
          numeric_value: null,
          key: { correct: ["a"] },
          explanation: "RW cycles do not violate strictness.",
          practice_used_today: 10,
          practice_limit: 50,
          set_progress: {
            id: 101,
            set_number: 1,
            title: "Transactions & Serializability",
            focus_topic: "Precedence graphs",
            subject_id: 7,
            subject_name: "Database Management Systems",
            current_run: 1,
            total: 10,
            answered_in_run: 10,
            correct_in_run: 9,
            current_position: 10,
            run_completed: true,
            completed: true,
            last_score_percent: 90,
            best_score_percent: 90,
            next_set: { id: 102, set_number: 2, title: "Lock-Based Protocols" },
          },
        };
      }
      return {};
    });

    render(<CorePracticePage />);

    await waitFor(() => {
      expect(screen.getByText(/Which schedule is strict yet not conflict-serializable/i)).toBeInTheDocument();
    });

    expect(screen.getByText("SET 01")).toBeInTheDocument();
    expect(screen.getByText("Question 10 of 10")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /Schedule with RW cycle/i }));
    fireEvent.click(screen.getByRole("button", { name: /Check answer/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Finish Set/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Finish Set/i }));

    await waitFor(() => {
      expect(screen.getByText("Set 1 Completed")).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /Start Set 2/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Back to Question Sets/i })).toBeInTheDocument();
  });
});
