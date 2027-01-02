import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userAccessMode, userCanEdit, type AuthUser } from "@/lib/auth";
import type { StaffRoleTemplate } from "@/components/admin/superadmin/types";

const calls = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: { get: calls.get, post: calls.post, put: vi.fn(), delete: vi.fn() } };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams("view=mellow"),
}));

vi.mock("@/components/ui/Modal", () => ({
  Modal: ({ title, children, footer }: { title: string; children: React.ReactNode; footer?: React.ReactNode }) => (
    <div role="dialog" aria-label={title}>
      <h3>{title}</h3>
      {children}
      {footer}
    </div>
  ),
}));

vi.mock("@/components/admin/mellow/OpsOverviewPanel", () => ({ OpsOverviewPanel: () => <div data-testid="ops-overview" /> }));
vi.mock("@/components/admin/mellow/PartnerCollegesPanel", () => ({
  PartnerCollegesPanel: ({ readOnly }: { readOnly?: boolean }) => <div data-testid="ops-colleges" data-readonly={String(Boolean(readOnly))} />,
}));
vi.mock("@/components/admin/mellow/PlatformUsersPanel", () => ({
  PlatformUsersPanel: ({ readOnly }: { readOnly?: boolean }) => <div data-testid="ops-users" data-readonly={String(Boolean(readOnly))} />,
}));
vi.mock("@/components/admin/mellow/ProblemBankPanel", () => ({
  ProblemBankPanel: ({ readOnly }: { readOnly?: boolean }) => <div data-testid="ops-problems" data-readonly={String(Boolean(readOnly))} />,
}));
vi.mock("@/components/admin/superadmin/OverviewPanel", () => ({ OverviewPanel: () => <div data-testid="sa-overview" /> }));
vi.mock("@/components/admin/superadmin/TrafficPulseBar", () => ({ TrafficPulseBar: () => <div data-testid="sa-pulse" /> }));
vi.mock("@/components/admin/superadmin/PlatformUsageTimelineGraph", () => ({ PlatformUsageTimelineGraph: () => <div data-testid="sa-usage-graph" /> }));
vi.mock("@/components/admin/superadmin/PlatformUsageAnalytics", () => ({ PlatformUsageAnalytics: () => <div data-testid="sa-usage-analytics" /> }));
vi.mock("@/components/admin/superadmin/activity/ActivityPanel", () => ({
  ActivityPanel: ({ readOnly, tpoOnly, collegeScoped }: { readOnly?: boolean; tpoOnly?: boolean; collegeScoped?: boolean }) => (
    <div
      data-testid="sa-activity"
      data-readonly={String(Boolean(readOnly))}
      data-tpo-only={String(Boolean(tpoOnly))}
      data-college-scoped={String(Boolean(collegeScoped))}
    />
  ),
}));
vi.mock("@/components/admin/superadmin/activity/CollegeStudentsActivityPanel", () => ({
  CollegeStudentsActivityPanel: ({ initialCollegeId }: { initialCollegeId?: number | null }) => (
    <div data-testid="sa-college-students-activity" data-college-id={String(initialCollegeId ?? "")} />
  ),
}));
vi.mock("@/components/admin/superadmin/CampusDriveStudioPanel", () => ({
  CampusDriveStudioPanel: () => <div data-testid="sa-campus-drives" />,
}));
vi.mock("@/components/admin/superadmin/SupportTicketsPanel", () => ({
  SupportTicketsPanel: () => <div data-testid="sa-support-tickets" />,
}));
vi.mock("@/components/admin/vault/VaultAiResultsList", () => ({ VaultAiResultsList: () => <div data-testid="sa-vault-ai" /> }));
vi.mock("@/components/admin/superadmin/StudentsPanel", () => ({ StudentsPanel: ({ readOnly }: { readOnly?: boolean }) => <div data-testid="sa-students" data-readonly={String(Boolean(readOnly))} /> }));
vi.mock("@/components/admin/superadmin/MarketingPerformancePanel", () => ({ MarketingPerformancePanel: () => <div data-testid="sa-marketing" /> }));
vi.mock("@/components/admin/superadmin/PaymentsPanel", () => ({ PaymentsPanel: ({ readOnly }: { readOnly?: boolean }) => <div data-testid="sa-payments" data-readonly={String(Boolean(readOnly))} /> }));
vi.mock("@/components/admin/superadmin/SubscriptionsPanel", () => ({ SubscriptionsPanel: ({ readOnly }: { readOnly?: boolean }) => <div data-testid="sa-subs" data-readonly={String(Boolean(readOnly))} /> }));
vi.mock("@/components/admin/superadmin/PlansPricingPanel", () => ({ PlansPricingPanel: ({ readOnly }: { readOnly?: boolean }) => <div data-testid="sa-plans" data-readonly={String(Boolean(readOnly))} /> }));
vi.mock("@/components/admin/superadmin/CollegeAssessmentsPanel", () => ({ CollegeAssessmentsPanel: () => <div data-testid="sa-assessments" /> }));
vi.mock("@/components/admin/superadmin/WeeklyRewardsPanel", () => ({ WeeklyRewardsPanel: () => <div data-testid="sa-rewards" /> }));
vi.mock("@/components/admin/superadmin/InfrastructurePanel", () => ({ InfrastructurePanel: ({ readOnly }: { readOnly?: boolean }) => <div data-testid="sa-infra" data-readonly={String(Boolean(readOnly))} /> }));
vi.mock("@/components/admin/superadmin/AuditLogPanel", () => ({ AuditLogPanel: () => <div data-testid="sa-audit" /> }));

