"use client";

import { useState, useEffect, useRef } from "react";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  ShieldAlert,
  Building2,
  Users2,
  Users,
  Activity,
  Gift,
  ShieldCheck,
  FileCode2,
  CheckCircle2,
  GraduationCap,
  Briefcase,
  LogOut,
  Swords,
  ChevronDown,
  Cpu,
  BarChart3,
  Sliders,
  Crown,
  Terminal,
  Settings,
  BookOpen,
  LineChart,
  Megaphone,
  UserSearch,
  UserCog,
  Mic,
  Newspaper,
  Award,
  Inbox,
  Sparkles,
  Brain,
  FlaskConical,
  Lock,
  Rocket,
  Wallet,
  CreditCard,
  BadgeCheck,
  KeyRound,
  CircuitBoard,
  Layers,
  Star,
  Anchor,
  CalendarDays,
  Camera,
  PartyPopper,
  Headphones,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { departmentShort, loadBranchCatalog, useBranchCatalog } from "@/lib/branches";
import { capabilitiesOf, codesAtAll, useDomainPrepLabel } from "@/lib/departments";
import { buildStudentNav } from "./studentNav";
import { useVaultAiAccess } from "@/lib/useVaultAiAccess";
import { getStoredUser, userCanEdit, userHasPermission } from "@/lib/auth";
import { useAuth } from "@/lib/AuthContext";
import { getRatingTier } from "@/lib/rating";
import { isTopPlan } from "@/lib/pricing";
import { SUBSCRIPTION_CHANGED_EVENT } from "@/lib/projectLab";
import { useMyStats } from "@/lib/useMyStats";
import { useMyPlan } from "@/lib/useMyPlan";
import type { SubscriptionCoverage } from "@/types/subscription";
import { useAdminOverviewCounts } from "@/lib/useAdminOverviewCounts";
import { LogoBadge, Wordmark } from "@/components/brand/Logo";
import { LogoutConfirmModal } from "@/components/dashboard/LogoutConfirmModal";
import { HpCompanyLogo } from "@/components/portal/kit";

/**
 * Rail geometry, in px.
 *
 * Mirrored by the `rail` / `rail-collapsed` spacing tokens in
 * tailwind.config.ts, which DashboardShell consumes as `md:pl-rail` /
 * `md:pl-rail-collapsed` for the content offset and the SSR placeholder.
 * Change these and those together — they had already drifted: the panel
 * animated to 280px while the content was offset by `pl-64` (256px), so the
 * rail sat on top of the first 24px of every dashboard page's content column.
 */
const RAIL_WIDTH = 280;
const RAIL_COLLAPSED_WIDTH = 80;

export type DashboardRole = "superadmin" | "admin_internal" | "admin_tpo" | "admin_marketing" | "user" | "section_coordinator" | "admin_company";

/**
 * Semantic meaning of a nav badge, not a colour.
 *
 * Every badge used to carry its own hand-written Tailwind colour string,
 * which meant a plain record count ("1,450 students") shouted in saturated
 * cyan with exactly the same urgency as a real alert ("Live"). On a nav rail
 * that inverts the hierarchy — the eye is pulled to the least actionable
 * thing on screen. Counts are now neutral chips and only genuine status
 * earns colour, which is also why the tone is declared at the call site
 * rather than a class list: a new item can't invent a seventh badge style.
 */
type BadgeTone = "count" | "new" | "live" | "ok" | "priority";

