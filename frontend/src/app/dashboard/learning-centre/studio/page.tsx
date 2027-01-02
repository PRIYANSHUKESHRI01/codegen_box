"use client";

import { Suspense } from "react";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { LearningCentreNav } from "@/components/learningCentre/LearningCentreNav";
import { StudioWorkbench } from "@/components/learningStudio/StudioWorkbench";
import { useAuthGuard } from "@/lib/useAuthGuard";

export default function LearningStudioPage() {
  const { status } = useAuthGuard(["user"]);

  if (status !== "ready") return <SessionLoader />;

  return (
    <DashboardShell
      role="user"
      title="Study Lab"
      subtitle="Build interactive flashcard decks, get structured answer & code reviews, practice interview drills, and master placement shortcuts."
      back={{ href: "/dashboard/learning-centre", label: "Learning Centre" }}
    >
      <div className="space-y-6">
        <LearningCentreNav />
        <Suspense fallback={<SessionLoader />}>
          <StudioWorkbench />
        </Suspense>
      </div>
    </DashboardShell>
  );
}
