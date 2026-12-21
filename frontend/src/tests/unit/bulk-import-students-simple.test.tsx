import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BulkImportStudentsPanel } from "@/components/dashboard/tpo/BulkImportStudentsPanel";

const get = vi.fn();
const post = vi.fn();
const getFile = vi.fn();
const postFormData = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
    getFile: (...args: unknown[]) => getFile(...args),
    postFormData: (...args: unknown[]) => postFormData(...args),
  },
  ApiError: class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
}));

vi.mock("@/lib/AuthContext", () => ({
  useAuth: () => ({
    user: { id: 1, role: "admin_tpo", name: "TPO User", email: "tpo@college.edu", college_id: 7 },
    loading: false,
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock("@/lib/branches", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/branches")>();
  return {
    ...actual,
    useBranchCatalog: () => ({
      departments: [{ code: "engineering", name: "Engineering & Technology" }],
      disciplines: [{ code: "cse_it", name: "CSE & IT", department: "engineering" }],
      branches: [{ code: "cse", name: "Computer Science and Engineering", discipline: "cse_it" }],
    }),
    useCollegeDepartments: () => ({
      departments: [{ code: "engineering", name: "Engineering & Technology", enabled: true, students: 12 }],
    }),
  };
});

function makeCsvFile(content: string, name = "students.csv") {
  const file = new File([content], name, { type: "text/csv" });
  Object.defineProperty(file, "slice", {
    value: () => ({
      text: async () => content,
    }),
  });
  return file;
}

describe("BulkImportStudentsPanel — simplified 5-column roster", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    getFile.mockReset();
    postFormData.mockReset();
    get.mockResolvedValue({ imports: [] });
  });

  it("shows simplified 5-column guidance on TPO view and requires name, email, and year", async () => {
    render(<BulkImportStudentsPanel collegeName="Apex Institute" variant="premium" />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("/tpo/students/imports"));

    expect(screen.getByText(/Simple 5-column sheet/i).textContent).toMatch(/name, email & year/i);

    const input = screen.getByLabelText(/choose a student excel or csv file/i) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [makeCsvFile("name,email,branch\nAsha,asha@x.edu,CSE\n")] } });
    fireEvent.click(screen.getByRole("button", { name: /upload & import/i }));

    expect(await screen.findByText(/must include a "year" column/i)).toBeTruthy();
    expect(postFormData).not.toHaveBeenCalled();

    postFormData.mockResolvedValue({
      import: {
        id: 55,
        original_filename: "minimal.csv",
        status: "pending",
        total_rows: 1,
        processed_rows: 0,
        successful_rows: 0,
        failed_rows: 0,
        errors: null,
        department_code: "engineering",
        study_year: null,
        branch_code: null,
        shift_department: false,
        created_at: new Date().toISOString(),
        completed_at: null,
      },
    });
    fireEvent.change(input, { target: { files: [makeCsvFile("name,email,year\nAsha,asha@x.edu,3rd year\n", "minimal.csv")] } });
    fireEvent.click(screen.getByRole("button", { name: /upload & import/i }));

    await waitFor(() => expect(postFormData).toHaveBeenCalledTimes(1));
    expect(postFormData.mock.calls[0][0]).toBe("/tpo/students/import");
  });

  it("uses the exact same 5-column simplified copy and validation in SuperAdmin college import mode", async () => {
    render(<BulkImportStudentsPanel collegeId={99} collegeName="Metro University" variant="default" />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("/admin/colleges/99/students/imports"));

    expect(screen.getByText(/Simple 5-column sheet/i).textContent).toMatch(/name, email & year/i);
  });
});
