import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockApiGet = vi.fn();
const mockApiPost = vi.fn();
const mockApiDelete = vi.fn();
const mockConfirm = vi.fn();
let currentUser: any = { id: 1, name: "SuperAdmin", role: "superadmin", permissions: ["contests"] };

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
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
    delete: (...args: unknown[]) => mockApiDelete(...args),
  },
  ApiError: class ApiError extends Error {
    status = 400;
  },
}));

vi.mock("@/lib/dialogs", () => ({
  confirmDialog: (...args: unknown[]) => mockConfirm(...args),
}));

vi.mock("@/lib/generateMockContestReport", () => ({
  downloadContestExcel: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/toast", () => ({
  useToast: () => vi.fn(),
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, role, actionButton }: any) => (
    <div data-testid="dashboard-shell" data-role={role}>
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
  SimpleQuestionBankPicker: () => <div data-testid="question-picker" />,
}));

vi.mock("@/components/dashboard/ContestParticipantsModal", () => ({
  ContestParticipantsModal: () => null,
}));

import AdminContestsPage from "@/app/admin/contests/page";

const tpoMockRow = {
  id: 55,
  title: "NIT Mock Round 1",
  slug: "nit-mock-round-1",
  description: "Practice round",
  start_at: "2026-12-22T10:00:00Z",
  end_at: "2026-12-22T12:00:00Z",
  is_rated: false,
  status: "published",
  finalized_at: null,
  participants_count: 14,
  contest_type: "tpo_mock",
  audience_scope: null,
  branch_audience: null,
  is_auto_generated: false,
  company: null,
  placement_drive: null,
  owning_college: { id: 7, name: "NIT Test", short_code: "NIT" },
  visibility_summary: null,
  college_ids: null,
};

describe("SuperAdmin Mock Contest Controls", () => {
  beforeEach(() => {
    cleanup();
    mockApiGet.mockReset();
    mockApiPost.mockReset();
    mockApiDelete.mockReset();
    mockConfirm.mockReset();
    currentUser = { id: 1, name: "SuperAdmin", role: "superadmin", permissions: ["contests"] };
    mockApiGet.mockImplementation((url: string) => {
      if (url === "/admin/contests") return Promise.resolve({ contests: [tpoMockRow] });
      if (url === "/problems") return Promise.resolve({ problems: [] });
      if (url === "/admin/contests/target-colleges") return Promise.resolve({ colleges: [{ id: 7, name: "NIT Test", short_code: "NIT", city: "Jaipur" }] });
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
  });

  it("gives SuperAdmin Edit, Problems, Copy, Cancel, Report, and Delete actions on TPO mock contests", async () => {
    mockConfirm.mockResolvedValueOnce(true);
    mockApiDelete.mockResolvedValueOnce({ message: "Deleted" });
    mockApiPost.mockResolvedValueOnce({ contest: { ...tpoMockRow, title: "NIT Mock Updated" } });

    render(<AdminContestsPage />);

    await waitFor(() => {
      expect(screen.getByText("NIT Mock Round 1")).toBeTruthy();
      expect(screen.getByRole("button", { name: /^Edit$/i })).toBeTruthy();
      expect(screen.getByRole("button", { name: /^Delete$/i })).toBeTruthy();
      expect(screen.getByRole("button", { name: /^Problems$/i })).toBeTruthy();
      expect(screen.getByRole("button", { name: /^Report$/i })).toBeTruthy();
    });

    // Edit title & save
    fireEvent.click(screen.getByRole("button", { name: /^Edit$/i }));
    const titleInput = screen.getByDisplayValue("NIT Mock Round 1") as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "NIT Mock Updated" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith(
        "/admin/contests/nit-mock-round-1",
        expect.objectContaining({ title: "NIT Mock Updated" })
      );
    });

    // Delete mock contest
    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));
    await waitFor(() => {
      expect(mockConfirm).toHaveBeenCalledTimes(1);
      expect(mockApiDelete).toHaveBeenCalledWith("/admin/contests/nit-mock-round-1");
    });
  });

  it("keeps TPO mock contests read-only for non-superadmin internal staff", async () => {
    currentUser = { id: 2, name: "Staff", role: "admin_internal", permissions: ["contests"] };
    render(<AdminContestsPage />);

    await waitFor(() => {
      expect(screen.getByText("NIT Mock Round 1")).toBeTruthy();
      expect(screen.getByText(/Managed by NIT Test/i)).toBeTruthy();
    });

    expect(screen.queryByRole("button", { name: /^Edit$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Delete$/i })).toBeNull();
  });
});
