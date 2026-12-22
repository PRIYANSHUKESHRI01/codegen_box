"use client";

import { Suspense, useEffect, useState } from "react";
import { DashboardSidebar, DashboardRole } from "./DashboardSidebar";
import { DashboardHeader } from "./DashboardHeader";
import { usePathname, useSearchParams } from "next/navigation";
import { DepartmentScopeBar } from "@/components/branches/DepartmentScopeBar";
import { codesAtAll, isDepartmentScopedRoute } from "@/lib/departments";
import { StudentOnboardingGate } from "@/components/onboarding/StudentOnboardingGate";
import { PlanSyncWatcher } from "@/components/billing/PlanSyncWatcher";
import { BackButton } from "@/components/navigation/BackButton";
import { recordNavVisit, resolveContextualBack, type PortalInfo } from "@/lib/backNav";
import { useAuth } from "@/lib/AuthContext";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { getStoredUser } from "@/lib/auth";

interface DashboardShellProps {
  children: React.ReactNode;
  role: DashboardRole;
  currentTpoView?: "mellow" | "tpo";
  onSwitchTpoView?: (view: "mellow" | "tpo") => void;
  title: string;
  subtitle?: string;
  actionButton?: {
    label: string;
    icon?: any;
    onClick?: () => void;
  };
  /**
   * Opts a page out of the standard padded/max-width content column and the
   * page heading — for an immersive, edge-to-edge workspace (e.g. the
   * problem solve screen) that manages its own height and internal scroll
   * instead of scrolling the whole page. The topbar and sidebar stay for
   * navigation; only the content area changes shape.
   */
  fullBleed?: boolean;
  /**
   * Starts the sidebar collapsed on mount — for workspace-like pages (e.g.
   * the problem solve screen) where the extra width matters more than on a
   * typical dashboard page. The user can still expand it manually; this
   * only changes the initial state.
   */
  defaultSidebarCollapsed?: boolean;
  /**
   * Unmounts (not just visually hides) DashboardSidebar and DashboardHeader
   * so `children` fills the entire viewport — for a true fullscreen "exam
   * mode" during an active proctored contest attempt. This MUST be a real
   * unmount rather than a CSS hide: DashboardHeader owns a global Cmd/Ctrl+K
   * command-palette listener that can navigate away via router.push(), which
   * doesn't fire fullscreenchange/blur/visibilitychange — a CSS-hidden (but
   * still mounted) header would leave that escape hatch live underneath the
   * proctoring overlay.
   */
  hideChrome?: boolean;
  /**
   * Pins the shell to the window height (no page scroll), WITH the sidebar and
   * header still showing — for a page whose content is a self-scrolling
   * workspace around an embedded iframe (the Project Lab IDE).
   *
   * Without it the content decides the page height: a tall side panel stretched
   * the editor iframe to far more than the window (1377px in a 770px window),
   * pushing the status bar and terminal below the fold. And a mouse wheel over an
   * iframe never reaches the page, so that overflow could not be scrolled to
   * with the pointer over the editor. Opt-in rather than automatic for fullBleed
   * pages, because the centred consent/locked screens on other routes rely on
   * page scroll as a safety net (see the note on hideChrome above).
   */
  fitViewport?: boolean;
  /**
   * The header's back arrow normally follows the page tree (lib/backNav.ts). A page whose way back depends on how it was
   * opened — a student report reached from different lists — passes its own target; `false` hides the arrow.
   */
  back?: { href: string; label: string } | false;
}

function SearchParamSync({ onChange }: { onChange: (q: string) => void }) {
  const sp = useSearchParams();
  const str = sp?.toString() ?? "";
  useEffect(() => {
    onChange(str ? `?${str}` : "");
  }, [str, onChange]);
  return null;
}

