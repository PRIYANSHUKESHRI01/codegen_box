import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PracticeArenaPage from "@/app/dashboard/practice/page";

if (typeof globalThis.IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = class IntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
}

const mockPush = vi.fn();
const mockGo = vi.fn();
let mockSearch = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, prefetch: vi.fn() }),
  usePathname: () => "/dashboard/practice",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({ status: "ready", user: { id: 1, role: "user", name: "Alex" } }),
}));

vi.mock("@/lib/useEntitlements", () => ({
  useEntitlements: () => null,
}));

vi.mock("@/lib/useMyStats", () => ({
  useMyStats: () => ({ stats: null }),
}));

vi.mock("@/lib/useResilientNavigation", () => ({
  useResilientNavigation: () => ({ go: mockGo, prefetch: vi.fn() }),
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, back }: { children: React.ReactNode; back?: { href: string; label: string } }) => (
    <div>
      {back && <a href={back.href}>Back to {back.label}</a>}
      {children}
    </div>
  ),
}));

const MOCK_PROBLEMS = [
  {
    id: 1,
    slug: "two-sum",
    title: "Two Sum",
    serial_number: 101,
    difficulty: "easy",
    problem_type: "coding",
    tags: ["Arrays"],
    companies: [
      "Amazon",
      "Citadel",
      "Two Sigma",
      "D.E. Shaw",
      "Atlassian",
      "Palantir",
      "Directi",
      "Bloomberg",
      "Goldman Sachs",
      "Cisco",
      "Intel",
      "Oracle",
      "Salesforce",
      "Zoho",
    ],
    acceptance_rate: "52.10",
    total_submissions: 100,
    solved: false,
  },
  {
    id: 2,
    slug: "sql-combine-two-tables",
    title: "Combine Two Tables",
    serial_number: 201,
    difficulty: "easy",
    problem_type: "sql",
    tags: ["SQL", "Joins"],
    companies: ["Google", "Amazon"],
    acceptance_rate: "76.40",
    total_submissions: 50,
    solved: false,
  },
  {
    id: 3,
    slug: "sql-department-highest-salary",
    title: "Department Highest Salary",
    serial_number: 202,
    difficulty: "medium",
    problem_type: "sql",
    tags: ["SQL", "Window Functions"],
    companies: ["Amazon", "Flipkart"],
    acceptance_rate: "54.30",
    total_submissions: 20,
    solved: false,
  },
];

vi.mock("@/lib/catalogCache", () => ({
  getCachedCatalog: () => Promise.resolve({ problems: MOCK_PROBLEMS }),
}));

describe("Practice Arena real-time track & 2-row company UX", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearch = "";
  });

  it("clamps company pills to 2 rows with Show all / Show less toggle and scopes companies + problems in real time when SQL Queries is clicked", async () => {
    render(<PracticeArenaPage />);

    await waitFor(() => {
      expect(screen.getByText(/101\. Two Sum/)).toBeInTheDocument();
    });

    // 16 distinct companies total -> clamped to 2 rows with Show all button
    const companyContainer = screen.getByTestId("company-filter-list");
    expect(companyContainer.className).toContain("max-h-[4.25rem]");

    const showAllBtn = screen.getByRole("button", { name: /Show all 16 companies/i });
    fireEvent.click(showAllBtn);
    expect(companyContainer.className).not.toContain("max-h-[4.25rem]");
    expect(screen.getByRole("button", { name: /Show less/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Show less/i }));
    expect(companyContainer.className).toContain("max-h-[4.25rem]");

    // Select a coding-only company ("Citadel") first
    fireEvent.click(screen.getByRole("button", { name: /Citadel/i }));
    expect(screen.getByText(/101\. Two Sum/)).toBeInTheDocument();
    expect(screen.queryByText(/201\. Combine Two Tables/)).not.toBeInTheDocument();

    // Now click SQL Queries track -> coding companies (Citadel, Two Sigma, D.E. Shaw) & coding problems disappear immediately
    fireEvent.click(screen.getByRole("button", { name: /SQL Queries/i }));

    expect(screen.queryByText(/101\. Two Sum/)).not.toBeInTheDocument();
    expect(screen.getByText(/201\. Combine Two Tables/)).toBeInTheDocument();
    expect(screen.getByText(/202\. Department Highest Salary/)).toBeInTheDocument();

    // Coding-only companies disappeared completely
    expect(screen.queryByRole("button", { name: /Citadel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Two Sigma/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /D\.E\. Shaw/i })).not.toBeInTheDocument();

    // Remaining SQL company count updated in real time: Amazon (2), Google (1), Flipkart (1)
    expect(screen.getByRole("button", { name: /Amazon \(2\)/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Google \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Flipkart \(1\)/i })).toBeInTheDocument();

    // Difficulty counts updated to SQL-only totals: All (2), Easy (1), Medium (1), Hard (0)
    expect(screen.getByRole("button", { name: /^Easy \(1\)$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Medium \(1\)$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Hard \(0\)$/i })).toBeInTheDocument();

    // Clicking Solve carries active Practice Arena filters in `from` so Back returns to the exact filtered view
    fireEvent.click(screen.getByRole("button", { name: /^Medium \(1\)$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Solve$/i }));
    expect(mockGo).toHaveBeenCalledWith(
      "/dashboard/practice/view?slug=sql-department-highest-salary&from=%2Fdashboard%2Fpractice%3Ftype%3Dsql%26difficulty%3Dmedium"
    );
  });

  it("wires Practice Arena back target to incoming `from` page when opened from Drives or Company Prep", async () => {
    mockSearch = "slugs=two-sum&company=Amazon&from=%2Fdashboard%2Fdrives%3FdriveId%3D42";
    render(<PracticeArenaPage />);

    await waitFor(() => {
      expect(screen.getByText(/101\. Two Sum/)).toBeInTheDocument();
    });

    const backLink = screen.getByRole("link", { name: /Back to Upcoming Drives/i });
    expect(backLink).toHaveAttribute("href", "/dashboard/drives?driveId=42");
  });
});
