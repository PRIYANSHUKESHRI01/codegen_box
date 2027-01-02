/**
 * Mirrors User::PERMISSIONS_INTERNAL / PERMISSIONS_SUPERADMIN_INSIGHTS / PERMISSIONS_MARKETING
 * on the backend — the real access boundary is server-side (`permission:`, `staff.view:`,
 * and `not.readonly.staff`).
 */
export const INTERNAL_PERMISSIONS = [
  "colleges",
  "platform_users",
  "problem_bank",
  "placements",
  "contests",
  "interviews",
  "customers",
  "articles",
  "vault",
  "soft_skills",
  "project_lab",
  "hackathons",
  "core_prep",
  "blog",
  "blog_publish",
] as const;

export const SUPERADMIN_INSIGHT_PERMISSIONS = [
  "sa_overview",
  "sa_analytics",
  "sa_activity",
  "sa_tpo_activity",
  "sa_college_students_activity",
  "sa_users_directory",
  "sa_marketing_view",
  "sa_academics_view",
  "sa_campus_drives",
  "sa_billing_view",
  "sa_support_tickets",
  "sa_audit_infra",
] as const;

export const MARKETING_PERMISSIONS = ["leads", "lead_outreach", "blog", "blog_publish"] as const;

export type InternalPermission = (typeof INTERNAL_PERMISSIONS)[number];
export type SuperadminInsightPermission = (typeof SUPERADMIN_INSIGHT_PERMISSIONS)[number];
export type MarketingPermission = (typeof MARKETING_PERMISSIONS)[number];
export type Permission = InternalPermission | SuperadminInsightPermission | MarketingPermission;

export const PERMISSION_LABELS: Record<Permission, string> = {
  colleges: "Partner Colleges & TPOs",
  platform_users: "Platform Users",
  problem_bank: "Problem Bank",
  placements: "Companies & Placement Drives",
  contests: "Contests",
  interviews: "AI Interviews",
  customers: "My Customers",
  articles: "Articles",
  vault: "Vault Oversight",
  soft_skills: "Soft Skills Assessments",
  project_lab: "Project Lab",
  hackathons: "Hackathons",
  core_prep: "Core Prep (ECE · EEE · Mech · Civil)",
  sa_overview: "Executive Overview & Attention Feed",
  sa_analytics: "Data Visualization & Platform Usage",
  sa_activity: "Live Activity & Traffic Telemetry",
  sa_tpo_activity: "College TPO Live Activity (Read-Only)",
  sa_college_students_activity: "College Students & Live Activity (Read-Only)",
  sa_users_directory: "Student & User Directory + Vault AI View",
  sa_marketing_view: "Leads & Marketing Analytics",
  sa_academics_view: "Assessments, Launchpad, Rewards & Modules",
  sa_campus_drives: "Campus Drive Studio & Results (Read-Only)",
  sa_billing_view: "Payments, Subscriptions & Plans",
  sa_support_tickets: "AptBot Support Queries Desk",
  sa_audit_infra: "Audit Logs, Judge Nodes & Feature Flags",
  leads: "View & Manage Leads",
  lead_outreach: "Send Bulk Lead Emails",
  blog: "Write Blog Drafts & Submit",
  blog_publish: "Publish & Moderate Public Blog",
};

export const PERMISSION_DESCRIPTIONS: Record<Permission, string> = {
  colleges: "Onboard partner colleges, provision TPO accounts, assign institutional plans.",
  platform_users: "Create and moderate individual coder accounts and student reports.",
  problem_bank: "View and manage the practice-problem catalog and real submission stats.",
  placements: "Manage the company catalog and scheduled placement drives.",
  contests: "Curate and run platform contests.",
  interviews: "Curate and run AI voice interviews.",
  customers: "View and service converted leads handed off from AptRun Marketing.",
  articles: "Write and publish the Articles knowledge base.",
  vault: "Oversee the Vault — students ready to be hired — and its hand-off to Mellow Vault.",
  soft_skills: "Author Soft Skills tests and manage the shared question bank.",
  project_lab: "Write Project Lab topics and SOWs, and review student project submissions.",
  hackathons: "Host hackathons in the Hack Arena, judge projects and publish results.",
  core_prep: "Write, review and bulk-import technical questions for branch students.",
  sa_overview: "Read-only executive KPI cards, live traffic pulse, and operational attention feed.",
  sa_analytics: "Read-only Platform Usage charts, feature adoption trends, and readiness summaries.",
  sa_activity: "Read-only real-time online users, college logins, and session telemetry.",
  sa_tpo_activity: "Read-only live tracking of College TPOs & coordinators: online status, screens viewed, demo login activation, and sign-in log.",
  sa_college_students_activity: "Read-only college-wise student directory, individual student profiles & readiness, live online student feed, current screen, and full session timelines.",
  sa_users_directory: "Read-only platform-wide student/user search, 360° profile view, and Vault AI scores.",
  sa_marketing_view: "Read-only Marketing conversion metrics and team workload distribution.",
  sa_academics_view: "Read-only College Assessments, Launchpad campaigns, Weekly Rewards, and branch taxonomy.",
  sa_campus_drives: "Read-only Campus Drive Studio, drive analytics, eligible cohorts, and exported results.",
  sa_billing_view: "Read-only Payments ledger, active Subscriptions, and Pricing Plans.",
  sa_support_tickets: "Inspect AptBot student support tickets; when Global Read-Only is off, can also reply from support@aptrun.com and update ticket status.",
  sa_audit_infra: "Read-only Audit Logs, Judge Node health, Feature Flags, and Voice Verification queue.",
  leads: "View assigned leads, update their status, and log notes.",
  lead_outreach: "Send bulk check-in emails to leads.",
  blog: "Create SEO blog posts, edit drafts, preview SERP metadata, and submit posts for editorial approval.",
  blog_publish: "Approve, publish, feature, unpublish, and manage categories on the public AptRun Blog.",
};

export function permissionCatalogForRole(role: "admin_internal" | "admin_marketing"): readonly Permission[] {
  return role === "admin_internal"
    ? [...INTERNAL_PERMISSIONS, ...SUPERADMIN_INSIGHT_PERMISSIONS]
    : MARKETING_PERMISSIONS;
}

export function isSuperadminInsightPermission(p: string): p is SuperadminInsightPermission {
  return (SUPERADMIN_INSIGHT_PERMISSIONS as readonly string[]).includes(p);
}

export function userHasAnyInsightPermission(permissions: string[] | null | undefined): boolean {
  if (!permissions || permissions.length === 0) return false;
  return permissions.some((p) => isSuperadminInsightPermission(p));
}
