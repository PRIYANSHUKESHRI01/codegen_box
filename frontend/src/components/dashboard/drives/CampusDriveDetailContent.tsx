"use client";

import { useEffect, useState } from "react";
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
import { CountdownTimer } from "@/components/dashboard/student/CountdownTimer";
import { HpCard, HpEmptyState, HpPill, hpBtn } from "@/components/portal/kit";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { useCampusDrives, resolveCampusDriveTiming } from "@/lib/studentDrives";
import { api, ApiError } from "@/lib/api";
import { warmUpEditor } from "@/lib/editorWarmup";
import { prefetchContestProblem } from "@/lib/contestProblemPrefetch";
import { formatIstDateTime } from "@/lib/datetime";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export function CampusDriveDetailContent({ driveSlug }: { driveSlug: string }) {
  const router = useRouter();
  const { status } = useAuthGuard(["user"]);
  const ready = status === "ready";
  const { campusDrives, loading, reload, clockOffsetMs } = useCampusDrives(ready);
  const [registering, setRegistering] = useState(false);
  const [startingRoundKey, setStartingRoundKey] = useState<string | null>(null);
  const cd = campusDrives.find((item) => item.slug === driveSlug) ?? null;

  const nowMs = Date.now() + clockOffsetMs;
  const timing = cd ? resolveCampusDriveTiming(cd, nowMs) : null;
  const nextTransitionMs = timing?.nextTransitionMs ?? null;

  useEffect(() => {
    if (!ready || nextTransitionMs === null) return;
    const delayMs = nextTransitionMs - (Date.now() + clockOffsetMs) + 250;
    if (delayMs <= 0 || delayMs > 86_400_000) return;
    const timer = window.setTimeout(() => {
      void reload();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [ready, nextTransitionMs, clockOffsetMs, reload]);

  if (!ready || (loading && campusDrives.length === 0)) {
    return <SessionLoader />;
  }

  if (!cd || !timing) {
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

  const {
    past,
    regStatus,
    nextRound: nextPendingRound,
    driveNotStartedYet,
    roundNotStartedYet,
    isLive,
    activeEndIso,
  } = timing;

  const countdownConfig: { label: string; targetIso: string; live: boolean } | null = driveNotStartedYet && cd.starts_at
    ? { label: "Drive starts in", targetIso: cd.starts_at, live: false }
    : roundNotStartedYet && nextPendingRound?.scheduled_at
    ? { label: `Round ${nextPendingRound.round_number} starts in`, targetIso: nextPendingRound.scheduled_at, live: false }
    : isLive && activeEndIso
    ? { label: "Drive live · Ends in", targetIso: activeEndIso, live: true }
    : !cd.is_registered && regStatus === "upcoming" && cd.registration_starts_at
    ? { label: "Registration opens in", targetIso: cd.registration_starts_at, live: false }
    : !cd.is_registered && regStatus === "open" && cd.registration_ends_at
    ? { label: "Registration closes in", targetIso: cd.registration_ends_at, live: true }
    : null;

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
        warmUpEditor();
        if (res.first_problem_id) {
          prefetchContestProblem(res.contest_slug, res.first_problem_id);
        }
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
                      · <CalendarDays className="h-3.5 w-3.5" /> {formatIstDateTime(cd.starts_at, true)}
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
              ) : regStatus === "open" ? (
                <button
                  type="button"
                  disabled={registering}
                  onClick={handleRegister}
                  className="inline-flex items-center gap-1.5 rounded-pill bg-accent-primary px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-primary-hover disabled:opacity-50"
                >
                  {registering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  Register for Drive
                </button>
              ) : regStatus === "upcoming" && cd.registration_starts_at ? (
                <HpPill tone="indigo" icon={Clock}>
                  Registration Opens {formatIstDateTime(cd.registration_starts_at, true)}
                </HpPill>
              ) : (
                <HpPill tone="rose" icon={XCircle}>Registration Closed</HpPill>
              )}
            </div>
          </div>

          {!past && (countdownConfig || (cd.is_registered && isLive) || (!cd.is_registered && regStatus === "open")) && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-control border border-border-subtle bg-elevated/60 px-4 py-3">
              {countdownConfig ? (
                <>
                  <div className="space-y-0.5">
                    <span className="inline-flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-text-muted">
                      <Clock className="h-3.5 w-3.5 text-indigo-500" aria-hidden />
                      {countdownConfig.label}
                    </span>
                    <p className="text-xs text-text-secondary">
                      {countdownConfig.live
                        ? `Closes ${formatIstDateTime(countdownConfig.targetIso, true)}`
                        : `Scheduled for ${formatIstDateTime(countdownConfig.targetIso, true)}`}
                    </p>
                  </div>
                  <CountdownTimer
                    targetIso={countdownConfig.targetIso}
                    clockOffsetMs={clockOffsetMs}
                    variant="raised"
                    onComplete={() => void reload()}
                  />
                </>
              ) : !cd.is_registered && regStatus === "open" ? (
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-300">
                  <Sparkles className="h-4 w-4" aria-hidden />
                  <span>Registration is open — click Register for Drive to unlock your scheduled rounds.</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                  <Sparkles className="h-4 w-4" aria-hidden />
                  <span>Drive window is live now — you can start your active round below.</span>
                </div>
              )}
            </div>
          )}

          {!cd.is_registered && regStatus === "closed" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>
                  {cd.registration_ends_at || cd.ends_at
                    ? `Registration closed on ${formatIstDateTime((cd.registration_ends_at ?? cd.ends_at)!, true)}.`
                    : "Registration for this placement drive has closed."}
                  {" "}Only registered candidates can attempt drive rounds.
                </span>
              </div>
            </div>
          )}

          {!cd.is_registered && !past && regStatus === "upcoming" && cd.registration_starts_at && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  Registration opens on {formatIstDateTime(cd.registration_starts_at, true)}
                  {cd.registration_ends_at ? ` · closes ${formatIstDateTime(cd.registration_ends_at, true)}.` : "."}
                </span>
              </div>
              {countdownConfig?.targetIso !== cd.registration_starts_at && (
                <span className="inline-flex items-center gap-1.5 text-2xs font-bold">
                  Opens in <CountdownTimer targetIso={cd.registration_starts_at} clockOffsetMs={clockOffsetMs} compact onComplete={() => void reload()} />
                </span>
              )}
            </div>
          )}

          {cd.registration_ends_at && !cd.is_registered && !past && regStatus === "open" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" />
                <span>Register before {formatIstDateTime(cd.registration_ends_at, true)} to participate.</span>
              </div>
              {Date.parse(cd.registration_ends_at) > nowMs && countdownConfig?.targetIso !== cd.registration_ends_at && (
                <span className="inline-flex items-center gap-1.5 text-2xs font-bold">
                  Closes in <CountdownTimer targetIso={cd.registration_ends_at} clockOffsetMs={clockOffsetMs} compact onComplete={() => void reload()} />
                </span>
              )}
            </div>
          )}

          <div className="space-y-3 pt-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Drive Rounds ({cd.rounds.length})
            </h3>
            {cd.rounds.map((r) => {
              const key = `${cd.slug}:${r.round_number}`;
              const done = (r.status === "completed" || r.marks_obtained !== null) && !r.proctoring_locked;
              const ended = Boolean(cd.drive_ended || r.drive_ended);
              const canResumeHere = r.can_resume !== false && !ended;
              const isResume = !r.proctoring_locked && !done && r.status === "in_progress" && canResumeHere;
              const roundOpenIso = r.scheduled_at ?? (driveNotStartedYet ? cd.starts_at : null);
              const roundOpenFuture = Boolean(roundOpenIso && Date.parse(roundOpenIso) > nowMs);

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
                          · Opens {formatIstDateTime(r.scheduled_at, true)}
                        </span>
                      )}
                      {done && r.round_type !== "soft_skills" && r.marks_obtained !== null && (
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
                    regStatus === "closed" ? (
                      <HpPill tone="rose" icon={Lock}>Registration Closed</HpPill>
                    ) : (
                      <HpPill tone="amber" icon={Lock}>Register First</HpPill>
                    )
                  ) : r.window_open === false && roundOpenIso ? (
                    <HpPill tone="indigo" icon={Clock}>
                      {roundOpenFuture ? (
                        <span className="inline-flex items-center gap-1.5">
                          Starts in <CountdownTimer targetIso={roundOpenIso} clockOffsetMs={clockOffsetMs} compact onComplete={() => void reload()} />
                        </span>
                      ) : (
                        `Scheduled (${formatIstDateTime(roundOpenIso, true)})`
                      )}
                    </HpPill>
                  ) : r.locked ? (
                    <HpPill tone="slate" icon={Lock}>Locked</HpPill>
                  ) : (
                    <button
                      type="button"
                      disabled={startingRoundKey === key}
                      onPointerEnter={() => {
                        if (r.round_type === "coding") {
                          warmUpEditor();
                          router.prefetch("/dashboard/assessments/coding");
                        } else if (r.round_type === "soft_skills") {
                          router.prefetch("/dashboard/soft-skills/session");
                        }
                      }}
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
