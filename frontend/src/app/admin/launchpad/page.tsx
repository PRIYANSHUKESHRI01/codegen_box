"use client";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { TpoLaunchpadMonitorPanel } from "@/components/dashboard/tpo/TpoLaunchpadMonitorPanel";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { useAuthGuard } from "@/lib/useAuthGuard";

export default function TpoLaunchpadPage() {
  const { status } = useAuthGuard(["admin_tpo"]);

  if (status !== "ready") return <SessionLoader />;

  return (
    <DashboardShell
      role="admin_tpo"
      title="Launchpad 2026"
      subtitle="Read-only tracker of student participation, attempts, non-attempts, and readiness progress for your college."
    >
      <TpoLaunchpadMonitorPanel mode="full" />
    </DashboardShell>
  );
}
