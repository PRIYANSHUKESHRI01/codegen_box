import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiGet = vi.fn();
const apiPost = vi.fn();
const apiPatch = vi.fn();
const apiDelete = vi.fn();
const routerReplace = vi.fn();
const routerPush = vi.fn();
let currentSearchParams = new URLSearchParams();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: (p: string) => apiGet(p),
      post: (p: string, b?: unknown) => apiPost(p, b),
      patch: (p: string, b?: unknown) => apiPatch(p, b),
      delete: (p: string) => apiDelete(p),
    },
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, replace: routerReplace }),
  useSearchParams: () => currentSearchParams,
  usePathname: () => "/dashboard/learning-centre/studio",
}));

vi.mock("@/components/dashboard/articles/MarkdownRenderer", () => ({
  MarkdownRenderer: ({ content }: { content: string }) => <div data-testid="markdown">{content}</div>,
}));

import { StudioWorkbench } from "@/components/learningStudio/StudioWorkbench";
import { StructuredArtifacts } from "@/components/learningStudio/StructuredArtifacts";
import { ArticleAiCompanion } from "@/components/dashboard/articles/ArticleAiCompanion";

beforeEach(() => {
  apiGet.mockReset();
  apiPost.mockReset();
  apiPatch.mockReset();
  apiDelete.mockReset();
  routerReplace.mockReset();
  routerPush.mockReset();
  currentSearchParams = new URLSearchParams();
});

afterEach(cleanup);

describe("Study Lab (StudioWorkbench)", () => {
  it("renders the 4 structured study labs without Ask Gemini chat or raw model/temperature clutter", async () => {
    apiGet.mockResolvedValue({
      templates: [
        {
          id: 1,
          slug: "flashcard-quiz-forge",
          title: "Flashcard & Quiz Forge",
          tagline: "Build flashcards & quizzes",
          category: "forge",
          mode: "flashcards",
          icon: "Layers",
          color_tone: "amber",
          system_instruction: "",
          starter_prompt: null,
          suggested_prompts: [],
          default_model: "gemini-2.5-flash",
          default_temperature: 0.5,
          default_thinking_level: "medium",
          is_featured: true,
        },
      ],
      threads: [],
      models: [],
    });

    render(<StudioWorkbench />);

    await screen.findByText("Flashcard & Quiz Forge");
    expect(screen.getByText("Answer & Code Review")).toBeTruthy();
    expect(screen.getByText("Interview Drill")).toBeTruthy();
    expect(screen.getByText("Aptitude & Concepts")).toBeTruthy();

    // Must not expose generic Ask Gemini chat or developer playground controls
    expect(screen.queryByText(/Ask Gemini/i)).toBeNull();
    expect(screen.queryByText(/Run Settings/i)).toBeNull();
    expect(screen.queryByLabelText(/Gemini Model/i)).toBeNull();
    expect(screen.queryByText(/Temperature/i)).toBeNull();
  });

  it("sanitizes raw SQL errors into a friendly message", async () => {
    const { ApiError } = await import("@/lib/api");
    apiGet.mockRejectedValue(
      new ApiError("SQLSTATE[42S02]: Base table or view not found: 1146 Table 'codegen_box.learning_studio_templates' doesn't exist", 500)
    );

    render(<StudioWorkbench />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Study Lab is completing database setup");
    expect(alert.textContent).not.toContain("SQLSTATE");
  });

  it("generates and renders interactive flashcards and graded quiz on submit", async () => {
    apiGet.mockResolvedValue({ templates: [], threads: [], models: [] });
    apiPost
      .mockResolvedValueOnce({
        thread: {
          id: 42,
          template_slug: "flashcard-quiz-forge",
          title: "Flashcards: DBMS ACID",
          mode: "flashcards",
          model: "gemini-2.5-flash",
          thinking_level: "medium",
          temperature: 0.5,
          response_style: "guided",
          context_type: null,
          context_title: null,
          pinned: false,
          messages_count: 0,
          last_message_at: null,
          messages: [],
        },
      })
      .mockResolvedValueOnce({
        thread: {
          id: 42,
          template_slug: "flashcard-quiz-forge",
          title: "Flashcards: DBMS ACID",
          mode: "flashcards",
          model: "gemini-2.5-flash",
          thinking_level: "medium",
          temperature: 0.5,
          response_style: "guided",
          context_type: null,
          context_title: null,
          pinned: false,
          messages_count: 2,
          last_message_at: "2026-12-24T10:00:00Z",
        },
        user_message: { id: 1, thread_id: 42, role: "user", content: "DBMS ACID", structured_payload: null, model_used: null, thinking_summary: null, input_tokens: null, output_tokens: null, latency_ms: null, created_at: "2026-12-24T10:00:00Z" },
        model_message: {
          id: 2,
          thread_id: 42,
          role: "model",
          content: "### ACID Overview",
          structured_payload: {
            key_takeaways: ["Atomicity is all-or-nothing"],
            flashcards: [{ front: "What is Atomicity?", back: "All-or-nothing transaction execution.", hint: "Think rollback" }],
            quiz: [
              {
                question: "Which property ensures durability?",
                options: ["Atomicity", "Consistency", "Isolation", "Durability"],
                correct_index: 3,
                explanation: "Durability persists commits across crashes.",
              },
            ],
          },
          model_used: "gemini-2.5-flash",
          thinking_summary: null,
          input_tokens: 100,
          output_tokens: 200,
          latency_ms: 400,
          created_at: "2026-12-24T10:00:00Z",
        },
      });

    render(<StudioWorkbench />);

    const input = await screen.findByLabelText(/Topic or Syllabus Unit/i);
    fireEvent.change(input, { target: { value: "DBMS ACID" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate Flashcards & Quiz/i }));

    await screen.findByText("What is Atomicity?");
    expect(screen.getByText("Which property ensures durability?")).toBeTruthy();

    // Flip flashcard and mark Got it
    fireEvent.click(screen.getByText("What is Atomicity?"));
    await screen.findByText("All-or-nothing transaction execution.");
    fireEvent.click(screen.getByRole("button", { name: /Got it/i }));
    await waitFor(() => expect(screen.getByText("1/1 mastered")).toBeTruthy());
  });
});

describe("StructuredArtifacts & ArticleAiCompanion", () => {
  it("supports quiz scoring and retake without chat follow-up chips", () => {
    render(
      <StructuredArtifacts
        payload={{
          quiz: [
            {
              question: "2 + 2 = ?",
              options: ["3", "4", "5", "6"],
              correct_index: 1,
              explanation: "2 + 2 equals 4.",
            },
          ],
          follow_ups: ["Ask Gemini something else"],
        }}
      />
    );

    expect(screen.queryByText("Ask Gemini something else")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /B\s*4/i }));
    expect(screen.getByText("Score: 1 / 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Retake/i }));
    expect(screen.queryByText("Score: 1 / 1")).toBeNull();
  });

  it("ArticleAiCompanion exposes structured study actions without freeform Ask Gemini input", () => {
    render(<ArticleAiCompanion articleId={7} slug="tcp-handshake" title="TCP Handshake" />);

    expect(screen.getByRole("button", { name: /3-Bullet Summary/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Explain with Analogy/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Quiz Me/i })).toBeTruthy();
    expect(screen.queryByPlaceholderText(/Ask Gemini/i)).toBeNull();
  });
});
