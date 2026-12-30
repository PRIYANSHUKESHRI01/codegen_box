"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { Swords, Trophy, CheckCircle2, ArrowRight, Loader2, Lock, Brain, Database, Clock, Target, Eye } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { CountdownTimer } from "@/components/dashboard/student/CountdownTimer";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ContestProblemRow, contestProblemHref } from "@/components/contests/ContestProblemRow";
import { DailyChallengeLogo } from "@/components/contests/DailyChallenge";
import { prefetchContestProblem } from "@/lib/contestProblemPrefetch";
import { warmUpEditor } from "@/lib/editorWarmup";
import type { ContestDetail, ContestLeaderboard } from "@/types/liveContest";
import { useToast } from "@/lib/toast";

type Tab = "problems" | "leaderboard";

export default function ContestDetailPage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <ContestDetailPageContent />
    </Suspense>
  );
}

function ContestDetailPageContent() {
  const { status } = useAuthGuard(["user"]);
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") ?? "";
  const assessmentSlug = searchParams.get("assessment") ?? "";
  const router = useRouter();
  const backHref = assessmentSlug
    ? `/dashboard/assessments/view?slug=${encodeURIComponent(assessmentSlug)}`
    : "/dashboard/contests";

  const [contest, setContest] = useState<ContestDetail | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "not_found">("loading");
  const [tab, setTab] = useState<Tab>("problems");
  const [leaderboard, setLeaderboard] = useState<ContestLeaderboard | null>(null);
  const [registering, setRegistering] = useState(false);
  // The problem being opened (a contest problem id, or "start" for the big button): pressing answers at once, then the screen follows.
  const [opening, setOpening] = useState<number | "start" | null>(null);

  const triggerToast = useToast();

  const loadContest = () => {
    api
      .get<ContestDetail>(`/contests/${slug}`)
      .then((res) => {
        if (assessmentSlug || res.contest_type === "college_assessment") {
          router.replace(
            assessmentSlug
              ? `/dashboard/assessments/view?slug=${encodeURIComponent(assessmentSlug)}`
              : "/dashboard/assessments"
          );
          return;
        }
        setContest(res);
        setLoadState("ready");
      })
      .catch((err) => {
        setLoadState(err instanceof ApiError && err.status === 404 ? "not_found" : "ready");
      });
  };

  useEffect(() => {
    if (status !== "ready") return;
    if (assessmentSlug) {
      router.replace(`/dashboard/assessments/view?slug=${encodeURIComponent(assessmentSlug)}`);
      return;
    }
    // An address with no contest in it (a bookmark, an old link) has nothing to load — say so instead of "Loading contest…" for ever.
    if (!slug) {
      setLoadState("not_found");
      return;
    }
    loadContest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, slug, assessmentSlug]);

  // If the next screen has not appeared after a while (a dropped connection, a blocked navigation) the press must not stay stuck.
  useEffect(() => {
    if (opening === null) return;
    const id = window.setTimeout(() => setOpening(null), 12_000);
    return () => window.clearTimeout(id);
  }, [opening]);

  useEffect(() => {
    if (tab !== "leaderboard" || !slug) return;
    api
      .get<ContestLeaderboard>(`/contests/${slug}/leaderboard`)
      .then(setLeaderboard)
      .catch(() => setLeaderboard(null));
  }, [tab, slug]);

  if (status !== "ready" || loadState === "loading") {
    return <SessionLoader label={status !== "ready" ? undefined : "Loading contest..."} />;
  }

  if (loadState === "not_found" || !contest) {
    return (
      <DashboardShell
        role="user"
        title="Contest not found"
        back={assessmentSlug ? { href: backHref, label: "Campus Assessment" } : undefined}
      >
        <div className="p-10 text-center text-sm text-text-muted">
          This contest doesn&apos;t exist or isn&apos;t published.{" "}
          <Link href={backHref} className="text-accent-primary hover:underline">
            {assessmentSlug ? "Back to Campus Assessment" : "Back to contests"}
          </Link>
        </div>
      </DashboardShell>
    );
  }

  const handleRegister = async () => {
    setRegistering(true);
    try {
      await api.post(`/contests/${contest.slug}/register`);
      triggerToast("You're registered!");
      loadContest();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to register.", "error");
    } finally {
      setRegistering(false);
    }
  };

  const handleUnregister = async () => {
    setRegistering(true);
    try {
      await api.delete(`/contests/${contest.slug}/register`);
      triggerToast("Unregistered.");
      loadContest();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to unregister.", "error");
    } finally {
      setRegistering(false);
    }
  };

  const openProblem = (contestProblemId: number, key: number | "start" = contestProblemId) => {
    if (opening !== null) return;
    setOpening(key);
    prefetchContestProblem(contest.slug, contestProblemId);
    const base = contestProblemHref(contest.slug, contestProblemId);
    router.push(assessmentSlug ? `${base}&assessment=${encodeURIComponent(assessmentSlug)}` : base);
  };

  const minutesFromNow = Math.round((new Date(contest.start_at).getTime() - Date.now()) / 60000);
  const minutesToEnd = Math.round((new Date(contest.end_at).getTime() - Date.now()) / 60000);
  const isSoftSkills = contest.contest_format === "soft_skills";
  const ss = contest.soft_skill_assessment;
  const softSkillSessionHref = ss
    ? `/dashboard/soft-skills/session?slug=${encodeURIComponent(ss.slug)}&contest=${encodeURIComponent(contest.slug)}`
    : null;
  const softSkillResultHref =
    ss && ss.completed_session_ids && ss.completed_session_ids.length > 0
      ? `/dashboard/soft-skills/view?sessionId=${ss.completed_session_ids[0]}&contest=${encodeURIComponent(contest.slug)}`
      : null;

  return (
    <DashboardShell
      role="user"
      title={contest.title}
      subtitle={contest.description ?? undefined}
      back={assessmentSlug ? { href: backHref, label: "Campus Assessment" } : undefined}
    >
      {/* Header card */}
      <div className="p-5 sm:p-6 rounded-panel bg-surface border border-border-subtle shadow-subtle flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          {contest.contest_type === "daily" ? (
            <DailyChallengeLogo size="md" className="ring-border-subtle" />
          ) : (
            <div className="w-12 h-12 rounded-panel bg-accent-primary/10 border border-accent-primary/25 flex items-center justify-center text-accent-primary shrink-0">
              {isSoftSkills ? <Brain className="w-6 h-6" /> : contest.contest_format === "sql" ? <Database className="w-6 h-6" /> : <Swords className="w-6 h-6" />}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              {contest.contest_type === "daily" && (
                <span className="px-2 py-0.5 text-3xs font-bold uppercase rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-300 border border-sky-500/25">
                  Daily
                </span>
              )}
              {isSoftSkills && (
                <span className="px-2 py-0.5 text-3xs font-bold uppercase rounded-full bg-violet-500/10 text-violet-500 border border-violet-500/25">
                  Soft Skills
                </span>
              )}
              {contest.contest_format === "sql" && (
                <span className="px-2 py-0.5 text-3xs font-bold uppercase rounded-full bg-sky-500/10 text-sky-500 border border-sky-500/25">
                  SQL
                </span>
              )}
              {contest.contest_format === "coding_sql" && (
                <span className="px-2 py-0.5 text-3xs font-bold uppercase rounded-full bg-teal-500/10 text-teal-500 border border-teal-500/25">
                  Coding + SQL
                </span>
              )}
              {contest.is_rated && (
                <span className="px-2 py-0.5 text-3xs font-bold uppercase rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/25">
                  Rated
                </span>
              )}
              <span className="text-xs text-text-muted">
                {isSoftSkills && ss
                  ? `${ss.question_count} MCQs · ${ss.duration_minutes} min · Pass ${ss.pass_percentage ?? 60}%`
                  : `${contest.problem_count} problems · ${contest.total_points} points`}
              </span>
            </div>
            <div className="text-xs text-text-muted">
              {new Date(contest.start_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
              {" – "}
              {new Date(contest.end_at).toLocaleString("en-IN", { hour: "numeric", minute: "2-digit" })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!contest.has_ended && (
            <div className="text-center">
              <span className="text-3xs uppercase tracking-wider text-text-muted font-semibold block mb-1">
                {contest.has_started ? "Ends in" : "Starts in"}
              </span>
              <CountdownTimer minutesFromNow={contest.has_started ? minutesToEnd : minutesFromNow} />
            </div>
          )}

          {isSoftSkills && ss && contest.has_started && !contest.has_ended ? (
            contest.is_registered ? (
              ss.can_attempt !== false && softSkillSessionHref ? (
                <Link
                  href={softSkillSessionHref}
                  className="px-5 py-2.5 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold transition-all duration-150 shadow-subtle hover:shadow-glow flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>{ss.in_progress_session_id ? "Resume Soft Skills Test" : "Start Soft Skills Test"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : softSkillResultHref ? (
                <Link
                  href={softSkillResultHref}
                  className="px-4 py-2.5 rounded-btn bg-elevated hover:bg-surface-hover border border-border-strong text-xs font-bold text-primary flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Result</span>
                </Link>
              ) : null
            ) : (
              <button
                onClick={handleRegister}
                disabled={registering}
                className="px-4 py-2.5 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold transition-all shadow-subtle hover:shadow-glow disabled:opacity-60 flex items-center gap-1.5"
              >
                {registering ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Register</span>}
              </button>
            )
          ) : contest.is_registered ? (
            contest.has_started && !contest.has_ended ? (
              // The one thing a registered student actually needs once the
              // contest goes live: a single obvious way in, instead of
              // having to scroll to the problem list and pick a row
              // themselves. Jumps to the first problem by display_order —
              // same one the problems tab lists first.
              contest.problems && contest.problems.length > 0 && (
                <button
                  onClick={() => openProblem(contest.problems![0].id, "start")}
                  onPointerEnter={() => {
                    prefetchContestProblem(contest.slug, contest.problems![0].id);
                    warmUpEditor();
                    router.prefetch(contestProblemHref(contest.slug, contest.problems![0].id));
                  }}
                  disabled={opening !== null}
                  aria-busy={opening === "start"}
                  className={cn(
                    "px-5 py-2.5 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold transition-all duration-150 shadow-subtle hover:shadow-glow flex items-center gap-1.5 whitespace-nowrap",
                    "active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                    opening === "start" && "scale-[0.97]",
                    opening !== null && opening !== "start" && "opacity-60"
                  )}
                >
                  {opening === "start" ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
                      <span>Opening…</span>
                    </>
                  ) : (
                    <>
                      <span>Start Contest</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )
            ) : (
              // Backend only allows unregistering before start — once
              // live, the register/unregister action disappears entirely
              // rather than offering a button that would just 422.
              !contest.has_started && (
                <button
                  onClick={handleUnregister}
                  disabled={registering}
                  className="px-4 py-2.5 rounded-btn bg-elevated hover:bg-surface-hover border border-border-strong text-xs font-bold text-primary transition-all disabled:opacity-60"
                >
                  {registering ? "..." : "Unregister"}
                </button>
              )
            )
          ) : (
            !contest.has_ended && contest.registration && contest.registration.state !== "open" ? (
              // The Daily Challenge is a scheduled event: its sign-up window opens 15 h before the start and closes 1 min before it.
              <span className="inline-flex items-center gap-1.5 rounded-btn border border-border-strong bg-elevated px-4 py-2.5 text-xs font-bold text-text-secondary">
                <Lock className="h-3.5 w-3.5" aria-hidden />
                {contest.registration.state === "not_open"
                  ? `Registration opens ${new Date(contest.registration.opens_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", hour: "numeric", minute: "2-digit" })} IST`
                  : "Registration closed"}
              </span>
            ) : (
              !contest.has_ended && (
              // Registration stays open through the whole live window
              // (backend allows it any time before end_at), not just
              // before start.
              <button
                onClick={handleRegister}
                disabled={registering}
                className="px-4 py-2.5 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold transition-all shadow-subtle hover:shadow-glow disabled:opacity-60 flex items-center gap-1.5"
              >
                {registering ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Register</span>}
              </button>
              )
            )
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-btn bg-surface border border-border-subtle shadow-subtle w-fit">
        {((assessmentSlug || contest.contest_type === "college_assessment") ? (["problems"] as Tab[]) : (["problems", "leaderboard"] as Tab[])).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "px-4 py-2 rounded-control text-xs font-bold capitalize transition-all",
              tab === t ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
            )}
          >
            {t === "problems" && isSoftSkills ? "Soft Skills Test" : t}
          </button>
        ))}
      </div>

      {tab === "problems" ? (
        isSoftSkills && ss ? (
          <div className="rounded-panel bg-surface border border-border-subtle shadow-subtle p-6 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-control bg-elevated border border-border-subtle">
                <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">Questions</span>
                <p className="text-xl font-black text-primary mt-0.5">{ss.question_count} MCQs</p>
              </div>
              <div className="p-3.5 rounded-control bg-elevated border border-border-subtle">
                <span className="text-3xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Duration
                </span>
                <p className="text-xl font-black text-primary mt-0.5">{ss.duration_minutes} min</p>
              </div>
              <div className="p-3.5 rounded-control bg-elevated border border-border-subtle">
                <span className="text-3xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
                  <Target className="w-3 h-3" /> Pass Target
                </span>
                <p className="text-xl font-black text-primary mt-0.5">{ss.pass_percentage ?? 60}%</p>
              </div>
              <div className="p-3.5 rounded-control bg-elevated border border-border-subtle">
                <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">Your Best Score</span>
                <p className="text-xl font-black text-primary mt-0.5">
                  {ss.best_score_percent !== null && ss.best_score_percent !== undefined ? `${Math.round(ss.best_score_percent)}%` : "—"}
                </p>
              </div>
            </div>

            {!contest.has_started ? (
              <div className="p-6 rounded-control bg-elevated/60 border border-border-subtle text-center space-y-2">
                <Lock className="w-5 h-5 text-text-muted mx-auto" />
                <p className="text-xs text-text-secondary">
                  The Soft Skills test opens automatically when this contest starts. Register now so you&apos;re ready.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-subtle">
                <div className="text-xs text-text-secondary">
                  Attempts taken: <strong className="text-primary">{ss.attempts_taken ?? 0}</strong>
                  {ss.max_attempts !== null && <> / {ss.max_attempts}</>}
                  {ss.passed && (
                    <span className="ml-2 inline-flex items-center gap-1 text-emerald-500 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {softSkillResultHref && (
                    <Link
                      href={softSkillResultHref}
                      className="px-4 py-2 rounded-btn bg-elevated hover:bg-surface-hover border border-border-strong text-xs font-bold text-primary inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Latest Result
                    </Link>
                  )}
                  {!contest.has_ended && contest.is_registered && ss.can_attempt !== false && softSkillSessionHref && (
                    <Link
                      href={softSkillSessionHref}
                      className="px-5 py-2 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-subtle"
                    >
                      <span>{ss.in_progress_session_id ? "Resume Soft Skills Test" : "Start Soft Skills Test"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : !contest.has_started ? (
          <div className="p-10 rounded-panel bg-surface border border-border-subtle text-center space-y-2">
            <Lock className="w-6 h-6 text-text-muted mx-auto" />
            <p className="text-sm text-text-secondary">
              Problems are hidden until the contest starts — register now so you&apos;re ready.
            </p>
          </div>
        ) : (
          <div className="rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden divide-y divide-border-subtle" role="list" aria-label="Contest problems">
            {contest.problems?.map((cp, i) => (
              <div role="listitem" key={cp.id}>
                <ContestProblemRow
                  contestSlug={contest.slug}
                  contestProblemId={cp.id}
                  index={i}
                  title={cp.problem.title}
                  difficulty={cp.problem.difficulty}
                  problemType={cp.problem.problem_type}
                  points={cp.points}
                  opening={opening === cp.id}
                  disabled={!contest.has_started || (opening !== null && opening !== cp.id)}
                  onOpen={(id) => openProblem(id)}
                />
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-elevated/80 border-b border-border-subtle text-2xs font-mono uppercase tracking-wider text-text-muted">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Coder</th>
                  <th className="py-3 px-4">Score</th>
                  <th className="py-3 px-4">Penalty</th>
                  {leaderboard?.is_finalized && <th className="py-3 px-4 text-right">Rating Δ</th>}
                </tr>
              </thead>
              <tbody>
                {!leaderboard || leaderboard.leaderboard.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-text-muted">
                      No submissions yet.
                    </td>
                  </tr>
                ) : (
                  leaderboard.leaderboard.map((row) => (
                    <tr key={row.user.id} className="border-b border-border-subtle hover:bg-surface-hover/60">
                      <td className="py-3 px-4 font-mono font-bold text-sm">#{row.rank}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-primary text-sm">{row.user.name}</div>
                        <div className="text-2xs text-text-muted font-mono">@{row.user.handle}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-primary">{row.score}</td>
                      <td className="py-3 px-4 font-mono text-text-secondary">{row.penalty_minutes}m</td>
                      {leaderboard.is_finalized && (
                        <td className="py-3 px-4 text-right font-mono font-bold">
                          {row.rating_after !== null && row.rating_before !== null && (
                            <span className={cn(row.rating_after - row.rating_before >= 0 ? "text-status-success" : "text-status-danger")}>
                              {row.rating_after - row.rating_before >= 0 ? "+" : ""}
                              {row.rating_after - row.rating_before}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
