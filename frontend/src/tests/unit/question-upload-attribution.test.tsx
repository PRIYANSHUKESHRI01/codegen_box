import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockApiGet = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => mockApiGet(...args),
    post: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

import { QuestionSetPicker } from "@/components/dashboard/softSkills/QuestionSetPicker";
import { ContestSoftSkillBuilder, createInitialSoftSkillBuilderState } from "@/components/admin/contests/ContestSoftSkillBuilder";
import { SimpleQuestionBankPicker } from "@/components/admin/contests/SimpleQuestionBankPicker";

describe("Question Upload College & TPO Attribution Tags", () => {
  beforeEach(() => {
    cleanup();
    mockApiGet.mockReset();
  });

  it("renders Uploaded by College · TPO Name badge on Question Sets, Soft Skills MCQs, and SQL Bank problems", async () => {
    const tag = {
      batch_id: 42,
      batch_title: "Apex Aptitude Set",
      user_name: "Priya Sharma",
      uploader_role: "admin_tpo",
      college_id: 7,
      college_name: "Apex Engineering College",
      college_short_code: "APEX",
      label: "Uploaded by Apex Engineering College · TPO: Priya Sharma",
    };

    mockApiGet.mockImplementation((url: string) => {
      if (url.startsWith("/tpo/contests/soft-skill-question-sets")) {
        return Promise.resolve({
          sets: [
            {
              id: 301,
              slug: "apex-aptitude-set",
              title: "Apex Aptitude Set",
              label: "Apex Aptitude Set",
              set_number: null,
              set_category: "aptitude",
              description: tag.label,
              duration_minutes: 30,
              pass_percentage: 60,
              question_count: 15,
              category_composition: { aptitude: 15 },
              uploaded_by: tag,
              usage: { state: "unused", count: 0, tests: [] },
            },
          ],
          meta: { total: 1, page: 1, per_page: 20, last_page: 1, from: 1, to: 1, all: false },
          counts: { all: 1, used: 0, unused: 1 },
          category_counts: { all: 1, combined: 0, aptitude: 1, reasoning: 0, english: 0, situational: 0 },
        });
      }
      if (url.startsWith("/tpo/contests/soft-skill-question-bank")) {
        return Promise.resolve({
          questions: {
            data: [
              {
                id: 901,
                category: "aptitude",
                difficulty: "medium",
                question_text: "What is 25% of 480?",
                options: ["100", "110", "120", "130"],
                correct_index: 2,
                uploaded_by: tag,
              },
            ],
            current_page: 1,
            last_page: 1,
            total: 1,
          },
          counts: { aptitude: 1 },
          difficulty_counts: { medium: 1 },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    // 1. QuestionSetPicker shows the college + TPO tag on the uploaded set
    render(
      <QuestionSetPicker
        catalogueUrl="/tpo/contests/soft-skill-question-sets"
        selected={null}
        onSelect={vi.fn()}
      />
    );
    await waitFor(() =>
      expect(screen.getByText("Uploaded by Apex Engineering College · TPO: Priya Sharma")).toBeTruthy()
    );

    cleanup();

    // 2. ContestSoftSkillBuilder Pick MCQs tab shows the college + TPO tag on the uploaded MCQ
    const state = { ...createInitialSoftSkillBuilderState(), mode: "manual" as const };
    render(
      <ContestSoftSkillBuilder
        setsPath="/tpo/contests/soft-skill-question-sets"
        bankPath="/tpo/contests/soft-skill-question-bank"
        value={state}
        onChange={vi.fn()}
      />
    );
    await waitFor(() =>
      expect(screen.getByText("Uploaded by Apex Engineering College · TPO: Priya Sharma")).toBeTruthy()
    );

    cleanup();

    // 3. SimpleQuestionBankPicker shows the college + TPO tag on uploaded SQL problems
    render(
      <SimpleQuestionBankPicker
        problems={[
          {
            id: 77,
            slug: "top-earners-sql",
            title: "Top Earners SQL",
            difficulty: "medium",
            problem_type: "sql",
            uploaded_by: tag,
          },
        ]}
        selectedIds={[]}
        onToggle={vi.fn()}
      />
    );
    expect(screen.getByText("Uploaded by Apex Engineering College · TPO: Priya Sharma")).toBeTruthy();
  });
});