export interface NavItem {
  label: string;
  href: string;
  icon: any;
  badge?: string;
  badgeTone?: BadgeTone;
  /**
   * The destination is part of a plan the signed-in student isn't on (Project Lab, the Hack
   * Arena and the Vault come with Expert). The item stays in the rail (so they
   * can find it and see what it is) but wears a lock instead of a badge; following it lands
   * on that section's upgrade page.
   */
  locked?: boolean;
  /** A locked item that is not an upgrade (the Vault AI Interview's wait) says so itself: the chip beside the lock ("45d"; a bare lock when absent) and the tooltip. */
  lockChip?: string;
  lockTitle?: string;
  /** Shown on AptRun Staff sections configured as Read-Only so employees know before opening. */
  readOnlyChip?: boolean;
  /** Highlight this item on its sub-pages too (/dashboard/projects/view, …), not only on its exact path. */
  matchPrefix?: boolean;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

interface DashboardSidebarProps {
  currentRole: DashboardRole;
  currentTpoView?: "mellow" | "tpo";
  onSwitchTpoView?: (view: "mellow" | "tpo") => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function DashboardSidebar({
  currentRole,
  currentTpoView: rawTpoView,
  onSwitchTpoView,
  mobileOpen = false,
  onCloseMobile,
  collapsed: controlledCollapsed,
  onToggleCollapse,
}: DashboardSidebarProps) {
  const currentTpoView = rawTpoView ?? (currentRole === "admin_tpo" ? "tpo" : "mellow");
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const collapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;
  const toggleCollapse = onToggleCollapse || (() => setInternalCollapsed(!internalCollapsed));

  // While collapsed, hovering the rail temporarily reveals full labels —
  // a floating "peek" over the content (the content's own left padding
  // stays keyed to `collapsed`, so it never reflows just from a hover).
  // Moving the pointer away snaps it back to icon-only, after a short
  // delay so briefly crossing the edge doesn't flicker it open and shut.
  const [hoverPeek, setHoverPeek] = useState(false);
  const expanded = !collapsed || hoverPeek;
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Bound to focus as well as hover (onFocusCapture/onBlurCapture on the
  // panel). Keyboard users never generate a mouseenter, so a hover-only peek
  // left them tabbing through a column of unlabelled icons with no way to
  // find out what any of them were — the collapsed rail was effectively
  // keyboard-inaccessible.
  const openPeek = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    if (collapsed) setHoverPeek(true);
  };

  const closePeekSoon = () => {
    closeTimeoutRef.current = setTimeout(() => setHoverPeek(false), 200);
  };

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  // The rail's width spring is a transform-adjacent layout animation, which
  // is exactly the class of motion the global prefers-reduced-motion rule in
  // globals.css cannot reach — that rule caps CSS transitions, and this one
  // is driven by framer-motion in JS.
  const prefersReducedMotion = useReducedMotion();

  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  // The actually signed-in account (from the verified session), not a
  // switchable persona. Declared this early (rather than down by the
  // identity-card/footer code that reads it) so getNavSections() below can
  // also see it — a superadmin visiting a page shaped for another role
  // (e.g. /admin's Mellow Ops console, where `currentRole` is deliberately
  // "admin_internal" so the page's content matches) must still get their
  // OWN full nav, not the narrower admin_internal-only section list, or
  // they'd lose the sidebar's way back to their other superadmin sections
  // while browsing.
  const storedUser = getStoredUser();

  const catalog = useBranchCatalog();
  const domainPrepLabel = useDomainPrepLabel();
  // A programme with no coding has no rating or solved-score to show under its name — its department takes that line instead.
  const studentCodes = codesAtAll(storedUser);
  const { stats: myStats } = useMyStats(currentRole === "user" && studentCodes);

  // Plan shown in the footer, ChatGPT-style ("<plan> · Upgrade" under the
  // name instead of the email). A student sees their own personal plan with
  // a self-serve Upgrade link; a TPO sees their college's plan, read-only
  // (coverage.source === "institution" hides the Upgrade link below — same
  // "only Mellow staff can change it" rule as Settings' Billing tab). No
  // other role has a plan concept at all, so this never fetches for them.
  const { plan: myPlanRes } = useMyPlan(currentRole === "user" || currentRole === "admin_tpo");
  const coverage: SubscriptionCoverage | null = myPlanRes?.coverage ?? null;
  const planEnded =
    coverage?.source === "individual" && !!coverage.plan && coverage.plan.code !== "coder" && coverage.days_remaining !== null && coverage.days_remaining <= 0;
  const projectLabEnabled: boolean | null = myPlanRes?.project_lab ? myPlanRes.project_lab.enabled : null;
  const vaultEnabled: boolean | null = myPlanRes?.entitlements ? myPlanRes.entitlements.vault_access : null;
  const { access: vaultAi } = useVaultAiAccess(currentRole === "user" && capabilitiesOf(storedUser).ai_interviews);
  const coreAvailable = !!myPlanRes?.entitlements?.core_prep?.available;
  const [assessmentsCount, setAssessmentsCount] = useState<number>(() => {
    if (typeof window === "undefined" || currentRole !== "user") return 0;
    try {
      const uid = storedUser?.id ?? "anon";
      const cached = window.localStorage.getItem(`aptrun:student-assessments-count:${uid}`);
      const n = cached ? Number(cached) : 0;
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch {
      return 0;
    }
  });
  useEffect(() => {
    if (currentRole !== "user") return;
    let cancelled = false;
    const uid = storedUser?.id ?? "anon";
    const cacheKey = `aptrun:student-assessments-count:${uid}`;

    const applyCount = (next: number) => {
      const safe = Number.isFinite(next) && next > 0 ? next : 0;
      setAssessmentsCount(safe);
      try {
        window.localStorage.setItem(cacheKey, String(safe));
      } catch {
        /* ignore storage quota */
      }
    };

    const onExternalCount = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === "number" && !cancelled) applyCount(detail);
    };
    window.addEventListener("aptrun:assessments-count", onExternalCount);

    api
      .get<{ count?: number; assessments?: unknown[] }>("/assessments?summary=1")
      .then((res) => {
        if (cancelled) return;
        const count =
          typeof res?.count === "number"
            ? res.count
            : Array.isArray(res?.assessments)
              ? res.assessments.length
              : 0;
        applyCount(count);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      window.removeEventListener("aptrun:assessments-count", onExternalCount);
    };
  }, [currentRole, storedUser?.id]);
  const [tpoCoreLive, setTpoCoreLive] = useState(false);
  const [tpoLaunchpadActive, setTpoLaunchpadActive] = useState(false);
  const tpoDepartments = (storedUser?.college?.departments ?? null) as string[] | null;
  const tpoRunsOnlyEngineering = !tpoDepartments || (tpoDepartments.length === 1 && tpoDepartments[0] === "engineering");
  useEffect(() => {
    if (currentRole !== "admin_tpo") return;
    let cancelled = false;
    loadBranchCatalog()
      .then(
        (c) =>
          !cancelled &&
          setTpoCoreLive(
            c.disciplines.some(
              (d) => !!d.is_live && d.code !== "cse" && d.code !== "other" && (!tpoDepartments || tpoDepartments.includes(d.department ?? "engineering"))
            )
          )
      )
      .catch(() => undefined);

    const onLaunchpadActive = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      if (typeof detail === "boolean" && !cancelled) setTpoLaunchpadActive(detail);
    };
    window.addEventListener("aptrun:tpo-launchpad-active", onLaunchpadActive);

    api
      .get<{ programs?: unknown[] }>("/tpo/launchpad-programs?active_only=1")
      .then((res) => {
        if (!cancelled) setTpoLaunchpadActive(Array.isArray(res?.programs) && res.programs.length > 0);
      })
      .catch(() => {
        if (!cancelled) setTpoLaunchpadActive(false);
      });

    return () => {
      cancelled = true;
      window.removeEventListener("aptrun:tpo-launchpad-active", onLaunchpadActive);
    };
  }, [currentRole]);

  // Real segment counts for Mellow Ops nav badges (Partner Colleges/Problem
  // Bank) — same source of truth as the tabs they link to, via
  // AdminController::overview(). Never fetched for any other role. Called
  // here (not lower in the component) so getNavSections(), which reads
  // `adminOverview`, is invoked after this hook has actually run.
  const { overview: adminOverview } = useAdminOverviewCounts(
    currentRole === "admin_internal" || currentRole === "superadmin"
  );

  // Query-string changes made via next/navigation (Link clicks,
  // router.push/replace — how every ?tab=/?status= sidebar item navigates)
  // never fire "popstate", so a window.location-based listener for this
  // goes stale the instant a soft client-side navigation happens; that
  // used to leave every query-based item highlighted "active" at once.
  // useSearchParams() re-renders correctly on those navigations instead.
  const searchParams = useSearchParams();
  const currentSearch = searchParams?.toString() ?? "";

  // Hash changes are still native browser events (real anchor clicks),
  // so this tracking is correct as-is for the remaining #-based items.
  const [currentHash, setCurrentHash] = useState("");

  useEffect(() => {
    const updateHash = () => {
      if (typeof window !== "undefined") setCurrentHash(window.location.hash || "");
    };
    updateHash();
    window.addEventListener("hashchange", updateHash);
    window.addEventListener("popstate", updateHash);
    return () => {
      window.removeEventListener("hashchange", updateHash);
      window.removeEventListener("popstate", updateHash);
    };
  }, []);

  const [confirmingLogout, setConfirmingLogout] = useState(false);

  const handleSignOut = () => {
    setConfirmingLogout(false);
    api.post("/logout").catch(() => {});
    logout();
    router.push("/login");
  };

  // Determine if a specific navigation item is active
  const isItemActive = (href: string, matchPrefix = false) => {
    const [pathAndQuery, itemHashPart] = href.split("#");
    const [itemPath, itemQueryPart] = pathAndQuery.split("?");
    const itemHash = itemHashPart ? `#${itemHashPart}` : "";
    const itemQuery = itemQueryPart ? `?${itemQueryPart}` : "";

    // 1. Pathname check — an item that owns a whole section (matchPrefix) is also
    // "you are here" on that section's sub-pages, not only on its landing page.
    if (matchPrefix) {
      if (pathname !== itemPath && !pathname.startsWith(`${itemPath}/`)) return false;
      return true;
    }
    if (pathname !== itemPath) return false;

    // 2. Query parameter check (e.g. view=mellow&tab=colleges vs superadmin?tab=overview)
    if (itemQuery) {
      const itemParams = new URLSearchParams(itemQueryPart);
      const activeParams = new URLSearchParams(currentSearch);
      for (const [k, v] of Array.from(itemParams.entries())) {
        const actual = activeParams.get(k);
        if (k === "tab" && v === "overview" && pathname === "/admin" && actual === null && activeParams.get("view") === "mellow") {
          continue;
        }
        if (actual !== v) return false;
      }
    }

    // 3. Anchor hash check
    if (itemHash) {
      return currentHash === itemHash;
    }

    // 4. Default root of current page is active only when no hash is present
    return !currentHash || currentHash === "#";
  };

