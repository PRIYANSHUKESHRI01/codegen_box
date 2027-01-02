"use client";

import { useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  Cpu,
  CreditCard,
  Eye,
  FileCode2,
  Gift,
  GraduationCap,
  Headphones,
  LayoutDashboard,
  Megaphone,
  ShieldCheck,
  Users2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { userCanEdit, userHasPermission, type AuthUser } from "@/lib/auth";
import type { ToastTrigger } from "@/lib/toast";
import { OpsOverviewPanel } from "@/components/admin/mellow/OpsOverviewPanel";
import { INTERNAL_PERMISSIONS, SUPERADMIN_INSIGHT_PERMISSIONS } from "@/types/permissions";

const PanelSkeleton = () => (
  <div className="h-64 animate-pulse rounded-2xl border border-border-default bg-surface/60" />
);

const lazyPanel = <P extends object>(loader: () => Promise<ComponentType<P>>) =>
  dynamic(loader, { ssr: false, loading: PanelSkeleton });

const PartnerCollegesPanel = lazyPanel(() => import("@/components/admin/mellow/PartnerCollegesPanel").then((m) => m.PartnerCollegesPanel));
const PlatformUsersPanel = lazyPanel(() => import("@/components/admin/mellow/PlatformUsersPanel").then((m) => m.PlatformUsersPanel));
const ProblemBankPanel = lazyPanel(() => import("@/components/admin/mellow/ProblemBankPanel").then((m) => m.ProblemBankPanel));
const OverviewPanel = lazyPanel(() => import("@/components/admin/superadmin/OverviewPanel").then((m) => m.OverviewPanel));
const TrafficPulseBar = lazyPanel(() => import("@/components/admin/superadmin/TrafficPulseBar").then((m) => m.TrafficPulseBar));
const PlatformUsageTimelineGraph = lazyPanel(() => import("@/components/admin/superadmin/PlatformUsageTimelineGraph").then((m) => m.PlatformUsageTimelineGraph));
const PlatformUsageAnalytics = lazyPanel(() => import("@/components/admin/superadmin/PlatformUsageAnalytics").then((m) => m.PlatformUsageAnalytics));
const ActivityPanel = lazyPanel(() => import("@/components/admin/superadmin/activity/ActivityPanel").then((m) => m.ActivityPanel));
const CollegeStudentsActivityPanel = lazyPanel(() => import("@/components/admin/superadmin/activity/CollegeStudentsActivityPanel").then((m) => m.CollegeStudentsActivityPanel));
const VaultAiResultsList = lazyPanel(() => import("@/components/admin/vault/VaultAiResultsList").then((m) => m.VaultAiResultsList));
const StudentsPanel = lazyPanel(() => import("@/components/admin/superadmin/StudentsPanel").then((m) => m.StudentsPanel));
const MarketingPerformancePanel = lazyPanel(() => import("@/components/admin/superadmin/MarketingPerformancePanel").then((m) => m.MarketingPerformancePanel));
const PaymentsPanel = lazyPanel(() => import("@/components/admin/superadmin/PaymentsPanel").then((m) => m.PaymentsPanel));
const SubscriptionsPanel = lazyPanel(() => import("@/components/admin/superadmin/SubscriptionsPanel").then((m) => m.SubscriptionsPanel));
const PlansPricingPanel = lazyPanel(() => import("@/components/admin/superadmin/PlansPricingPanel").then((m) => m.PlansPricingPanel));
const CollegeAssessmentsPanel = lazyPanel(() => import("@/components/admin/superadmin/CollegeAssessmentsPanel").then((m) => m.CollegeAssessmentsPanel));
const CampusDriveStudioPanel = lazyPanel(() => import("@/components/admin/superadmin/CampusDriveStudioPanel").then((m) => m.CampusDriveStudioPanel));
const SupportTicketsPanel = lazyPanel(() => import("@/components/admin/superadmin/SupportTicketsPanel").then((m) => m.SupportTicketsPanel));
const WeeklyRewardsPanel = lazyPanel(() => import("@/components/admin/superadmin/WeeklyRewardsPanel").then((m) => m.WeeklyRewardsPanel));
const InfrastructurePanel = lazyPanel(() => import("@/components/admin/superadmin/InfrastructurePanel").then((m) => m.InfrastructurePanel));
const AuditLogPanel = lazyPanel(() => import("@/components/admin/superadmin/AuditLogPanel").then((m) => m.AuditLogPanel));

export type StaffWorkspaceTab =
  | "overview"
  | "colleges"
  | "users"
  | "problems"
  | "platform_usage"
  | "activity"
  | "tpo_activity"
  | "college_students_activity"
  | "vault_ai"
  | "students_dir"
  | "marketing_view"
  | "billing_view"
  | "academics_view"
  | "campus_drives"
  | "support_tickets"
  | "audit_infra";

interface TabDef {
  id: StaffWorkspaceTab;
  label: string;
  icon: typeof LayoutDashboard;
  group: "ops" | "insights";
  /** Empty list = visible to every admin_internal / superadmin user; array = passes if user holds ANY key in list. */
  requiredAny: string[];
  /** Operational permission checked via `userCanEdit` to enforce section-wise Read-Only vs Read & Edit. */
  editPerm?: string;
}

const ALL_STAFF_TABS: TabDef[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, group: "ops", requiredAny: [] },
  { id: "colleges", label: "Partner Colleges & TPOs", icon: Building2, group: "ops", requiredAny: ["colleges"], editPerm: "colleges" },
  { id: "users", label: "Platform Users", icon: Users2, group: "ops", requiredAny: ["platform_users"], editPerm: "platform_users" },
  { id: "problems", label: "Problem Bank", icon: FileCode2, group: "ops", requiredAny: ["problem_bank"], editPerm: "problem_bank" },
  { id: "platform_usage", label: "Data & Usage Graphs", icon: BarChart3, group: "insights", requiredAny: ["sa_analytics"] },
  { id: "activity", label: "Live Activity", icon: Activity, group: "insights", requiredAny: ["sa_activity"] },
  { id: "tpo_activity", label: "TPO Live Activity", icon: Building2, group: "insights", requiredAny: ["sa_tpo_activity", "colleges"] },
  { id: "college_students_activity", label: "College Students Live", icon: GraduationCap, group: "insights", requiredAny: ["sa_college_students_activity", "colleges"] },
  { id: "vault_ai", label: "Vault AI Results", icon: ShieldCheck, group: "insights", requiredAny: ["sa_analytics", "sa_users_directory", "platform_users"] },
  { id: "students_dir", label: "Student Readiness Dir", icon: GraduationCap, group: "insights", requiredAny: ["sa_users_directory"] },
  { id: "marketing_view", label: "Marketing Analytics", icon: Megaphone, group: "insights", requiredAny: ["sa_marketing_view"] },
  { id: "billing_view", label: "Billing & Plans", icon: CreditCard, group: "insights", requiredAny: ["sa_billing_view"] },
  { id: "academics_view", label: "Assessments & Rewards", icon: Gift, group: "insights", requiredAny: ["sa_academics_view"] },
  { id: "campus_drives", label: "Campus Drives", icon: Award, group: "insights", requiredAny: ["sa_campus_drives"] },
  { id: "support_tickets", label: "Support Queries", icon: Headphones, group: "insights", requiredAny: ["sa_support_tickets"] },
  { id: "audit_infra", label: "Audit & Infra Health", icon: Cpu, group: "insights", requiredAny: ["sa_audit_infra"] },
];

