"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { Suspense, useEffect, useState, type ComponentType } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutDashboard, GraduationCap, UserSearch, Building2, Users2, Cpu, ShieldAlert, Megaphone, KeyRound, Wallet, CreditCard, BadgeCheck, Layers, Anchor, UserCog, Gift, Activity, Users, Rocket, Sparkles, BarChart3, ShieldCheck, Briefcase, Mic, Camera, Award, PartyPopper, Headphones } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { cn } from "@/lib/utils";
import { OverviewPanel } from "@/components/admin/superadmin/OverviewPanel";
import { useToast } from "@/lib/toast";

const PanelSkeleton = () => (
  <div className="h-64 animate-pulse rounded-2xl border border-border-default bg-surface/60" />
);

const lazyPanel = <P extends object>(loader: () => Promise<ComponentType<P>>) =>
  dynamic(loader, { ssr: false, loading: PanelSkeleton });

const AptRunUsersPanel = lazyPanel(() => import("@/components/admin/superadmin/AptRunUsersPanel").then((m) => m.AptRunUsersPanel));
const StudentsPanel = lazyPanel(() => import("@/components/admin/superadmin/StudentsPanel").then((m) => m.StudentsPanel));
const LeadsPanel = lazyPanel(() => import("@/components/admin/superadmin/LeadsPanel").then((m) => m.LeadsPanel));
const MarketingPerformancePanel = lazyPanel(() => import("@/components/admin/superadmin/MarketingPerformancePanel").then((m) => m.MarketingPerformancePanel));
// Reuses the exact same component Mellow Ops uses at /admin?tab=colleges
// (PartnerCollegesPanel) rather than the superadmin-only CollegesPanel that
// used to live here — that second implementation had quietly drifted out of
// feature parity (no demo onboarding, no live seat adjustment, no
// Renew/Change Plan, no Coordinators) since nothing forced the two to stay
// in sync. The backend already treats superadmin and admin_internal
// identically for every college-management route (role:admin_internal,
// superadmin on POST /admin/colleges and friends), so there was never a
// reason for the frontend to maintain two copies of the same screen. This
// keeps the single "Colleges & TPOs" nav entry superadmin already has
// (deliberately NOT a second link into the Mellow Ops toolset — see
// DashboardSidebar's comment on why that was rejected before) while
// guaranteeing superadmin can never again fall behind on a feature added
// here.
const PartnerCollegesPanel = lazyPanel(() => import("@/components/admin/mellow/PartnerCollegesPanel").then((m) => m.PartnerCollegesPanel));
const CampusPartnersAdminPanel = lazyPanel(() => import("@/components/admin/superadmin/CampusPartnersAdminPanel").then((m) => m.CampusPartnersAdminPanel));
const MellowStaffPanel = lazyPanel(() => import("@/components/admin/superadmin/MellowStaffPanel").then((m) => m.MellowStaffPanel));
const AccountsPanel = lazyPanel(() => import("@/components/admin/superadmin/AccountsPanel").then((m) => m.AccountsPanel));
const InfrastructurePanel = lazyPanel(() => import("@/components/admin/superadmin/InfrastructurePanel").then((m) => m.InfrastructurePanel));
const AuditLogPanel = lazyPanel(() => import("@/components/admin/superadmin/AuditLogPanel").then((m) => m.AuditLogPanel));
const PlansPricingPanel = lazyPanel(() => import("@/components/admin/superadmin/PlansPricingPanel").then((m) => m.PlansPricingPanel));
const PaymentsPanel = lazyPanel(() => import("@/components/admin/superadmin/PaymentsPanel").then((m) => m.PaymentsPanel));
const SubscriptionsPanel = lazyPanel(() => import("@/components/admin/superadmin/SubscriptionsPanel").then((m) => m.SubscriptionsPanel));
const DepartmentsPanel = lazyPanel(() => import("@/components/admin/superadmin/DepartmentsPanel").then((m) => m.DepartmentsPanel));
const MarketingTeamPanel = lazyPanel(() => import("@/components/admin/superadmin/marketingTeam/MarketingTeamPanel").then((m) => m.MarketingTeamPanel));
const MerchantNavyPanel = lazyPanel(() => import("@/components/admin/superadmin/MerchantNavyPanel").then((m) => m.MerchantNavyPanel));
const WeeklyRewardsPanel = lazyPanel(() => import("@/components/admin/superadmin/WeeklyRewardsPanel").then((m) => m.WeeklyRewardsPanel));
const ActivityPanel = lazyPanel(() => import("@/components/admin/superadmin/activity/ActivityPanel").then((m) => m.ActivityPanel));
const SuperAdminHackathonsPanel = lazyPanel(() => import("@/components/admin/superadmin/SuperAdminHackathonsPanel").then((m) => m.SuperAdminHackathonsPanel));
const GeminiKeysPanel = lazyPanel(() => import("@/components/admin/superadmin/GeminiKeysPanel").then((m) => m.GeminiKeysPanel));
const PlatformUsageAnalytics = lazyPanel(() => import("@/components/admin/superadmin/PlatformUsageAnalytics").then((m) => m.PlatformUsageAnalytics));
const PlatformUsageTimelineGraph = lazyPanel(() => import("@/components/admin/superadmin/PlatformUsageTimelineGraph").then((m) => m.PlatformUsageTimelineGraph));
const TrafficPulseBar = lazyPanel(() => import("@/components/admin/superadmin/TrafficPulseBar").then((m) => m.TrafficPulseBar));
const VaultAiResultsList = lazyPanel(() => import("@/components/admin/vault/VaultAiResultsList").then((m) => m.VaultAiResultsList));
const VaultProctoringPanel = lazyPanel(() => import("@/components/admin/superadmin/VaultProctoringPanel").then((m) => m.VaultProctoringPanel));
const SuperAdminDrivesPanel = lazyPanel(() => import("@/components/admin/superadmin/SuperAdminDrivesPanel").then((m) => m.SuperAdminDrivesPanel));
const VoiceVerificationPanel = lazyPanel(() => import("@/components/admin/superadmin/VoiceVerificationPanel").then((m) => m.VoiceVerificationPanel));
const CollegeAssessmentsPanel = lazyPanel(() => import("@/components/admin/superadmin/CollegeAssessmentsPanel").then((m) => m.CollegeAssessmentsPanel));
const CampusDriveStudioPanel = lazyPanel(() => import("@/components/admin/superadmin/CampusDriveStudioPanel").then((m) => m.CampusDriveStudioPanel));
const SuperadminsPanel = lazyPanel(() => import("@/components/admin/superadmin/SuperadminsPanel").then((m) => m.SuperadminsPanel));
const EmployeeManagementPanel = lazyPanel(() => import("@/components/admin/superadmin/EmployeeManagementPanel").then((m) => m.EmployeeManagementPanel));
const BlogStudioPanel = lazyPanel(() => import("@/components/blog/BlogStudioPanel").then((m) => m.BlogStudioPanel));
const CertificatesPanel = lazyPanel(() => import("@/components/admin/superadmin/CertificatesPanel").then((m) => m.CertificatesPanel));
const FestivalsPanel = lazyPanel(() => import("@/components/admin/superadmin/FestivalsPanel").then((m) => m.FestivalsPanel));
const SupportTicketsPanel = lazyPanel(() => import("@/components/admin/superadmin/SupportTicketsPanel").then((m) => m.SupportTicketsPanel));