export function DashboardShell({
  children,
  role,
  currentTpoView: rawTpoView,
  onSwitchTpoView,
  title,
  subtitle,
  actionButton,
  fullBleed = false,
  defaultSidebarCollapsed = false,
  hideChrome = false,
  fitViewport = false,
  back,
}: DashboardShellProps) {
  const { user } = useAuth();
  const storedUser = getStoredUser();
  const effectiveRole: DashboardRole =
    (user?.role ?? storedUser?.role) === "superadmin" && role === "admin_internal" ? "superadmin" : role;
  const currentTpoView = rawTpoView ?? (effectiveRole === "admin_tpo" ? "tpo" : "mellow");
  const pathname = usePathname();
  const [search, setSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(defaultSidebarCollapsed);

  const portalInfo: PortalInfo = (() => {
    if (effectiveRole === "superadmin") return { label: "Executive", href: "/superadmin" };
    if (effectiveRole === "admin_internal") return { label: "Platform Ops", href: "/admin?view=mellow" };
    if (effectiveRole === "admin_tpo") return { label: "Placement Cell", href: "/admin" };
    if (effectiveRole === "admin_marketing") return { label: "Lead Growth", href: "/marketing" };
    if (effectiveRole === "admin_company") return { label: "Hiring Cell", href: "/admin" };
    if (effectiveRole === "section_coordinator") return { label: "Section Cell", href: "/coordinator" };
    const authUser = user ?? storedUser;
    return {
      label: authUser?.role === "user" && !codesAtAll(authUser) ? "Student Arena" : "Developer Arena",
      href: "/dashboard",
    };
  })();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      const q = window.location.search;
      setSearch(q);
      if (!hideChrome) {
        recordNavVisit(pathname, q, portalInfo);
      }
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, hideChrome, portalInfo.href, portalInfo.label]);

  useEffect(() => {
    if (!hideChrome) {
      recordNavVisit(pathname, search, portalInfo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search, hideChrome, portalInfo.href, portalInfo.label]);

  const inPageBackTarget =
    !fullBleed && !hideChrome ? resolveContextualBack(pathname, portalInfo, search, back) : null;
  // Hiring partners, college TPOs and students get the premium surface system (aurora
  // canvas, wider column, richer page heading — see .hp-canvas in
  // globals.css), each with its own identity colour via data-portal. Every
  // other role renders exactly as before.
  //
  // A student gets it on ordinary pages only: the proctored / immersive screens (no chrome, a pinned viewport, an edge-to-edge
  // workspace) keep their own purpose-built look, and flipping in and out of them mid-attempt only ever changes a class.
  const portal: "hiring" | "tpo" | "student" | null =
    effectiveRole === "admin_company"
      ? "hiring"
      : effectiveRole === "admin_tpo" && currentTpoView === "tpo"
        ? "tpo"
        : effectiveRole === "user" && !hideChrome && !fitViewport && !fullBleed
          ? "student"
          : null;
  const isHiring = portal !== null;

  return (
    // The exam-mode workspace (fullBleed + hideChrome) promises "no outer
    // page scroll — main manages its own bounded height and internal panel
    // scrolling," but min-h-screen only sets a LOWER bound — it doesn't cap
    // this container at the viewport, so flex-1 children can still grow
    // taller than 100vh and force the whole document to scroll, which is
    // exactly what let the header bar get scrolled out of view and made the
    // Monaco editor swallow wheel events instead of the (nonexistent, but
    // browser-attempted) page scroll doing anything. h-screen + overflow-
    // hidden makes the 100vh boundary a hard ceiling instead. Scoped to
    // hideChrome specifically (not all fullBleed pages) — the simpler
    // centered-card consent/locked screens on this same route should keep
    // their natural scroll-into-view safety net if their content ever runs
    // taller than a short viewport.
    <div
      data-portal={portal ?? undefined}
      className={cn(
        "bg-background text-primary flex",
        isHiring && "hp-portal",
        // dvh tracks the visible height as mobile browser bars come and go (every current browser supports it).
        hideChrome ? "h-screen overflow-hidden" : fitViewport ? "h-dvh overflow-hidden" : "min-h-screen"
      )}
    >
      <Suspense fallback={null}>
        <SearchParamSync onChange={setSearch} />
      </Suspense>
      {/* Production Sidebar — Suspense-wrapped because it reads
          useSearchParams() (for ?tab=/?status=-based active-link
          highlighting), which static export requires to be wrapped or the
          build fails. The fallback is only ever visible for a frame during
          initial hydration in the real browser. */}
      {!hideChrome && (
        <Suspense fallback={<div className={cn("hidden md:block flex-shrink-0", collapsed ? "md:w-rail-collapsed" : "md:w-rail")} />}>
          <DashboardSidebar
            currentRole={effectiveRole}
            currentTpoView={currentTpoView}
            onSwitchTpoView={onSwitchTpoView}
            mobileOpen={mobileOpen}
            onCloseMobile={() => setMobileOpen(false)}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed(!collapsed)}
          />
        </Suspense>
      )}

      {/* Main Content Area */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-[padding] duration-300",
          isHiring && "hp-canvas",
          (hideChrome || fitViewport) && "min-h-0",
          // rail / rail-collapsed are the SAME tokens the panel itself is
          // sized from (RAIL_WIDTH / RAIL_COLLAPSED_WIDTH in
          // DashboardSidebar). These were hard-coded as pl-64 (256px) against
          // a 280px panel, so the fixed-position rail overlapped the first
          // 24px of the content column on every dashboard page.
          hideChrome ? "" : collapsed ? "md:pl-rail-collapsed" : "md:pl-rail"
        )}
      >
        {/* Sticky Dashboard Topbar Header */}
        {!hideChrome && (
          <DashboardHeader
            title={title}
            subtitle={subtitle}
            role={effectiveRole}
            currentTpoView={currentTpoView}
            onOpenMobile={() => setMobileOpen(true)}
            actionButton={actionButton}
            back={back}
          />
        )}

        {/* Inner View Content */}
        <main
          className={cn(
            fullBleed
              ? "flex-1 min-h-0 flex flex-col overflow-hidden"
              : isHiring
              ? "flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto space-y-8"
              : "flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-8"
          )}
        >
          {/* Page heading — the compact topbar keeps the portal name, this
              carries the per-page title, context, and contextual in-page Back button.
              Skipped in fullBleed mode, where the page builds its own compact header instead. */}
          {!fullBleed && isHiring && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              data-hp-heading
              className="space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                {inPageBackTarget && <BackButton target={inPageBackTarget} variant="pill" />}
                <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/20 bg-indigo-500/[0.07] px-2.5 py-1 text-3xs font-bold uppercase tracking-[0.14em] text-indigo-700 dark:text-indigo-300">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="hp-ping absolute inline-flex h-full w-full rounded-full bg-[rgb(var(--hp-id))]" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[rgb(var(--hp-id))]" />
                  </span>
                  {portal === "tpo" ? "Placement Hub" : portal === "student" ? "Your Arena" : "Hiring Hub"}
                </span>
              </div>
              <h1 className="text-2xl sm:text-[32px] sm:leading-[38px] font-extrabold text-primary tracking-[-0.025em]">{title}</h1>
              {subtitle && (
                <p className="text-sm sm:text-[15px] text-text-secondary leading-relaxed max-w-3xl">{subtitle}</p>
              )}
            </motion.div>
          )}
          {!fullBleed && !isHiring && (
            <div className="space-y-2">
              {inPageBackTarget && (
                <div>
                  <BackButton target={inPageBackTarget} variant="pill" />
                </div>
              )}
              <h1 className="text-xl sm:text-2xl font-extrabold text-primary tracking-tight">{title}</h1>
              {subtitle && (
                <p className="text-sm text-text-secondary leading-relaxed max-w-3xl">{subtitle}</p>
              )}
            </div>
          )}

          {/* A college that runs several departments (Engineering, Management, Commerce, Arts …) switches between them here; every
              roster, chart and report below follows it. Renders nothing for a college with one department. */}
          {!fullBleed && portal === "tpo" && isDepartmentScopedRoute(pathname) && <DepartmentScopeBar home={pathname === "/admin" || pathname === "/admin/"} />}

          {children}
        </main>
      </div>

      {/* First-login onboarding for students. Never on the proctored exam
          shell (hideChrome) — nothing may interrupt an attempt in progress. */}
      {role === "user" && !hideChrome && <StudentOnboardingGate />}

      {/* Keeps the plan on screen in step with the account's real plan, and says so when support
          (or the calendar) changes it. Not on the exam shell, for the same reason as above. */}
      {(role === "user" || role === "admin_tpo") && !hideChrome && <PlanSyncWatcher audience={role === "user" ? "student" : "college"} />}
    </div>
  );
}
