import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CredentialDeliveryTracker } from "@/components/dashboard/tpo/CredentialDeliveryTracker";

const get = vi.fn();
const post = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
  },
  ApiError: class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
}));

const TRACKER_RESPONSE = {
  college: { id: 12, name: "Apex Engineering" },
  summary: {
    total_students: 25,
    email_sent: 20,
    not_received: 2,
    failed: 1,
    activated: 3,
  },
  imports: [
    { id: 101, original_filename: "ece_3rd_year.csv", successful_rows: 25, created_at: "2026-12-21T09:00:00Z" },
  ],
  students: [
    {
      id: 501,
      name: "Riya Verma",
      email: "riya@apex.edu",
      roll_number: "21EC01",
      branch: "ECE",
      study_year: 3,
      last_import_id: 101,
      email_status: "failed",
      credentials_email_sent_at: null,
      credentials_email_error: "SMTP mailbox unavailable",
      must_change_password: true,
      is_blocked: false,
      last_seen_at: null,
      created_at: "2026-12-21T09:00:00Z",
    },
    {
      id: 502,
      name: "Aman Kumar",
      email: "aman@apex.edu",
      roll_number: "21EC02",
      branch: "ECE",
      study_year: 3,
      last_import_id: 101,
      email_status: "not_received",
      credentials_email_sent_at: null,
      credentials_email_error: null,
      must_change_password: true,
      is_blocked: false,
      last_seen_at: null,
      created_at: "2026-12-21T09:00:00Z",
    },
  ],
  meta: { page: 1, per_page: 20, total: 2, last_page: 1 },
};

describe("CredentialDeliveryTracker", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue(TRACKER_RESPONSE);
  });

  it("shows college-wise email counts and supports per-student and bulk resend for TPO and SuperAdmin", async () => {
    const onSelectImportId = vi.fn();
    render(
      <CredentialDeliveryTracker
        collegeId={12}
        collegeName="Apex Engineering"
        premium={false}
        selectedImportId={null}
        onSelectImportId={onSelectImportId}
      />
    );

    expect(await screen.findByText("Riya Verma")).toBeTruthy();
    expect(screen.getByText("SMTP mailbox unavailable")).toBeTruthy();
    expect(screen.getByText("Re-send to All Not Received (2)")).toBeTruthy();

    // Per-student Re-send (and mock refreshed status returning not_received: 1)
    post.mockResolvedValueOnce({
      emailed: true,
      student: { ...TRACKER_RESPONSE.students[0], email_status: "sent", credentials_email_error: null },
      summary: { total_students: 25, email_sent: 21, not_received: 1, failed: 0, activated: 3 },
      message: "Login credentials re-sent to riya@apex.edu.",
    });
    get.mockResolvedValueOnce({
      ...TRACKER_RESPONSE,
      summary: { total_students: 25, email_sent: 21, not_received: 1, failed: 0, activated: 3 },
      students: [TRACKER_RESPONSE.students[1]],
    });

    const resendButtons = screen.getAllByRole("button", { name: /^Re-send$/i });
    fireEvent.click(resendButtons[0]);

    await waitFor(() => expect(post).toHaveBeenCalledWith("/admin/colleges/12/students/501/resend-credentials", {}));
    expect(await screen.findByText(/Login credentials re-sent to riya@apex.edu/i)).toBeTruthy();

    // Bulk Re-send for remaining not-received students
    post.mockResolvedValueOnce({
      queued: 1,
      summary: { total_students: 25, email_sent: 22, not_received: 0, failed: 0, activated: 3 },
      message: "Re-sent login credentials to aman@apex.edu.",
    });
    fireEvent.click(await screen.findByRole("button", { name: /Re-send to All Not Received \(1\)/i }));

    await waitFor(() => expect(post).toHaveBeenCalledWith("/admin/colleges/12/students/resend-credentials", {}));
  });
});
