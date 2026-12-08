"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { HpCard, HpEmptyState, HpPill, hpBtn } from "@/components/portal/kit";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { useCampusDrives, isCampusDrivePast } from "@/lib/studentDrives";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const WHEN = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

export function CampusDriveDetailContent({ driveSlug }: { driveSlug: string }) {
  const router = useRouter();
  const { status } = useAuthGuard(["user"]);
  const ready = status === "ready";
  const { campusDrives, loading, reload } = useCampusDrives(ready);
  const [registering, setRegistering] = useState(false);
  const [startingRoundKey, setStartingRoundKey] = useState<string | null>(null);

  if (!ready || (loading && campusDrives.length === 0)) {
    return <SessionLoader />;
  }

  const cd = campusDrives.find((item) => item.slug === driveSlug) ?? null;

  if (!cd) {
    return (
      <DashboardShell
        role="user"
        title="Placement Drive"
        subtitle="Drive details & rounds"
        back={{ href: "/dashboard/drives", label: "Upcoming Drives" }}
      >
        <HpEmptyState
          icon={XCircle}
          tone="slate"
          title="Placement drive not found"
          description="This drive may have been unpublished or is no longer open for your cohort."
          action={
            <Link href="/dashboard/drives" className={hpBtn("primary", "md")}>
              <ArrowLeft className="h-4 w-4" />
              Back to Upcoming Drives
            </Link>
          }
        />
      </DashboardShell>
    );
  }

  const past = isCampusDrivePast(cd);

  const handleRegister = async () => {
    setRegistering(true);
    try {
      await api.post(`/campus-drives/${encodeURIComponent(cd.slug)}/register`, {});
      toast.success("Registered successfully! You can now participate during the drive window.");
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Unable to register for this drive.");
    } finally {
      setRegistering(false);
    }
  };

  const handleStartRound = async (roundNumber: number) => {
    const key = `${cd.slug}:${roundNumber}`;
    setStartingRoundKey(key);
    try {
      const res = await api.post<{
        round_type: string;
        soft_skill_slug?: string;
        contest_slug?: string;
        first_problem_id?: number | null;
        interview_slug?: string;
      }>(`/campus-drives/${encodeURIComponent(cd.slug)}/rounds/${roundNumber}/start`, {});

      if (res.round_type === "soft_skills" && res.soft_skill_slug) {
        router.push(
          `/dashboard/soft-skills/session?slug=${encodeURIComponent(res.soft_skill_slug)}&campus_drive=${encodeURIComponent(cd.slug)}&round=${roundNumber}`
        );
        return;
      }
      if (res.round_type === "coding" && res.contest_slug) {
        const pid = res.first_problem_id ? `&contestProblemId=${res.first_problem_id}` : "";
        router.push(
          `/dashboard/assessments/coding?slug=${encodeURIComponent(res.contest_slug)}${pid}&campus_drive=${encodeURIComponent(cd.slug)}&round=${roundNumber}`
        );
        return;
      }
      if (res.round_type === "ai_interview" && res.interview_slug) {
        router.push(`/dashboard/interviews/session?slug=${encodeURIComponent(res.interview_slug)}`);
        return;
      }
      setStartingRoundKey(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Unable to start this round.");
      setStartingRoundKey(null);
    }
  };

  return (
    <DashboardShell
      role="user"
      title={cd.title}
      subtitle="Register within the window and attempt scheduled rounds"
      back={{ href: "/dashboard/drives", label: "Upcoming Drives" }}
    >
      <div className="space-y-6 max-w-4xl">
        <HpCard spotlight={false} className="p-6 space-y-5 border-border-subtle bg-surface">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <CompanyLogo name={cd.title} slug={cd.slug} logo={null} size="lg" />
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold text-primary">{cd.title}</h2>
                <div className="flex flex-wrap items-center gap-2 text-2xs text-text-muted">
                  {cd.branch_codes && cd.branch_codes.length > 0 && (
                    <span>{cd.branch_codes.map((b) => b.toUpperCase()).join(", ")}</span>
                  )}
                  {cd.study_years && cd.study_years.length > 0 && (
                    <span>· Year {cd.study_years.join(", ")}</span>
                  )}
                  {cd.starts_at && (
                    <span className="inline-flex items-center gap-1">
                      · <CalendarDays className="h-3.5 w-3.5" /> {WHEN.format(new Date(cd.starts_at))}
                    </span>
                  )}
                </div>
                {cd.description && (
                  <p className="pt-1 text-xs leading-relaxed text-text-secondary">{cd.description}</p>
                )}
              </div>
            </div>

            <div className="shrink-0">
              {cd.is_registered ? (
                <HpPill tone="emerald" icon={CheckCircle2}>Registered</HpPill>
              ) : cd.registration_open && !past ? (
                <button
                  type="button"
                  disabled={registering}
                  onClick={handleRegister}
                  className="inline-flex items-center gap-1.5 rounded-pill bg-accent-primary px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-primary-hover disabled:opacity-50"
                >
                  {registering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  Register for Drive
                </button>
              ) : (
                <HpPill tone="rose" icon={XCircle}>Registration Closed</HpPill>
              )}
            </div>
          </div>

          {cd.registration_ends_at && !cd.is_registered && !past && (
            <div className="flex items-center gap-2 rounded-control border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <Clock className="h-4 w-4 shrink-0" />
              <span>Register before {WHEN.format(new Date(cd.registration_ends_at))} to participate.</span>
            </div>
          )}

          <div className="space-y-3 pt-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Drive Rounds ({cd.rounds.length})
            </h3>
            {cd.rounds.map((r) => {
              const key = `${cd.slug}:${r.round_number}`;
              const done = r.marks_obtained !== null && !r.proctoring_locked;
              const ended = Boolean(cd.drive_ended || r.drive_ended);
              const canResumeHere = r.can_resume !== false && !ended;
              const isResume = !r.proctoring_locked && !done && r.status === "in_progress" && canResumeHere;

              return (
                <div
                  key={r.assignment_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-subtle bg-elevated/60 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-primary">
                      <span className="rounded bg-slate-500/15 px-1.5 py-0.5 text-3xs font-extrabold uppercase tracking-wide text-primary">
                        Round {r.round_number}
                      </span>
                      <span className="text-sm font-bold text-primary">{r.title}</span>
                      <span className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-3xs font-semibold uppercase text-text-muted">
                        {r.round_type === "coding" ? "Coding Test" : r.round_type === "soft_skills" ? "Soft Skills" : "AI Interview"}
                      </span>
                      {r.assigned_set_label && (
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-3xs font-bold text-indigo-700 dark:text-indigo-300">
                          {r.assigned_set_label}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-2xs text-text-muted">
                      {r.duration_minutes} min · Max {r.max_marks} marks
                      {r.scheduled_at && r.window_open === false && !ended && (
                        <span className="ml-2 font-semibold text-indigo-600 dark:text-indigo-300">
                          · Opens {WHEN.format(new Date(r.scheduled_at))}
                        </span>
                      )}
                      {done && (
                        <span className="ml-2 font-bold text-primary">
                          · Scored {r.marks_obtained}/{r.max_marks}
                        </span>
                      )}
                    </div>
                  </div>

                  {ended ? (
                    done ? (
                      <HpPill tone="emerald" icon={CheckCircle2}>Submitted</HpPill>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="This placement drive has ended"
                        className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-pill border border-border-subtle bg-elevated px-4 py-1.5 text-xs font-bold text-text-muted opacity-60"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {r.status === "in_progress" || r.proctoring_locked ? "Resume Disabled (Drive Ended)" : "Drive Ended"}
                      </button>
                    )
                  ) : r.proctoring_locked ? (
                    <div className="flex flex-col items-end gap-1 text-right">
                      <HpPill tone="rose" icon={ShieldAlert}>Blocked · Suspicious Activity</HpPill>
                      <span className="text-3xs font-medium text-rose-600 dark:text-rose-300">
                        Blocked due to suspicious activity. If done by mistake, please contact AptRun Support.
                      </span>
                    </div>
                  ) : done ? (
                    <HpPill tone="emerald" icon={CheckCircle2}>Submitted</HpPill>
                  ) : !cd.is_registered ? (
                    <HpPill tone="amber" icon={Lock}>Register First</HpPill>
                  ) : r.window_open === false && r.scheduled_at ? (
                    <HpPill tone="indigo" icon={Clock}>Scheduled ({WHEN.format(new Date(r.scheduled_at))})</HpPill>
                  ) : r.locked ? (
                    <HpPill tone="slate" icon={Lock}>Locked</HpPill>
                  ) : (
                    <button
                      type="button"
                      disabled={startingRoundKey === key}
                      onClick={() => handleStartRound(r.round_number)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-pill px-4 py-1.5 text-xs font-bold text-white transition-colors disabled:opacity-50",
                        isResume ? "bg-amber-600 hover:bg-amber-700" : "bg-accent-primary hover:bg-accent-primary-hover"
                      )}
                    >
                      {startingRoundKey === key ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          {isResume ? "Resuming..." : "Opening..."}
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          {isResume ? "Resume Test" : "Start Round"}
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </HpCard>
      </div>
    </DashboardShell>
  );
}
