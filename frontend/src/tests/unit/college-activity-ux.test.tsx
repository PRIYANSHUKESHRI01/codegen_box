import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActivityPanel } from "@/components/admin/superadmin/activity/ActivityPanel";
import { PartnerCollegesPanel } from "@/components/admin/mellow/PartnerCollegesPanel";

const calls = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  getFile: vi.fn(),
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: { get: calls.get, post: calls.post, getFile: calls.getFile, put: vi.fn(), delete: vi.fn() } };
});

vi.mock("@/lib/branches", () => ({
  useBranchCatalog: () => ({ departments: [] }),
  departmentShort: (_c: unknown, d: string) => d,
}));

const MOCK_COLLEGES = {
  total: 2,
  page: 1,
  per_page: 25,
  push_mail_global_enabled: true,
  counts: { active: 1, not_opened: 1, tried: 0, password_set: 0, dormant: 0, no_tpo: 0 },
  rows: [
    {
      id: 10,
      name: "Apex Engineering College",
      code: "APEX",
      city: "Pune",
      status: "active",
      status_label: "Active",
      online_now: 4,
      last_activity_at: "2026-12-23T04:00:00Z",
      push_mail_enabled: true,
      plan: { name: "Academic Enterprise", is_demo: false, ends_at: "2027-06-01", days_left: 160 },
      tpos: [{ id: 51, name: "Dr. Meera", email: "tpo@apex.edu", state: "active", has_set_password: true, has_logged_in: true, sign_ins: 8, issued_at: "2026-12-01T00:00:00Z" }],
      students: { total: 100, activated: 75, active_7d: 40 },
      imports: { batches: 2, successful_rows: 100, latest_at: "2026-12-10T00:00:00Z" },
    },
    {
      id: 11,
      name: "Zenith Institute",
      code: "ZEN",
      city: "Jaipur",
      status: "not_opened",
      status_label: "Not opened",
      online_now: 0,
      last_activity_at: null,
      push_mail_enabled: true,
      plan: { name: "Demo Campus", is_demo: true, ends_at: "2026-12-30", days_left: 7 },
      tpos: [{ id: 52, name: "Rajesh", email: "tpo@zenith.edu", state: "not_opened", has_set_password: false, has_logged_in: false, sign_ins: 0, issued_at: "2026-12-20T00:00:00Z" }],
      students: { total: 0, activated: 0, active_7d: 0 },
      imports: { batches: 0, successful_rows: 0, latest_at: null },
    },
  ],
};

const MOCK_DETAIL = {
  days: 30,
  status: "active",
  status_label: "Active",
  online_now: 4,
  push_mail_global_enabled: true,
  college: {
    id: 10,
    name: "Apex Engineering College",
    code: "APEX",
    city: "Pune",
    state: "Maharashtra",
    is_active: true,
    push_mail_enabled: true,
    plan: { name: "Academic Enterprise", is_demo: false, ends_at: "2027-06-01", days_left: 160 },
  },
  accounts: [
    {
      user: { id: 51, name: "Dr. Meera", email: "tpo@apex.edu", role: "admin_tpo" },
      state: "active",
      state_label: "Active",
      created_at: "2026-12-01T00:00:00Z",
      first_tried_at: "2026-12-02T00:00:00Z",
      password_set_at: "2026-12-02T00:05:00Z",
      first_signin_at: "2026-12-02T00:06:00Z",
      last_seen_at: "2026-12-23T04:00:00Z",
      sign_ins: 8,
      visits: 12,
      page_views: 45,
      active_seconds: 2400,
      failed_attempts: 0,
      device: "desktop",
      browser: "Chrome",
      os: "Windows",
    },
  ],
  students: { total: 100, activated: 75, ever_seen: 60, active_7d: 40 },
  sections: [
    { section: "Coding Practice", views: 320, users: 45, avg_seconds: 240, avg_scroll: 72, last_at: "2026-12-23T04:00:00Z" },
  ],
  daily: [{ day: "2026-12-22", users: 38, students: 37, visits: 50, minutes: 320 }],
  recent: [
    { kind: "page", at: "2026-12-23T04:00:00Z", user_id: 51, name: "Dr. Meera", role: "admin_tpo", what: "Students", seconds: 90, scroll: 80 },
  ],
  imports: [
    { id: 1, original_filename: "cse_2026.csv", department_code: "CSE", study_year: 4, branch_code: "CSE", total_rows: 50, successful_rows: 50, failed_rows: 0, uploaded_by_name: "Dr. Meera", status: "completed", created_at: "2026-12-10T00:00:00Z" },
  ],
};