import { MellowStaffPanel } from "@/components/admin/superadmin/MellowStaffPanel";
import { AptRunStaffWorkspace } from "@/components/admin/mellow/AptRunStaffWorkspace";

const TEMPLATES: StaffRoleTemplate[] = [
  {
    id: 1,
    slug: "data_analyst",
    name: "Data Visualizer & Analytics",
    description: "Read-only analytics & telemetry.",
    role: "admin_internal",
    is_read_only: true,
    permissions: ["sa_overview", "sa_analytics", "sa_activity"],
  },
  {
    id: 2,
    slug: "senior_staff",
    name: "Senior Staff (90% Ops + Read-Only Superadmin)",
    description: "Full Ops + Read-only Superadmin insights.",
    role: "admin_internal",
    is_read_only: false,
    permissions: ["colleges", "platform_users", "problem_bank", "sa_overview", "sa_analytics", "sa_billing_view", "sa_audit_infra"],
  },
];

const STAFF_USER_BASE: AuthUser = {
  id: 22,
  name: "Kavita Rao",
  email: "kavita@aptrun.com",
  role: "admin_internal",
  handle: "kavita",
  college_id: null,
  company_id: null,
  is_blocked: false,
  college: null,
  company: null,
  roll_number: null,
  branch: null,
  section: null,
  cgpa: null,
  backlogs: null,
  phone: null,
  phone_verified_at: null,
  avatar_url: null,
  permissions: [],
  bio: null,
  linkedin_url: null,
  github_url: null,
  skills: null,
  has_resume: false,
  resume_uploaded_at: null,
  profile_completion_percent: 0,
};

afterEach(cleanup);
beforeEach(() => {
  calls.get.mockReset();
  calls.post.mockReset();
});

