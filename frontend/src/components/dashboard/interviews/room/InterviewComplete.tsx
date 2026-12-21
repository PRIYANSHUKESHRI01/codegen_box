"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, Mail, RefreshCw, RotateCcw, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp, Trophy, UserCheck } from "lucide-react";
import { Wordmark } from "@/components/brand/Logo";
import { ScoreRing } from "@/components/dashboard/vaultAi/vaultKit";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { cn } from "@/lib/utils";
import type { InterviewResult } from "@/types/interview";
import { AptRunOrb } from "./AptRunOrb";
import { RoomBackdrop } from "./RoomBackdrop";
import { StudySummary } from "./StudySummary";
import { formatClock } from "./format";
import { useRoomSignal } from "./roomSignal";

const PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-6 py-3 text-sm font-bold text-white shadow-lg shadow-accent-primary/30 transition-colors hover:bg-accent-primary-hover disabled:pointer-events-none disabled:opacity-50";
const SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-full border border-border-strong bg-surface/90 px-6 py-3 text-sm font-bold text-primary shadow-sm transition-colors hover:bg-surface-hover";

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center">
      <div className="text-2xl font-black tabular-nums text-primary">{value}</div>
      <div className="mt-0.5 text-3xs font-semibold uppercase tracking-wide text-text-muted">{label}</div>
    </div>
  );
}