beforeEach(() => {
  calls.get.mockReset();
  calls.post.mockReset();
  calls.getFile.mockReset();
  calls.getFile.mockResolvedValue(new Blob(["%PDF-1.4\n"], { type: "application/pdf" }));
  URL.createObjectURL = vi.fn(() => "blob:aptrun-test");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

describe("Structured College Activity Tracker & Onboarding Bridge UX", () => {
  it("lands tpoOnly ActivityPanel directly on the structured Colleges & Activity view and opens tabbed CollegeDetail", async () => {
    calls.get.mockImplementation(async (url: string) => {
      if (url.startsWith("/superadmin/activity/colleges?")) return MOCK_COLLEGES;
      if (url.startsWith("/superadmin/activity/colleges/10/people")) return { total: 0, page: 1, per_page: 15, rows: [] };
      if (url.startsWith("/superadmin/activity/colleges/10")) return MOCK_DETAIL;
      return {};
    });

    const onCollegeChange = vi.fn();
    render(<ActivityPanel readOnly tpoOnly onCollegeChange={onCollegeChange} />);

    // Directly shows the structured summary cards without needing to switch out of Live now
    expect(await screen.findByText(/Onboarded Campuses/i)).toBeTruthy();
    expect(screen.getByText(/Needs Follow-Up Call/i)).toBeTruthy();
    expect(screen.getByText(/Actively Using/i)).toBeTruthy();
    expect(screen.getByText("Apex Engineering College")).toBeTruthy();

    // Clicking View opens the structured 4-tab CollegeDetail instead of a giant vertical scroll wall
    fireEvent.click(screen.getAllByRole("button", { name: /^View$/i })[0]);
    expect(onCollegeChange).toHaveBeenCalledWith(10);

    expect(await screen.findByRole("tab", { name: /Overview & TPO Logins/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Screens & Usage \(1\)/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Students & People \(100\)/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Recent Feed & CSV \(1\)/i })).toBeTruthy();

    // Switching to Screens & Usage reveals the screens table cleanly
    fireEvent.click(screen.getByRole("tab", { name: /Screens & Usage \(1\)/i }));
    expect(await screen.findByText("Screens they use")).toBeTruthy();
    expect(screen.getAllByText("Coding Practice").length).toBeGreaterThan(0);

    // Switching to Recent Feed & CSV reveals CSV imports without scrolling
    fireEvent.click(screen.getByRole("tab", { name: /Recent Feed & CSV \(1\)/i }));
    expect(await screen.findByText("cse_2026.csv")).toBeTruthy();
  });

  it("shows direct Activity buttons in PartnerCollegesPanel even in Read-Only mode", async () => {
    calls.get.mockResolvedValue({
      colleges: [
        {
          id: 10,
          name: "Apex Engineering College",
          code: "APEX",
          city: "Pune",
          state: "MH",
          tpo_name: "Dr. Meera",
          tpo_email: "tpo@apex.edu",
          tpo_user_id: 51,
          tpo_blocked: false,
          active_students: 100,
          placement_rate: 72,
          departments: ["CSE"],
          plan_name: "Academic Enterprise",
          subscription_status: "active",
          subscription_days_remaining: 160,
          plan_max_students: 500,
          created_at: "2026-12-01T00:00:00Z",
        },
      ],
      tpo_push_mail_global_enabled: true,
    });

    const onViewActivity = vi.fn();
    const onOpenActivityTracker = vi.fn();

    render(
      <PartnerCollegesPanel
        triggerToast={vi.fn()}
        readOnly
        onViewActivity={onViewActivity}
        onOpenActivityTracker={onOpenActivityTracker}
      />
    );

    expect(await screen.findByText("Apex Engineering College")).toBeTruthy();

    // Even in readOnly mode, Onboard is hidden but Activity tracker shortcuts work
    expect(screen.queryByRole("button", { name: /Onboard University/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /College Activity Tracker/i }));
    expect(onOpenActivityTracker).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /^Activity$/i }));
    await waitFor(() => expect(onViewActivity).toHaveBeenCalledWith(10));
  });

  it("downloads verified PDF and CSV reports from directory, campus detail, and partner colleges even in Read-Only mode", async () => {
    calls.get.mockImplementation(async (url: string) => {
      if (url.startsWith("/superadmin/activity/colleges?")) return MOCK_COLLEGES;
      if (url.startsWith("/superadmin/activity/colleges/10/people")) return { total: 0, page: 1, per_page: 15, rows: [] };
      if (url.startsWith("/superadmin/activity/colleges/10")) return MOCK_DETAIL;
      if (url === "/admin/colleges") {
        return {
          colleges: [
            {
              id: 10,
              name: "Apex Engineering College",
              code: "APEX",
              city: "Pune",
              state: "MH",
              tpo_name: "Dr. Meera",
              tpo_email: "tpo@apex.edu",
              tpo_user_id: 51,
              tpo_blocked: false,
              active_students: 100,
              placement_rate: 72,
              departments: ["CSE"],
              plan_name: "Academic Enterprise",
              subscription_status: "active",
              subscription_days_remaining: 160,
              plan_max_students: 500,
              created_at: "2026-12-01T00:00:00Z",
            },
          ],
          tpo_push_mail_global_enabled: true,
        };
      }
      return {};
    });

    render(<ActivityPanel readOnly tpoOnly />);
    expect(await screen.findByText("Apex Engineering College")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Verified Report \(PDF\)/i }));
    await waitFor(() =>
      expect(calls.getFile).toHaveBeenCalledWith("/superadmin/activity/colleges/report?sort=attention&format=pdf")
    );

    fireEvent.click(screen.getByRole("button", { name: /Export CSV/i }));
    await waitFor(() =>
      expect(calls.getFile).toHaveBeenCalledWith("/superadmin/activity/colleges/report?sort=attention&format=csv")
    );

    // Drill down to single college and verify campus-level PDF & CSV downloads
    fireEvent.click(screen.getAllByRole("button", { name: /^View$/i })[0]);
    expect(await screen.findByRole("button", { name: /Verified Report \(PDF\)/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Verified Report \(PDF\)/i }));
    await waitFor(() =>
      expect(calls.getFile).toHaveBeenCalledWith("/superadmin/activity/colleges/10/report?days=30&format=pdf")
    );

    fireEvent.click(screen.getByRole("button", { name: /^CSV$/i }));
    await waitFor(() =>
      expect(calls.getFile).toHaveBeenCalledWith("/superadmin/activity/colleges/10/report?days=30&format=csv")
    );

    cleanup();
    const toast = vi.fn();
    render(<PartnerCollegesPanel triggerToast={toast} readOnly />);
    expect(await screen.findByText("Apex Engineering College")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Verified Activity Report/i }));
    await waitFor(() =>
      expect(calls.getFile).toHaveBeenCalledWith("/superadmin/activity/colleges/report?format=pdf")
    );
    expect(toast).toHaveBeenCalledWith("Verified AptRun college activity report downloaded.", "success");
  });
});