describe("AptRun Staff RBAC & Read-Only Insights", () => {
  it("lets Superadmin apply a Data Visualizer preset in Manage Access and save permissions + read-only flag", async () => {
    calls.get.mockImplementation(async (url: string) => {
      if (url === "/superadmin/staff-templates") return { templates: TEMPLATES };
      if (url.startsWith("/superadmin/users/facets")) {
        return { roles: { admin_internal: 1, admin_marketing: 0, superadmin: 1 }, colleges: [] };
      }
      if (url.startsWith("/superadmin/users?")) {
        return {
          data: [
            {
              id: 22,
              name: "Kavita Rao",
              email: "kavita@aptrun.com",
              handle: "kavita",
              role: "admin_internal",
              is_blocked: false,
              created_at: "2026-12-01T00:00:00Z",
              college: null,
              branch: null,
              permissions: [],
              is_read_only_staff: false,
            },
          ],
          current_page: 1,
          last_page: 1,
          total: 1,
        };
      }
      return { colleges: [] };
    });

    calls.post.mockResolvedValue({
      user: {
        id: 22,
        name: "Kavita Rao",
        email: "kavita@aptrun.com",
        role: "admin_internal",
        is_blocked: false,
        created_at: "2026-12-01T00:00:00Z",
        college: null,
        branch: null,
        permissions: ["sa_overview", "sa_analytics", "sa_activity"],
        is_read_only_staff: true,
        staff_access_preset: "data_analyst",
      },
    });

    render(<MellowStaffPanel meId={1} triggerToast={vi.fn()} />);

    await screen.findByText("Kavita Rao");
    fireEvent.click(screen.getByRole("button", { name: /Manage Access/i }));

    const analystBtn = await screen.findByRole("button", { name: /Data Visualizer & Analytics/i });
    fireEvent.click(analystBtn);

    fireEvent.click(screen.getByRole("button", { name: "Save Access" }));

    await waitFor(() => {
      expect(calls.post).toHaveBeenCalledWith("/superadmin/users/22/permissions", {
        permissions: ["sa_overview", "sa_analytics", "sa_activity"],
        is_read_only_staff: true,
        read_only_sections: [],
        staff_access_preset: "data_analyst",
      });
    });

    await screen.findByText("Read-Only");
  });

  it("shows ONLY analytics & telemetry tabs + read-only shield for Data Visualizer staff", () => {
    const analyst: AuthUser = {
      ...STAFF_USER_BASE,
      permissions: ["sa_overview", "sa_analytics", "sa_activity"],
      is_read_only_staff: true,
      staff_access_preset: "data_analyst",
    };

    render(<AptRunStaffWorkspace user={analyst} isSuperadmin={false} triggerToast={vi.fn()} />);

    expect(screen.getByText(/Read-Only Portal/i)).toBeTruthy();
    expect(screen.queryByText(/Strict Read-Only Account/i)).toBeNull();
    expect(screen.getByText(/0 ops · 3 superadmin insights/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Data & Usage Graphs/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Live Activity/i })).toBeTruthy();

    // Unpermitted Ops & Billing/Audit tabs must NEVER appear
    expect(screen.queryByRole("button", { name: /Partner Colleges & TPOs/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Platform Users/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Billing & Plans/i })).toBeNull();
  });

  it("gives Senior Staff Ops + strictly Read-Only Superadmin Billing & Infra tabs", async () => {
    const senior: AuthUser = {
      ...STAFF_USER_BASE,
      permissions: ["colleges", "problem_bank", "sa_overview", "sa_analytics", "sa_billing_view", "sa_audit_infra", "sa_users_directory"],
      is_read_only_staff: false,
      staff_access_preset: "senior_staff",
    };

    render(<AptRunStaffWorkspace user={senior} isSuperadmin={false} triggerToast={vi.fn()} />);

    expect(screen.getByRole("button", { name: /Partner Colleges & TPOs/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Billing & Plans/i }));

    expect((await screen.findByTestId("sa-payments")).getAttribute("data-readonly")).toBe("true");
    expect((await screen.findByTestId("sa-subs")).getAttribute("data-readonly")).toBe("true");
    expect((await screen.findByTestId("sa-plans")).getAttribute("data-readonly")).toBe("true");
  });

  it("lands College TPO Live Tracker staff directly on read-only TPO-scoped ActivityPanel", async () => {
    const tpoTracker: AuthUser = {
      ...STAFF_USER_BASE,
      permissions: ["sa_tpo_activity"],
      is_read_only_staff: true,
      staff_access_preset: "tpo_activity_tracker",
    };

    render(<AptRunStaffWorkspace user={tpoTracker} isSuperadmin={false} triggerToast={vi.fn()} />);

    expect(screen.getByText(/College TPO Live Tracker \(Read-Only\)/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /TPO Live Activity/i })).toBeTruthy();

    const panel = await screen.findByTestId("sa-activity");
    expect(panel.getAttribute("data-readonly")).toBe("true");
    expect(panel.getAttribute("data-tpo-only")).toBe("true");

    expect(screen.queryByRole("button", { name: /Partner Colleges & TPOs/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Billing & Plans/i })).toBeNull();
  });

  it("lands College Students Live Tracker staff on dedicated CollegeStudentsActivityPanel and expands combined TPO + Students scope", async () => {
    const studentsTracker: AuthUser = {
      ...STAFF_USER_BASE,
      permissions: ["sa_college_students_activity"],
      is_read_only_staff: true,
      staff_access_preset: "college_students_tracker",
    };

    render(<AptRunStaffWorkspace user={studentsTracker} isSuperadmin={false} triggerToast={vi.fn()} />);
    expect(screen.getByRole("button", { name: /College Students Live/i })).toBeTruthy();
    expect(await screen.findByTestId("sa-college-students-activity")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /TPO Live Activity/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Billing & Plans/i })).toBeNull();

    cleanup();

    const combinedTracker: AuthUser = {
      ...STAFF_USER_BASE,
      permissions: ["sa_tpo_activity", "sa_college_students_activity", "sa_support_tickets"],
      is_read_only_staff: false,
      staff_access_preset: "college_complete_tracker",
    };

    render(<AptRunStaffWorkspace user={combinedTracker} isSuperadmin={false} triggerToast={vi.fn()} />);
    expect(screen.getByRole("button", { name: /TPO Live Activity/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /College Students Live/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Support Queries/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /TPO Live Activity/i }));
    const panel = await screen.findByTestId("sa-activity");
    expect(panel.getAttribute("data-tpo-only")).toBe("false");
    expect(panel.getAttribute("data-college-scoped")).toBe("true");
  });

  it("evaluates userAccessMode and userCanEdit accurately for section-wise vs global vs superadmin access", () => {
    const hybrid: AuthUser = {
      ...STAFF_USER_BASE,
      permissions: ["colleges", "platform_users", "sa_overview"],
      is_read_only_staff: false,
      read_only_sections: ["colleges"],
    };

    expect(userAccessMode(hybrid, "colleges")).toBe("read");
    expect(userCanEdit(hybrid, "colleges")).toBe(false);
    expect(userAccessMode(hybrid, "platform_users")).toBe("edit");
    expect(userCanEdit(hybrid, "platform_users")).toBe(true);
    expect(userAccessMode(hybrid, "placements")).toBe("none");
    expect(userCanEdit(hybrid, "placements")).toBe(false);
    expect(userAccessMode(hybrid, "sa_overview")).toBe("read");
    expect(userCanEdit(hybrid, "sa_overview")).toBe(false);

    const strictGlobal: AuthUser = { ...hybrid, is_read_only_staff: true };
    expect(userAccessMode(strictGlobal, "platform_users")).toBe("read");
    expect(userCanEdit(strictGlobal, "platform_users")).toBe(false);

    const superadmin: AuthUser = { ...STAFF_USER_BASE, role: "superadmin", permissions: [] };
    expect(userAccessMode(superadmin, "placements")).toBe("edit");
    expect(userCanEdit(superadmin, "placements")).toBe(true);
  });

  it("lets Superadmin set Hidden, Read Only, and Read & Edit per section in Manage Access", async () => {
    calls.get.mockImplementation(async (url: string) => {
      if (url === "/superadmin/staff-templates") return { templates: TEMPLATES };
      if (url.startsWith("/superadmin/users/facets")) {
        return { roles: { admin_internal: 1, admin_marketing: 0, superadmin: 1 }, colleges: [] };
      }
      if (url.startsWith("/superadmin/users?")) {
        return {
          data: [
            {
              id: 22,
              name: "Kavita Rao",
              email: "kavita@aptrun.com",
              handle: "kavita",
              role: "admin_internal",
              is_blocked: false,
              created_at: "2026-12-01T00:00:00Z",
              college: null,
              branch: null,
              permissions: ["colleges", "problem_bank"],
              is_read_only_staff: false,
              read_only_sections: ["problem_bank"],
            },
          ],
          current_page: 1,
          last_page: 1,
          total: 1,
        };
      }
      return { colleges: [] };
    });

    calls.post.mockResolvedValue({
      user: {
        id: 22,
        name: "Kavita Rao",
        email: "kavita@aptrun.com",
        role: "admin_internal",
        is_blocked: false,
        created_at: "2026-12-01T00:00:00Z",
        college: null,
        branch: null,
        permissions: ["colleges", "platform_users"],
        is_read_only_staff: false,
        read_only_sections: ["colleges"],
        staff_access_preset: null,
      },
    });

    render(<MellowStaffPanel meId={1} triggerToast={vi.fn()} />);

    await screen.findByText("Kavita Rao");
    fireEvent.click(screen.getByRole("button", { name: /Manage Access/i }));

    const collegesGroup = await screen.findByRole("group", { name: /Partner Colleges & TPOs access/i });
    fireEvent.click(within(collegesGroup).getByRole("button", { name: /^Read Only$/i }));

    const usersGroup = screen.getByRole("group", { name: /Platform Users access/i });
    fireEvent.click(within(usersGroup).getByRole("button", { name: /Read & Edit/i }));

    const problemGroup = screen.getByRole("group", { name: /Problem Bank access/i });
    fireEvent.click(within(problemGroup).getByRole("button", { name: /^Hidden$/i }));

    fireEvent.click(screen.getByRole("button", { name: "Save Access" }));

    await waitFor(() => {
      expect(calls.post).toHaveBeenCalledWith("/superadmin/users/22/permissions", {
        permissions: ["colleges", "platform_users"],
        is_read_only_staff: false,
        read_only_sections: ["colleges"],
        staff_access_preset: null,
      });
    });

    await screen.findByText(/1 read-only/i);
  });

  it("enforces section-wise Read Only vs Read & Edit inside AptRunStaffWorkspace", async () => {
    const hybrid: AuthUser = {
      ...STAFF_USER_BASE,
      permissions: ["colleges", "platform_users"],
      is_read_only_staff: false,
      read_only_sections: ["colleges"],
    };

    render(<AptRunStaffWorkspace user={hybrid} isSuperadmin={false} triggerToast={vi.fn()} />);

    expect(screen.getByText(/1 edit · 1 read-only · 0 superadmin insights/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Partner Colleges & TPOs/i }));
    const collegesPanel = await screen.findByTestId("ops-colleges");
    expect(collegesPanel.getAttribute("data-readonly")).toBe("true");
    expect(screen.getByText(/Read-Only Portal/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Platform Users/i }));
    const usersPanel = await screen.findByTestId("ops-users");
    expect(usersPanel.getAttribute("data-readonly")).toBe("false");
    expect(screen.queryByText(/Read-Only Portal/i)).toBeNull();
  });

  it("automatically grants read-only College Live Activity tab when staff has colleges permission", async () => {
    const collegeViewer: AuthUser = {
      ...STAFF_USER_BASE,
      permissions: ["colleges", "placements"],
      is_read_only_staff: true,
    };

    render(<AptRunStaffWorkspace user={collegeViewer} isSuperadmin={false} triggerToast={vi.fn()} />);

    const activityTab = screen.getByRole("button", { name: /College Live Activity/i });
    expect(activityTab).toBeTruthy();

    fireEvent.click(activityTab);
    const panel = await screen.findByTestId("sa-activity");
    expect(panel.getAttribute("data-readonly")).toBe("true");
    expect(panel.getAttribute("data-tpo-only")).toBe("false");
    expect(panel.getAttribute("data-college-scoped")).toBe("true");
  });
});