/** Same backdrop, same wordmark, same orb as the rest of the interview — the page everything ends on. */
function Stage({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-primary">
      <RoomBackdrop />
      <header className="relative z-10 px-5 pt-4 sm:px-8 sm:pt-5">
        <Wordmark withCap className="text-xl sm:text-2xl" />
      </header>
      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}

/**
 * The interview could not start. On the room's own backdrop, with a way out — the dashboard that used to be around this screen is no longer.
 */
export function InterviewError({ message, retrying, onRetry, onBack, backLabel }: { message: string | null; retrying: boolean; onRetry: () => void; onBack: () => void; backLabel: string }) {
  return (
    <Stage>
      <div data-testid="interview-error" className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 px-5 py-10 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-status-danger/25 bg-status-danger/10">
          <AlertTriangle className="h-7 w-7 text-status-danger" aria-hidden />
        </div>
        <h2 className="text-lg font-extrabold tracking-tight text-primary">Couldn&apos;t start this interview</h2>
        <p className="max-w-sm text-sm leading-relaxed text-text-secondary">{message}</p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
          <button onClick={onRetry} disabled={retrying} className={PRIMARY}>
            {retrying ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />}
            Try Again
          </button>
          <button onClick={onBack} className={SECONDARY}>
            {backLabel}
          </button>
        </div>
      </div>
    </Stage>
  );
}

/**
 * The end of an interview: the orb keeps thinking while the answers are scored, then the score draws itself in, with the feedback for every
 * question beneath it. Nothing is decided here — the result, the re-attempt rules and the copy are the same ones the card this replaces had.
 */
export function InterviewComplete({
  vault,
  study = false,
  backLabel,
  result,
  totalQuestions,
  answeredCount,
  elapsedSeconds,
  reattempting,
  onReattempt,
  disableReattempt = false,
  hideScore = false,
  onRetryScoring,
  onBack,
  qualification,
  onStartNextSet,
  startingNextSet = false,
}: {
  vault: boolean;
  /** A study set (the Merchant Navy orals): no AI scoring, so the summary is the matches with the model answers, to revise from. */
  study?: boolean;
  /** What the way out says, when "Back to Interviews" is not right (a set opened from the Merchant Navy section). */
  backLabel?: string;
  result: InterviewResult | null;
  totalQuestions: number;
  answeredCount: number;
  elapsedSeconds: number | null;
  reattempting: boolean;
  onReattempt: () => void;
  /** Campus / Launchpad assessments permit only one attempt — never show re-attempt controls. */
  disableReattempt?: boolean;
  /** Defer score display until SuperAdmin explicitly clicks Publish Scores. */
  hideScore?: boolean;
  onRetryScoring?: () => Promise<void> | void;
  onBack: () => void;
  qualification?: {
    stack_key: string | null;
    role_key: string | null;
    series_number: number | null;
    set_number: number | null;
  } | null;
  onStartNextSet?: (nextSetNumber: number) => Promise<void> | void;
  startingNextSet?: boolean;
}) {
  const signal = useRoomSignal();
  const reduce = useReducedMotion() ?? false;
  const [retryingScoring, setRetryingScoring] = useState(false);
  const scoresHidden = hideScore || Boolean(result?.hide_score) || result?.status === "pending_review";
  const scoring = !scoresHidden && (!result || result.status === "scoring");
  const done = !scoresHidden && result?.status === "scored" ? result : null;
  const percent = Math.round(done?.composite_score_percent ?? 0);
  const allowReattempt = !disableReattempt;
  const belowBar = allowReattempt && done !== null && !vault && percent < 60 && done.reattemptable !== false;
  const needsReview = !scoresHidden && result?.status === "needs_human_review";
  // A study set can always be practised again; any other interview only when it scored below the bar.
  // For pending review/eval, answers are saved so reattempt is an optional alternative, not the main CTA.
  const canReattempt = allowReattempt && (study ? done !== null && done.reattemptable !== false : belowBar);

  const currentSetNumber = qualification?.set_number ?? null;
  const hasNextSet = vault && currentSetNumber !== null && currentSetNumber < 3 && !!qualification?.stack_key && !!onStartNextSet;
  const nextSetNumber = hasNextSet ? currentSetNumber + 1 : null;
  const isFinalSet = vault && currentSetNumber === 3;

  const AUTO_ADVANCE_SECONDS = 12;
  const [countdown, setCountdown] = useState<number | null>(null);
  const [autoAdvancePaused, setAutoAdvancePaused] = useState(false);
  const timerStartedRef = useRef(false);

  useEffect(() => {
    // Only start timer once scored result is ready and there is a next set
    if (!done || !hasNextSet || autoAdvancePaused || timerStartedRef.current) return;
    timerStartedRef.current = true;
    setCountdown(AUTO_ADVANCE_SECONDS);
  }, [done, hasNextSet, autoAdvancePaused]);

  useEffect(() => {
    if (countdown === null || autoAdvancePaused || !nextSetNumber || !onStartNextSet) return;
    if (countdown <= 0) {
      void onStartNextSet(nextSetNumber);
      return;
    }
    const timer = setInterval(() => {
      setCountdown((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown, autoAdvancePaused, nextSetNumber, onStartNextSet]);

  const handlePause = () => {
    setAutoAdvancePaused(true);
    setCountdown(null);
  };

  const rise = (delay: number) => (reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const, delay } });

  return (
    <Stage>
      <div data-testid="interview-complete" className="mx-auto flex max-w-2xl flex-col items-center gap-6 px-5 py-6 text-center sm:gap-8 sm:py-10">
        <motion.div {...rise(0)} className="flex flex-col items-center gap-5">
          <AptRunOrb mode={scoring ? "thinking" : "idle"} signal={signal} className="w-[clamp(96px,19vh,176px)]" />
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-primary sm:text-3xl">{vault || study ? "Set complete" : "Interview complete"}</h2>
            {scoresHidden ? (
              <p className="mx-auto mt-2 max-w-md text-sm text-text-muted">
                All assessment rounds &amp; proctoring logs have been submitted securely. Your scorecard will be visible on your Assessment Card as soon as SuperAdmin publishes results.
              </p>
            ) : scoring ? (
              <p className="mx-auto mt-2 flex max-w-sm items-center justify-center gap-2 text-sm text-text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                {study ? "Preparing your summary..." : "Scoring your interview with AI..."}
              </p>
            ) : needsReview ? (
              <p className="mx-auto mt-2 max-w-md text-sm text-text-muted">All answers safely captured and saved to your profile.</p>
            ) : (
              <p className="mx-auto mt-2 max-w-sm text-sm text-text-muted">
                {study ? "Here is how much of each model answer you covered. Go through them below, then practise the set again." : "Here's how you did — a human reviewer can still adjust this afterward."}
              </p>
            )}
          </div>
        </motion.div>

        {totalQuestions > 0 && (
          <motion.div {...rise(0.08)} className="flex items-center justify-center gap-10 border-y border-border-subtle px-10 py-4">
            <Stat value={String(Math.max(answeredCount, totalQuestions))} label="Questions answered" />
            {elapsedSeconds !== null && <Stat value={formatClock(elapsedSeconds)} label="Time taken" />}
          </motion.div>
        )}

        {done && study ? (
          <StudySummary result={done} />
        ) : done ? (
          <div className="w-full space-y-7 text-left">
            <motion.div {...rise(0.16)} className="flex items-center gap-6">
              <ScoreRing value={percent} size={112} stroke={9} tone={done.passed === false || (!vault && percent < 60) ? "amber" : "emerald"} label={vault ? "Your score for this set" : "AI-scored result"}>
                <span className="text-2xl font-black tabular-nums text-primary">
                  <AnimatedCounter target={percent} suffix="%" />
                </span>
              </ScoreRing>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-primary">
                  <Sparkles className="h-4 w-4 text-accent-primary" aria-hidden />
                  {vault ? "Your score for this set" : "AI-Scored Result"}
                </div>
                {!vault && done.passed !== null && (
                  <div className={cn("mt-1 flex items-center gap-1.5 text-xs font-semibold", done.passed ? "text-status-success" : "text-status-danger")}>
                    {done.passed ? <ThumbsUp className="h-3.5 w-3.5" aria-hidden /> : <ThumbsDown className="h-3.5 w-3.5" aria-hidden />}
                    {done.passed ? "You passed this round" : "Didn't clear this round's threshold"}
                  </div>
                )}
              </div>
            </motion.div>

            {vault && (
              <motion.p {...rise(0.22)} className="rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.07] p-4 text-xs leading-relaxed text-text-secondary">
                This set counts toward your Mellow Vault series and is scored once.{" "}
                <strong className="font-semibold text-primary">Your average across all three sets decides whether you qualify</strong> (60% or higher), so one lower set can still be made up by the others.
              </motion.p>
            )}

            {hasNextSet && nextSetNumber && onStartNextSet && (
              <motion.div
                {...rise(0.24)}
                className="relative overflow-hidden rounded-2xl border border-indigo-500/35 bg-gradient-to-br from-indigo-500/[0.1] via-violet-500/[0.06] to-fuchsia-500/[0.08] p-5 shadow-subtle backdrop-blur-sm"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-left">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-primary/15 px-2.5 py-0.5 text-3xs font-black uppercase tracking-wider text-accent-primary ring-1 ring-inset ring-accent-primary/25">
                        <Sparkles className="h-3 w-3" /> Up Next · Set {nextSetNumber} of 3
                      </span>
                      {countdown !== null && !autoAdvancePaused && (
                        <span className="tabular text-3xs font-bold text-indigo-600 dark:text-indigo-400">
                          Auto-advancing in {countdown}s
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-black text-primary">
                      Ready for Set {nextSetNumber}?
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                      {countdown !== null && !autoAdvancePaused
                        ? `Starting your next assessment automatically in ${countdown}s. Pause anytime to review your feedback below.`
                        : `Keep your technical momentum going! Each round contributes equally to your 60% qualification average.`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {countdown !== null && !autoAdvancePaused && (
                      <button
                        type="button"
                        onClick={handlePause}
                        className="rounded-full border border-border-strong bg-surface/90 px-4 py-2 text-xs font-bold text-text-secondary hover:text-primary shadow-sm transition-colors"
                      >
                        Pause Timer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        handlePause();
                        void onStartNextSet(nextSetNumber);
                      }}
                      disabled={startingNextSet}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5 hover:shadow-indigo-500/40 active:translate-y-0 disabled:opacity-60"
                    >
                      {startingNextSet ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Launching Set {nextSetNumber}...</span>
                        </>
                      ) : (
                        <>
                          <span>Start Set {nextSetNumber} Now</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {countdown !== null && !autoAdvancePaused && (
                  <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-indigo-500/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 transition-all duration-1000 ease-linear"
                      style={{ width: `${(countdown / AUTO_ADVANCE_SECONDS) * 100}%` }}
                    />
                  </div>
                )}
              </motion.div>
            )}

            {isFinalSet && (
              <motion.div
                {...rise(0.24)}
                className="relative overflow-hidden rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/[0.09] via-teal-500/[0.05] to-cyan-500/[0.08] p-5 shadow-subtle backdrop-blur-sm"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-left">
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-3xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-300 ring-1 ring-inset ring-emerald-500/30">
                      <Trophy className="h-3 w-3" /> Series 3 of 3 Completed!
                    </span>
                    <h3 className="mt-1 text-base font-black text-primary">
                      You Have Completed All 3 Qualification Sets
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                      Your series average across all 3 rounds is calculated. Head to your qualification circuit to review your final standing and Mellow Vault profile.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center justify-center gap-2 shrink-0 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5"
                  >
                    <span>View Circuit Standing</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {belowBar && (
              <motion.div {...rise(0.22)} className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/15 text-amber-500">
                  <RotateCcw className="h-4 w-4" aria-hidden />
                </span>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-amber-600 dark:text-amber-400">Score below 60% — Re-attempt Recommended</h4>
                  <p className="text-2xs leading-relaxed text-text-secondary">
                    You scored <strong className="font-bold text-primary">{percent}%</strong>, which is below the 60% technical readiness benchmark required by top engineering firms and campus placements. Review the AI critiques below to identify your weak spots, then re-attempt this interview to improve your score!
                  </p>
                </div>
              </motion.div>
            )}

            {done.responses.length > 0 && (
              <section aria-labelledby="feedback-title">
                <p id="feedback-title" className="mb-1 text-3xs font-bold uppercase tracking-[0.16em] text-text-muted">
                  Per-question feedback
                </p>
                <ul className="divide-y divide-border-subtle">
                  {done.responses.map((r, i) => (
                    <motion.li key={r.response_id ?? i} {...rise(0.3 + i * 0.07)} className="py-4">
                      <div className="flex items-start justify-between gap-4">
                        <span className="text-sm font-semibold leading-snug text-primary">{r.question_text}</span>
                        <span className="shrink-0 rounded-full bg-accent-primary/10 px-2.5 py-0.5 text-xs font-bold tabular-nums text-accent-primary">{r.score}/100</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">{r.feedback}</p>
                    </motion.li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-center text-3xs text-text-muted">Scored by AI — a human reviewer can still adjust this.</p>
          </div>
        ) : needsReview ? (
          <motion.div {...rise(0.16)} className="w-full max-w-lg space-y-4 text-left">
            <div className="rounded-2xl border border-accent-primary/25 bg-accent-primary/[0.05] p-5 shadow-subtle space-y-3.5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-primary/10 text-accent-primary ring-1 ring-inset ring-accent-primary/25">
                  <ShieldCheck className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-primary">All Answers Saved &amp; Secure</h4>
                  <p className="mt-0.5 text-2xs font-semibold text-emerald-600 dark:text-emerald-400">
                    ✓ All {Math.max(answeredCount, totalQuestions)} responses &amp; audio clips safely stored
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border-subtle bg-surface/80 p-3.5 text-xs leading-relaxed text-text-secondary space-y-1.5">
                <p>
                  Your interview is <strong className="font-bold text-primary">100% completed</strong>. You do <strong className="font-bold text-primary">not</strong> need to re-attempt or speak your answers again.
                </p>
                <p className="text-2xs text-text-muted">
                  {vault
                    ? "Our AI scoring engine is experiencing temporary peak load. Your responses are safely queued in the background and will count toward your Mellow Vault qualification once processed. You can check your score now, or return anytime to view your qualification marks."
                    : "Our AI evaluation engine is processing high traffic. Your responses are safely queued in the background. You can check your score right now below, or return anytime from your dashboard to view your marks."}
                </p>
              </div>

              {onRetryScoring && (
                <div className="pt-1 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      if (retryingScoring) return;
                      setRetryingScoring(true);
                      try {
                        await onRetryScoring();
                      } finally {
                        setRetryingScoring(false);
                      }
                    }}
                    disabled={retryingScoring}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-accent-primary/25 transition-colors hover:bg-accent-primary-hover disabled:pointer-events-none disabled:opacity-50"
                  >
                    {retryingScoring ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Sparkles className="h-3.5 w-3.5" aria-hidden />}
                    <span>{retryingScoring ? "Evaluating Answers..." : "View / Check My Score"}</span>
                  </button>
                </div>
              )}
            </div>

            {allowReattempt && result?.reattemptable && (
              <p className="text-center text-3xs text-text-muted">
                Want to discard these answers and take a fresh sitting instead?{" "}
                <button
                  type="button"
                  onClick={onReattempt}
                  disabled={reattempting}
                  className="font-bold text-accent-primary underline hover:text-accent-primary-hover"
                >
                  {reattempting ? "Resetting..." : "Re-attempt Interview"}
                </button>
              </p>
            )}
          </motion.div>
        ) : (
          <motion.div {...rise(0.16)} className="w-full max-w-xs space-y-3 text-left">
            <p className="text-3xs font-bold uppercase tracking-[0.16em] text-text-muted">What happens next</p>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-accent-primary/25 bg-accent-primary/10">
                <UserCheck className="h-3.5 w-3.5 text-accent-primary" aria-hidden />
              </span>
              <p className="text-xs leading-relaxed text-text-secondary">Your interview is being scored by AI right now.</p>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-elevated">
                <Mail className="h-3.5 w-3.5 text-text-muted" aria-hidden />
              </span>
              <p className="text-xs leading-relaxed text-text-secondary">You&apos;ll hear back through the platform once it&apos;s ready.</p>
            </div>
          </motion.div>
        )}

        <motion.div {...rise(0.2)} className="flex flex-wrap items-center justify-center gap-3 pb-6 pt-2">
          {canReattempt && (
            <button onClick={onReattempt} disabled={reattempting} className={hasNextSet ? SECONDARY : PRIMARY}>
              {reattempting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  <span>Starting fresh attempt...</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4" aria-hidden />
                  <span>{vault ? "Sit this set again" : study ? "Practise this set again" : "Re-attempt Interview"}</span>
                </>
              )}
            </button>
          )}

          {hasNextSet && nextSetNumber && onStartNextSet && (
            <button
              type="button"
              onClick={() => {
                handlePause();
                void onStartNextSet(nextSetNumber);
              }}
              disabled={startingNextSet}
              className={PRIMARY}
            >
              {startingNextSet ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  <span>Launching Set {nextSetNumber}...</span>
                </>
              ) : (
                <>
                  <span>Proceed to Set {nextSetNumber}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </>
              )}
            </button>
          )}

          <button onClick={onBack} className={vault && !hasNextSet && !canReattempt ? PRIMARY : SECONDARY}>
            {backLabel ?? (vault ? "Back to Qualification Circuit" : "Back to Interviews")}
          </button>
        </motion.div>
      </div>
    </Stage>
  );
}
