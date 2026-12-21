import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockApiGet = vi.fn();
const mockApiPost = vi.fn();
const mockDownloadCsv = vi.fn();
const mockDownloadExcel = vi.fn().mockResolvedValue(undefined);
const mockDownloadPdf = vi.fn();
let currentSearchParams = new URLSearchParams("slug=weekly-mock-1");

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => currentSearchParams,
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("framer-motion", () => {
  const React = require("react");
  const passthrough = (tag: string) =>
    React.forwardRef(({ children, ...props }: any, ref: any) => {
      const {
        initial: _initial,
        animate: _animate,
        exit: _exit,
        transition: _transition,
        variants: _variants,
        whileHover: _whileHover,
        whileTap: _whileTap,
        whileInView: _whileInView,
        viewport: _viewport,
        layoutId: _layoutId,
        ...rest
      } = props;
      return React.createElement(tag, { ...rest, ref }, children);
    });
  return {
    motion: { div: passthrough("div"), span: passthrough("span"), tr: passthrough("tr") },
    MotionConfig: ({ children }: any) => React.createElement(React.Fragment, null, children),
    AnimatePresence: ({ children }: any) => React.createElement(React.Fragment, null, children),
    useReducedMotion: () => true,
  };
});

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({ status: "ready", user: { id: 9, name: "TPO User", role: "admin_tpo" } }),
}));

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => mockApiGet(...args),
    post: (...args: unknown[]) => mockApiPost(...args),
  },
  ApiError: class ApiError extends Error {
    status = 400;
  },
}));

vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/generateMockContestReport", () => ({
  downloadContestCsv: (...args: unknown[]) => mockDownloadCsv(...args),
  downloadContestExcel: (...args: unknown[]) => mockDownloadExcel(...args),
  downloadContestPdf: (...args: unknown[]) => mockDownloadPdf(...args),
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, title }: any) => (
    <div data-testid="dashboard-shell" data-title={title}>
      {children}
    </div>
  ),
}));

vi.mock("@/components/dashboard/CodeViewModal", () => ({
  CodeViewModal: () => null,
}));

import TpoMockContestResultsPage from "@/app/admin/mock-contests/results/page";

