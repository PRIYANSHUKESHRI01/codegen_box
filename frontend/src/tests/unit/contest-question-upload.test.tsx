import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockApiGet = vi.fn();
const mockApiPost = vi.fn();
const mockApiPostFormData = vi.fn();
const mockApiGetFile = vi.fn();
const mockApiDelete = vi.fn();
const mockToast = vi.fn();
const mockPush = vi.fn();

let currentUser: any = { id: 1, name: "TPO", role: "admin_tpo", college_id: 7, permissions: ["contests"] };
let mockSearchParams = new URLSearchParams("");

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), prefetch: vi.fn() }),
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
    postFormData: (...args: unknown[]) => mockApiPostFormData(...args),
    getFile: (...args: unknown[]) => mockApiGetFile(...args),
    delete: (...args: unknown[]) => mockApiDelete(...args),
  },
  triggerBlobDownload: vi.fn(),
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
  QuestionSetPicker: () => <div data-testid="mock-set-picker" />,
}));

vi.mock("@/components/dashboard/softSkills/ManageSoftSkillQuestionsModal", () => ({
  ManageSoftSkillQuestionsModal: () => null,
}));

vi.mock("@/components/dashboard/ContestParticipantsModal", () => ({
  ContestParticipantsModal: () => null,
}));

import MockContestsPage from "@/app/admin/mock-contests/page";
import AdminContestsPage from "@/app/admin/contests/page";
import { ContestQuestionUploadStudio } from "@/components/admin/contests/ContestQuestionUploadStudio";