type Tab = "overview" | "platform_usage" | "activity" | "gemini_keys" | "voice_verification" | "assessments" | "campus_drives" | "drives" | "hackathons" | "vault_ai" | "vault_proctoring" | "users" | "students" | "leads" | "support_tickets" | "marketing" | "marketing_team" | "blog_studio" | "colleges" | "campus_partners" | "departments" | "merchant_navy" | "certificates" | "festivals" | "weekly_rewards" | "plans" | "subscriptions" | "payments" | "employees" | "superadmins" | "staff" | "accounts" | "infrastructure" | "audit";

const TABS: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "platform_usage", label: "Platform Usage", icon: BarChart3 },
  { id: "activity", label: "Live Activity", icon: Activity },
  { id: "gemini_keys", label: "Gemini Keys", icon: Sparkles },
  { id: "voice_verification", label: "Voice Verification", icon: Mic },
  { id: "assessments", label: "College Assessments", icon: ShieldCheck },
  { id: "campus_drives", label: "Campus Drive Studio", icon: Award },
  { id: "drives", label: "Placement Drives", icon: Briefcase },
  { id: "hackathons", label: "Hackathons", icon: Rocket },
  { id: "vault_ai", label: "Vault AI Results", icon: ShieldCheck },
  { id: "vault_proctoring", label: "Vault Proctoring", icon: Camera },
  { id: "users", label: "AptRun Users", icon: Users },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "leads", label: "Leads", icon: UserSearch },
  { id: "support_tickets", label: "Support Queries", icon: Headphones },
  { id: "marketing", label: "Marketing Performance", icon: Megaphone },
  { id: "marketing_team", label: "AptRun Marketing", icon: UserCog },
  { id: "blog_studio", label: "Blog Studio", icon: LayoutDashboard },
  { id: "colleges", label: "Colleges & TPOs", icon: Building2 },
  { id: "campus_partners", label: "Public Campus Partners", icon: Sparkles },
  { id: "departments", label: "Departments", icon: Layers },
  { id: "merchant_navy", label: "Merchant Navy", icon: Anchor },
  { id: "certificates", label: "Certificates", icon: Award },
  { id: "festivals", label: "Festivals", icon: PartyPopper },
  { id: "weekly_rewards", label: "Contest Rewards", icon: Gift },
  { id: "plans", label: "Plans & Pricing", icon: Wallet },
  { id: "subscriptions", label: "Subscriptions", icon: BadgeCheck },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "employees", label: "Employee Management", icon: ShieldCheck },
  { id: "superadmins", label: "Superadmins & Security", icon: ShieldCheck },
  { id: "staff", label: "AptRun Staff", icon: Users2 },
  { id: "accounts", label: "Accounts & Logins", icon: KeyRound },
  { id: "infrastructure", label: "Infrastructure & Flags", icon: Cpu },
  { id: "audit", label: "Audit Log", icon: ShieldAlert },
];