describe("TPO Mock Contest Report Center", () => {
  beforeEach(() => {
    cleanup();
    mockApiGet.mockReset();
    mockApiPost.mockReset();
    mockDownloadCsv.mockReset();
    mockDownloadExcel.mockClear();
    mockDownloadPdf.mockReset();
    currentSearchParams = new URLSearchParams("slug=weekly-mock-1");

    mockApiPost.mockResolvedValue({ last_report_exported_at: "2026-12-21T08:30:00Z" });
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/tpo/contests/reports/overview") {
        return Promise.resolve({
          college: { id: 1, name: "NIT Test College", city: "Jaipur", state: "RJ" },
          overall: {
            total_contests: 2,
            live_contests: 0,
            completed_contests: 2,
            total_registrations: 25,
            total_appeared: 22,
            total_submissions: 48,
            overall_avg_score_pct: 65,
            flagged_sessions: 1,
          },
          contests: [
            {
              id: 10,
              title: "Weekly Mock #1",
              slug: "weekly-mock-1",
              description: "DSA + SQL mock",
              start_at: "2026-12-20T10:00:00Z",
              end_at: "2026-12-20T12:00:00Z",
              status: "published",
              phase: "finalized",
              finalized_at: "2026-12-20T12:30:00Z",
              last_report_exported_at: null,
              problem_count: 2,
              total_points: 200,
              registered_count: 2,
              appeared_count: 2,
              solved_any_count: 2,
              avg_score: 150,
              avg_score_pct: 75,
              highest_score: 200,
              total_submissions: 5,
              accepted_submissions: 3,
              flagged_count: 1,
              locked_count: 0,
            },
          ],
        });
      }
      if (url === "/tpo/contests/weekly-mock-1/report") {
        return Promise.resolve({
          college: { id: 1, name: "NIT Test College", city: "Jaipur", state: "RJ" },
          contest: {
            id: 10,
            title: "Weekly Mock #1",
            slug: "weekly-mock-1",
            description: "DSA + SQL mock",
            start_at: "2026-12-20T10:00:00Z",
            end_at: "2026-12-20T12:00:00Z",
            status: "published",
            phase: "finalized",
            finalized_at: "2026-12-20T12:30:00Z",
            is_finalized: true,
            last_report_exported_at: null,
            problem_count: 2,
            total_points: 200,
          },
          summary: {
            eligible_students_count: 3,
            registered_count: 2,
            appeared_count: 2,
            not_started_count: 0,
            not_registered_count: 1,
            turnout_pct: 66.7,
            solved_any_count: 2,
            full_score_count: 1,
            avg_score: 150,
            avg_score_pct: 75,
            median_score: 150,
            highest_score: 200,
            total_submissions: 5,
            accepted_submissions: 3,
            proctoring_clean_count: 1,
            proctoring_flagged_count: 1,
            proctoring_locked_count: 0,
          },
          problems: [
            {
              contest_problem_id: 101,
              problem_id: 501,
              label: "Q1",
              title: "Two Sum",
              slug: "two-sum",
              difficulty: "easy",
              problem_type: "coding",
              points: 100,
              attempted_users: 2,
              solved_users: 2,
              total_submissions: 2,
              accepted_submissions: 2,
              solve_rate_pct: 100,
              acceptance_rate_pct: 100,
            },
            {
              contest_problem_id: 102,
              problem_id: 502,
              label: "Q2",
              title: "Combine Two Tables",
              slug: "sql-combine-two-tables",
              difficulty: "medium",
              problem_type: "sql",
              points: 100,
              attempted_users: 2,
              solved_users: 1,
              total_submissions: 3,
              accepted_submissions: 1,
              solve_rate_pct: 50,
              acceptance_rate_pct: 33.3,
            },
          ],
          branch_breakdown: [
            { label: "CSE", participants_count: 2, appeared_count: 2, solved_any_count: 2, locked_count: 0, avg_score: 150, avg_score_pct: 75, highest_score: 200 },
          ],
          section_breakdown: [
            { label: "A", participants_count: 2, appeared_count: 2, solved_any_count: 2, locked_count: 0, avg_score: 150, avg_score_pct: 75, highest_score: 200 },
          ],
          participants: [
            {
              participant_id: 1,
              user_id: 11,
              name: "Aarav Sharma",
              email: "aarav@nit.ac.in",
              roll_number: "21CSE001",
              branch: "CSE",
              branch_code: "CSE",
              department: "CSE",
              section: "A",
              study_year: 4,
              cgpa: "8.9",
              registered_at: "2026-12-20T09:50:00Z",
              score: 200,
              total_points: 200,
              score_pct: 100,
              penalty_minutes: 15,
              rank: 1,
              is_provisional_rank: false,
              solved_count: 2,
              attempted_count: 2,
              total_submissions: 2,
              attendance_status: "submitted",
              proctoring: { session_id: 301, status: "clean", raw_status: "completed", violation_count: 0, consented_at: "2026-12-20T10:00:00Z", locked_at: null, risk_level: "low", risk_score: 5 },
              problem_results: [
                { contest_problem_id: 101, label: "Q1", status: "solved", points_awarded: 100, max_points: 100, attempts: 1, language: "python", solved_at: "2026-12-20T10:05:00Z", last_submitted_at: "2026-12-20T10:05:00Z" },
                { contest_problem_id: 102, label: "Q2", status: "solved", points_awarded: 100, max_points: 100, attempts: 1, language: "sql", solved_at: "2026-12-20T10:15:00Z", last_submitted_at: "2026-12-20T10:15:00Z" },
              ],
            },
            {
              participant_id: 2,
              user_id: 12,
              name: "Diya Verma",
              email: "diya@nit.ac.in",
              roll_number: "21CSE002",
              branch: "CSE",
              branch_code: "CSE",
              department: "CSE",
              section: "A",
              study_year: 4,
              cgpa: "8.2",
              registered_at: "2026-12-20T09:55:00Z",
              score: 100,
              total_points: 200,
              score_pct: 50,
              penalty_minutes: 25,
              rank: 2,
              is_provisional_rank: false,
              solved_count: 1,
              attempted_count: 2,
              total_submissions: 3,
              attendance_status: "submitted",
              proctoring: { session_id: 302, status: "flagged", raw_status: "completed", violation_count: 1, consented_at: "2026-12-20T10:01:00Z", locked_at: null, risk_level: "medium", risk_score: 35 },
              problem_results: [
                { contest_problem_id: 101, label: "Q1", status: "solved", points_awarded: 100, max_points: 100, attempts: 1, language: "cpp", solved_at: "2026-12-20T10:10:00Z", last_submitted_at: "2026-12-20T10:10:00Z" },
                { contest_problem_id: 102, label: "Q2", status: "attempted", points_awarded: 0, max_points: 100, attempts: 2, language: "sql", solved_at: null, last_submitted_at: "2026-12-20T10:30:00Z" },
              ],
            },
          ],
          absent_students: [
            { user_id: 13, name: "Rohan Das", email: "rohan@nit.ac.in", roll_number: "21CSE003", branch: "CSE", section: "A", study_year: 4, status: "not_registered" },
          ],
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
  });

  it("loads contest-wise metrics, renders Q1/Q2 matrix, switches tabs, and triggers Excel/PDF/CSV exports", async () => {
    render(<TpoMockContestResultsPage />);

    await waitFor(() => {
      expect(screen.getByText("Weekly Mock #1")).toBeTruthy();
      expect(screen.getByText("Aarav Sharma")).toBeTruthy();
      expect(screen.getByText("Diya Verma")).toBeTruthy();
    });

    // Trigger Excel, PDF, CSV downloads
    fireEvent.click(screen.getByRole("button", { name: /Download Excel/i }));
    await waitFor(() => expect(mockDownloadExcel).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: /Download PDF/i }));
    await waitFor(() => expect(mockDownloadPdf).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: /^CSV$/i }));
    await waitFor(() => expect(mockDownloadCsv).toHaveBeenCalledTimes(1));

    // Switch to Problem Analytics tab and Not Appeared tab
    fireEvent.click(screen.getByRole("tab", { name: /Problem Analytics/i }));
    await waitFor(() => expect(screen.getByText(/Q1\. Two Sum/i)).toBeTruthy());

    fireEvent.click(screen.getByRole("tab", { name: /Not Appeared/i }));
    await waitFor(() => expect(screen.getByText("Rohan Das")).toBeTruthy());
  });
});
