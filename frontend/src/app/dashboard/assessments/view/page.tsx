"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Loader2,
  Lock,
  Mic,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { VoiceVerificationGate } from "@/components/dashboard/voice/VoiceVerificationGate";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api, ApiError } from "@/lib/api";
import { prefetchContestProblem, seedContestProblems } from "@/lib/contestProblemPrefetch";
import { warmUpEditor } from "@/lib/editorWarmup";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { StudentCollegeAssessment } from "@/types/collegeAssessment";

function AssessmentDetailContent() {
  const { status } = useAuthGuard(["user"]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") ?? "";

  const [assessment, setAssessment] = useState<StudentCollegeAssessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingModule, setStartingModule] = useState<"enter" | "soft_skills" | "coding" | "interview" | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!slug) {
      setError("Assessment link is missing a valid identifier.");
      setLoading(false);
      return;
    }
    try {
      if (!silent) setLoading(true);
      const res = await api.get<{ assessment: StudentCollegeAssessment }>(
        `/assessments/${encodeURIComponent(slug)}`
      );
      setAssessment(res.assessment);
      setError(null);
    } catch (err) {
      if (!silent) setError(err instanceof ApiError ? err.message : "Could not load this assessment.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (status === "ready") load(false);
  }, [status, load]);

  // Real-time refresh when student waits for SuperAdmin to publish scores
  useEffect(() => {
    if (status !== "ready" || !assessment) return;
    const waitingPublication = !assessment.scores_published && (assessment.assignment_status === "completed" || assessment.modules_completed > 0);
    if (!waitingPublication) return;

    const timer = window.setInterval(() => {
      void load(true);
    }, 10_000);
    const onFocus = () => void load(true);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [status, assessment, load]);

  const handleEnterAssessment = async () => {
    if (!assessment) return;
    try {
      setStartingModule("enter");
      const res = await api.post<{
        target_stage: "soft_skills" | "coding" | "interview";
        is_resume?: boolean;
        soft_skill_slug?: string | null;
        contest_slug?: string | null;
        first_problem_id?: number | null;
        interview_slug?: string | null;
      }>(`/assessments/${encodeURIComponent(assessment.slug)}/enter`);

      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(
            `aptrun:launchpad-prefetch:${assessment.slug}`,
            JSON.stringify({
              contest_slug: res.contest_slug ?? null,
              first_problem_id: res.first_problem_id ?? null,
              interview_slug: res.interview_slug ?? null,
            })
          );
        } catch {
          /* ignore storage quota errors */
        }
      }

      if (res.contest_slug && res.first_problem_id) {
        warmUpEditor();
        prefetchContestProblem(res.contest_slug, res.first_problem_id);
        void api
          .get<{ problem_details?: Array<{ id: number; points: number; problem: import("@/types/problem").ProblemDetail }> }>(
            `/contests/${res.contest_slug}?include_details=1`
          )
          .then((detail) => {
            if (detail?.problem_details) seedContestProblems(res.contest_slug as string, detail.problem_details);
          })
          .catch(() => undefined);
      }

      if (res.target_stage === "soft_skills" && res.soft_skill_slug) {
        router.push(
          `/dashboard/soft-skills/session?slug=${encodeURIComponent(res.soft_skill_slug)}&assessment=${encodeURIComponent(assessment.slug)}`
        );
        return;
      }

      if (res.target_stage === "coding" && res.contest_slug) {
        if (!res.first_problem_id) {
          toast.error("No coding questions are configured in this round yet.");
          setStartingModule(null);
          return;
        }
        router.push(
          `/dashboard/assessments/coding?assessment=${encodeURIComponent(assessment.slug)}&slug=${encodeURIComponent(res.contest_slug)}&contestProblemId=${res.first_problem_id}`
        );
        return;
      }

      if (res.target_stage === "interview" && res.interview_slug) {
        router.push(
          `/dashboard/interviews/session?slug=${encodeURIComponent(res.interview_slug)}&assessment=${encodeURIComponent(assessment.slug)}`
        );
        return;
      }

      toast.error("Unable to determine the next round.");
      setStartingModule(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Unable to enter assessment.");
      setStartingModule(null);
      void load();
    }
  };

  if (status !== "ready" || loading) return <SessionLoader />;

  if (error || !assessment) {
    return (
      <DashboardShell
        role="user"
        title="Campus Assessment"
        subtitle="Assessment unavailable"
        back={{ href: "/dashboard/assessments", label: "Campus Assessments" }}
      >
        <div className="rounded-panel border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700">
          {error ?? "Assessment not found."}
        </div>
      </DashboardShell>
    );
  }

  const ss = assessment.modules.soft_skills;
  const coding = assessment.modules.coding;
  const iv = assessment.modules.interview;
  const blockedByProctoring = Boolean(assessment.blocked_by_proctoring);
  const abandonedLocked = Boolean(assessment.abandoned_locked);
  const reaccessGranted = Boolean(assessment.reaccess_granted);
  const scoresPublished = Boolean(assessment.scores_published);
  const passedOverall =
    scoresPublished &&
    !blockedByProctoring &&
    assessment.overall_score_percent !== null &&
    assessment.overall_score_percent >= assessment.passing_score_percent;

  const canEnterAssessment =
    !blockedByProctoring &&
    !abandonedLocked &&
    assessment.is_open &&
    !assessment.campaign_locked &&
    assessment.assignment_status !== "completed";

  const mainStageContent = (
    <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard/assessments"
            className="inline-flex items-center gap-1.5 rounded-pill border border-border-subtle bg-surface px-3.5 py-1.5 text-xs font-bold text-text-secondary shadow-subtle transition-all duration-150 hover:-translate-x-0.5 hover:border-indigo-500/40 hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Campus Assessments
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Dual-Camera Proctored · Single Sitting
          </span>
        </div>

        {abandonedLocked && (
          <div
            data-testid="assessment-abandoned-locked-banner"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-panel border border-rose-500/45 bg-rose-500/10 px-5 py-4 text-xs text-rose-800 dark:text-rose-200 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 shrink-0 mt-0.5 text-rose-600" />
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-rose-700 dark:text-rose-200">
                  Assessment Locked — Contact Admin / SuperAdmin for Re-access
                </p>
                <p className="font-medium leading-relaxed opacity-90">
                  {assessment.abandoned_lock_reason ||
                    "You exited or left this assessment before completing all rounds in one continuous sitting. Pausing between rounds is disabled. Contact Admin or SuperAdmin to unlock re-access."}
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/assessments"
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-pill border border-rose-500/40 bg-surface px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 shrink-0"
            >
              Back to Assessments
            </Link>
          </div>
        )}

        {reaccessGranted && !abandonedLocked && !blockedByProctoring && assessment.assignment_status !== "completed" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200">
            <div className="flex items-center gap-2.5 font-bold">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                SuperAdmin granted re-access. Click Resume Assessment below to finish all remaining rounds in one sitting.
              </span>
            </div>
          </div>
        )}

        {blockedByProctoring && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-panel border border-rose-500/40 bg-rose-500/10 px-4 py-3.5 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-start gap-2.5">
              <Lock className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="space-y-0.5">
                <p className="font-extrabold">Assessment Blocked &amp; Closed (Score: 0%)</p>
                <p className="font-medium opacity-90">
                  A proctoring violation locked this attempt. All rounds in this assessment are blocked, and your next Launchpad assessment has been unlocked automatically.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/assessments"
              className="inline-flex items-center justify-center gap-1.5 rounded-pill bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white shrink-0"
            >
              Open Next Assessment
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {assessment.campaign_locked && assessment.campaign_lock_reason && (
          <div className="flex items-center gap-2.5 rounded-panel border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-bold text-amber-800 dark:text-amber-200">
            <Lock className="h-4 w-4 shrink-0" />
            <span>{assessment.campaign_lock_reason}</span>
          </div>
        )}

        {/* Overall Scorecard Banner */}
        <div className="relative overflow-hidden rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-50/50 via-surface to-emerald-50/30 p-6 shadow-[0_12px_32px_-12px_rgba(79,70,229,0.16),0_2px_8px_-2px_rgba(15,23,42,0.05)] flex flex-wrap items-center justify-between gap-4 transition-all duration-300 hover:shadow-[0_16px_38px_-14px_rgba(79,70,229,0.22)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500" />
          <div className="space-y-1.5 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-pill border px-2.5 py-0.5 text-[11px] font-bold uppercase",
                  assessment.assignment_status === "completed" && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
                  assessment.assignment_status === "in_progress" && "border-amber-500/30 bg-amber-500/10 text-amber-700",
                  assessment.assignment_status === "assigned" && "border-indigo-500/30 bg-indigo-500/10 text-indigo-700"
                )}
              >
                {assessment.assignment_status.replace("_", " ")}
              </span>
              {!assessment.is_open && (
                <span className="rounded-pill bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                  Window Closed / Upcoming
                </span>
              )}
              {assessment.enforce_sequence && (
                <span className="inline-flex items-center gap-1 rounded-pill bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                  <Lock className="h-3 w-3" /> Complete rounds in sequence
                </span>
              )}
            </div>
            <p className="text-xs text-text-muted tabular-nums">
              {assessment.modules_completed} of {assessment.modules_total} rounds completed &middot; Passing Benchmark:{" "}
              <strong className="text-primary">{assessment.passing_score_percent}%</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-right tabular-nums">
              <div className="text-[11px] font-bold uppercase text-text-muted">Overall Score</div>
              <div className="flex items-center justify-end gap-1.5 text-2xl font-extrabold text-primary">
                <Trophy className="h-5 w-5 text-amber-500" />
                {scoresPublished && assessment.overall_score_percent !== null
                  ? `${assessment.overall_score_percent}%`
                  : assessment.modules_completed > 0 || assessment.assignment_status === "completed"
                    ? "Under Review"
                    : "Pending"}
              </div>
              {scoresPublished && assessment.overall_score_percent !== null && (
                <div className={cn("text-[11px] font-bold", passedOverall ? "text-emerald-600" : "text-amber-600")}>
                  {passedOverall ? "Qualified" : "Below Benchmark"}
                </div>
              )}
              {!scoresPublished && (assessment.modules_completed > 0 || assessment.assignment_status === "completed") && (
                <div data-testid="student-scores-pending-badge" className="text-[11px] font-bold text-amber-600">
                  Awaiting SuperAdmin Publication
                </div>
              )}
              {scoresPublished && (assessment.score_deduction_percent ?? 0) > 0 && (
                <div
                  data-testid="student-score-adjustment-badge"
                  className="text-[10px] font-bold text-rose-600"
                  title={assessment.score_adjustment_reason ?? undefined}
                >
                  Penalty -{assessment.score_deduction_percent}%
                  {assessment.raw_overall_score_percent != null ? ` (from ${assessment.raw_overall_score_percent}%)` : ""}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => void load(false)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill border border-border-subtle bg-surface-muted px-3.5 py-2 text-xs font-bold text-text-secondary transition-all duration-150 hover:border-indigo-500/40 hover:bg-surface-hover hover:text-primary active:scale-[0.98]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Scores
            </button>
            {canEnterAssessment && (
              <button
                type="button"
                disabled={startingModule !== null}
                onClick={handleEnterAssessment}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {startingModule !== null ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                {reaccessGranted ? "Resume Assessment (One Sitting)" : "Start Assessment Flow (One Sitting)"}
              </button>
            )}
          </div>
        </div>

        {scoresPublished && (assessment.score_deduction_percent ?? 0) > 0 && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
            <span>
              <strong>Proctoring Score Adjustment:</strong> -{assessment.score_deduction_percent}% deducted by SuperAdmin
              {assessment.score_adjustment_reason ? ` (${assessment.score_adjustment_reason})` : ""}.
            </span>
          </div>
        )}

        {!abandonedLocked && !blockedByProctoring && assessment.assignment_status !== "completed" && (
          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-4 py-3 text-xs text-text-secondary flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-primary font-bold">Single-Sitting Proctored Policy:</strong> Clicking start launches all enabled rounds back-to-back on one locked proctored screen (Soft Skills &rarr; Coding &rarr; AI Interview). Leaving or closing the assessment mid-way will immediately lock your attempt until SuperAdmin grants re-access.
            </p>
          </div>
        )}

        {/* Single-Sitting Flow Stepper */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 rounded-2xl border border-border-subtle bg-surface/80 p-3.5 shadow-subtle">
          {[
            {
              show: ss.enabled,
              num: 1,
              label: "Soft Skills",
              done: ss.enabled && ss.completed,
              active: ss.enabled && !ss.completed && !abandonedLocked && !blockedByProctoring,
            },
            {
              show: coding.enabled,
              num: ss.enabled ? 2 : 1,
              label: "Coding Round",
              done: coding.enabled && coding.completed,
              active: (!ss.enabled || ss.completed) && coding.enabled && !coding.completed && !abandonedLocked && !blockedByProctoring,
            },
            {
              show: iv.enabled,
              num: (ss.enabled ? 1 : 0) + (coding.enabled ? 1 : 0) + 1,
              label: "AI Interview",
              done: iv.enabled && iv.completed,
              active: (!ss.enabled || ss.completed) && (!coding.enabled || coding.completed) && iv.enabled && !iv.completed && !abandonedLocked && !blockedByProctoring,
            },
          ]
            .filter((step) => step.show)
            .map((step) => (
              <div
                key={step.label}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs transition-all",
                  step.done
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800"
                    : step.active
                      ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-800 shadow-xs"
                      : abandonedLocked || blockedByProctoring
                        ? "border-rose-500/30 bg-rose-500/5 text-rose-700"
                        : "border-border-subtle bg-surface-muted/40 text-text-muted"
                )}
              >
                <div className="flex items-center gap-2 font-bold">
                  <span
                    className={cn(
                      "inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold",
                      step.done
                        ? "bg-emerald-600 text-white"
                        : step.active
                          ? "bg-indigo-600 text-white"
                          : abandonedLocked || blockedByProctoring
                            ? "bg-rose-600 text-white"
                            : "bg-surface text-text-muted border border-border-subtle"
                    )}
                  >
                    {step.num}
                  </span>
                  <span>{step.label}</span>
                </div>
                <span className="text-[10px] font-extrabold uppercase">
                  {step.done
                    ? "Submitted"
                    : abandonedLocked || blockedByProctoring
                      ? "Locked"
                      : step.active
                        ? "Next Up"
                        : "Auto-Starts"}
                </span>
              </div>
            ))}
        </div>

        {/* Stage Cards */}
        <div className="grid gap-5 md:grid-cols-3">
          {ss.enabled && (
            <div className="group relative overflow-hidden flex flex-col justify-between rounded-2xl border border-blue-500/25 bg-gradient-to-br from-blue-50/60 via-surface to-indigo-50/30 p-5 shadow-[0_12px_28px_-14px_rgba(59,130,246,0.22)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-blue-500/50 hover:shadow-[0_20px_38px_-14px_rgba(59,130,246,0.3)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-500 to-indigo-500" />
              <div className="space-y-3 pt-0.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-pill bg-blue-500/10 px-2.5 py-1 text-xs font-bold text-blue-700">
                    <Sparkles className="h-3.5 w-3.5" /> Soft Skills
                  </span>
                  <span className="text-xs font-bold text-text-muted">Weight: {ss.weight}%</span>
                </div>
                <h3 className="text-sm font-extrabold text-primary">{ss.title}</h3>
                <div className="flex items-center gap-3 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {ss.duration_minutes} mins
                  </span>
                  <span>Pass: {ss.pass_percentage}%</span>
                </div>
                {blockedByProctoring ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-rose-500/10 p-2.5 text-xs font-bold text-rose-700">
                    <Lock className="h-3.5 w-3.5" /> Locked by Proctoring (Score: 0%)
                  </div>
                ) : ss.completed ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 p-2.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    {scoresPublished && ss.score_percent !== null
                      ? `Completed: ${ss.score_percent}%`
                      : "Submitted — Result Under Review"}
                  </div>
                ) : null}
              </div>

              {blockedByProctoring ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-700" title="Blocked due to suspicious activity. If this happened by mistake, please contact AptRun Support.">
                  <Lock className="h-3.5 w-3.5" />
                  Blocked · Suspicious Activity
                </div>
              ) : ss.completed ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Submitted (No Re-attempt)
                </div>
              ) : abandonedLocked ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-700">
                  <Lock className="h-3.5 w-3.5" />
                  Locked · Contact Admin
                </div>
              ) : (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-indigo-500/25 bg-indigo-500/10 px-4 py-2 text-xs font-bold text-indigo-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  {reaccessGranted && ss.in_progress ? "Resumes from Top Button" : "Round 1 · Starts from Top CTA"}
                </div>
              )}
            </div>
          )}

          {coding.enabled && (
            <div className="group relative overflow-hidden flex flex-col justify-between rounded-2xl border border-violet-500/25 bg-gradient-to-br from-violet-50/60 via-surface to-fuchsia-50/25 p-5 shadow-[0_12px_28px_-14px_rgba(139,92,246,0.22)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-violet-500/50 hover:shadow-[0_20px_38px_-14px_rgba(139,92,246,0.3)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-violet-500 to-fuchsia-500" />
              <div className="space-y-3 pt-0.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-pill bg-violet-500/10 px-2.5 py-1 text-xs font-bold text-violet-700">
                    <Code2 className="h-3.5 w-3.5" /> Coding Test
                  </span>
                  <span className="text-xs font-bold text-text-muted">Weight: {coding.weight}%</span>
                </div>
                <h3 className="text-sm font-extrabold text-primary">{coding.title}</h3>
                {blockedByProctoring ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-rose-500/10 p-2.5 text-xs font-bold text-rose-700">
                    <Lock className="h-3.5 w-3.5" /> Locked by Proctoring (Score: 0%)
                  </div>
                ) : coding.locked ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-surface-muted p-2.5 text-xs text-text-muted">
                    <Lock className="h-3.5 w-3.5" /> Auto-starts immediately on the same screen after Soft Skills.
                  </div>
                ) : coding.completed ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 p-2.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    {scoresPublished && coding.score_percent !== null
                      ? `Score: ${coding.score_percent}% (${coding.points ?? 0}/${coding.max_points ?? 0} pts)`
                      : "Submitted — Result Under Review"}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">Runs seamlessly inside your continuous proctored workspace.</p>
                )}
              </div>

              {blockedByProctoring ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-700" title="Blocked due to suspicious activity. If this happened by mistake, please contact AptRun Support.">
                  <Lock className="h-3.5 w-3.5" />
                  Blocked · Suspicious Activity
                </div>
              ) : coding.completed ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Submitted (No Re-attempt)
                </div>
              ) : abandonedLocked ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-700">
                  <Lock className="h-3.5 w-3.5" />
                  Locked · Contact Admin
                </div>
              ) : (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-border-subtle bg-surface-muted px-4 py-2 text-xs font-bold text-text-secondary">
                  <Lock className="h-3.5 w-3.5" />
                  {reaccessGranted && coding.in_progress
                    ? "Resumes from Top CTA"
                    : ss.enabled
                      ? "Auto-starts after Round 1"
                      : "Starts from Top CTA"}
                </div>
              )}
            </div>
          )}

          {iv.enabled && (
            <div className="group relative overflow-hidden flex flex-col justify-between rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-50/60 via-surface to-teal-50/25 p-5 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.22)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-emerald-500/50 hover:shadow-[0_20px_38px_-14px_rgba(16,185,129,0.3)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <div className="space-y-3 pt-0.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-pill bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    <Mic className="h-3.5 w-3.5" /> AI Interview
                  </span>
                  <span className="text-xs font-bold text-text-muted">Weight: {iv.weight}%</span>
                </div>
                <h3 className="text-sm font-extrabold text-primary">{iv.title}</h3>
                {blockedByProctoring ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-rose-500/10 p-2.5 text-xs font-bold text-rose-700">
                    <Lock className="h-3.5 w-3.5" /> Locked by Proctoring (Score: 0%)
                  </div>
                ) : iv.locked ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-surface-muted p-2.5 text-xs text-text-muted">
                    <Lock className="h-3.5 w-3.5" /> Auto-starts on the same proctored screen right after previous rounds.
                  </div>
                ) : iv.completed ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 p-2.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    {!scoresPublished
                      ? "Submitted — Result Under Review"
                      : iv.scoring_pending
                        ? "Submitted — AI evaluation in progress"
                        : `Completed: ${iv.score_percent ?? 0}%`}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">Voice-based AI technical &amp; HR interview round.</p>
                )}
              </div>

              {blockedByProctoring ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-700" title="Blocked due to suspicious activity. If this happened by mistake, please contact AptRun Support.">
                  <Lock className="h-3.5 w-3.5" />
                  Blocked · Suspicious Activity
                </div>
              ) : iv.completed ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Submitted (No Re-attempt)
                </div>
              ) : abandonedLocked ? (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-700">
                  <Lock className="h-3.5 w-3.5" />
                  Locked · Contact Admin
                </div>
              ) : (
                <div className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-pill border border-border-subtle bg-surface-muted px-4 py-2 text-xs font-bold text-text-secondary">
                  <Lock className="h-3.5 w-3.5" />
                  {reaccessGranted && iv.in_progress
                    ? "Resumes from Top CTA"
                    : "Auto-starts after Coding / Soft Skills"}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
  );

  const requiresVoiceGate = iv.enabled && !blockedByProctoring && assessment.assignment_status !== "completed";

  return (
    <DashboardShell
      role="user"
      title={assessment.title}
      subtitle={assessment.description ?? "Complete every enabled stage below to finalize your scorecard."}
      back={{ href: "/dashboard/assessments", label: "Campus Assessments" }}
    >
      {requiresVoiceGate ? (
        <VoiceVerificationGate
          surfaceLabel="Launchpad Program"
          returnTo={`/dashboard/assessments/view?slug=${encodeURIComponent(assessment.slug)}`}
        >
          {mainStageContent}
        </VoiceVerificationGate>
      ) : (
        mainStageContent
      )}
    </DashboardShell>
  );
}

export default function StudentAssessmentDetailPage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <AssessmentDetailContent />
    </Suspense>
  );
}
