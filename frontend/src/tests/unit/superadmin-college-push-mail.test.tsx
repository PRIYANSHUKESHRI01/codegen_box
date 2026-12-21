import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CollegePushMailModal } from "@/components/admin/superadmin/CollegePushMailModal";
import { resetBranchCatalog } from "@/lib/branches";

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
  ApiError: class ApiError extends Error {
    status = 400;
  },
}));

vi.mock("@/lib/dialogs", () => ({
  confirmDialog: vi.fn().mockResolvedValue(true),
}));

const toast = vi.fn();

const OVERVIEW = {
  colleges: [
    {
      college_id: 1,
      college_name: "Apex Engineering Institute",
      short_code: "APEX",
      city: "Pune",
      state: "MH",
      total_students: 200,
      activated: 140,
      pending_activation: 60,
      sent_pending: 45,
      not_received: 15,
      failed: 2,
      import_count: 2,
      latest_import_at: "2026-12-21T10:00:00Z",
    },
    {
      college_id: 2,
      college_name: "Zenith Business School",
      short_code: "ZBS",
      city: "Mumbai",
      state: "MH",
      total_students: 100,
      activated: 100,
      pending_activation: 0,
      sent_pending: 0,
      not_received: 0,
      failed: 0,
      import_count: 1,
      latest_import_at: "2026-12-20T10:00:00Z",
    },
  ],
  totals: {
    colleges: 2,
    total_students: 300,
    activated: 240,
    pending_activation: 60,
    sent_pending: 45,
    not_received: 15,
    failed: 2,
  },
};

beforeEach(() => {
  cleanup();
  resetBranchCatalog();
  mockGet.mockReset();
  mockPost.mockReset();
  toast.mockReset();

  mockGet.mockImplementation((path: string) => {
    if (path.startsWith("/public/branches")) {
      return Promise.resolve({
        disciplines: [],
        branches: [],
        departments: [{ code: "engineering", name: "Engineering", short: "Engg", icon: "cpu", accent: "indigo" }],
      });
    }
    if (path.startsWith("/superadmin/colleges/credential-overview")) {
      return Promise.resolve(OVERVIEW);
    }
    return Promise.resolve({});
  });
});

afterEach(() => {
  cleanup();
});

describe("SuperAdmin CollegePushMailModal", () => {
  it("shows college-wise pending vs activated counts and pushes password setup mail in one click while skipping activated students", async () => {
    const onClose = vi.fn();
    const onSent = vi.fn();

    mockPost.mockResolvedValueOnce({
      queued: 60,
      message: "Queued password setup push emails for 60 pending student(s) (activated logins skipped).",
    });

    render(<CollegePushMailModal onClose={onClose} triggerToast={toast} onSent={onSent} />);

    expect(await screen.findByText("Apex Engineering Institute")).toBeTruthy();
    expect(screen.getByText(/140 activated \(skipped\)/i)).toBeTruthy();
    expect(screen.getByText(/60 not set/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Push Mail \(60\)/i }));

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith("/superadmin/colleges/1/students/resend-credentials", {
        target_mode: "pending_activation",
      })
    );
    expect(toast).toHaveBeenCalledWith(
      "Queued password setup push emails for 60 pending student(s) (activated logins skipped)."
    );
    expect(onSent).toHaveBeenCalled();
  });

  it("supports switching target mode to Only Not Received or Sent Reminders before sending", async () => {
    mockPost.mockResolvedValueOnce({
      queued: 15,
      message: "Queued password setup push emails for 15 pending student(s) (activated logins skipped).",
    });

    render(<CollegePushMailModal onClose={vi.fn()} triggerToast={toast} />);
    expect(await screen.findByText("Apex Engineering Institute")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Only Not Received \/ Failed/i }));
    fireEvent.click(screen.getByRole("button", { name: /Push Mail \(15\)/i }));

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith("/superadmin/colleges/1/students/resend-credentials", {
        target_mode: "not_received",
      })
    );
  });
});