const TAB_IDS = new Set<string>(ALL_STAFF_TABS.map((t) => t.id));
const PRESET_LABEL: Record<string, string> = {
  data_analyst: "Data Visualizer & Analytics",
  tpo_activity_tracker: "College TPO Live Tracker (Read-Only)",
  college_students_tracker: "College Students Live Tracker (Read-Only)",
  college_complete_tracker: "College TPO + Students Live Tracker (Read-Only)",
  content_curator: "Content & Curriculum Curator",
  campus_ops: "Campus Operations Manager",
  senior_staff: "Senior Staff (Ops + Superadmin Read-Only)",
  superadmin_observer: "Executive Read-Only Observer",
};

interface AptRunStaffWorkspaceProps {
  user: AuthUser;
  isSuperadmin: boolean;
  triggerToast: ToastTrigger;
}

/**
 * Unified 10/10 AptRun Staff Command Center:
 * renders the employee's granted operational tabs alongside any granted Superadmin
 * Read-Only monitoring dashboards (Data Visualization, Live Activity, Billing/Audit/Infra),
 * strictly obeying granular RBAC and read-only observer locks without exposing `/superadmin`.
 */
export function AptRunStaffWorkspace({ user, isSuperadmin, triggerToast }: AptRunStaffWorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get("tab") ?? null;
  const collegeParam = Number(searchParams?.get("college")) || null;

  const isGlobalReadOnly = !isSuperadmin && Boolean(user.is_read_only_staff);
  const canAccess = (tab: TabDef) =>
    isSuperadmin || tab.requiredAny.length === 0 || tab.requiredAny.some((p) => userHasPermission(user, p));

  const allowedTabs = ALL_STAFF_TABS.filter(canAccess);
  const opsTabs = allowedTabs.filter((t) => t.group === "ops");
  const insightTabs = allowedTabs.filter((t) => t.group === "insights");

  // Default landing tab:
  // - Superadmin browsing `/admin` defaults to `problems`
  // - Data Visualizers (no ops permissions beyond Overview, and has `platform_usage`) land on `platform_usage` unless Overview KPI is granted
  const hasSaOverview = isSuperadmin || userHasPermission(user, "sa_overview");
  const hasAnyOpsPerm = isSuperadmin || INTERNAL_PERMISSIONS.some((p) => userHasPermission(user, p));
  const defaultTab: StaffWorkspaceTab = isSuperadmin
    ? "problems"
    : !hasAnyOpsPerm && !hasSaOverview && allowedTabs.some((t) => t.id === "college_students_activity") && !allowedTabs.some((t) => t.id === "tpo_activity")
    ? "college_students_activity"
    : !hasAnyOpsPerm && !hasSaOverview && allowedTabs.some((t) => t.id === "tpo_activity")
    ? "tpo_activity"
    : !hasAnyOpsPerm && !hasSaOverview && allowedTabs.some((t) => t.id === "support_tickets")
    ? "support_tickets"
    : !hasAnyOpsPerm && !hasSaOverview && allowedTabs.some((t) => t.id === "platform_usage")
    ? "platform_usage"
    : "overview";

  const initialTab: StaffWorkspaceTab =
    tabParam && TAB_IDS.has(tabParam) && allowedTabs.some((t) => t.id === tabParam)
      ? (tabParam as StaffWorkspaceTab)
      : defaultTab;

  const [activeTab, setActiveTab] = useState<StaffWorkspaceTab>(initialTab);

  const goToTab = (tab: StaffWorkspaceTab, collegeId?: number | null) => {
    setActiveTab(tab);
    const url = collegeId ? `/admin?view=mellow&tab=${tab}&college=${collegeId}` : `/admin?view=mellow&tab=${tab}`;
    router.replace(url, { scroll: false });
  };

  const activityTabTarget: StaffWorkspaceTab | null = allowedTabs.some((t) => t.id === "tpo_activity")
    ? "tpo_activity"
    : allowedTabs.some((t) => t.id === "activity")
    ? "activity"
    : null;

  useEffect(() => {
    if (tabParam && TAB_IDS.has(tabParam) && allowedTabs.some((t) => t.id === tabParam)) {
      if (tabParam !== activeTab) setActiveTab(tabParam as StaffWorkspaceTab);
    } else if (tabParam || !allowedTabs.some((t) => t.id === activeTab)) {
      goToTab(defaultTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabParam, user.permissions, user.read_only_sections, user.is_read_only_staff, isSuperadmin]);

  const activeDef = ALL_STAFF_TABS.find((t) => t.id === activeTab);
  const isSectionReadOnly = !isSuperadmin && Boolean(activeDef?.editPerm && !userCanEdit(user, activeDef.editPerm));
  const isReadOnlyActive = isGlobalReadOnly || activeDef?.group === "insights" || isSectionReadOnly;
  const opsCount = INTERNAL_PERMISSIONS.filter((p) => userHasPermission(user, p)).length;
  const editOpsCount = INTERNAL_PERMISSIONS.filter((p) => userCanEdit(user, p)).length;
  const readOnlyOpsCount = opsCount - editOpsCount;
  const insightsCount = SUPERADMIN_INSIGHT_PERMISSIONS.filter((p) => userHasPermission(user, p)).length;
  const presetName = user.staff_access_preset ? PRESET_LABEL[user.staff_access_preset] ?? user.staff_access_preset : null;

  return (
    <motion.div
      key="aptrun-staff-workspace"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      {/* Identity & Access Summary Strip */}
      {!isSuperadmin && (
        <div className="relative overflow-hidden rounded-2xl border border-indigo-500/20 bg-gradient-to-r from-indigo-500/[0.06] via-surface to-sky-500/[0.05] px-4 py-3 shadow-[0_10px_30px_-16px_rgba(79,70,229,0.2)] backdrop-blur-sm transition-all duration-300 hover:border-indigo-500/35 hover:shadow-[0_16px_38px_-16px_rgba(79,70,229,0.28)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500" />
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.5)]">
                <FileCode2 className="h-3.5 w-3.5" />
                <span>AptRun Staff</span>
              </span>
              {(isGlobalReadOnly || isReadOnlyActive) && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-2xs font-bold text-amber-600 dark:text-amber-400">
                  <Eye className="h-3 w-3" /> Read-Only Portal
                </span>
              )}
              {presetName && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 text-2xs font-bold text-indigo-600 dark:text-indigo-400">
                  {presetName}
                </span>
              )}
              <span className="hidden h-4 w-px bg-border-strong sm:inline-block" aria-hidden />
              <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary font-medium">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <strong className="font-bold text-primary">{user.name}</strong>
                <span className="text-text-muted">({user.email})</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
              <span className="rounded-xl border border-border-subtle bg-surface/90 px-3 py-1 text-2xs font-semibold text-text-secondary shadow-xs">
                {readOnlyOpsCount > 0 && !isGlobalReadOnly
                  ? `${editOpsCount} edit · ${readOnlyOpsCount} read-only · ${insightsCount} superadmin insights`
                  : `${opsCount} ops · ${insightsCount} superadmin insights`}
              </span>
              <Link
                href="/settings?tab=security"
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-3xs font-bold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm",
                  user.two_factor_enabled
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
                    : "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20"
                )}
                title="Manage Two-Factor Authentication in Profile Security"
              >
                <ShieldCheck className="h-3 w-3" />
                <span>{user.two_factor_enabled ? "2FA Active" : "Enable 2FA"}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Strips (hidden for superadmin when only editing Problem Bank) */}
      {!isSuperadmin && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-surface/90 backdrop-blur-md border border-border-subtle shadow-[0_6px_20px_-10px_rgba(15,23,42,0.12)] w-fit">
            {opsTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToTab(tab.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-2xs font-bold transition-all duration-200 whitespace-nowrap active:scale-[0.98]",
                    activeTab === tab.id
                      ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_6px_18px_-6px_rgba(79,70,229,0.6)]"
                      : "text-text-secondary hover:bg-indigo-500/10 hover:text-primary hover:-translate-y-0.5"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            {insightTabs.length > 0 && opsTabs.length > 0 && (
              <span className="mx-1 h-4 w-px bg-border-strong hidden sm:inline-block" aria-hidden />
            )}

            {insightTabs.map((tab) => {
              const Icon = tab.icon;
              const tabLabel =
                tab.id === "tpo_activity" && !isSuperadmin && !userHasPermission(user, "sa_tpo_activity") && userHasPermission(user, "colleges")
                  ? "College Live Activity"
                  : tab.label;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToTab(tab.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-2xs font-bold transition-all duration-200 whitespace-nowrap active:scale-[0.98]",
                    activeTab === tab.id
                      ? "bg-gradient-to-r from-indigo-600 to-cyan-600 text-white shadow-[0_6px_18px_-6px_rgba(79,70,229,0.55)]"
                      : "text-indigo-500 dark:text-indigo-400 hover:bg-indigo-500/10 hover:text-primary hover:-translate-y-0.5"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tabLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* No permissions granted fallback */}
      {!isSuperadmin && opsCount === 0 && insightsCount === 0 && (
        <div className="p-4 rounded-panel bg-status-warning/10 border border-status-warning/25 text-xs text-status-warning">
          You haven&apos;t been granted access to any AptRun Staff section or Analytics view yet — ask your superadmin to assign a preset or capability from <strong>Superadmin → AptRun Staff</strong>.
        </div>
      )}

      {/* Tab Contents */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {hasSaOverview && (
            <div className="space-y-4">
              <TrafficPulseBar />
              <OverviewPanel
                onViewAuditLog={() => {
                  if (allowedTabs.some((t) => t.id === "audit_infra")) goToTab("audit_infra");
                }}
                onOpenTab={(tab, collegeId) => {
                  if (tab === "activity") {
                    if (allowedTabs.some((t) => t.id === "activity")) goToTab("activity", collegeId);
                    else if (allowedTabs.some((t) => t.id === "tpo_activity")) goToTab("tpo_activity", collegeId);
                  } else if (tab === "colleges" && allowedTabs.some((t) => t.id === "colleges")) goToTab("colleges");
                  else if (tab === "students" && allowedTabs.some((t) => t.id === "students_dir")) goToTab("students_dir");
                  else if (tab === "subscriptions" && allowedTabs.some((t) => t.id === "billing_view")) goToTab("billing_view");
                  else if (tab === "payments" && allowedTabs.some((t) => t.id === "billing_view")) goToTab("billing_view");
                }}
              />
            </div>
          )}
          <OpsOverviewPanel user={user} isSuperadmin={isSuperadmin} />
        </div>
      )}

      {activeTab === "colleges" && allowedTabs.some((t) => t.id === "colleges") && (
        <PartnerCollegesPanel
          triggerToast={triggerToast}
          readOnly={!isSuperadmin && !userCanEdit(user, "colleges")}
          onViewActivity={activityTabTarget ? (id) => goToTab(activityTabTarget, id) : undefined}
          onOpenActivityTracker={activityTabTarget ? () => goToTab(activityTabTarget) : undefined}
        />
      )}

      {activeTab === "users" && allowedTabs.some((t) => t.id === "users") && (
        <PlatformUsersPanel triggerToast={triggerToast} readOnly={!isSuperadmin && !userCanEdit(user, "platform_users")} />
      )}

      {activeTab === "problems" && <ProblemBankPanel triggerToast={triggerToast} readOnly={!isSuperadmin && !userCanEdit(user, "problem_bank")} />}

      {activeTab === "platform_usage" && allowedTabs.some((t) => t.id === "platform_usage") && (
        <div className="space-y-6">
          <PlatformUsageTimelineGraph defaultPeriod="today" />
          <PlatformUsageAnalytics />
        </div>
      )}

      {activeTab === "activity" && allowedTabs.some((t) => t.id === "activity") && (
        <ActivityPanel
          key={collegeParam ?? "all"}
          initialCollegeId={collegeParam}
          readOnly={!isSuperadmin}
          onCollegeChange={(id) =>
            router.replace(id ? `/admin?view=mellow&tab=activity&college=${id}` : `/admin?view=mellow&tab=activity`, { scroll: false })
          }
        />
      )}

      {activeTab === "tpo_activity" && allowedTabs.some((t) => t.id === "tpo_activity") && (
        <ActivityPanel
          key={collegeParam ?? "all"}
          initialCollegeId={collegeParam}
          readOnly
          tpoOnly={!isSuperadmin && !userHasPermission(user, "sa_activity") && !userHasPermission(user, "colleges") && !userHasPermission(user, "sa_college_students_activity") && userHasPermission(user, "sa_tpo_activity")}
          collegeScoped={!isSuperadmin && !userHasPermission(user, "sa_activity") && (userHasPermission(user, "colleges") || userHasPermission(user, "sa_college_students_activity"))}
          onCollegeChange={(id) =>
            router.replace(id ? `/admin?view=mellow&tab=tpo_activity&college=${id}` : `/admin?view=mellow&tab=tpo_activity`, { scroll: false })
          }
        />
      )}

      {activeTab === "college_students_activity" && allowedTabs.some((t) => t.id === "college_students_activity") && (
        <CollegeStudentsActivityPanel
          key={collegeParam ?? "all"}
          initialCollegeId={collegeParam}
          onCollegeChange={(id) =>
            router.replace(id ? `/admin?view=mellow&tab=college_students_activity&college=${id}` : `/admin?view=mellow&tab=college_students_activity`, { scroll: false })
          }
        />
      )}

      {activeTab === "vault_ai" && allowedTabs.some((t) => t.id === "vault_ai") && (
        <div className="space-y-4">
          <div className="rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle">
            <h2 className="text-base font-extrabold text-primary">Platform-wide Vault AI Results &amp; Reports</h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Final averages across the three sets, attempt statuses, and downloadable PDF reports across all partner colleges.
            </p>
          </div>
          <VaultAiResultsList scope="platform" triggerToast={triggerToast} />
        </div>
      )}

      {activeTab === "students_dir" && allowedTabs.some((t) => t.id === "students_dir") && (
        <StudentsPanel triggerToast={triggerToast} readOnly />
      )}

      {activeTab === "marketing_view" && allowedTabs.some((t) => t.id === "marketing_view") && (
        <MarketingPerformancePanel />
      )}

      {activeTab === "billing_view" && allowedTabs.some((t) => t.id === "billing_view") && (
        <div className="space-y-8">
          <PaymentsPanel triggerToast={triggerToast} readOnly />
          <SubscriptionsPanel triggerToast={triggerToast} readOnly />
          <PlansPricingPanel triggerToast={triggerToast} readOnly />
        </div>
      )}

      {activeTab === "academics_view" && allowedTabs.some((t) => t.id === "academics_view") && (
        <div className="space-y-8">
          <CollegeAssessmentsPanel triggerToast={triggerToast} />
          <WeeklyRewardsPanel triggerToast={triggerToast} />
        </div>
      )}

      {activeTab === "campus_drives" && allowedTabs.some((t) => t.id === "campus_drives") && (
        <CampusDriveStudioPanel triggerToast={triggerToast} />
      )}

      {activeTab === "support_tickets" && allowedTabs.some((t) => t.id === "support_tickets") && (
        <SupportTicketsPanel triggerToast={triggerToast} />
      )}

      {activeTab === "audit_infra" && allowedTabs.some((t) => t.id === "audit_infra") && (
        <div className="space-y-8">
          <InfrastructurePanel triggerToast={triggerToast} readOnly />
          <AuditLogPanel />
        </div>
      )}
    </motion.div>
  );
}
