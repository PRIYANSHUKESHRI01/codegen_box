"use client";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { BlogStudioPanel } from "@/components/blog/BlogStudioPanel";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userHasPermission } from "@/lib/auth";

export default function MarketingBlogPage() {
  const { status, user: me } = useAuthGuard(["admin_marketing", "superadmin"]);

  if (status === "loading" || !me) {
    return <SessionLoader />;
  }

  const canBlog = userHasPermission(me, "blog") || userHasPermission(me, "blog_publish");
  const shellRole = me.role === "superadmin" ? "superadmin" : "admin_marketing";

  return (
    <DashboardShell
      role={shellRole}
      title="Blog Studio"
      subtitle="Write SEO guides, review drafts, and publish articles to the public AptRun Blog"
    >
      {canBlog ? (
        <BlogStudioPanel />
      ) : (
        <AccessDeniedNotice section="Public Blog Studio" />
      )}
    </DashboardShell>
  );
}