  // Define navigation links dynamically based on role
  const getNavSections = (): NavSection[] => {
    // Shared by admin_internal and superadmin below — a superadmin is a
    // trust tier above admin_internal (see User::canManageColleges()) and
    // the backend already lets superadmin call every one of these routes
    // (role:admin_internal,superadmin — see routes/api.php), so the nav
    // must offer the same links, not just the API. Defined once so the two
    // branches can never drift out of sync with each other.
    const mellowOpsSections: NavSection[] = [
      {
        title: "AptRun Staff",
        items: [
          { label: "Overview", href: "/admin?view=mellow&tab=overview", icon: LayoutDashboard },
          {
            label: "Partner Colleges & TPOs",
            href: "/admin?view=mellow&tab=colleges",
            icon: Building2,
            badge: adminOverview ? `${adminOverview.segments.colleges}` : undefined,
            badgeTone: "count",
          },
          {
            label: "Platform Users",
            href: "/admin?view=mellow&tab=users",
            icon: Users2,
            badge: adminOverview ? `${adminOverview.segments.platform_users}` : undefined,
            badgeTone: "count",
          },
          {
            label: "Problem Bank",
            href: "/admin?view=mellow&tab=problems",
            icon: FileCode2,
            badge: adminOverview ? `${adminOverview.segments.problems}` : undefined,
            badgeTone: "count",
          },
          {
            label: "Placement Drives",
            href: "/admin/placements",
            icon: Briefcase,
            badge: adminOverview ? `${adminOverview.segments.placement_drives}` : undefined,
            badgeTone: "count",
          },
          {
            label: "Contests",
            href: "/admin/contests",
            icon: Swords,
            badge: adminOverview ? `${adminOverview.segments.contests}` : undefined,
            badgeTone: "count",
          },
          {
            label: "AI Interviews",
            href: "/admin/interviews",
            icon: Mic,
            badge: adminOverview ? `${adminOverview.segments.interviews}` : undefined,
            badgeTone: "count",
          },
          {
            label: "Soft Skills",
            href: "/admin/soft-skills",
            icon: Brain,
            badge: "New",
            badgeTone: "new",
          },
          {
            label: "Domain Prep",
            href: "/admin/core-prep",
            icon: CircuitBoard,
            badge: "New",
            badgeTone: "new",
          },
          {
            label: "Project Lab",
            href: "/admin/projects",
            icon: FlaskConical,
            matchPrefix: true,
            badge: "New",
            badgeTone: "new",
          },
          {
            label: "Hackathons",
            href: "/admin/hackathons",
            icon: Rocket,
            matchPrefix: true,
            badge: "New",
            badgeTone: "new",
          },
          {
            label: "Articles",
            href: "/admin/articles",
            icon: Newspaper,
            badge: adminOverview ? `${adminOverview.segments.articles}` : undefined,
            badgeTone: "count",
          },
          {
            label: "Blog Studio",
            href: "/admin/blog",
            icon: BookOpen,
            matchPrefix: true,
            badge: "SEO",
            badgeTone: "new",
          },
          {
            label: "Vault",
            href: "/admin/vault",
            icon: Award,
            badge: "New",
            badgeTone: "new",
          },
        ],
      },
      {
        title: "Customer Success",
        items: [
          {
            label: "My Customers",
            href: "/admin/customers",
            icon: UserSearch,
            badge: "Converted",
            badgeTone: "ok",
          },
        ],
      },
    ];

    // storedUser?.role, not currentRole: a superadmin browsing a page
    // shaped for another role (e.g. /admin's Mellow Ops console, where
    // currentRole is deliberately "admin_internal" so that page's own
    // content/tabs render correctly) must still get their full nav here —
    // otherwise the sidebar "shrinks" to just the admin_internal-only
    // section list and they lose their way back to Students/Leads/Audit/etc
    // without typing a URL. Checked before the admin_internal branch below
    // for the same reason the identity-card override above is.
    if (currentRole === "superadmin" || storedUser?.role === "superadmin") {
      // One item per real tab on the (client-side tab-shell) superadmin
      // page — matches ?tab= exactly as superadmin/page.tsx reads it,
      // same query-param convention the admin_marketing section below
      // already uses for /marketing?status=. Judge Infrastructure and
      // Feature Flags are one merged "Infrastructure & Flags" tab now, and
      // "Users & Roles" is three real tabs (Students/Leads/Mellow Staff),
      // not one — every link here must land somewhere real.
      //
      // Below that, superadmin also gets the Mellow Ops toolset — but with
      // "Overview" and "Partner Colleges & TPOs" dropped: those are near-
      // duplicates of "Overview & KPI" and "Partner Universities" above
      // (different components — admin/mellow/{OpsOverviewPanel,
      // PartnerCollegesPanel} vs admin/superadmin/{OverviewPanel,
      // CollegesPanel} — but the same ground from a nav's perspective).
      // Below that, superadmin gets the platform operations & content toolset
      // (Problem Bank, Placement Drives, Contests, AI Interviews, Soft Skills,
      // Domain Prep, Project Lab, Articles, Vault) labeled clearly as "Platform Operations".
      // Duplicates already present in Executive or Governance ("Overview",
      // "Partner Colleges & TPOs", "Platform Users", "Hackathons") are removed.
      const platformOpsForSuperadmin = mellowOpsSections.map((section) =>
        section.title === "AptRun Staff"
          ? {
              ...section,
              title: "Platform Operations",
              items: section.items.filter(
                (item) =>
                  item.label !== "Overview" &&
                  item.label !== "Partner Colleges & TPOs" &&
                  item.label !== "Platform Users" &&
                  item.label !== "Hackathons" &&
                  item.label !== "Blog Studio"
              ),
            }
          : section
      );

      return [
        {
          title: "Executive",
          items: [
            { label: "Overview & KPI", href: "/superadmin?tab=overview", icon: LayoutDashboard },
            { label: "Platform Usage", href: "/superadmin?tab=platform_usage", icon: BarChart3, badge: "Live", badgeTone: "live" },
            { label: "Live Activity", href: "/superadmin?tab=activity", icon: Activity, badge: "Live", badgeTone: "live" },
            { label: "Campus Drive Studio", href: "/superadmin?tab=campus_drives", icon: Award, badge: "Drives", badgeTone: "new" },
            { label: "College Assessments", href: "/superadmin?tab=assessments", icon: CheckCircle2, badge: "New", badgeTone: "new" },
            { label: "Hackathons", href: "/superadmin?tab=hackathons", icon: Rocket, badge: "Live", badgeTone: "live" },
            { label: "Partner Universities", href: "/superadmin?tab=colleges", icon: Building2 },
            { label: "Public Campus Partners", href: "/superadmin?tab=campus_partners", icon: Sparkles },
            { label: "Contest Rewards", href: "/superadmin?tab=weekly_rewards", icon: Gift },
            { label: "Departments", href: "/superadmin?tab=departments", icon: Layers },
            { label: "Merchant Navy", href: "/superadmin?tab=merchant_navy", icon: Anchor },
            { label: "Festivals", href: "/superadmin?tab=festivals", icon: PartyPopper, badge: "Seasonal", badgeTone: "new" },
            { label: "Plans & Pricing", href: "/superadmin?tab=plans", icon: Wallet },
            { label: "Payments", href: "/superadmin?tab=payments", icon: CreditCard },
            { label: "Subscriptions", href: "/superadmin?tab=subscriptions", icon: BadgeCheck },
          ],
        },
        {
          title: "Governance",
          items: [
            { label: "AptRun Users", href: "/superadmin?tab=users", icon: Users },
            { label: "Students", href: "/superadmin?tab=students", icon: GraduationCap },
            { label: "Vault AI Results", href: "/superadmin?tab=vault_ai", icon: ShieldCheck },
            { label: "Vault Proctoring", href: "/superadmin?tab=vault_proctoring", icon: Camera, badge: "Dual Cam", badgeTone: "live" },
            { label: "Leads", href: "/superadmin?tab=leads", icon: UserSearch },
            { label: "Support Queries", href: "/superadmin?tab=support_tickets", icon: Headphones, badge: "AptBot", badgeTone: "live" },
            { label: "Marketing Performance", href: "/superadmin?tab=marketing", icon: Megaphone },
            { label: "AptRun Marketing", href: "/superadmin?tab=marketing_team", icon: UserCog },
            { label: "Blog Studio", href: "/superadmin?tab=blog_studio", icon: BookOpen, badge: "SEO", badgeTone: "new" },
            { label: "Employee Management", href: "/superadmin?tab=employees", icon: ShieldCheck, badge: "IP Lock", badgeTone: "live" },
            { label: "Superadmins & Security", href: "/superadmin?tab=superadmins", icon: ShieldCheck },
            { label: "AptRun Staff", href: "/superadmin?tab=staff", icon: Users2 },
            { label: "Accounts & Logins", href: "/superadmin?tab=accounts", icon: KeyRound },
            {
              label: "Audit & Security",
              href: "/superadmin?tab=audit",
              icon: ShieldAlert,
              badge: "Live",
              badgeTone: "live",
            },
            {
              label: "Infrastructure & Flags",
              href: "/superadmin?tab=infrastructure",
              icon: Cpu,
              badge: "99.99%",
              badgeTone: "ok",
            },
            {
              label: "Gemini AI Keys",
              href: "/superadmin?tab=gemini_keys",
              icon: Sparkles,
              badge: "6 Keys",
              badgeTone: "ok",
            },
            {
              label: "Voice Verification",
              href: "/superadmin?tab=voice_verification",
              icon: Mic,
            },
          ],
        },
        ...platformOpsForSuperadmin,
      ];
    }

    if (
      currentRole === "admin_internal" ||
      (currentRole === "admin_tpo" && currentTpoView === "mellow" && storedUser?.role !== "admin_tpo")
    ) {
      const PERM_BY_HREF: Record<string, string | string[] | null> = {
        "/admin?view=mellow&tab=overview": null,
        "/admin?view=mellow&tab=colleges": "colleges",
        "/admin?view=mellow&tab=users": "platform_users",
        "/admin?view=mellow&tab=problems": "problem_bank",
        "/admin/placements": "placements",
        "/admin/contests": "contests",
        "/admin/interviews": "interviews",
        "/admin/soft-skills": "soft_skills",
        "/admin/core-prep": "core_prep",
        "/admin/projects": "project_lab",
        "/admin/hackathons": "hackathons",
        "/admin/articles": "articles",
        "/admin/blog": ["blog", "blog_publish"],
        "/admin/vault": "vault",
        "/admin/customers": "customers",
      };

      const filteredOpsSections = mellowOpsSections
        .map((section) => ({
          ...section,
          items: section.items.filter((item) => {
            const reqPerm = PERM_BY_HREF[item.href];
            if (reqPerm === undefined || reqPerm === null) return true;
            return Array.isArray(reqPerm)
              ? reqPerm.some((p) => userHasPermission(storedUser ?? null, p))
              : userHasPermission(storedUser ?? null, reqPerm);
          }),
        }))
        .filter((section) => section.items.length > 0);

      const insightItems: NavItem[] = [];
      if (userHasPermission(storedUser ?? null, "sa_analytics")) {
        insightItems.push({ label: "Data & Usage Graphs", href: "/admin?view=mellow&tab=platform_usage", icon: BarChart3 });
      }
      if (userHasPermission(storedUser ?? null, "sa_activity")) {
        insightItems.push({ label: "Live Activity", href: "/admin?view=mellow&tab=activity", icon: Activity, badge: "Live", badgeTone: "live" });
      }
      if (userHasPermission(storedUser ?? null, "sa_tpo_activity") || userHasPermission(storedUser ?? null, "colleges")) {
        insightItems.push({
          label: userHasPermission(storedUser ?? null, "sa_tpo_activity") ? "TPO Live Activity" : "College Live Activity",
          href: "/admin?view=mellow&tab=tpo_activity",
          icon: Building2,
          badge: "Live",
          badgeTone: "live",
        });
      }
      if (userHasPermission(storedUser ?? null, "sa_college_students_activity") || userHasPermission(storedUser ?? null, "colleges")) {
        insightItems.push({
          label: "College Students Live",
          href: "/admin?view=mellow&tab=college_students_activity",
          icon: GraduationCap,
          badge: "Live",
          badgeTone: "live",
        });
      }
      if (
        userHasPermission(storedUser ?? null, "sa_analytics") ||
        userHasPermission(storedUser ?? null, "sa_users_directory") ||
        userHasPermission(storedUser ?? null, "platform_users")
      ) {
        insightItems.push({ label: "Vault AI Results", href: "/admin?view=mellow&tab=vault_ai", icon: ShieldCheck });
      }
      if (userHasPermission(storedUser ?? null, "sa_users_directory")) {
        insightItems.push({ label: "Student Directory", href: "/admin?view=mellow&tab=students_dir", icon: GraduationCap });
      }
      if (userHasPermission(storedUser ?? null, "sa_marketing_view")) {
        insightItems.push({ label: "Marketing Analytics", href: "/admin?view=mellow&tab=marketing_view", icon: Megaphone });
      }
      if (userHasPermission(storedUser ?? null, "sa_billing_view")) {
        insightItems.push({ label: "Billing & Plans", href: "/admin?view=mellow&tab=billing_view", icon: Wallet });
      }
      if (userHasPermission(storedUser ?? null, "sa_academics_view")) {
        insightItems.push({ label: "Assessments & Rewards", href: "/admin?view=mellow&tab=academics_view", icon: Gift });
      }
      if (userHasPermission(storedUser ?? null, "sa_campus_drives")) {
        insightItems.push({ label: "Campus Drive Studio", href: "/admin?view=mellow&tab=campus_drives", icon: Award });
      }
      if (userHasPermission(storedUser ?? null, "sa_support_tickets")) {
        insightItems.push({ label: "Support Queries", href: "/admin?view=mellow&tab=support_tickets", icon: Headphones, badge: "AptBot", badgeTone: "live" });
      }
      if (userHasPermission(storedUser ?? null, "sa_audit_infra")) {
        insightItems.push({ label: "Audit & Infra Health", href: "/admin?view=mellow&tab=audit_infra", icon: Cpu });
      }

      if (insightItems.length > 0) {
        filteredOpsSections.push({
          title: "Insights (Read-Only)",
          items: insightItems,
        });
      }

      return filteredOpsSections;
    }

    if (currentRole === "admin_tpo" || currentTpoView === "tpo") {
      return [
        {
          title: "Placement Hub",
          items: [
            { label: "TPO Command Center", href: "/admin", icon: LayoutDashboard },
            ...(tpoLaunchpadActive ? [{ label: "Launchpad 2026", href: "/admin/launchpad", icon: Rocket }] : []),
            {
              label: "Campus Drives",
              href: "/admin/drives",
              icon: Briefcase,
            },
            {
              label: "Placement Calendar",
              href: "/admin/calendar",
              icon: CalendarDays,
            },
            {
              label: "Student Cohort",
              href: "/admin/students",
              icon: GraduationCap,
            },
            {
              label: "Section Coordinators",
              href: "/admin/coordinators",
              icon: UserCog,
            },
            {
              label: "Mock Contests",
              href: "/admin/mock-contests",
              icon: Swords,
            },
            {
              label: "Mock AI Interview",
              href: "/admin/mock-interviews",
              icon: Mic,
            },
            {
              label: "Soft Skills",
              href: "/admin/mock-soft-skills",
              icon: Brain,
              badge: "New",
              badgeTone: "new",
            },
            ...(tpoCoreLive ? [{ label: tpoRunsOnlyEngineering ? "Core Tests" : "Domain Tests", href: "/admin/mock-core-tests", icon: CircuitBoard }] : []),
          ],
        },
        {
          title: "Intelligence",
          items: [
            { label: "Readiness Analytics", href: "/admin/analytics", icon: BarChart3 },
            { label: "Placement Reports", href: "/admin/reports", icon: CheckCircle2 },
            { label: "Report Archive", href: "/admin/reports/archive", icon: Archive },
            { label: "Vault AI Results", href: "/admin/vault-ai", icon: ShieldCheck },
            { label: "Proctoring", href: "/admin/proctoring", icon: ShieldAlert },
          ],
        },
      ];
    }

    if (currentRole === "admin_company") {
      // A company hiring tenant's own dashboard — reuses the exact same
      // shell/pattern as the TPO's "Placement Hub" above, minus anything
      // section-shaped (no Section Coordinators-equivalent item exists here
      // at all — a company has no sections to coordinate).
      return [
        {
          title: "Hiring Hub",
          items: [
            { label: "Hiring Command Center", href: "/admin", icon: LayoutDashboard },
            { label: "Partner Colleges", href: "/admin/company/colleges", icon: GraduationCap },
            { label: "Job Openings", href: "/admin/company/drives", icon: Briefcase },
            { label: "Candidates", href: "/admin/company/candidates", icon: Users2 },
            { label: "Assessments", href: "/admin/company/assessments", icon: Swords },
            { label: "AI Interviews", href: "/admin/company/interviews", icon: Mic },
            {
              label: "Soft Skills",
              href: "/admin/company/soft-skills",
              icon: Brain,
              badge: "New",
              badgeTone: "new",
            },
            {
              label: "Hackathons",
              href: "/admin/company/hackathons",
              icon: Rocket,
              matchPrefix: true,
              badge: "New",
              badgeTone: "new",
            },
            {
              label: "Vault",
              href: "/admin/company/vault",
              icon: Award,
              badge: "New",
              badgeTone: "new",
            },
          ],
        },
        {
          title: "Intelligence",
          items: [
            { label: "Hiring Reports", href: "/admin/company/reports", icon: CheckCircle2 },
            { label: "Proctoring", href: "/admin/company/proctoring", icon: ShieldAlert },
          ],
        },
      ];
    }

    if (currentRole === "section_coordinator") {
      return [
        {
          title: "My Section",
          items: [
            { label: "Section Roster", href: "/coordinator", icon: Users2 },
            { label: "Section Reports", href: "/coordinator/reports", icon: CheckCircle2 },
            { label: "Proctoring", href: "/coordinator/proctoring", icon: ShieldAlert },
          ],
        },
      ];
    }

    if (currentRole === "admin_marketing") {
      const canLeads = userHasPermission(storedUser ?? null, "leads");
      const canOutreach = userHasPermission(storedUser ?? null, "lead_outreach");
      const canBlog =
        userHasPermission(storedUser ?? null, "blog") || userHasPermission(storedUser ?? null, "blog_publish");
      const growthItems: NavItem[] = [];

      if (canOutreach) {
        growthItems.push({
          label: "Campaign Studio",
          href: "/marketing/campaigns",
          icon: Megaphone,
          matchPrefix: true,
          badge: "New",
          badgeTone: "new",
        });
        growthItems.push({
          label: "Audiences & Lists",
          href: "/marketing/audiences",
          icon: Users,
        });
      }

      if (canBlog) {
        growthItems.push({
          label: "Blog Studio",
          href: "/marketing/blog",
          icon: BookOpen,
          matchPrefix: true,
          badge: "SEO",
          badgeTone: "new",
        });
      }

      if (canLeads) {
        growthItems.push({
          label: "Growth Analytics",
          href: "/marketing/analytics",
          icon: LineChart,
        });
      }

      return [
        {
          title: "Lead Management",
          items: [
            { label: "All Leads", href: "/marketing", icon: LayoutDashboard },
            { label: "New Leads", href: "/marketing?status=new", icon: UserSearch },
            { label: "Converted", href: "/marketing?status=converted", icon: CheckCircle2 },
            { label: "Inquiries", href: "/marketing/inquiries", icon: Inbox },
          ],
        },
        ...(growthItems.length > 0
          ? [
              {
                title: "Email & Growth",
                items: growthItems,
              },
            ]
          : []),
      ];
    }

    // Default: User / Student
    return buildStudentNav({
      projectLabEnabled,
      vaultEnabled,
      coreAvailable,
      trackFocus: getStoredUser()?.track_focus ?? null,
      capabilities: getStoredUser()?.capabilities ?? null,
      domainPrepLabel,
      vaultAi,
      assessmentsCount,
    });
  };

