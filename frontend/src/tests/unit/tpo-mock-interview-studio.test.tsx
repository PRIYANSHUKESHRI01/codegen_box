import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BankQuestion, MockInterviewBlueprint } from "@/types/interview";

const calls = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: calls.get,
      post: calls.post,
      patch: calls.patch,
    },
  };
});

vi.mock("@/lib/branches", async () => {
  const actual = await vi.importActual<typeof import("@/lib/branches")>("@/lib/branches");
  return { ...actual, useBranchCatalog: () => null };
});

vi.mock("@/components/branches/BranchAudienceField", () => ({
  EVERYONE: { kind: "everyone" },
  audienceForRequest: () => null,
  BranchAudienceField: () => <div data-testid="branch-audience-field" />,
}));

vi.mock("@/components/ui/Modal", () => ({
  Modal: ({
    title,
    children,
    footer,
  }: {
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
  }) => (
    <div role="dialog" aria-label={title}>
      <h2>{title}</h2>
      {children}
      {footer}
    </div>
  ),
}));

import { CreateMockInterviewModal } from "@/components/dashboard/interviews/CreateMockInterviewModal";

const BLUEPRINTS: MockInterviewBlueprint[] = [
  {
    id: 1,
    slug: "full-stack-sde",
    title: "Full-Stack SDE Campus Mock",
    description: "Balanced round probing frontend state architecture, REST APIs, and SQL.",
    role_title: "Full-Stack Software Engineer",
    tech_stack: ["React", "Node.js", "SQL"],
    difficulty: "mixed",
    categories: ["technical", "behavioral"],
    question_count: 6,
    duration_seconds: 150,
    discipline: null,
    prompt_hint: "Focus on practical trade-offs for final-year campus candidates.",
  },
];

const GENERATED_QUESTIONS: BankQuestion[] = [
  {
    id: 101,
    question_text: "How do React state batching and keys prevent unnecessary re-renders?",
    category: "technical",
    difficulty: "easy",
    expected_duration_seconds: 150,
    tags: ["React"],
    notes_for_reviewer: "Look for reconciliation keys and render batching explanation.",
  },
  {
    id: 102,
    question_text: "Design a SQL schema and composite index for multi-tenant interview reports.",
    category: "technical",
    difficulty: "hard",
    expected_duration_seconds: 180,
    tags: ["SQL"],
    notes_for_reviewer: "Check leftmost-prefix rule and cardinality awareness.",
  },
];

afterEach(cleanup);

beforeEach(() => {
  calls.get.mockReset();
  calls.post.mockReset();
  calls.patch.mockReset();
  calls.get.mockImplementation(async (url: string) => {
    if (url.includes("/blueprints")) {
      return { blueprints: BLUEPRINTS };
    }
    if (url.includes("/interview-question-bank/browse")) {
      return {
        data: [
          {
            id: 205,
            question_text: "Explain optimistic concurrency control in PostgreSQL.",
            category: "technical",
            difficulty: "medium",
            expected_duration_seconds: 120,
            tags: ["PostgreSQL"],
          },
        ],
      };
    }
    return {};
  });
});

describe("TPO Mock AI Interview Studio", () => {
  it("applies blueprint presets, generates questions with tech stack & mixed difficulty, edits inline, and submits atomically", async () => {
    calls.post.mockImplementation(async (url: string, body: Record<string, unknown>) => {
      if (url === "/interview-question-bank/generate") {
        return { questions: GENERATED_QUESTIONS, meta: body };
      }
      if (url === "/tpo/interviews") {
        return { interview: { id: 99, slug: "full-stack-sde-mock" } };
      }
      return {};
    });

    calls.patch.mockResolvedValue({
      question: {
        ...GENERATED_QUESTIONS[0],
        question_text: "Updated: How does React reconciliation decide what DOM nodes to reuse?",
        difficulty: "medium",
        expected_duration_seconds: 180,
      },
    });

    const onCreated = vi.fn();
    render(<CreateMockInterviewModal onClose={() => undefined} onCreated={onCreated} />);

    // 1. Blueprint strip loads and clicking fills Title, Role, Tech Stack, Difficulty Mix, and Count
    const bpButton = await screen.findByText("Full-Stack SDE Campus Mock");
    fireEvent.click(bpButton);

    const titleInput = screen.getByLabelText(/Interview Title/) as HTMLInputElement;
    expect(titleInput.value).toBe("Full-Stack SDE Campus Mock");

    // 2. Choose 12 questions pill and add custom tech chip
    fireEvent.click(screen.getByRole("button", { name: "12" }));
    const techInput = screen.getByPlaceholderText(/Add custom tech or topic/i);
    fireEvent.change(techInput, { target: { value: "Redis" } });
    fireEvent.keyDown(techInput, { key: "Enter" });
    expect(screen.getByRole("button", { name: "Remove Redis" })).toBeTruthy();

    // 3. Trigger AI generation and inspect request payload
    fireEvent.click(screen.getByRole("button", { name: /Generate 12 Questions/i }));

    await waitFor(() => {
      expect(calls.post).toHaveBeenCalledWith(
        "/interview-question-bank/generate",
        expect.objectContaining({
          role: "Full-Stack Software Engineer",
          difficulty: "mixed",
          count: 12,
          expected_duration_seconds: 150,
          tech_stack: expect.arrayContaining(["React", "Node.js", "SQL", "Redis"]),
        })
      );
    });

    // 4. Staged question cards render with rubric toggle & inline edit
    await screen.findByText("How do React state batching and keys prevent unnecessary re-renders?");
    const editButtons = screen.getAllByRole("button", { name: "Edit question" });
    fireEvent.click(editButtons[0]);

    const editTextarea = screen.getByLabelText("Edit question text");
    fireEvent.change(editTextarea, {
      target: { value: "Updated: How does React reconciliation decide what DOM nodes to reuse?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(calls.patch).toHaveBeenCalledWith(
        "/interview-question-bank/101",
        expect.objectContaining({
          question_text: "Updated: How does React reconciliation decide what DOM nodes to reuse?",
        })
      );
    });
    await screen.findByText("Updated: How does React reconciliation decide what DOM nodes to reuse?");

    // 5. Switch to Shared Bank tab, stage one bank question alongside AI questions, and submit atomically
    fireEvent.click(screen.getByRole("button", { name: /Pick from Shared Bank/i }));
    await screen.findByText("Explain optimistic concurrency control in PostgreSQL.");
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    fireEvent.click(screen.getByRole("button", { name: "Publish Now" }));
    fireEvent.click(screen.getByRole("button", { name: /Publish Mock Interview/i }));

    await waitFor(() => {
      expect(calls.post).toHaveBeenCalledWith(
        "/tpo/interviews",
        expect.objectContaining({
          title: "Full-Stack SDE Campus Mock",
          target_role: "Full-Stack Software Engineer",
          difficulty_level: "mixed",
          question_ids: [101, 102, 205],
          publish_now: true,
        })
      );
      expect(onCreated).toHaveBeenCalledTimes(1);
    });
  });
});
