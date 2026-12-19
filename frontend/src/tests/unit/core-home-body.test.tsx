import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CoreHomeBody } from "@/components/core/CoreHomeBody";
import type { CoreHomeAvailable } from "@/types/core";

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

const sampleHome: CoreHomeAvailable = {
  available: true,
  live: true,
  discipline: { code: "ece", name: "Electronics & Communication", short: "ECE" },
  track_focus: "core_first",
  plan: {
    practice_limit: null,
    practice_used_today: 0,
    tests_access: true,
    free_test_tries: null,
    free_test_tries_used: null,
  },
  summary: {
    answered: 14,
    accuracy: 79,
    topics_mastered: 3,
    topics_total: 12,
    tests_taken: 1,
    avg_test_percent: 82,
  },
  week: {
    questions: { current: 14, target: 60 },
    tests: { current: 1, target: 1 },
  },
  subjects: [
    { id: 1, code: "ECE-ANA", name: "Analog Circuits", questions: 40, attempts: 10, accuracy: 80, topics_total: 6, topics_mastered: 2 },
    { id: 2, code: "ECE-DIG", name: "Digital Logic", questions: 35, attempts: 4, accuracy: 50, topics_total: 4, topics_mastered: 1 },
    { id: 3, code: "ECE-SIG", name: "Signals & Systems", questions: 30, attempts: 0, accuracy: null, topics_total: 2, topics_mastered: 0 },
    { id: 4, code: "ECE-COM", name: "Communication Systems", questions: 25, attempts: 0, accuracy: null, topics_total: 2, topics_mastered: 0 },
    { id: 5, code: "ECE-VLSI", name: "VLSI Design", questions: 20, attempts: 0, accuracy: null, topics_total: 2, topics_mastered: 0 },
    { id: 6, code: "ECE-CTRL", name: "Control Systems", questions: 18, attempts: 0, accuracy: null, topics_total: 2, topics_mastered: 0 },
  ],
  weakest_topics: [
    { topic_id: 201, topic: "Flip-Flops & FSM", subject_id: 2, subject: "Digital Logic", attempts: 4, accuracy: 50 },
  ],
  tests_available: 2,
  in_progress: null,
  recent_results: [
    { session: "sess-1", test: "ECE Mid-Sem Mock", score_percent: 82, passed: true, completed_at: "2026-12-18T08:00:00Z" },
  ],
};

describe("<CoreHomeBody>", () => {
  it("renders command hero, metrics, practice modes, subjects filter, weak topics, and timed tests cleanly", () => {
    render(<CoreHomeBody home={sampleHome} />);

    expect(screen.getByText("Core Prep Command Center")).toBeInTheDocument();
    expect(screen.getByText("Electronics & Communication")).toBeInTheDocument();
    expect(screen.getByText("6 Subjects · 168 Questions")).toBeInTheDocument();
    expect(screen.getByText("14")).toBeInTheDocument();
    expect(screen.getAllByText(/3\/12/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("New questions")).toBeInTheDocument();
    expect(screen.getByText("My weak topics")).toBeInTheDocument();
    expect(screen.getByText("Review mistakes")).toBeInTheDocument();
    expect(screen.getByText("Flip-Flops & FSM")).toBeInTheDocument();
    expect(screen.getByText("ECE Mid-Sem Mock")).toBeInTheDocument();

    // Subject instant filter works
    const filter = screen.getByLabelText("Filter subjects");
    fireEvent.change(filter, { target: { value: "VLSI" } });
    expect(screen.getByText("VLSI Design")).toBeInTheDocument();
    expect(screen.queryByText("Analog Circuits")).toBeNull();
  });
});
