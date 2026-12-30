"use client";

import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { ContestQuestionUploadStudio } from "@/components/admin/contests/ContestQuestionUploadStudio";
import { useAuthGuard } from "@/lib/useAuthGuard";

export default function TpoQuestionUploadPage() {
  const { status } = useAuthGuard(["admin_tpo"]);

  if (status !== "ready") {
    return <SessionLoader />;
  }

  return (
    <DashboardShell
      role="admin_tpo"
      title="Upload Mock Contest Questions"
      subtitle="Download a contest template, upload plain-text questions permanently into the AptRun Question Bank, and schedule proctored mock contests."
      back={{ href: "/admin/mock-contests", label: "Mock Contests" }}
    >
      <Suspense fallback={<SessionLoader />}>
        <ContestQuestionUploadStudio
          apiBasePath="/tpo/contests"
          contestsPageHref="/admin/mock-contests"
          portalLabel="Mock Contests"
        />
      </Suspense>
    </DashboardShell>
  );
}
