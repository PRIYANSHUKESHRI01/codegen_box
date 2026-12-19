import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ContestProblemCreatorModal } from "@/components/admin/problems/ContestProblemCreatorModal";
import { api } from "@/lib/api";

vi.mock("@/lib/api", () => {
  class MockApiError extends Error {
    status: number;
    constructor(message: string, status = 400) {
      super(message);
      this.status = status;
    }
  }
  return {
    ApiError: MockApiError,
    api: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

describe("ContestProblemCreatorModal — Admin & TPO SQL/Coding Contest Builder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("computes SQL expected output live via preview-sql and submits verified SQL question to TPO contest", async () => {
    const postMock = vi.mocked(api.post);
    postMock.mockImplementation(async (path: string) => {
      if (path === "/tpo/problems/preview-sql") {
        return {
          ok: true,
          tables: [
            {
              name: "Employees",
              columns: ["id INT", "name TEXT", "salary INT", "department_id INT"],
              rows: [[1, "Aarav", 95000, 1]],
              total_rows: 1,
            },
          ],
          expected_output: {
            columns: ["department_name", "employee_name", "salary"],
            rows: [["Engineering", "Aarav", 95000]],
            truncated: false,
          },
          execution_time_ms: 1.8,
          error: null,
        };
      }
      if (path === "/tpo/problems") {
        return {
          problem: {
            id: 999,
            slug: "top-salaries-mock",
            title: "Top Salaries Mock",
            difficulty: "medium",
            problem_type: "sql",
          },
        };
      }
      return {};
    });

    const onCreated = vi.fn();
    const onToast = vi.fn();

    render(
      <ContestProblemCreatorModal
        apiPrefix="/tpo"
        contestSlug="tpo-mock-sql-round"
        contestTitle="TCS Mock SQL Round"
        initialType="sql"
        onClose={() => {}}
        onCreated={onCreated}
        onToast={onToast}
      />
    );

    expect(screen.getByText(/College-Private Mock Question/i)).toBeInTheDocument();

    // Fill title and statement via template click
    fireEvent.click(screen.getByRole("button", { name: /Top Salaries \(Window \/ JOIN\)/i }));

    // Compute Expected Output for Sample 1
    fireEvent.click(screen.getByRole("button", { name: /^Compute Expected Output$/i }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith(
        "/tpo/problems/preview-sql",
        expect.objectContaining({
          sql_schema: expect.stringContaining("CREATE TABLE Departments"),
          reference_sql: expect.stringContaining("DENSE_RANK()"),
        })
      );
      expect(screen.getByText(/Computed Expected Output/i)).toBeInTheDocument();
      expect(screen.getByText("Engineering")).toBeInTheDocument();
    });

    // Submit problem -> verifies & attaches straight to contestSlug
    fireEvent.click(screen.getByRole("button", { name: /Verify & Add SQL Question/i }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith(
        "/tpo/problems",
        expect.objectContaining({
          problem_type: "sql",
          contest_slug: "tpo-mock-sql-round",
          points: 100,
          is_public: false,
          reference_solution: expect.objectContaining({ language: "sql" }),
        })
      );
      expect(onCreated).toHaveBeenCalled();
      expect(onToast).toHaveBeenCalledWith(expect.stringContaining("Verified & added"), "success");
    });
  });

  it("supports Superadmin creating Coding or SQL problem from Contest console", async () => {
    render(
      <ContestProblemCreatorModal
        apiPrefix="/admin"
        contestSlug="weekly-contest-42"
        contestTitle="Weekly Contest 42"
        initialType="sql"
        onClose={() => {}}
        onCreated={() => {}}
        onToast={() => {}}
      />
    );

    expect(screen.getByText(/Judge-Verified Platform Problem/i)).toBeInTheDocument();

    // Switch seamlessly from SQL Query Question -> Coding (DSA) Question
    fireEvent.click(screen.getByRole("button", { name: /Coding \(DSA\) Question/i }));
    expect(screen.getByText(/10 Test Cases \(3 Samples \+ 7 Hidden\)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Verify & Add Coding Question/i })).toBeInTheDocument();
  });
});
