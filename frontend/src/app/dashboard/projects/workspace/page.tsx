"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { WorkspaceView } from "@/components/dashboard/projectLab/WorkspaceView";
import { WorkspaceLaunchingSoon } from "@/components/dashboard/projectLab/WorkspaceLaunchingSoon";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { API_URL } from "@/lib/api";
import { useAuthGuard } from "@/lib/useAuthGuard";

interface WorkspaceLaunchState {
  workspace_live?: boolean;
  workspace_launch_date?: string;
}

export default function ProjectWorkspacePage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <WorkspacePageContent />
    </Suspense>
  );
}

function WorkspacePageContent() {
  const { status } = useAuthGuard(["user"]);
  const searchParams = useSearchParams();
  const id = Number(searchParams.get("id"));
  const slug = searchParams.get("slug");
  const title = searchParams.get("title");

  const [launchState, setLaunchState] = useState<{
    loaded: boolean;
    live: boolean;
    date: string;
  }>({
    loaded: false,
    live: false,
    date: "2026-12-31",
  });

  useEffect(() => {
    let active = true;
    fetch(`${API_URL.replace(/\/$/, "")}/public/client-version?t=${Date.now()}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then((res) => (res.ok ? (res.json() as Promise<WorkspaceLaunchState>) : null))
      .then((data) => {
        if (!active) return;
        setLaunchState({
          loaded: true,
          live: Boolean(data?.workspace_live ?? false),
          date:
            typeof data?.workspace_launch_date === "string" && data.workspace_launch_date.trim() !== ""
              ? data.workspace_launch_date.trim()
              : "2026-12-31",
        });
      })
      .catch(() => {
        if (!active) return;
        setLaunchState((prev) => ({ ...prev, loaded: true }));
      });
    return () => {
      active = false;
    };
  }, []);

  if (status !== "ready" || !launchState.loaded) return <SessionLoader />;

  if (!launchState.live) {
    return (
      <WorkspaceLaunchingSoon
        launchDate={launchState.date}
        projectSlug={slug}
        projectTitle={title}
      />
    );
  }

  if (!Number.isInteger(id) || id <= 0) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-sm text-text-secondary">
        No project selected. <a className="ml-1 font-bold text-accent-primary underline" href="/dashboard/projects">Back to Project Lab</a>
      </div>
    );
  }

  return <WorkspaceView enrollmentId={id} />;
}
