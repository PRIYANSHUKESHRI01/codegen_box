"use client";

import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { ReadOnlyBanner } from "@/components/admin/ReadOnlyBanner";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { ContestQuestionUploadStudio } from "@/components/admin/contests/ContestQuestionUploadStudio";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userCanEdit, userHasPermission } from "@/lib/auth";

export default function AdminContestQuestionUploadPage() {
  const { status, user } = useAuthGuard(["admin_internal", "superadmin"]);
  const hasAccess = userHasPermission(user, "contests");
  const canEdit = userCanEdit(user, "contests");
  const isSuperAdmin = user?.role === "superadmin";

  if (status !== "ready") {
    return <SessionLoader />;
  }

  if (!hasAccess) {
    return (
      <DashboardShell role={isSuperAdmin ? "superadmin" : "admin_internal"} title="Upload Contest Questions">
        <AccessDeniedNotice section="Contests" />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      role={isSuperAdmin ? "superadmin" : "admin_internal"}
      title="Upload Contest Questions"
      subtitle="Download contest templates, upload plain-text MCQs or SQL problems into the AptRun Question Bank, and schedule proctored contests."
      back={{ href: "/admin/contests", label: "Contests" }}
    >
      {!canEdit ? (
        <ReadOnlyBanner section="Contests" />
      ) : (
        <Suspense fallback={<SessionLoader />}>
          <ContestQuestionUploadStudio
            apiBasePath="/admin/contests"
            contestsPageHref="/admin/contests"
            portalLabel="Contests"
          />
        </Suspense>
      )}
    </DashboardShell>
  );
}
