import { withProperName } from "./personName";
import { isSuperadminInsightPermission } from "@/types/permissions";
import type { DisciplineCode } from "./branches";
import type { CapabilityMap } from "./departments";
import type { CareerGoal, FocusArea, SkillLevel, TrackFocus, WeeklyPace } from "./studentPreferences";

export type Role =
  | "user"
  | "admin_internal"
  | "admin_tpo"
  | "admin_marketing"
  | "superadmin"
  | "section_coordinator"
  | "admin_company";

export interface AuthCollege {
  id: number;
  name: string;
  short_code: string;
  city: string | null;
  state: string | null;
  tier: "Academic Enterprise" | "Pro Campus" | "Standard";
  placement_rate: string;
  is_active: boolean;
  /** The departments this college runs (Engineering, Management, Commerce, Arts …). Absent on an older cached session = engineering. */
  departments?: string[] | null;
}

/** A company hiring tenant — set only for an admin_company account, mirroring AuthCollege for admin_tpo. */
export interface AuthCompany {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  industry: string | null;
  account_type: "catalog_only" | "hiring_tenant";
}

export interface AuthUser {
  id: number;
  aptrun_id?: string | null;
  name: string;
  email: string;
  role: Role;
  handle: string | null;
  college_id: number | null;
  company_id: number | null;
  is_blocked: boolean;
  college: AuthCollege | null;
  company: AuthCompany | null;
  /** Academic profile — set by the student's college via roster import, never self-editable. */
  roll_number: string | null;
  branch: string | null;
  /** For a student, the section they're in; for a section_coordinator, the one section they manage. Set by the TPO either way, never self-editable. */
  section: string | null;
  /** The year of study a college student is in (1-4, above 4 once passed out), worked out by the server; null for a direct user or until the college files it. */
  study_year?: number | null;
  cgpa: string | null;
  backlogs: number | null;
  phone: string | null;
  /** Set only after a real Firebase SMS-OTP round-trip (see PhoneVerificationController) — never true just because `phone` is on file. */
  phone_verified_at: string | null;
  /** Real uploaded photo, or null to fall back to an initials avatar (see lib/avatarColor.ts) — same field for every role. */
  avatar_url: string | null;
  /**
   * Granular section access for admin_internal/admin_marketing accounts,
   * set by superadmin (see User::hasPermission on the backend) — null for
   * every other role, which has no permission system of its own. The
   * backend is the real enforcement; this only drives which sections the
   * dashboard bothers to show.
   */
  permissions: string[] | null;
  /** True when superadmin locked this AptRun Staff / Marketing account to strictly read-only viewing & exports. */
  is_read_only_staff?: boolean;
  /** Optional per-section Read-Only overrides for operational modules (visibility stays in `permissions`). */
  read_only_sections?: string[] | null;
  /** Optional RBAC template slug assigned by Superadmin (e.g. `data_analyst`, `senior_staff`). */
  staff_access_preset?: string | null;
  /** Email 2FA status (internal employees / AptRun Staff only). */
  two_factor_enabled?: boolean;
  two_factor_enabled_at?: string | null;
  /**
   * The "recruiter-ready profile" fields — self-edited by a student via
   * StudentProfileController, meaningless (and always null/0) for any other
   * role. `has_resume`/`resume_uploaded_at` are the only resume-related
   * facts ever exposed here; the file itself is only reachable through the
   * authenticated /me/resume download route, never a public URL.
   */
  bio: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  skills: string[] | null;
  has_resume: boolean;
  resume_uploaded_at: string | null;
  /** 0-100, stored (not computed on read) — see User::computeProfileCompletion(). Distinct from the TPO-facing "readiness score," which isn't exposed to the student themselves today. */
  profile_completion_percent: number;
  /**
   * First-login onboarding (students only) — what the student told us about
   * themselves, and whether to ask them now. `onboarding_pending` is decided by
   * the server (never completed, and not skipped within the cool-off — see
   * User::needsOnboarding()), so the client never re-derives that rule.
   * Language values are the judge's own ids (lib/judgeLanguages.ts).
   */
  onboarding_pending?: boolean;
  onboarding_completed_at?: string | null;
  onboarding_skipped_at?: string | null;
  primary_language?: string | null;
  preferred_languages?: string[] | null;
  skill_level?: SkillLevel | null;
  career_goal?: CareerGoal | null;
  focus_areas?: FocusArea[] | null;
  weekly_pace?: WeeklyPace | null;
  /**
   * Branch (students only). `branch` is the college's own wording; `branch_code` / `discipline` are what it
   * was recognised as (null until recognised or the student says what they study). `branch_pending` is the
   * server's decision to ask now — see User::needsBranchConfirmation().
   */
  branch_code?: string | null;
  discipline?: DisciplineCode | null;
  /** The department the student belongs to (engineering · management · commerce · arts …); null = not known yet, which behaves as engineering. */
  department?: string | null;
  /** Which modules the student's programme has — decided by the server, which also gates the API with it. Absent on an older cached session = everything engineering has. */
  capabilities?: Partial<CapabilityMap> | null;
  /** The student asked for coding practice although their programme does not include it. */
  coding_opt_in?: boolean;
  branch_source?: "college" | "self" | null;
  /** Set when the student told us the college's branch is wrong (their TPO sees it). */
  branch_disputed_at?: string | null;
  branch_pending?: boolean;
  /** Core Prep is switched on for this student's branch at their college — live for everyone, or their college is a pilot. */
  core_enabled?: boolean;
  track_focus?: TrackFocus | null;
  core_interests?: string[] | null;
}

