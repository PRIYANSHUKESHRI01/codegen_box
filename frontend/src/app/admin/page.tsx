"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { useState, useEffect, Suspense } from "react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import type { DashboardRole } from "@/components/dashboard/DashboardSidebar";
import { CompanyCommandCenter } from "@/components/dashboard/company/CompanyCommandCenter";
import { TpoCommandCenter } from "@/components/dashboard/tpo/TpoCommandCenter";
import { AptRunStaffWorkspace } from "@/components/admin/mellow/AptRunStaffWorkspace";
import { greeting } from "@/lib/utils";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api } from "@/lib/api";
import type { CompanyReportsData } from "@/types/hiring";
import { useToast } from "@/lib/toast";

function AdminPageContent() {
  const router = useRouter();

  const { user, status } = useAuthGuard(["admin_internal", "admin_tpo", "superadmin", "admin_company"]);
  const userRole: DashboardRole =
    user?.role === "superadmin"
      ? "superadmin"
      : user?.role === "admin_tpo"
      ? "admin_tpo"
      : user?.role === "admin_company"
      ? "admin_company"
      : "admin_internal";

  const activeTab: "mellow" | "tpo" = userRole === "admin_tpo" ? "tpo" : "mellow";
  const triggerToast = useToast();

  // TPO VIEW: its real cohort + placement pipeline data, subscription status
  // and placement-target editor now live in TpoCommandCenter (rendered
  // below for admin_tpo only), mirroring CompanyCommandCenter.

  // -----------------------------------------------------------------
  // COMPANY VIEW: real hiring pipeline data (CompanyReportsController) —
  // the Phase 1 shell rendered a static empty state; this replaces it with
  // the same live-data pattern the TPO view above already uses.
  // -----------------------------------------------------------------
  const [companyReportsData, setCompanyReportsData] = useState<CompanyReportsData | null>(null);
  const [companyDataLoading, setCompanyDataLoading] = useState(true);
  interface CompanyDrive {
    id: number;
    title: string;
    role_title: string;
    ctc_range: string | null;
    drive_date: string;
    status: "draft" | "published" | "completed" | "cancelled";
    applications_count: number;
  }
  const [companyDrives, setCompanyDrives] = useState<CompanyDrive[]>([]);

  useEffect(() => {
    if (userRole !== "admin_company" || status !== "ready") return;
    setCompanyDataLoading(true);
    api
      .get<CompanyReportsData>("/company/reports/data")
      .then(setCompanyReportsData)
      .catch(() => setCompanyReportsData(null))
      .finally(() => setCompanyDataLoading(false));

    api
      .get<{ drives: CompanyDrive[] }>("/company/drives")
      .then((res) => setCompanyDrives(res.drives))
      .catch(() => setCompanyDrives([]));
  }, [userRole, status]);

  if (status !== "ready") {
    return (
      <SessionLoader />
    );
  }

  return (
    <DashboardShell
      role={userRole}
      currentTpoView={activeTab}
      title={
        userRole === "admin_company"
          ? `${greeting()}, ${user?.name ?? "there"}`
          : userRole === "admin_tpo" || activeTab === "tpo"
          ? `${greeting()}, ${user?.name ?? "there"}`
          : userRole === "superadmin"
          ? "Platform Operations"
          : "AptRun Staff Operations"
      }
      subtitle={
        userRole === "admin_company"
          ? `${user?.company?.name ?? "Your company"} — Job openings, candidate pipeline & hiring assessments.`
          : userRole === "admin_tpo" || activeTab === "tpo"
          ? `${user?.college?.name ?? "Your institution"} — Campus placement readiness & recruitment drives.`
          : userRole === "superadmin"
          ? "Browse, manage, and curate coding problems and test suites across AptRun."
          : "Operations modules, data visualization & read-only executive insights tailored to your granted access."
      }
      actionButton={
        userRole === "admin_company"
          ? {
              label: "Post a Job Opening",
              icon: Plus,
              onClick: () => router.push("/admin/company/drives"),
            }
          : userRole === "admin_tpo" || activeTab === "tpo"
          ? {
              label: "Manage Campus Drives",
              icon: Plus,
              onClick: () => router.push("/admin/drives"),
            }
          : undefined
      }
    >
      {/* VIEW 1: PLATFORM OPS & CURATION + STAFF INSIGHTS (superadmin / admin_internal) */}
      {(userRole === "admin_internal" || userRole === "superadmin") && activeTab === "mellow" && user && (
        <AptRunStaffWorkspace user={user} isSuperadmin={userRole === "superadmin"} triggerToast={triggerToast} />
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: COLLEGE TPO PORTAL (PLACEMENT COMMAND CENTER) — see TpoCommandCenter. */}
      {/* ========================================================================= */}
      {activeTab === "tpo" && <TpoCommandCenter user={user} />}

      {/* VIEW 3: COMPANY HIRING PORTAL — see CompanyCommandCenter. */}
      {userRole === "admin_company" && (
        <CompanyCommandCenter user={user} drives={companyDrives} reports={companyReportsData} loading={companyDataLoading} />
      )}
    </DashboardShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-xs text-text-muted">
          Loading Admin Portal...
        </div>
      }
    >
      <AdminPageContent />
    </Suspense>
  );
}