  // Every role gets the same account section — profile settings live at one
  // shared route rather than being duplicated per dashboard.
  // A student's plans and prices used to be reachable only through the small "Upgrade" link under their name,
  // so many never found them. Now a real nav item, and its badge says where they stand: the plan they hold, or
  // the invitation to upgrade (or the warning that it has ended).
  const billingItem: NavItem | null =
    currentRole === "user"
      ? {
          label: "Plans & Billing",
          href: "/dashboard/billing",
          icon: CreditCard,
          ...(coverage === null
            ? {}
            : planEnded
            ? { badge: "Renew", badgeTone: "live" as const }
            : coverage.source === "institution"
            ? { badge: "Campus", badgeTone: "count" as const }
            : isTopPlan(coverage.plan?.code)
            ? { badge: coverage.plan?.name ?? "Plan", badgeTone: "ok" as const }
            : { badge: "Upgrade", badgeTone: "new" as const }),
        }
      : null;

  const navSections: NavSection[] = [
    ...getNavSections(),
    {
      title: "Account",
      items: [...(billingItem ? [billingItem] : []), { label: "Profile Settings", href: "/settings", icon: Settings }],
    },
  ];

  const roleMeta = {
    superadmin: {
      label: "Super Admin",
      badge: "Master Access",
      icon: Crown,
      iconColor: "text-amber-500",
      iconBg: "bg-amber-500/15 border-amber-500/30",
      activeBadge: "bg-amber-500/10 text-amber-500 border-amber-500/20",
      name: "Aryan Varma",
      email: "aryan@mellow.ai",
      subtext: "Master Console",
    },
    admin_internal: {
      label: "AptRun Staff",
      badge: storedUser?.is_read_only_staff ? "Read-Only" : "Platform Ops",
      icon: Sliders,
      iconColor: "text-indigo-400",
      iconBg: "bg-indigo-500/15 border-indigo-500/30",
      activeBadge: storedUser?.is_read_only_staff
        ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
        : "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
      name: "Priya Sundaram",
      email: "priya@mellow.ai",
      subtext: storedUser?.is_read_only_staff ? "Read-Only Portal" : "Operations Console",
    },
    admin_tpo: {
      label: "College TPO",
      badge: "Apex Inst.",
      icon: GraduationCap,
      iconColor: "text-cyan-400",
      iconBg: "bg-cyan-500/15 border-cyan-500/30",
      activeBadge: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
      name: "Dr. Rajeshwar Sharma",
      email: "tpo@apex.edu.in",
      subtext: "Placement Hub",
    },
    admin_marketing: {
      label: "AptRun Marketing",
      badge: "Lead Growth",
      icon: Megaphone,
      iconColor: "text-rose-400",
      iconBg: "bg-rose-500/15 border-rose-500/30",
      activeBadge: "bg-rose-500/10 text-rose-400 border-rose-500/20",
      name: "Marketing Team",
      email: "marketing@mellow.ai",
      subtext: "AptRun Marketing",
    },
    user: {
      label: "Student Coder",
      badge: "Candidate Master",
      icon: Terminal,
      iconColor: "text-emerald-400",
      iconBg: "bg-emerald-500/15 border-emerald-500/30",
      activeBadge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      name: "Alex Chen",
      email: "alex_coder",
      subtext: "Student Arena",
    },
    section_coordinator: {
      label: "Section Coordinator",
      badge: "Section Lead",
      icon: UserCog,
      iconColor: "text-sky-400",
      iconBg: "bg-sky-500/15 border-sky-500/30",
      activeBadge: "bg-sky-500/10 text-sky-400 border-sky-500/20",
      name: "Section Coordinator",
      email: "coordinator@apex.edu.in",
      subtext: "Section Roster",
    },
    admin_company: {
      label: "Hiring Partner",
      badge: "Hiring Tenant",
      icon: Briefcase,
      iconColor: "text-teal-400",
      iconBg: "bg-teal-500/15 border-teal-500/30",
      activeBadge: "bg-teal-500/10 text-teal-400 border-teal-500/20",
      name: "Hiring Team",
      email: "hiring@company.example",
      subtext: "Hiring Hub",
    },
  };

