import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoreCoveragePanel } from "@/components/admin/core/CoreCoveragePanel";

const get = vi.fn();
const post = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
    put: (...args: unknown[]) => post(...args),
  },
  ApiError: class ApiError extends Error {
    errors?: Record<string, string[]>;
    constructor(message: string) {
      super(message);
    }
  },
}));

vi.mock("@/lib/branches", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/branches")>();
  const catalog = {
    departments: [
      { code: "engineering", name: "Engineering & Technology" },
      { code: "management", name: "Management & Business" },
    ],
    disciplines: [
      { code: "ece", name: "Electronics & Communication", short: "ECE", department: "engineering" },
      { code: "mech", name: "Mechanical Engineering", short: "Mech", department: "engineering" },
      { code: "mba", name: "MBA & PGDM", short: "MBA", department: "management" },
    ],
    branches: [
      { code: "ece", name: "Electronics and Communication Engineering", discipline: "ece" },
      { code: "mech", name: "Mechanical Engineering", discipline: "mech" },
      { code: "mba", name: "MBA Core", discipline: "mba" },
    ],
  };
  return {
    ...actual,
    resetBranchCatalog: vi.fn(),
    getCachedBranchCatalog: () => catalog,
    useBranchCatalog: () => catalog,
  };
});

const COVERAGE_PAYLOAD = {
  disciplines: [
    {
      discipline: "ece",
      name: "Electronics & Communication",
      department: "engineering",
      is_live: true,
      live_at: "2026-12-01T00:00:00Z",
      stage: "live",
      pilots: [],
      subjects: [
        { id: 1, code: "vlsi", name: "VLSI Design", easy: 5, medium: 5, hard: 5, practice: 10, test: 15, total: 15, topics_total: 4, topics_covered: 4 },
      ],
      totals: { published: 15, test: 15, practice: 10, draft: 0, in_review: 0 },
      go_live: { ready: true, reasons: [], rules: { min_published: 10, min_subjects: 1, min_per_subject: 5 }, strong_subjects: 1 },
    },
    {
      discipline: "mech",
      name: "Mechanical Engineering",
      department: "engineering",
      is_live: false,
      live_at: null,
      stage: "off",
      pilots: [],
      subjects: [
        { id: 2, code: "thermo", name: "Thermodynamics", easy: 4, medium: 4, hard: 4, practice: 8, test: 12, total: 12, topics_total: 3, topics_covered: 3 },
      ],
      totals: { published: 12, test: 12, practice: 8, draft: 2, in_review: 0 },
      go_live: { ready: true, reasons: [], rules: { min_published: 10, min_subjects: 1, min_per_subject: 5 }, strong_subjects: 1 },
    },
    {
      discipline: "mba",
      name: "MBA & PGDM",
      department: "management",
      is_live: false,
      live_at: null,
      stage: "pilot",
      pilots: [{ college_id: 1, name: "Apex Institute", students: 22 }],
      subjects: [
        { id: 3, code: "fin", name: "Corporate Finance", easy: 3, medium: 3, hard: 3, practice: 9, test: 9, total: 9, topics_total: 3, topics_covered: 2 },
      ],
      totals: { published: 9, test: 9, practice: 9, draft: 1, in_review: 0 },
      go_live: { ready: true, reasons: [], rules: { min_published: 10, min_subjects: 1, min_per_subject: 5 }, strong_subjects: 1 },
    },
  ],
  colleges: [{ id: 1, name: "Apex Institute", students: { ece: 10, mech: 12, mba: 22 } }],
};

describe("CoreCoveragePanel — search & department/branch quick filter", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue(COVERAGE_PAYLOAD);
  });

  it("filters by search, department dropdown, branch dropdown, and toggles Go live", async () => {
    const onToast = vi.fn();
    render(<CoreCoveragePanel isSuperadmin={true} onToast={onToast} />);

    expect(await screen.findByText("Thermodynamics")).toBeTruthy();
    expect(screen.getByText("VLSI Design")).toBeTruthy();
    expect(screen.getByText("Corporate Finance")).toBeTruthy();

    // Department dropdown narrows branches to Engineering & Technology.
    fireEvent.change(screen.getByLabelText(/filter by department/i), { target: { value: "engineering" } });
    expect(screen.queryByText("Corporate Finance")).toBeNull();
    expect(screen.getByText("Thermodynamics")).toBeTruthy();
    expect(screen.getByText("VLSI Design")).toBeTruthy();

    // Branch dropdown jumps straight to Mechanical Engineering.
    fireEvent.change(screen.getByLabelText(/select branch/i), { target: { value: "mech" } });
    expect(screen.queryByText("VLSI Design")).toBeNull();
    expect(screen.getByText("Thermodynamics")).toBeTruthy();

    // Toggle "Go live" directly from the filtered card.
    post.mockResolvedValueOnce({ discipline: { ...COVERAGE_PAYLOAD.disciplines[1], is_live: true, stage: "live" } });
    fireEvent.click(screen.getByRole("button", { name: /go live/i }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/superadmin/core/disciplines/mech/live", { live: true, force: false }));

    // Reset filters restores all cards, and search finds by subject name too.
    fireEvent.click(screen.getByRole("button", { name: /reset filters/i }));
    expect(screen.getByText("Corporate Finance")).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/search branch or department/i), { target: { value: "vlsi" } });
    expect(screen.getByText("VLSI Design")).toBeTruthy();
    expect(screen.queryByText("Thermodynamics")).toBeNull();
  });
});