describe("Contest Question Upload Toggle & Studio", () => {
  beforeEach(() => {
    cleanup();
    mockApiGet.mockReset();
    mockApiPost.mockReset();
    mockApiPostFormData.mockReset();
    mockApiGetFile.mockReset();
    mockApiDelete.mockReset();
    mockToast.mockReset();
    mockPush.mockReset();
    mockSearchParams = new URLSearchParams("");
  });

  it("disables custom upload for Coding (DSA) and allows TPO to schedule Soft Skills from an uploaded batch", async () => {
    currentUser = { id: 10, name: "TPO", role: "admin_tpo", college_id: 7 };
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/tpo/contests") return Promise.resolve({ contests: [] });
      if (url === "/tpo/problems") return Promise.resolve({ problems: [] });
      if (url.startsWith("/tpo/contests/soft-skill-question-bank")) {
        return Promise.resolve({ questions: [], counts: { aptitude: 10 } });
      }
      if (url.startsWith("/tpo/contests/question-uploads/batches")) {
        return Promise.resolve({
          batches: [
            {
              id: 42,
              uuid: "batch-42",
              title: "Aptitude Custom Batch 1",
              contest_format: "soft_skills",
              track: "aptitude",
              original_filename: "aptitude.xlsx",
              file_format: "xlsx",
              total_rows: 20,
              saved_count: 20,
              duplicate_count: 0,
              error_count: 0,
              question_ids: [1, 2],
              uploaded_by: 10,
              college_id: 7,
              uploader_role: "admin_tpo",
              created_at: "2026-12-30T05:00:00Z",
            },
          ],
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    mockApiPost.mockResolvedValueOnce({
      contest: {
        id: 501,
        title: "Custom Aptitude Mock",
        slug: "custom-aptitude-mock",
        contest_format: "soft_skills",
        soft_skill_assessment: { assessment_questions_count: 20, duration_minutes: 45, pass_percentage: 60, sessions_count: 0 },
      },
    });

    render(<MockContestsPage />);
    await waitFor(() => expect(screen.getAllByRole("button", { name: /New Mock Contest/i }).length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole("button", { name: /New Mock Contest/i })[0]);

    // Step 1 immediately opens the Question Source Entry Gate with both choices & explanations
    expect(screen.getByText(/How would you like to add questions for this contest\?/i)).toBeTruthy();
    expect(screen.getByText(/Coding \(DSA\) Excluded/i)).toBeTruthy();

    // Choosing Upload Your Own Questions opens Step 2 in Upload Mode (Coding locked, Soft Skills active)
    fireEvent.click(screen.getByRole("button", { name: /Upload Questions & View Templates/i }));
    await waitFor(() => expect(screen.getByText("Aptitude Custom Batch 1")).toBeTruthy());

    const codingTile = screen.getByRole("button", { name: /Coding \(DSA\)/i }) as HTMLButtonElement;
    expect(codingTile.disabled).toBe(true);

    // Template guide + Upload Page link are shown
    expect(screen.getByText(/Open Upload & Template Page/i)).toBeTruthy();
    expect(screen.getByText(/1\. Soft Skills \/ Aptitude MCQ Template/i)).toBeTruthy();

    // Select batch and schedule & publish
    fireEvent.change(screen.getByPlaceholderText(/Placement Aptitude/i), { target: { value: "Custom Aptitude Mock" } });
    fireEvent.click(screen.getByRole("button", { name: /Aptitude Custom Batch 1/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create & Publish/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith(
        "/tpo/contests",
        expect.objectContaining({
          title: "Custom Aptitude Mock",
          contest_format: "soft_skills",
          question_source: "custom_upload",
          upload_batch_id: 42,
          publish: true,
        })
      );
    });
  });

  it("allows SuperAdmin to schedule an SQL contest from an uploaded SQL batch", async () => {
    currentUser = { id: 1, name: "SuperAdmin", role: "superadmin", permissions: ["contests"] };
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/admin/contests") return Promise.resolve({ contests: [] });
      if (url === "/problems") return Promise.resolve({ problems: [] });
      if (url.startsWith("/admin/contests/soft-skill-question-bank")) {
        return Promise.resolve({ questions: [], counts: {} });
      }
      if (url.startsWith("/admin/contests/question-uploads/batches")) {
        return Promise.resolve({
          batches: [
            {
              id: 55,
              uuid: "batch-55",
              title: "SQL Joins Batch",
              contest_format: "sql",
              track: "sql",
              original_filename: "sql_joins.xlsx",
              file_format: "xlsx",
              total_rows: 4,
              saved_count: 4,
              duplicate_count: 0,
              error_count: 0,
              question_ids: [901, 902, 903, 904],
              uploaded_by: 1,
              college_id: null,
              uploader_role: "superadmin",
              created_at: "2026-12-30T05:10:00Z",
            },
          ],
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    mockApiPost
      .mockResolvedValueOnce({
        contest: {
          id: 601,
          title: "SQL Screening Round",
          slug: "sql-screening-round",
          contest_format: "sql",
        },
      })
      .mockResolvedValueOnce({ contest: { id: 601, status: "published" } });

    render(<AdminContestsPage />);
    await waitFor(() => expect(screen.getAllByRole("button", { name: /New Contest/i }).length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole("button", { name: /New Contest/i })[0]);

    fireEvent.click(screen.getByRole("button", { name: /Upload Questions & View Templates/i }));
    fireEvent.click(screen.getByRole("button", { name: /^SQL Database queries/i }));

    await waitFor(() => expect(screen.getByText("SQL Joins Batch")).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText(/Weekly Contest/i), { target: { value: "SQL Screening Round" } });
    fireEvent.click(screen.getByRole("button", { name: /SQL Joins Batch/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create & Publish/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith(
        "/admin/contests",
        expect.objectContaining({
          title: "SQL Screening Round",
          contest_format: "sql",
          question_source: "custom_upload",
          upload_batch_id: 55,
        })
      );
      expect(mockApiPost).toHaveBeenCalledWith("/admin/contests/sql-screening-round", {
        status: "published",
      });
    });
  });

  it("previews plain-text questions and permanently commits them in Upload Studio", async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/tpo/contests/question-uploads/templates") {
        return Promise.resolve({
          templates: [
            {
              id: "soft_skills",
              title: "MCQ Template",
              contest_format: "soft_skills",
              supported_tracks: [{ id: "aptitude", label: "Quantitative Aptitude Only" }],
              file_formats: ["xlsx", "csv", "txt"],
              text_only_notice: "Plain text only.",
              columns: [
                { name: "question_text", required: true, values: "Plain text", description: "Stem" },
              ],
              sample_row: {},
            },
          ],
          coding_policy: { upload_supported: false, contest_format: "coding", message: "Coding uses AptRun Bank only." },
        });
      }
      if (url === "/tpo/contests/question-uploads/batches") {
        return Promise.resolve({ batches: [] });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    mockApiPostFormData
      .mockResolvedValueOnce({
        contest_format: "soft_skills",
        track: "aptitude",
        filename: "aptitude.csv",
        file_format: "csv",
        total_rows: 2,
        valid_count: 2,
        duplicate_count: 0,
        error_count: 0,
        errors: [],
        rows: [
          {
            row_number: 2,
            status: "valid",
            preview: {
              category: "aptitude",
              difficulty: "medium",
              question_text: "What is 15% of 200?",
              options: ["20", "25", "30", "35"],
              correct_index: 2,
            },
          },
          {
            row_number: 3,
            status: "valid",
            preview: {
              category: "aptitude",
              difficulty: "easy",
              question_text: "If x + 5 = 12, find x.",
              options: ["5", "6", "7", "8"],
              correct_index: 2,
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        batch: {
          id: 99,
          uuid: "batch-99",
          title: "aptitude",
          contest_format: "soft_skills",
          track: "aptitude",
          original_filename: "aptitude.csv",
          file_format: "csv",
          total_rows: 2,
          saved_count: 2,
          duplicate_count: 0,
          error_count: 0,
          question_ids: [1001, 1002],
          uploaded_by: 10,
          college_id: 7,
          uploader_role: "admin_tpo",
          created_at: "2026-12-30T05:30:00Z",
        },
        saved_count: 2,
        duplicate_count: 0,
        error_count: 0,
        errors: [],
        questions: [],
      });

    render(
      <ContestQuestionUploadStudio
        apiBasePath="/tpo/contests"
        contestsPageHref="/admin/mock-contests"
        portalLabel="Mock Contests"
      />
    );

    await waitFor(() => expect(screen.getByText(/Select Which Contest Template You Need/i)).toBeTruthy());

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const csvFile = new File(["question_text\nWhat is 15% of 200?"], "aptitude.csv", { type: "text/csv" });
    fireEvent.change(fileInput, { target: { files: [csvFile] } });

    await waitFor(() => expect(screen.getByText("What is 15% of 200?")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Save 2 Question\(s\) Permanently to DB/i }));

    await waitFor(() =>
      expect(screen.getByText(/Permanently Saved 2 Question\(s\) to AptRun Question Bank!/i)).toBeTruthy()
    );

    fireEvent.click(screen.getByRole("button", { name: /Schedule Contest with These Questions/i }));
    expect(mockPush).toHaveBeenCalledWith(
      "/admin/mock-contests?create=1&source=custom_upload&format=soft_skills&track=aptitude&batch_id=99"
    );
  });
});
