"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { ReadOnlyBanner } from "@/components/admin/ReadOnlyBanner";
import { MockQuestionBank } from "@/components/admin/mockInterviews/MockQuestionBank";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userCanEdit, userHasPermission } from "@/lib/auth";
import { useToast } from "@/lib/toast";

/**
 * The Mock AI Interview's question bank (students practise by domain -> tech stack -> round). Empty until staff fill it; every stack
 * shows as "Coming soon" to students until it has questions. See MockQuestionBank.
 */
export default function MockInterviewQuestionsPage() {
  const { status, user } = useAuthGuard(["admin_internal", "superadmin"]);
  const showToast = useToast();

  if (status !== "ready") return <SessionLoader />;

  const hasAccess = userHasPermission(user, "interviews");
  const canEdit = userCanEdit(user, "interviews");

  return (
    <DashboardShell role="admin_internal" title="AI Interviews" subtitle="Mock interview questions — what students practise on, by domain and tech stack.">
      {hasAccess ? (
        <div className="space-y-4">
          {!canEdit && <ReadOnlyBanner section="Mock Interview Questions" />}
          <MockQuestionBank onToast={showToast} readOnly={!canEdit} />
        </div>
      ) : (
        <AccessDeniedNotice section="AI Interviews" />
      )}
    </DashboardShell>
  );
}
