import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/auth";

const navMocks = vi.hoisted(() => ({
  push: vi.fn(),
  login: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
  toast: vi.fn(),
  currentUser: { value: null as AuthUser | null },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navMocks.push, replace: vi.fn() }),
  usePathname: () => "/aptrun-staff",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/AuthContext", () => ({
  useAuth: () => ({
    user: navMocks.currentUser.value,
    login: navMocks.login,
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({
    user: navMocks.currentUser.value,
    status: "ready",
  }),
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: navMocks.get,
      post: navMocks.post,
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    getToken: () => "tok-123",
  };
});

vi.mock("@/lib/device/loginTelemetry", () => ({
  collectLoginTelemetry: async () => ({ platform: "Windows" }),
}));

vi.mock("@/lib/toast", () => ({
  useToast: () => navMocks.toast,
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/notifications/NotificationPreferences", () => ({ NotificationPreferences: () => <div /> }));
vi.mock("@/components/navigation/ThemeToggle", () => ({ ThemeToggle: () => <div /> }));
vi.mock("@/components/privacy/CookieConsentManager", () => ({ CookiePrivacyCard: () => <div /> }));
vi.mock("@/components/settings/ProfileCompletionBar", () => ({ ProfileCompletionBar: () => <div /> }));
vi.mock("@/components/settings/SkillsTagInput", () => ({ SkillsTagInput: () => <div /> }));
vi.mock("@/components/settings/CodingPreferencesSection", () => ({ CodingPreferencesSection: () => <div /> }));
vi.mock("@/components/settings/BranchTrackSection", () => ({ BranchTrackSection: () => <div /> }));
vi.mock("@/components/settings/CollegeDepartmentsSection", () => ({ CollegeDepartmentsSection: () => <div /> }));
vi.mock("@/components/settings/MyCertificatesSection", () => ({ MyCertificatesSection: () => <div /> }));
vi.mock("@/components/billing/UsageLimitBanner", () => ({ UsageLimitBanner: () => <div /> }));
vi.mock("@/components/dashboard/student/RatingBadge", () => ({ RatingBadge: () => <div /> }));
vi.mock("@/lib/branches", () => ({
  branchName: () => "",
  useBranchCatalog: () => ({ departments: [] }),
}));

import { StaffLoginView } from "@/components/auth/StaffLoginView";
import SettingsPage from "@/app/settings/page";

const BASE_STAFF: AuthUser = {
  id: 99,
  name: "Rohan Mehta",
  email: "rohan@aptrun.com",
  role: "admin_internal",
  handle: "rohan",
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
  permissions: ["colleges"],
  two_factor_enabled: false,
  bio: null,
  linkedin_url: null,
  github_url: null,
  skills: null,
  has_resume: false,
  resume_uploaded_at: null,
  profile_completion_percent: 0,
};

beforeEach(() => {
  navMocks.push.mockReset();
  navMocks.login.mockReset();
  navMocks.get.mockReset();
  navMocks.get.mockResolvedValue({});
  navMocks.post.mockReset();
  navMocks.toast.mockReset();
  navMocks.currentUser.value = null;
  window.history.replaceState({}, "", "/settings");
});
afterEach(cleanup);

describe("AptRun Staff Two-Factor Authentication (Login + Profile Toggle)", () => {
  it("prompts for 6-digit email OTP on StaffLoginView when two_factor_required is returned and completes login on verify", async () => {
    navMocks.post.mockImplementation(async (url: string) => {
      if (url === "/login") {
        return {
          two_factor_required: true,
          challenge_token: "c".repeat(64),
          email: "rohan@aptrun.com",
          masked_email: "ro***@aptrun.com",
          expires_in_seconds: 600,
          message: "A 6-digit verification code has been sent.",
        };
      }
      if (url === "/login/two-factor/verify") {
        return {
          token: "sanctum-token-2fa",
          user: { ...BASE_STAFF, two_factor_enabled: true },
        };
      }
      return {};
    });

    render(<StaffLoginView />);

    fireEvent.change(screen.getByPlaceholderText("you@aptrun.com"), { target: { value: "rohan@aptrun.com" } });
    fireEvent.change(screen.getByPlaceholderText("Enter your password"), { target: { value: "SecretPass123!" } });
    fireEvent.click(screen.getByRole("button", { name: /Enter AptRun Console/i }));

    expect(await screen.findByText(/Two-Factor Verification/i)).toBeTruthy();
    expect(screen.getByText(/ro\*\*\*@aptrun\.com/i)).toBeTruthy();
    expect(navMocks.login).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Two-factor verification code"), { target: { value: "654321" } });
    fireEvent.click(screen.getByRole("button", { name: /Verify & Enter Console/i }));

    await waitFor(() => {
      expect(navMocks.post).toHaveBeenCalledWith(
        "/login/two-factor/verify",
        expect.objectContaining({
          challenge_token: "c".repeat(64),
          code: "654321",
        })
      );
      expect(navMocks.login).toHaveBeenCalledWith("sanctum-token-2fa", expect.objectContaining({ email: "rohan@aptrun.com" }));
      expect(navMocks.push).toHaveBeenCalledWith("/admin?view=mellow");
    });
  });

  it("lets internal employees (admin_internal) toggle Two-Factor Authentication ON and OFF in /settings Security tab", async () => {
    navMocks.currentUser.value = { ...BASE_STAFF, two_factor_enabled: false };
    navMocks.get.mockImplementation(async (url: string) => {
      if (url === "/me/sessions") return { sessions: [] };
      return {};
    });
    navMocks.post.mockResolvedValue({
      user: { ...BASE_STAFF, two_factor_enabled: true },
      two_factor_enabled: true,
      message: "Two-factor authentication is now enabled.",
    });

    window.history.replaceState({}, "", "/settings?tab=security");
    const { rerender } = render(<SettingsPage />);

    const toggle = await screen.findByRole("switch", { name: /Enable Two-Factor Authentication/i });
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(navMocks.post).toHaveBeenCalledWith("/me/two-factor/toggle", { enabled: true });
      expect(navMocks.login).toHaveBeenCalledWith("tok-123", expect.objectContaining({ two_factor_enabled: true }));
    });

    // Simulate updated AuthContext user with 2FA enabled -> clicking OFF requires current password
    navMocks.currentUser.value = { ...BASE_STAFF, two_factor_enabled: true };
    navMocks.post.mockResolvedValueOnce({
      user: { ...BASE_STAFF, two_factor_enabled: false },
      two_factor_enabled: false,
      message: "Two-factor authentication has been disabled.",
    });

    rerender(<SettingsPage />);
    const enabledToggle = await screen.findByRole("switch", { name: /Enable Two-Factor Authentication/i });
    fireEvent.click(enabledToggle);

    const pwInput = await screen.findByLabelText("Current password to disable 2FA");
    fireEvent.change(pwInput, { target: { value: "MyCurrentPass99" } });
    fireEvent.click(screen.getByRole("button", { name: /Turn Off 2FA/i }));

    await waitFor(() => {
      expect(navMocks.post).toHaveBeenCalledWith("/me/two-factor/toggle", {
        enabled: false,
        current_password: "MyCurrentPass99",
      });
    });
  });

  it("keeps Two-Factor Authentication as Coming Soon for non-internal accounts (e.g. students)", async () => {
    navMocks.currentUser.value = { ...BASE_STAFF, role: "user", permissions: null };
    navMocks.get.mockResolvedValue({ sessions: [] });

    window.history.replaceState({}, "", "/settings?tab=security");
    render(<SettingsPage />);

    expect(await screen.findByText("Coming Soon")).toBeTruthy();
    const soonToggle = screen.getByRole("switch", { name: /Two-factor authentication \(coming soon\)/i });
    fireEvent.click(soonToggle);
    expect(navMocks.toast).toHaveBeenCalledWith("Two-factor authentication isn't available yet.");
    expect(navMocks.post).not.toHaveBeenCalled();
  });
});