  // (storedUser is declared near the top of the component — see that
  // comment for why.) A superadmin visiting a page shaped for another role
  // must still see their OWN identity here, not a "Mellow Staff" badge —
  // checked before the admin_internal/TPO-view branches below (which exist
  // for the same "content role ≠ identity role" reason, just for TPO
  // pages), so it wins regardless of what `currentRole` says.
  const currentRoleInfo =
    storedUser?.role === "superadmin"
      ? roleMeta.superadmin
      : currentRole === "admin_internal" || (currentRole === "admin_tpo" && currentTpoView === "mellow" && storedUser?.role !== "admin_tpo")
      ? roleMeta.admin_internal
      : currentRole === "admin_tpo"
      ? roleMeta.admin_tpo
      : roleMeta[currentRole];

  const RoleIcon = currentRoleInfo.icon;
  const displayName = storedUser?.name ?? currentRoleInfo.name;
  const displayEmail = storedUser?.email ?? currentRoleInfo.email;
  const isRatedStudent = (myStats?.rating.rated_contests_count ?? 0) > 0;
  const studentTier = isRatedStudent ? getRatingTier(myStats!.rating.current_rating) : null;

  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Badge presentation, keyed to the semantic tone declared at each call
  // site. Tuned for the graphite rail specifically rather than reusing the
  // app-wide status-*/accent-* tokens: those flip with the page theme, and
  // several of them (accent-primary is #4F46E5 under html.light) land well
  // under 4.5:1 on the rail's fixed #0E1117 background.
  //
  // The `onActive` variant exists because a neutral white/7% chip sitting on
  // the active row's indigo wash all but disappears — a badge has to survive
  // being on the selected item, which is exactly where it's most likely to
  // be looked at.
  const badgeToneClass: Record<BadgeTone, { idle: string; onActive: string }> = {
    // A count is reference information, not an alert. Neutral chip, and
    // tabular figures so a column of them doesn't visibly jitter in width.
    count: {
      idle: "bg-sidebar-chip text-sidebar-chip-text tabular-nums",
      onActive: "bg-white/[0.14] text-white tabular-nums",
    },
    new: {
      idle: "bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/25",
      onActive: "bg-emerald-400/20 text-emerald-200 ring-1 ring-inset ring-emerald-300/40",
    },
    ok: {
      idle: "bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/25",
      onActive: "bg-emerald-400/20 text-emerald-200 ring-1 ring-inset ring-emerald-300/40",
    },
    live: {
      idle: "bg-amber-400/10 text-amber-300 ring-1 ring-inset ring-amber-400/25",
      onActive: "bg-amber-400/20 text-amber-200 ring-1 ring-inset ring-amber-300/40",
    },
    // Something worth doing first (the Vault AI Interview once it is open to the student): gold, with a star, so it outranks a green "New".
    priority: {
      idle: "bg-gradient-to-r from-amber-300/25 to-orange-400/20 text-amber-200 ring-1 ring-inset ring-amber-300/40 shadow-[0_0_12px_rgba(251,191,36,0.18)]",
      onActive: "bg-gradient-to-r from-amber-300/40 to-orange-400/30 text-amber-100 ring-1 ring-inset ring-amber-200/60",
    },
  };

