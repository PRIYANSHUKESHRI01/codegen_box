"use client";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { BlogStudioPanel } from "@/components/blog/BlogStudioPanel";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userHasPermission } from "@/lib/auth";

export default function AdminBlogPage() {
  const { status, user: me } = useAuthGuard(["admin_internal", "superadmin"]);

  if (status === "loading" || !me) {
    return <SessionLoader />;
  }

  const canBlog = userHasPermission(me, "blog") || userHasPermission(me, "blog_publish");
  const shellRole = me.role === "superadmin" ? "superadmin" : "admin_internal";

  return (
    <DashboardShell
      role={shellRole}
      title="Blog Studio"
      subtitle="Write public SEO posts, submit drafts for review, and publish updates on AptRun Blog"
    >
      {canBlog && !me.is_read_only_staff ? (
        <BlogStudioPanel />
      ) : (
        <AccessDeniedNotice section="Public Blog Studio" />
      )}
    </DashboardShell>
  );
}
