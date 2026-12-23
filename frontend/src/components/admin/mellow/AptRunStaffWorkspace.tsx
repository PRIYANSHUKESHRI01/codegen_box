"use client";

import { useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Building2,
  Cpu,
  CreditCard,
  Eye,
  FileCode2,
  Gift,
  GraduationCap,
  LayoutDashboard,
  Lock,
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
const VaultAiResultsList = lazyPanel(() => import("@/components/admin/vault/VaultAiResultsList").then((m) => m.VaultAiResultsList));
const StudentsPanel = lazyPanel(() => import("@/components/admin/superadmin/StudentsPanel").then((m) => m.StudentsPanel));
const MarketingPerformancePanel = lazyPanel(() => import("@/components/admin/superadmin/MarketingPerformancePanel").then((m) => m.MarketingPerformancePanel));
const PaymentsPanel = lazyPanel(() => import("@/components/admin/superadmin/PaymentsPanel").then((m) => m.PaymentsPanel));
const SubscriptionsPanel = lazyPanel(() => import("@/components/admin/superadmin/SubscriptionsPanel").then((m) => m.SubscriptionsPanel));
const PlansPricingPanel = lazyPanel(() => import("@/components/admin/superadmin/PlansPricingPanel").then((m) => m.PlansPricingPanel));
const CollegeAssessmentsPanel = lazyPanel(() => import("@/components/admin/superadmin/CollegeAssessmentsPanel").then((m) => m.CollegeAssessmentsPanel));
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
  | "vault_ai"
  | "students_dir"
  | "marketing_view"
  | "billing_view"
  | "academics_view"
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
  { id: "tpo_activity", label: "TPO Live Activity", icon: Building2, group: "insights", requiredAny: ["sa_tpo_activity"] },
  { id: "vault_ai", label: "Vault AI Results", icon: ShieldCheck, group: "insights", requiredAny: ["sa_analytics", "sa_users_directory", "platform_users"] },
  { id: "students_dir", label: "Student Readiness Dir", icon: GraduationCap, group: "insights", requiredAny: ["sa_users_directory"] },
  { id: "marketing_view", label: "Marketing Analytics", icon: Megaphone, group: "insights", requiredAny: ["sa_marketing_view"] },
  { id: "billing_view", label: "Billing & Plans", icon: CreditCard, group: "insights", requiredAny: ["sa_billing_view"] },
  { id: "academics_view", label: "Assessments & Rewards", icon: Gift, group: "insights", requiredAny: ["sa_academics_view"] },
  { id: "audit_infra", label: "Audit & Infra Health", icon: Cpu, group: "insights", requiredAny: ["sa_audit_infra"] },
];

const TAB_IDS = new Set<string>(ALL_STAFF_TABS.map((t) => t.id));
const PRESET_LABEL: Record<string, string> = {
  data_analyst: "Data Visualizer & Analytics",
  tpo_activity_tracker: "College TPO Live Tracker (Read-Only)",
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
    : !hasAnyOpsPerm && !hasSaOverview && allowedTabs.some((t) => t.id === "tpo_activity")
    ? "tpo_activity"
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
      {/* Identity & RBAC Access Bar */}
      {!isSuperadmin && (
        <div className="rounded-panel bg-surface border border-border-subtle shadow-subtle p-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-btn text-xs font-bold bg-indigo-600 text-white shadow-glow">
              <FileCode2 className="w-3.5 h-3.5" />
              <span>AptRun Staff</span>
            </span>
            {presetName && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-2xs font-bold text-indigo-400">
                {presetName}
              </span>
            )}
            {isGlobalReadOnly && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-2xs font-bold text-amber-500">
                <Eye className="w-3 h-3" /> Read-Only Observer Mode
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
            <span className="rounded-control bg-elevated px-2.5 py-1 text-2xs font-semibold text-text-secondary border border-border-subtle">
              {readOnlyOpsCount > 0 && !isGlobalReadOnly
                ? `${editOpsCount} edit · ${readOnlyOpsCount} read-only · ${insightsCount} superadmin insights`
                : `${opsCount} ops · ${insightsCount} superadmin insights`}
            </span>
            <Link
              href="/settings?tab=security"
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-3xs font-bold transition-colors",
                user.two_factor_enabled
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20"
              )}
              title="Manage Two-Factor Authentication in Profile Security"
            >
              <ShieldCheck className="w-3 h-3" />
              <span>{user.two_factor_enabled ? "2FA Active" : "Enable 2FA"}</span>
            </Link>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-status-success animate-pulse" />
              <span className="text-text-secondary font-medium">
                {user.name} ({user.email})
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Navigation Strips (hidden for superadmin when only editing Problem Bank) */}
      {!isSuperadmin && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle w-fit">
            {opsTabs.map((tab) => {
              const Icon = tab.icon;
              const tabReadOnly = Boolean(tab.editPerm && !userCanEdit(user, tab.editPerm));
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToTab(tab.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-control text-2xs font-bold transition-all whitespace-nowrap",
                    activeTab === tab.id ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tabReadOnly && <Lock className="w-2.5 h-2.5 opacity-75" aria-label="Read-only section" />}
                </button>
              );
            })}

            {insightTabs.length > 0 && opsTabs.length > 0 && (
              <span className="mx-1 h-4 w-px bg-border-strong hidden sm:inline-block" aria-hidden />
            )}

            {insightTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToTab(tab.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-control text-2xs font-bold transition-all whitespace-nowrap",
                    activeTab === tab.id
                      ? "bg-indigo-600 text-white shadow-subtle"
                      : "text-indigo-400 hover:bg-indigo-500/10 hover:text-primary"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <Lock className="w-2.5 h-2.5 opacity-75" aria-label="Read-only" />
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

      {/* Read-Only Shield Banner */}
      {isReadOnlyActive && (opsCount > 0 || insightsCount > 0) && (
        <div className="flex items-center justify-between gap-3 rounded-control border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2 text-2xs text-amber-600 dark:text-amber-300">
          <span className="flex items-center gap-2 font-semibold">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            {isGlobalReadOnly
              ? "Strict Read-Only Account — viewing, analytics, and exports are enabled; all edit/delete actions are blocked."
              : isSectionReadOnly
              ? `Read-Only Section (${activeDef?.label}) — viewing and exports are enabled; creating, editing, and deleting are disabled here.`
              : "Superadmin Read-Only Insight View — live monitoring & analytics are read-only here; governance changes stay locked to Superadmin."}
          </span>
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
          tpoOnly
          onCollegeChange={(id) =>
            router.replace(id ? `/admin?view=mellow&tab=tpo_activity&college=${id}` : `/admin?view=mellow&tab=tpo_activity`, { scroll: false })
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

      {activeTab === "audit_infra" && allowedTabs.some((t) => t.id === "audit_infra") && (
        <div className="space-y-8">
          <InfrastructurePanel triggerToast={triggerToast} readOnly />
          <AuditLogPanel />
        </div>
      )}
    </motion.div>
  );
}