  // The secondary line under the account name in the footer.
  //
  // The rail used to print the signed-in user TWICE — a bordered identity
  // card directly beneath the brand header AND a profile row in the footer,
  // both leading with the same name. That was ~120px of a finite-height rail
  // spent saying one thing twice, and it's the single biggest reason the old
  // sidebar didn't read as a shipped product. The card is gone; nothing it
  // showed is lost, because both things it carried (the role label, and a
  // student's rating tier) resolve here.
  const accountMeta =
    currentRole === "user" && !studentCodes ? (
      <>
        <span className="font-bold text-sidebar-dim">{departmentShort(catalog, storedUser?.department) ?? "Student"}</span>
        {storedUser?.college?.short_code && <span className="text-sidebar-faint">{storedUser.college.short_code}</span>}
      </>
    ) : currentRole === "user" && myStats ? (
      studentTier ? (
        <>
          <span className={cn("font-extrabold", studentTier.text)}>{studentTier.label}</span>
          <span className="font-mono text-sidebar-dim">{myStats.rating.current_rating}</span>
          <span className="text-sidebar-faint">Div {studentTier.division}</span>
        </>
      ) : (
        <>
          <span className="font-mono text-sidebar-dim">{myStats.rating.solved_score} pts</span>
          <span className="text-sidebar-faint">Unrated</span>
        </>
      )
    ) : (
      <span className="text-sidebar-dim">{currentRoleInfo.label}</span>
    );

