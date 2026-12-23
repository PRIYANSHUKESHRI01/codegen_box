import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import React from "react";
import { formatPushTimestamp, formatRelativeAgo } from "@/lib/formatPushTime";
import { ResetPasswordModal } from "@/components/admin/superadmin/ResetPasswordModal";
import { LaunchpadProgramsSection } from "@/components/admin/superadmin/LaunchpadProgramsSection";

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock("@/lib/api", () => ({
  API_URL: "http://127.0.0.1:8000/api",
  ApiError: class ApiError extends Error {
    status: number;
    errors?: Record<string, string[]>;
    constructor(message: string, status = 500) {
      super(message);
      this.status = status;
    }
  },
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    delete: vi.fn(),
  },
}));

describe("formatPushTime helpers", () => {
  it("formats relative durations across minutes, hours, and days", () => {
    const now = new Date("2026-12-23T12:00:00Z").getTime();
    expect(formatRelativeAgo("2026-12-23T11:59:30Z", now)).toBe("just now");
    expect(formatRelativeAgo("2026-12-23T11:45:00Z", now)).toBe("15m ago");
    expect(formatRelativeAgo("2026-12-23T09:00:00Z", now)).toBe("3h ago");
    expect(formatRelativeAgo("2026-12-21T12:00:00Z", now)).toBe("2d ago");
    expect(formatRelativeAgo(null, now)).toBeNull();
  });

  it("combines exact locale timestamp with relative duration", () => {
    const now = new Date("2026-12-23T12:00:00Z").getTime();
    const res = formatPushTimestamp("2026-12-23T10:30:00Z", now);
    expect(res).not.toBeNull();
    expect(res?.relative).toBe("1h ago");
    expect(res?.combined).toContain("· 1h ago");
  });
});

describe("ResetPasswordModal last mail timestamp", () => {
  it("shows when password/login mail was last pushed", () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    render(
      <ResetPasswordModal
        target={{
          id: 9,
          name: "Priya Nair",
          email: "priya@college.edu",
          role: "admin_tpo",
          lastPasswordMailAt: twoHoursAgo,
        }}
        onClose={vi.fn()}
        onReset={vi.fn()}
      />
    );

    expect(screen.getByText(/Last password\/login mail sent:/i)).toBeTruthy();
    expect(screen.getByText(/2h ago/)).toBeTruthy();
  });

  it("shows empty notice when lastPasswordMailAt is explicitly null", () => {
    render(
      <ResetPasswordModal
        target={{
          id: 10,
          name: "Rohan Das",
          email: "rohan@college.edu",
          role: "user",
          lastPasswordMailAt: null,
        }}
        onClose={vi.fn()}
        onReset={vi.fn()}
      />
    );

    expect(screen.getByText(/No previous password\/login email recorded/i)).toBeTruthy();
  });
});

describe("LaunchpadProgramsSection push mail timestamps", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it("displays program push-mail and reminder timestamps and updates live on Remind", async () => {
    const threeHoursAgo = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
    mockGet.mockResolvedValue({
      programs: [
        {
          id: 1,
          slug: "launchpad-2026-tech",
          title: "Launchpad 2026 Tech",
          subtitle: null,
          description: null,
          track: "tech",
          status: "published",
          duration_days: 21,
          min_readiness_percent: 60,
          passing_score_percent: 60,
          enforce_proctoring: true,
          target_scope: { college_ids: [1] },
          target_colleges: [{ id: 1, name: "MITS", short_code: "MITS" }],
          starts_at: threeHoursAgo,
          ends_at: new Date(Date.now() + 10 * 86400 * 1000).toISOString(),
          published_at: threeHoursAgo,
          last_push_mail_at: threeHoursAgo,
          last_push_mail_mode: "not_attempted",
          last_push_mail_count: 18,
          last_reminded_at: null,
          last_reminded_count: null,
          enrolled_count: 25,
          in_progress_count: 7,
          completed_count: 0,
        },
      ],
    });
    mockPost.mockResolvedValue({
      message: "Deadline reminder sent to 18 pending student(s).",
      reminded_count: 18,
      last_reminded_at: new Date().toISOString(),
      last_reminded_count: 18,
    });

    const triggerToast = vi.fn();
    render(
      <LaunchpadProgramsSection
        options={null}
        ensureOptions={vi.fn().mockResolvedValue(null)}
        triggerToast={triggerToast}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Last Push Mail: .*3h ago \(18\)/)).toBeTruthy();
      expect(screen.getByText(/Remind: Never sent/)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Remind Pending/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith("/superadmin/launchpad-programs/launchpad-2026-tech/remind");
      expect(screen.getByText(/Last Remind: .*just now \(18\)/)).toBeTruthy();
    });
  });
});
