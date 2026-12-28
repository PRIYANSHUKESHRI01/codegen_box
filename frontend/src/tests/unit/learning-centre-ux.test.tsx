import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiGet = vi.fn();
const apiPost = vi.fn();
const routerPush = vi.fn();
const routerReplace = vi.fn();
let currentPathname = "/dashboard/learning-centre";
let currentSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, replace: routerReplace, prefetch: vi.fn() }),
  usePathname: () => currentPathname,
  useSearchParams: () => currentSearchParams,
}));

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({ status: "ready", user: { id: 1, name: "Student", role: "user" } }),
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/components/billing/FreeTrialBanner", () => ({
  FreeTrialBanner: () => null,
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: (p: string) => apiGet(p),
      post: (p: string, b?: unknown) => apiPost(p, b),
    },
  };
});

import { LearningCentreNav } from "@/components/learningCentre/LearningCentreNav";
import LearningCentrePage from "@/app/dashboard/learning-centre/page";
import SpeakingPracticeListPage from "@/app/dashboard/learning-centre/speaking/page";
import ListeningLabListPage from "@/app/dashboard/learning-centre/listening/page";

beforeEach(() => {
  apiGet.mockReset();
  apiPost.mockReset();
  routerPush.mockReset();
  routerReplace.mockReset();
  currentPathname = "/dashboard/learning-centre";
  currentSearchParams = new URLSearchParams();
  if (typeof globalThis.IntersectionObserver === "undefined") {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    } as unknown as typeof IntersectionObserver;
  }
});

afterEach(cleanup);

describe("LearningCentreNav", () => {
  it("links all 6 Learning Centre sections and marks the active tab", () => {
    currentPathname = "/dashboard/learning-centre/speaking";
    render(<LearningCentreNav />);

    const speakingLink = screen.getByRole("link", { name: "Speaking" });
    expect(speakingLink.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Overview" }).getAttribute("href")).toBe("/dashboard/learning-centre");
    expect(screen.getByRole("link", { name: "Study Lab" }).getAttribute("href")).toBe("/dashboard/learning-centre/studio");
    expect(screen.getByRole("link", { name: "Listening" }).getAttribute("href")).toBe("/dashboard/learning-centre/listening");
    expect(screen.getByRole("link", { name: "Vocabulary" }).getAttribute("href")).toBe("/dashboard/learning-centre/vocabulary");
    expect(screen.getByRole("link", { name: "Reading Hub" }).getAttribute("href")).toBe("/dashboard/articles");
  });
});

describe("LearningCentrePage", () => {
  it("renders a graceful fallback inside the coach card when the coach endpoint fails", async () => {
    apiGet.mockImplementation((path: string) => {
      if (path === "/learning-centre/overview") {
        return Promise.resolve({
          total_sessions: 4,
          best_speaking_score: 78,
          day_streak: 2,
          words_mastered_this_week: 10,
          words_mastered_total: 25,
          vocabulary_words_total: 100,
          listening_lessons_total: 10,
          listening_lessons_passed: 3,
          articles_read_count: 2,
          articles_total_count: 8,
        });
      }
      return Promise.reject(new Error("Coach unavailable"));
    });

    render(<LearningCentrePage />);

    await screen.findByText("Build momentum in 5 minutes today");
    expect(screen.getByRole("heading", { name: "Speaking Practice" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Listening Lab" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Vocabulary Sprint" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Reading Hub" })).toBeTruthy();
  });
});

describe("SpeakingPracticeListPage", () => {
  it("filters passages by search query and resets cleanly when empty", async () => {
    currentPathname = "/dashboard/learning-centre/speaking";
    apiGet.mockResolvedValue({
      prompts: [
        {
          id: 1,
          title: "Introduce Yourself",
          category: "Interview Ready",
          difficulty: "beginner",
          word_count: 65,
          best_score: 82,
          attempt_count: 2,
          source: "library",
          interest: null,
          is_mine: false,
        },
        {
          id: 2,
          title: "System Architecture Walk",
          category: "Tech",
          difficulty: "advanced",
          word_count: 90,
          best_score: 45,
          attempt_count: 1,
          source: "library",
          interest: null,
          is_mine: false,
        },
      ],
      my_prompts: [],
    });

    render(<SpeakingPracticeListPage />);

    await screen.findByText("Introduce Yourself");
    expect(screen.getByText("Passed · 82%")).toBeTruthy();
    expect(screen.getByText("Best 45% · aim for 60%")).toBeTruthy();

    const search = screen.getByLabelText("Search speaking passages");
    fireEvent.change(search, { target: { value: "nonexistent" } });
    await screen.findByText("No passages match these filters yet.");

    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
    await screen.findByText("System Architecture Walk");
  });
});

describe("ListeningLabListPage", () => {
  it("shows an actionable retry button when loading fails", async () => {
    currentPathname = "/dashboard/learning-centre/listening";
    apiGet.mockRejectedValueOnce(new Error("Network error")).mockResolvedValueOnce({
      lessons: [],
      my_lessons: [],
      summary: {
        lessons_total: 0,
        lessons_passed: 0,
        average_best_score: null,
        attempts_total: 0,
        current_level: "beginner",
        levels: {
          beginner: { total: 0, passed: 0 },
          intermediate: { total: 0, passed: 0 },
          advanced: { total: 0, passed: 0 },
        },
        skills: [],
        weakest_skill: null,
        recommended: null,
      },
    });

    render(<ListeningLabListPage />);

    const retry = await screen.findByRole("button", { name: "Try again" });
    fireEvent.click(retry);
    await screen.findByText("Train your ear in five minutes a day");
  });
});