  const showsPlan = currentRole === "user" || currentRole === "admin_tpo";

  /**
   * One rail, rendered at a caller-chosen width.
   *
   * `isExpanded` is a parameter rather than the closed-over `expanded`
   * because the mobile drawer has no collapsed mode — it is always a full
   * 300px panel. Reading the desktop state in there meant that collapsing
   * the rail on a laptop and then narrowing the window (or opening the
   * drawer on a phone in the same session) produced a 300px-wide drawer
   * showing nothing but a column of unlabelled icons.
   */
  const renderRail = (isExpanded: boolean) => (
    <div className="relative flex h-full flex-col overflow-hidden bg-sidebar select-none">
      {/* A single soft accent wash bled down from the top edge. Keeps a tall
          flat panel from reading as a dead rectangle without resorting to
          per-element gradients or glows on the nav rows themselves. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(120%_100%_at_50%_0%,rgba(99,102,241,0.13),transparent_72%)]"
      />

      {/* ── Brand ──────────────────────────────────────────────────────── */}
      <div
        className={cn(
          "relative z-10 flex h-16 flex-shrink-0 items-center border-b border-sidebar-border bg-sidebar-raised",
          isExpanded ? "justify-between gap-3 px-4" : "justify-center px-0"
        )}
      >
        <Link
          href="/"
          className="sb-focus group flex min-w-0 items-center gap-2.5 outline-none"
          aria-label="AptRun home"
        >
          <LogoBadge className="h-9 w-9 shrink-0 transition-transform duration-200 group-hover:scale-[1.04]" />

          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.span
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.15 }}
                className="flex min-w-0 flex-col whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  {/* Sized in em from the text-* class. */}
                  <Wordmark className="text-lg" />
                  <span className="rounded bg-sidebar-accent-soft px-1.5 py-[3px] text-3xs font-extrabold uppercase leading-none tracking-[0.1em] text-sidebar-accent ring-1 ring-inset ring-[rgba(129,140,248,0.3)]">
                    Pro
                  </span>
                </span>
                {/* The portal context ("Placement Hub", "Master Console"…).
                    Deliberately the quietest thing in the header: it labels
                    the rail, it isn't a destination. */}
                <span className="mt-1.5 truncate text-3xs font-bold uppercase leading-[13px] tracking-[0.14em] text-sidebar-faint">
                  {currentRoleInfo.subtext}
                </span>
              </motion.span>
            )}
          </AnimatePresence>
        </Link>

        {/* Rendered only while expanded — at 80px the rail cannot fit a 36px
            mark, a 32px button and their padding, so the old always-on
            toggle was simply clipped away by the panel's overflow. It needs
            no collapsed-state equivalent: pointing at the rail (or tabbing
            into it) peeks it open, which brings this button back with it. */}
        {isExpanded && (
          <button
            onClick={toggleCollapse}
            className="sb-focus hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sidebar-border bg-white/[0.03] text-sidebar-dim transition-colors hover:border-sidebar-border-strong hover:bg-white/[0.07] hover:text-sidebar-strong md:flex"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* ── Navigation ─────────────────────────────────────────────────── */}
      <nav
        aria-label="Dashboard sections"
        className="sb-scroll relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
      >
        {currentRole === "admin_tpo" && currentTpoView === "tpo" && storedUser?.college && (
          <div className={cn("mb-5", !isExpanded && "flex justify-center")}>
            {isExpanded ? (
              <div className="group relative flex items-center gap-3 overflow-hidden rounded-xl border border-sidebar-border bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-2.5 transition-colors hover:border-sidebar-border-strong">
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-6 -top-8 h-20 w-20 rounded-full bg-sky-400/20 blur-2xl transition-opacity group-hover:opacity-100"
                />
                <HpCompanyLogo name={storedUser.college.name} size="sm" />
                <div className="relative min-w-0 flex-1">
                  <p className="truncate text-13 font-bold leading-tight text-sidebar-strong">{storedUser.college.name}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-2xs font-medium text-sidebar-dim">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                    {storedUser.college.short_code}
                    {storedUser.college.city ? ` · ${storedUser.college.city}` : ""}
                  </p>
                </div>
              </div>
            ) : (
              <HpCompanyLogo name={storedUser.college.name} size="sm" />
            )}
          </div>
        )}

        {/* Hiring partners: the tenant being operated on, pinned above the
            nav as a workspace card (Linear / Vercel team-switcher pattern).
            Display-only — a company account has exactly one tenant. */}
        {currentRole === "admin_company" && storedUser?.company && (
          <div className={cn("mb-5", !isExpanded && "flex justify-center")}>
            {isExpanded ? (
              <div className="group relative flex items-center gap-3 overflow-hidden rounded-xl border border-sidebar-border bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-2.5 transition-colors hover:border-sidebar-border-strong">
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-6 -top-8 h-20 w-20 rounded-full bg-teal-400/20 blur-2xl transition-opacity group-hover:opacity-100"
                />
                <CompanyLogo name={storedUser.company.name} logo={storedUser.company.logo} size="sm" className="h-9 w-16 rounded-[10px]" />
                <div className="relative min-w-0 flex-1">
                  <p className="truncate text-13 font-bold leading-tight text-sidebar-strong">{storedUser.company.name}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-2xs font-medium text-sidebar-dim">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-400" />
                    {storedUser.company.industry ?? "Hiring partner"}
                  </p>
                </div>
              </div>
            ) : (
              <HpCompanyLogo name={storedUser.company.name} logo={storedUser.company.logo} size="sm" />
            )}
          </div>
        )}

        {navSections.map((section, idx) => (
          <div key={section.title ?? idx} className={idx > 0 ? "mt-6" : undefined}>
            {section.title && (
              <>
                {/* Kept in the accessibility tree at every width — collapsing
                    the rail is a visual affordance and must not silently
                    delete the grouping a screen-reader user navigates by. */}
                <h2
                  className={cn(
                    "px-3 pb-2 text-3xs font-bold uppercase leading-none tracking-[0.1em] text-sidebar-faint",
                    !isExpanded && "sr-only"
                  )}
                >
                  {section.title}
                </h2>
                {/* Stands in for the hidden eyebrow so groups stay legible
                    in the icon rail. Skipped above the first group, which
                    already has the brand header's border over it — a rule
                    directly under a rule just looks like a mistake. */}
                {!isExpanded && idx > 0 && (
                  <div aria-hidden className="mx-auto mb-3 h-px w-8 bg-sidebar-border" />
                )}
              </>
            )}

            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item.href, item.matchPrefix);
                const tone = badgeToneClass[item.badgeTone ?? "count"];

                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => {
                        if (item.href.includes("#")) {
                          setCurrentHash("#" + item.href.split("#")[1]);
                        } else {
                          setCurrentHash("");
                        }
                        if (onCloseMobile) onCloseMobile();
                      }}
                      className={cn(
                        "sb-focus group relative flex h-[38px] items-center rounded-[10px] outline-none transition-colors duration-150",
                        isExpanded ? "gap-3 px-3" : "justify-center px-0",
                        active
                          ? "bg-sidebar-active text-sidebar-strong"
                          : "text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-strong"
                      )}
                      title={isExpanded ? undefined : item.locked ? item.lockTitle ?? `${item.label} — requires Expert` : item.label}
                    >
                      {/* Selection rule: one 3px bar flush to the rail's inner
                          edge. The cheapest unambiguous "you are here" there
                          is, and the only part of the active treatment that
                          still works in the collapsed rail, where the label
                          and its weight change are both gone. */}
                      {active && (
                        <span
                          aria-hidden
                          className="absolute left-0 top-1/2 h-[18px] w-[3px] -translate-y-1/2 rounded-r-full bg-sidebar-accent"
                        />
                      )}

                      <Icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 transition-colors",
                          active ? "text-sidebar-accent" : "text-sidebar-icon group-hover:text-sidebar-strong"
                        )}
                        strokeWidth={active ? 2.3 : 1.9}
                      />

                      {/* In the icon-only rail there is no row for a lock chip to sit in, so it rides the icon's corner. */}
                      {!isExpanded && item.locked && (
                        <Lock aria-hidden className="absolute bottom-1.5 right-2 h-3 w-3 rounded-sm bg-sidebar p-px text-sidebar-dim" />
                      )}

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.span
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.12 }}
                            className="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap"
                          >
                            {/* 13px semibold idle / bold active. The old rail
                                was 12px at weight 500 in a mid grey, which is
                                caption typography — it went soft the moment
                                you sat back from a large monitor.

                                `flex-1 truncate` is load-bearing, not
                                decoration: bold glyphs are wider than
                                semibold ones, so a label sized to its own
                                content would shove the badge sideways every
                                time the active row changed. Owning the free
                                space pins the badge regardless of weight.

                                Line-height is text-13's own paired 18px (see
                                tailwind.config.ts), not leading-none — a 1.0
                                line-box left no room for descenders (g/j/p/
                                q/y), and `truncate`'s overflow:hidden on this
                                same element clipped them clean off ("Job
                                Openings"' "g" being the one that got
                                reported). The row's own height is a fixed
                                h-[38px] with items-center, so this doesn't
                                move anything — it only gives the glyphs the
                                vertical room they always needed. */}
                            <span
                              className={cn(
                                "min-w-0 flex-1 truncate text-13 tracking-[-0.003em]",
                                active ? "font-bold" : "font-semibold"
                              )}
                            >
                              {item.label}
                            </span>

                            {item.badge && (
                              <span
                                className={cn(
                                  "flex shrink-0 items-center gap-1 rounded-full px-2 py-[3px] text-3xs font-bold leading-none",
                                  active ? tone.onActive : tone.idle
                                )}
                              >
                                {item.badgeTone === "live" && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-300 motion-safe:animate-pulse-subtle" />
                                )}
                                {item.badgeTone === "priority" && <Star aria-hidden className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />}
                                {item.badge}
                              </span>
                            )}

                            {item.locked && (
                              <span
                                className="flex shrink-0 items-center gap-1 rounded-full bg-sidebar-chip px-2 py-[3px] text-3xs font-bold leading-none text-sidebar-chip-text"
                                title={item.lockTitle ?? "Part of the Expert plan"}
                              >
                                <Lock aria-hidden className="h-3 w-3" />
                                {item.lockTitle ? (
                                  <>
                                    {item.lockChip && <span className="tabular">{item.lockChip}</span>}
                                    <span className="sr-only">{item.lockTitle}</span>
                                  </>
                                ) : (
                                  <>
                                    <span>Pro</span>
                                    <span className="sr-only">— requires the Expert plan</span>
                                  </>
                                )}
                              </span>
                            )}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* ── Account ────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex-shrink-0 border-t border-sidebar-border bg-sidebar-raised p-3">
        {isExpanded ? (
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#0EA5E9] text-2xs font-black text-white ring-1 ring-inset ring-white/20">
                {initials}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[color:var(--sb-bg-raised)]" />
            </div>

            <div className="min-w-0 flex-1">
              {/* The e-mail moves to the tooltip rather than the second line:
                  at this width a real address truncates to noise, and the
                  role/plan below is what someone actually scans for when
                  checking which account they're operating as. */}
              <p
                className="truncate text-13 font-bold leading-tight text-sidebar-strong"
                title={displayEmail}
              >
                {displayName}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-2xs font-semibold leading-tight">
                {accountMeta}
              </p>
              {showsPlan && (
                <p className="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-2xs leading-tight text-sidebar-faint">
                  <span className="truncate font-medium">
                    {coverage === null
                      ? "…"
                      : coverage.plan?.name
                      ? `${coverage.plan.name} Plan${planEnded ? " ended" : ""}`
                      : "No active plan"}
                  </span>
                  {coverage?.source === "individual" && (
                    <Link
                      href="/dashboard/billing"
                      className="sb-focus shrink-0 font-bold text-sidebar-accent hover:underline"
                    >
                      {planEnded ? "Renew" : isTopPlan(coverage.plan?.code) ? "Manage" : "Upgrade"}
                    </Link>
                  )}
                </p>
              )}
            </div>

            <button
              onClick={() => setConfirmingLogout(true)}
              className="sb-focus flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sidebar-dim transition-colors hover:bg-red-500/15 hover:text-red-300"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#0EA5E9] text-2xs font-black text-white ring-1 ring-inset ring-white/20">
                {initials}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[color:var(--sb-bg-raised)]" />
            </div>
            <button
              onClick={() => setConfirmingLogout(true)}
              className="sb-focus flex h-8 w-8 items-center justify-center rounded-lg text-sidebar-dim transition-colors hover:bg-red-500/15 hover:text-red-300"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent rail. While collapsed, pointing at it (or tabbing
          into it) "peeks" it open over the content without shifting the page
          layout, since the content's own padding stays keyed to the real
          `collapsed` value in DashboardShell. A spring — not a linear tween —
          is what actually reads as smooth at this width delta. */}
      <motion.aside
        onMouseEnter={openPeek}
        onMouseLeave={closePeekSoon}
        onFocusCapture={openPeek}
        onBlurCapture={closePeekSoon}
        initial={false}
        animate={{ width: expanded ? RAIL_WIDTH : RAIL_COLLAPSED_WIDTH }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { type: "spring", stiffness: 360, damping: 34, mass: 0.7 }
        }
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden overflow-hidden border-r border-sidebar-border transition-shadow duration-200 md:block",
          // Always-on soft edge shadow. Near-invisible against the dark
          // theme's #08090D page, but under html.light it's what stops a
          // near-black rail from looking pasted onto the layout.
          collapsed && hoverPeek
            ? "shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)]"
            : "shadow-[6px_0_24px_-16px_rgba(2,6,23,0.55)]"
        )}
      >
        {renderRail(expanded)}
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="relative z-10 h-full w-[300px] max-w-[86vw] shadow-[0_0_60px_-10px_rgba(0,0,0,0.8)]"
            >
              {/* Always full-width — a drawer has no icon-only mode. */}
              {renderRail(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <LogoutConfirmModal
        open={confirmingLogout}
        onCancel={() => setConfirmingLogout(false)}
        onConfirm={handleSignOut}
      />
    </>
  );
}