const TAB_IDS = TABS.map((t) => t.id);

function isTab(value: string | null): value is Tab {
  return value !== null && (TAB_IDS as string[]).includes(value);
}

/**
 * Every account type used to share one flat table on this page — this is
 * now a segmented tab shell (mirrors admin/placements/page.tsx's TABS
 * convention) so Students/Leads/Colleges/Staff each get purpose-built
 * columns and actions instead of one column set trying to fit everyone.
 * Each tab owns its own data fetch and its own action button; nothing here
 * is fabricated — see each panel for where its numbers come from.
 */
function SuperAdminPageContent() {
  const { user: me, status } = useAuthGuard(["superadmin"]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get("tab") ?? null;
  const [activeTab, setActiveTab] = useState<Tab>(isTab(tabParam) ? tabParam : "overview");

  // Sidebar links (DashboardSidebar's superadmin section) point at
  // /superadmin?tab=... — without this, clicking any of them just landed
  // back on this same client-side tab-shell with activeTab stuck at its
  // useState default ("overview"), since nothing here ever read the URL.
  const goToTab = (tab: Tab, collegeId?: number) => {
    setActiveTab(tab);
    router.replace(collegeId ? `/superadmin?tab=${tab}&college=${collegeId}` : `/superadmin?tab=${tab}`, { scroll: false });
  };
  // Live Activity can be opened on one college (from the Overview's attention list): ?tab=activity&college=12
  const collegeParam = Number(searchParams?.get("college")) || null;

  // The sidebar's links (and browser back/forward) change the URL without
  // remounting this component, so useState's initial value alone won't
  // catch them — this keeps activeTab in sync whenever ?tab= changes out
  // from under us.
  useEffect(() => {
    if (isTab(tabParam) && tabParam !== activeTab) setActiveTab(tabParam);
  }, [tabParam]); // eslint-disable-line react-hooks/exhaustive-deps

  // A bare /superadmin visit (no ?tab= at all) has no real query for the
  // sidebar's isItemActive() to compare against, which otherwise highlights
  // every item as "active" at once — canonicalize to the real default tab
  // immediately so there's always something concrete in the URL.
  useEffect(() => {
    if (!isTab(tabParam)) router.replace("/superadmin?tab=overview", { scroll: false });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const triggerToast = useToast();

  if (status !== "ready" || !me) {
    return (
      <SessionLoader />
    );
  }

  return (
    <DashboardShell
      role="superadmin"
      title="Superadmin Master Control"
      subtitle="Complete bird's-eye management of users, partner universities, infrastructure, and security."
    >
      <TrafficPulseBar />

      <div className="flex items-center gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle w-fit flex-wrap">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => goToTab(tab.id)}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-control text-2xs font-bold transition-all whitespace-nowrap",
                activeTab === tab.id ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && <OverviewPanel onViewAuditLog={() => goToTab("audit")} onOpenTab={(tab, collegeId) => isTab(tab) && goToTab(tab, collegeId)} />}
      {activeTab === "platform_usage" && (
        <div className="space-y-6">
          <PlatformUsageTimelineGraph defaultPeriod="today" />
          <PlatformUsageAnalytics />
        </div>
      )}
      {activeTab === "activity" && (
        <ActivityPanel
          key={collegeParam ?? "all"}
          initialCollegeId={collegeParam}
          onCollegeChange={(id) =>
            router.replace(id ? `/superadmin?tab=activity&college=${id}` : `/superadmin?tab=activity`, { scroll: false })
          }
        />
      )}
      {activeTab === "gemini_keys" && <GeminiKeysPanel triggerToast={triggerToast} />}
      {activeTab === "voice_verification" && <VoiceVerificationPanel triggerToast={triggerToast} />}
      {activeTab === "assessments" && <CollegeAssessmentsPanel triggerToast={triggerToast} />}
      {activeTab === "campus_drives" && <CampusDriveStudioPanel triggerToast={triggerToast} />}
      {activeTab === "drives" && <SuperAdminDrivesPanel />}
      {activeTab === "hackathons" && <SuperAdminHackathonsPanel triggerToast={triggerToast} />}
      {activeTab === "vault_ai" && (
        <div className="space-y-4">
          <div className="rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle">
            <h2 className="text-base font-extrabold text-primary">Platform-wide Vault AI Results &amp; Reports</h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Every student across all partner colleges who has sat a Vault AI Interview series — final averages across the three sets, attempts taken, and downloadable PDF reports.
            </p>
          </div>
          <VaultAiResultsList scope="platform" triggerToast={triggerToast} />
        </div>
      )}
      {activeTab === "vault_proctoring" && <VaultProctoringPanel triggerToast={triggerToast} />}
      {activeTab === "users" && <AptRunUsersPanel triggerToast={triggerToast} />}
      {activeTab === "students" && <StudentsPanel triggerToast={triggerToast} />}
      {activeTab === "leads" && <LeadsPanel triggerToast={triggerToast} />}
      {activeTab === "support_tickets" && <SupportTicketsPanel triggerToast={triggerToast} />}
      {activeTab === "marketing" && <MarketingPerformancePanel />}
      {activeTab === "marketing_team" && <MarketingTeamPanel triggerToast={triggerToast} />}
      {activeTab === "blog_studio" && <BlogStudioPanel />}
      {activeTab === "colleges" && (
        <PartnerCollegesPanel
          triggerToast={triggerToast}
          canDeleteColleges
          canManageDetails
          onViewActivity={(id) => goToTab("activity", id)}
          onOpenActivityTracker={() => goToTab("activity")}
        />
      )}
      {activeTab === "campus_partners" && <CampusPartnersAdminPanel triggerToast={triggerToast} />}
      {activeTab === "departments" && <DepartmentsPanel triggerToast={triggerToast} />}
      {activeTab === "merchant_navy" && <MerchantNavyPanel triggerToast={triggerToast} />}
      {activeTab === "certificates" && <CertificatesPanel triggerToast={triggerToast} />}
      {activeTab === "festivals" && <FestivalsPanel triggerToast={triggerToast} />}
      {activeTab === "weekly_rewards" && <WeeklyRewardsPanel triggerToast={triggerToast} />}
      {activeTab === "plans" && <PlansPricingPanel triggerToast={triggerToast} />}
      {activeTab === "subscriptions" && <SubscriptionsPanel triggerToast={triggerToast} />}
      {activeTab === "payments" && <PaymentsPanel triggerToast={triggerToast} />}
      {activeTab === "employees" && <EmployeeManagementPanel triggerToast={triggerToast} />}
      {activeTab === "superadmins" && <SuperadminsPanel triggerToast={triggerToast} />}
      {activeTab === "staff" && <MellowStaffPanel meId={me.id} triggerToast={triggerToast} onOpenSuperadmins={() => goToTab("superadmins")} />}
      {activeTab === "accounts" && <AccountsPanel triggerToast={triggerToast} />}
      {activeTab === "infrastructure" && <InfrastructurePanel triggerToast={triggerToast} />}
      {activeTab === "audit" && <AuditLogPanel />}
    </DashboardShell>
  );
}

/**
 * useSearchParams() forces this whole tree to opt out of static
 * prerendering unless wrapped in Suspense — without this, `next build`
 * fails outright on this route (not just a dev warning). Same fix as
 * admin/page.tsx's AdminPage/AdminPageContent split.
 */
export default function SuperAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-xs text-text-muted">
          Loading Super Admin Console...
        </div>
      }
    >
      <SuperAdminPageContent />
    </Suspense>
  );
}