/** True for superadmin (always) or when `key` is present in the signed-in user's granted permissions. */
export function userHasPermission(user: AuthUser | null, key: string): boolean {
  if (!user) return false;
  if (user.role === "superadmin") return true;
  return (user.permissions ?? []).includes(key);
}

/** True when the signed-in user can create/edit/delete inside `key` (not hidden, not global read-only, not section read-only, not insight-only). */
export function userCanEdit(user: AuthUser | null, key: string): boolean {
  if (!user) return false;
  if (user.role === "superadmin") return true;
  if (user.is_read_only_staff) return false;
  if (!userHasPermission(user, key)) return false;
  if (isSuperadminInsightPermission(key)) return false;
  return !(user.read_only_sections ?? []).includes(key);
}

export type SectionAccessMode = "none" | "read" | "edit";

/** Effective section-wise access level for an account. */
export function userAccessMode(user: AuthUser | null, key: string): SectionAccessMode {
  if (!userHasPermission(user, key)) return "none";
  return userCanEdit(user, key) ? "edit" : "read";
}

const TOKEN_KEY = "aptrun_token";
const USER_KEY = "aptrun_user";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return withProperName(JSON.parse(raw) as AuthUser);
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: AuthUser) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

/**
 * Where a role lands after login, and where a guarded page should bounce a
 * signed-in user who isn't allowed to view it.
 */
export function homeRouteForRole(role: Role): string {
  switch (role) {
    case "superadmin":
      return "/superadmin";
    case "admin_internal":
      return "/admin?view=mellow";
    case "admin_tpo":
      return "/admin?view=tpo";
    case "admin_marketing":
      return "/marketing";
    case "section_coordinator":
      return "/coordinator";
    case "admin_company":
      return "/admin?view=company";
    default:
      return "/dashboard";
  }
}

/** Reads the `redirect` query parameter from `window.location.search` without needing a `<Suspense>` boundary. */
export function readRedirectParam(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return new URLSearchParams(window.location.search).get("redirect");
  } catch {
    return null;
  }
}

/**
 * Validates an optional post-login `redirect` path against open-redirect tricks and the signed-in user's role,
 * returning the deep link (e.g. `/dashboard/vault-interviews?stack=react_nextjs`) or falling back to `homeRouteForRole`.
 */
export function resolvePostLoginRoute(role: Role, rawRedirect?: string | null): string {
  const fallback = homeRouteForRole(role);
  if (typeof rawRedirect !== "string") return fallback;

  const trimmed = rawRedirect.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }

  const pathname = trimmed.split(/[?#]/)[0] || "/";
  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/aptrun-staff" ||
    pathname === "/mellow-internal"
  ) {
    return fallback;
  }

  const isStaffConsolePath =
    pathname.startsWith("/superadmin") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/tpo") ||
    pathname.startsWith("/marketing") ||
    pathname.startsWith("/coordinator") ||
    pathname.startsWith("/company");

  if (role === "user") {
    return isStaffConsolePath ? fallback : trimmed;
  }

  if (role === "superadmin" || role === "admin_internal") {
    return trimmed;
  }

  if (role === "admin_tpo" || role === "section_coordinator") {
    return pathname.startsWith("/tpo") || pathname.startsWith("/coordinator") || pathname.startsWith("/admin")
      ? trimmed
      : fallback;
  }

  if (role === "admin_marketing") {
    return pathname.startsWith("/marketing") ? trimmed : fallback;
  }

  if (role === "admin_company") {
    return pathname.startsWith("/company") || pathname.startsWith("/admin") ? trimmed : fallback;
  }

  return fallback;
}
