"use client";

import { ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

interface VaultProctoringAuditNoticeProps {
  score?: number | null;
  className?: string;
}

/**
 * Shown alongside Vault AI Interview scores/qualifications so every student knows
 * high scores remain provisional until dual-camera proctoring photographs are audited.
 */
export function VaultProctoringAuditNotice({ score = null, className }: VaultProctoringAuditNoticeProps) {
  const headline =
    score !== null
      ? `You scored ${score}% — good work! Subject to proctoring photograph review.`
      : "Provisional Result — Subject to Dual-Camera Proctoring Audit";

  return (
    <div
      data-testid="vault-proctoring-audit-notice"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] p-3.5 text-xs leading-relaxed text-amber-950 dark:text-amber-100",
        className
      )}
    >
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" aria-hidden />
      <div className="space-y-1">
        <p className="font-extrabold text-primary">{headline}</p>
        <p className="text-text-secondary">
          All Vault AI Interviews undergo mandatory front-webcam and back-phone photograph inspection.{" "}
          <strong className="font-bold text-primary">
            If any suspicious activity or unfair means is later detected in your recorded photographs, your score and Mellow Vault qualification will be revoked immediately and you will be disqualified.
          </strong>
        </p>
      </div>
    </div>
  );
}
