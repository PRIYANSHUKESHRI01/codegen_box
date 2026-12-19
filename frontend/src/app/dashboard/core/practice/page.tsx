"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, BookOpen, Check, CheckCircle2, Flag, Layers, Loader2, Lock, LogOut, RotateCcw, Sparkles, Trophy, XCircle } from "lucide-react";
import { CoreStudentShell } from "@/components/core/CoreStudentShell";
import { StudyProctorGate, type StudySittingContext } from "@/components/proctoring/StudyProctorGate";
import { QuestionView } from "@/components/core/QuestionView";
import { MathMarkdown } from "@/components/core/MathMarkdown";
import { Wordmark } from "@/components/brand/Logo";
import { RoomBackdrop } from "@/components/dashboard/interviews/room/RoomBackdrop";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { DIFFICULTY_BADGE } from "@/lib/core";
import { useQueryParams } from "@/lib/useQueryParams";
import { useDomainPrepCopy } from "@/lib/departments";
import type { CoreHomeAvailable, CorePracticeQuestion, CorePracticeResult, CoreSetProgressPayload, CoreType } from "@/types/core";

type Mode = "new" | "weak" | "review";
const MODE_LABEL: Record<Mode, string> = { new: "New questions", weak: "My weak topics", review: "Review mistakes" };
const TYPE_LABEL: Record<CoreType, string> = {
  mcq_single: "Single Choice",
  mcq_multi: "Multiple Choice",
  numeric: "Numeric Answer",
};
const REASONS: [string, string][] = [["wrong_answer", "The answer is wrong"], ["unclear", "The question is unclear"], ["typo", "There's a typo"], ["out_of_syllabus", "Out of syllabus"], ["other", "Something else"]];

export default function CorePracticePage() {
  // Practice is taken in a proctored sitting (camera, fullscreen, strikes); while it is live the dashboard chrome is hidden.
  const [proctored, setProctored] = useState(false);

  return (
    <CoreStudentShell
      title="Core Practice"
      subtitle="One question at a time, with the worked solution after each."
      hideChrome={proctored}
      fullBleed={proctored}
    >
      {(home) => (
        <StudyProctorGate kind="core_practice" backHref="/dashboard/core" fullBleed onActiveChange={setProctored}>
          {(sitting) => <PracticeBody home={home} sitting={sitting} />}
        </StudyProctorGate>
      )}
    </CoreStudentShell>
  );
}

function PracticeBody({ home, sitting }: { home: CoreHomeAvailable; sitting: StudySittingContext }) {
  const copy = useDomainPrepCopy();
  const router = useRouter();
  const { params, ready } = useQueryParams();
  const [mode, setMode] = useState<Mode>("new");
  const [subjectId, setSubjectId] = useState<string>("");
  const [topicId, setTopicId] = useState<string>("");
  const [setId, setSetId] = useState<string>("");
  const [setProgress, setSetProgress] = useState<CoreSetProgressPayload | null>(null);
  const [difficulty, setDifficulty] = useState("");
  const [question, setQuestion] = useState<CorePracticeQuestion | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [numeric, setNumeric] = useState("");
  const [result, setResult] = useState<CorePracticeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [retaking, setRetaking] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<{ used: number; max: number | null }>({ used: home.plan.practice_used_today, max: home.plan.practice_limit });
  const [sessionStats, setSessionStats] = useState<{ attempted: number; correct: number }>({ attempted: 0, correct: 0 });
  const [paywall, setPaywall] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const startedAt = useRef<number>(Date.now());
  const initialised = useRef(false);
  const current = useRef<number | null>(null);

  const fetchNext = useCallback(
    async (over: { mode?: Mode; subject?: string; topic?: string; set?: string; difficulty?: string } = {}) => {
      setLoading(true);
      setError(null);
      setResult(null);
      setSelected([]);
      setNumeric("");
      setEmpty(false);
      setReported(false);
      setReporting(false);
      const effectiveSet = over.set !== undefined ? over.set : setId;
      const body = {
        mode: over.mode ?? mode,
        subject_id: Number(over.subject ?? subjectId) || undefined,
        topic_id: Number(over.topic ?? topicId) || undefined,
        set_id: Number(effectiveSet) || undefined,
        difficulty: (over.difficulty ?? difficulty) || undefined,
        exclude: effectiveSet ? undefined : current.current ?? undefined,
        sitting_id: sitting.sittingId ?? undefined,
      };
      try {
        const res = await api.post<{
          question: CorePracticeQuestion | null;
          set_progress?: CoreSetProgressPayload | null;
          practice_used_today: number;
          practice_limit: number | null;
        }>("/core/practice/next", body);
        setQuestion(res.question);
        if (res.set_progress !== undefined) setSetProgress(res.set_progress);
        current.current = res.question?.id ?? null;
        setEmpty(res.question === null);
        setLimit({ used: res.practice_used_today, max: res.practice_limit });
        startedAt.current = Date.now();
      } catch (err) {
        // The sitting ended or was closed on the server: go back through the consent screen rather than showing an error.
        if (sitting.sittingRefused(err)) return sitting.restart();
        setError(err instanceof ApiError ? err.message : "Couldn't load a question.");
      } finally {
        setLoading(false);
      }
    },
    [mode, subjectId, topicId, setId, difficulty, sitting]
  );

  // Read the starting point from the address (?mode=&subject=&topic=&set=) exactly once.
  useEffect(() => {
    if (!ready || initialised.current) return;
    initialised.current = true;
    const m = (params.get("mode") as Mode) || "new";
    const subject = params.get("subject") ?? "";
    const topic = params.get("topic") ?? "";
    const setParam = params.get("set") ?? "";
    setMode(["new", "weak", "review"].includes(m) ? m : "new");
    setSubjectId(subject);
    setTopicId(topic);
    setSetId(setParam);
    void fetchNext({ mode: ["new", "weak", "review"].includes(m) ? m : "new", subject, topic, set: setParam });
  }, [ready, params, fetchNext]);

  const check = async () => {
    if (!question) return;
    setChecking(true);
    setError(null);
    try {
      const res = await api.post<CorePracticeResult>(`/core/practice/${question.id}/answer`, {
        ...(question.type === "numeric" ? { numeric_value: Number(numeric) } : { selected }),
        time_taken: Math.round((Date.now() - startedAt.current) / 1000),
        sitting_id: sitting.sittingId ?? undefined,
        set_id: Number(setId) || undefined,
      });
      setResult(res);
      if (res.set_progress !== undefined) setSetProgress(res.set_progress);
      setLimit({ used: res.practice_used_today, max: res.practice_limit });
      setSessionStats((prev) => ({ attempted: prev.attempted + 1, correct: prev.correct + (res.correct ? 1 : 0) }));
    } catch (err) {
      if (sitting.sittingRefused(err)) return sitting.restart();
      if (err instanceof ApiError && err.status === 402) setPaywall(err.message);
      else setError(err instanceof ApiError ? err.errors?.answer?.[0] ?? err.message : "Couldn't check that answer.");
    } finally {
      setChecking(false);
    }
  };

  const handleRetakeSet = async () => {
    if (!setProgress) return;
    setRetaking(true);
    try {
      await api.post(`/core/sets/${setProgress.id}/retake`);
      await fetchNext({ set: String(setProgress.id) });
    } catch {
      setError("Couldn't reset this set right now.");
    } finally {
      setRetaking(false);
    }
  };

  const startNextSet = (nextId: number) => {
    const nextStr = String(nextId);
    setSetId(nextStr);
    void fetchNext({ set: nextStr });
  };

  const exitHref = setProgress?.subject_id
    ? `/dashboard/core/subject?id=${setProgress.subject_id}`
    : subjectId
      ? `/dashboard/core/subject?id=${subjectId}`
      : "/dashboard/core";

  const report = async (reason: string) => {
    if (!question) return;
    try {
      await api.post(`/core/questions/${question.id}/report`, { reason });
      setReported(true);
      setReporting(false);
    } catch {
      setError("Couldn't send your report. Please try again.");
    }
  };

  const answered = question?.type === "numeric" ? numeric.trim() !== "" && Number.isFinite(Number(numeric)) : selected.length > 0;
  const subject = home.subjects.find((s) => String(s.id) === subjectId);

  // Enter checks, then moves on — what a practice tool should feel like at speed.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.shiftKey || (e.target instanceof HTMLTextAreaElement)) return;
      if (result) void fetchNext();
      else if (answered && !checking) void check();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const isProctoredStudio = sitting.sittingId !== null;
  const accuracyPct = sessionStats.attempted > 0 ? Math.round((sessionStats.correct / sessionStats.attempted) * 100) : null;

  if (paywall) {
    return (
      <div className={cn("relative flex min-h-0 flex-1 flex-col items-center justify-center p-6", isProctoredStudio && "overflow-hidden bg-page")}>
        {isProctoredStudio && <RoomBackdrop />}
        <div className="relative z-10 mx-auto max-w-lg rounded-[24px] border border-border-subtle bg-surface/95 p-8 text-center shadow-card backdrop-blur-md">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-300">
            <Lock className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="mt-4 text-lg font-extrabold text-primary">That&apos;s today&apos;s practice</h2>
          <p className="mt-2 text-xs leading-relaxed text-text-secondary">{paywall}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard/billing" className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5">
              See plans
            </Link>
            <Link href="/dashboard/core" className="rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-elevated">
              Back to {copy.label}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative flex min-h-0 flex-1 flex-col", isProctoredStudio ? "overflow-hidden bg-page" : "mx-auto w-full max-w-4xl space-y-5")}>
      {isProctoredStudio && <RoomBackdrop />}

      {/* ── EXECUTIVE STUDIO HEADER BAR (matches Soft Skills / Mock Interview room; pr-56 keeps clear of the top-right proctoring HUD) ── */}
      {isProctoredStudio && (
        <header className="relative z-10 shrink-0 border-b border-border-subtle/80 bg-surface/80 px-4 py-3 pr-56 backdrop-blur-md sm:px-8 sm:pr-60">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Wordmark className="text-xl" />
              <span className="hidden h-5 w-px bg-border-strong sm:block" aria-hidden />
              <div className="hidden min-w-0 sm:block">
                <p className="flex items-center gap-1.5 truncate text-2xs font-extrabold text-primary">
                  <Sparkles className="h-3 w-3 shrink-0 text-indigo-500" aria-hidden />
                  <span>{setProgress ? `${setProgress.subject_name ?? copy.label} · Set ${setProgress.set_number}` : `${copy.label} · Practice Studio`}</span>
                </p>
                <p className="truncate text-3xs font-medium text-text-muted">
                  {setProgress
                    ? setProgress.title
                    : `${subject ? subject.name : MODE_LABEL[mode]} · Worked solution after each question`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {setProgress && (
                <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 font-mono text-2xs font-extrabold text-indigo-700 dark:text-indigo-300">
                  {setProgress.answered_in_run}/{setProgress.total} in Set
                </span>
              )}
              {sessionStats.attempted > 0 && (
                <div className="hidden items-center gap-2 rounded-full border border-border-subtle bg-elevated/85 px-3 py-1 text-2xs font-bold shadow-subtle md:inline-flex">
                  <span className="tabular text-primary">{sessionStats.attempted} solved</span>
                  <span className="h-3 w-px bg-border-strong" aria-hidden />
                  <span className="tabular text-emerald-600 dark:text-emerald-400">{accuracyPct}% right</span>
                </div>
              )}
              {limit.max !== null && (
                <span className="rounded-full border border-indigo-500/25 bg-indigo-500/[0.08] px-3 py-1 text-2xs font-bold text-indigo-700 dark:text-indigo-300">
                  {Math.max(0, limit.max - limit.used)} of {limit.max} left today
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  sitting.end();
                  router.push(exitHref);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/[0.08] px-3.5 py-1.5 text-2xs font-bold text-rose-600 shadow-subtle transition-all hover:border-rose-500/50 hover:bg-rose-500/15 dark:text-rose-300"
              >
                <LogOut className="h-3 w-3" aria-hidden />
                <span>End practice</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* ── MAIN STUDIO STAGE ── */}
      <div className={cn("relative z-10 flex-1 min-h-0", isProctoredStudio ? "overflow-y-auto px-4 py-6 sm:px-8 sm:py-7" : "")}>
        <div className="mx-auto max-w-4xl space-y-5">
          {!isProctoredStudio && limit.max !== null && (
            <div className="flex items-center justify-end">
              <span className="rounded-full border border-indigo-500/25 bg-indigo-500/[0.08] px-3 py-1 text-2xs font-bold text-indigo-700 dark:text-indigo-300">
                {Math.max(0, limit.max - limit.used)} of {limit.max} left today
              </span>
            </div>
          )}

          {/* Control Dock: Set progress banner when practising a curated set, or mode/difficulty dock */}
          {setProgress ? (
            <div className="rounded-2xl border border-indigo-500/20 bg-surface/90 p-3.5 shadow-subtle backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-indigo-500/12 px-2.5 py-1 font-mono text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">
                    SET {String(setProgress.set_number).padStart(2, "0")}
                  </span>
                  <span className="text-xs font-extrabold text-primary">{setProgress.title}</span>
                  {setProgress.focus_topic && (
                    <span className="hidden text-2xs text-text-muted sm:inline">· {setProgress.focus_topic}</span>
                  )}
                </div>
                <span
                  title="End practice to switch sets or subjects"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated px-2.5 py-1 text-2xs font-bold text-text-secondary"
                >
                  <Lock className="h-3 w-3 shrink-0" aria-hidden />
                  <span>
                    Question {Math.min(setProgress.total, setProgress.answered_in_run + (result || !question ? 0 : 1))} of {setProgress.total}
                  </span>
                </span>
              </div>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-elevated">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-500"
                  style={{ width: `${setProgress.total > 0 ? Math.round((setProgress.answered_in_run / setProgress.total) * 100) : 0}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border-subtle bg-surface/90 p-2.5 shadow-subtle backdrop-blur-md sm:px-3.5 sm:py-2.5">
              <div className="flex flex-wrap gap-1 rounded-xl border border-border-subtle/70 bg-elevated/70 p-1" role="group" aria-label="What to practise">
                {(["new", "weak", "review"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      void fetchNext({ mode: m });
                    }}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-2xs font-bold transition-all",
                      mode === m
                        ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25"
                        : "text-text-secondary hover:bg-surface/70 hover:text-primary"
                    )}
                  >
                    {MODE_LABEL[m]}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {subject && (
                  <span
                    title="End practice to switch subjects"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.08] px-3 py-1.5 text-2xs font-bold text-indigo-700 dark:text-indigo-300"
                  >
                    <Lock className="h-3 w-3 shrink-0" aria-hidden />
                    <span>{subject.name}</span>
                  </span>
                )}
                <select
                  aria-label="Difficulty"
                  value={difficulty}
                  onChange={(e) => {
                    setDifficulty(e.target.value);
                    void fetchNext({ difficulty: e.target.value });
                  }}
                  className="rounded-xl border border-border-subtle bg-elevated/85 px-3 py-1.5 text-2xs font-semibold text-primary shadow-subtle outline-none transition-colors hover:border-indigo-500/40 focus:border-indigo-500"
                >
                  <option value="">Any level</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>
          )}

          {topicId && subject && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/20 bg-indigo-500/[0.06] px-4 py-2 text-2xs text-text-secondary">
              <span>
                Focused on one topic of <strong className="font-bold text-primary">{subject.name}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setTopicId("");
                  void fetchNext({ topic: "" });
                }}
                className="font-bold text-indigo-600 hover:underline dark:text-indigo-300"
              >
                Practise the whole subject
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          )}

          {loading && !question ? (
            <div className="h-80 animate-pulse rounded-[22px] border border-border-subtle bg-surface/80 shadow-card" aria-busy="true" />
          ) : empty || !question ? (
            setProgress && setProgress.run_completed ? (
              <div className="relative overflow-hidden rounded-[22px] border border-emerald-500/30 bg-surface/95 px-6 py-14 text-center shadow-card backdrop-blur-md">
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-400" />
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
                  <Trophy className="h-7 w-7" aria-hidden />
                </span>
                <p className="mt-4 font-mono text-[11px] font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                  Set {setProgress.set_number} Completed
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-primary">{setProgress.title}</h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-text-secondary">
                  You scored{" "}
                  <strong className="font-extrabold text-primary">
                    {setProgress.correct_in_run} / {setProgress.total}
                  </strong>{" "}
                  ({setProgress.total > 0 ? Math.round((setProgress.correct_in_run / setProgress.total) * 100) : 0}% accuracy) in this run.
                  {setProgress.best_score_percent !== null && (
                    <> Best score: <strong className="text-emerald-600 dark:text-emerald-400">{setProgress.best_score_percent}%</strong>.</>
                  )}
                </p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  {setProgress.next_set && (
                    <button
                      type="button"
                      onClick={() => startNextSet(setProgress.next_set!.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5"
                    >
                      <span>Start Set {setProgress.next_set.set_number}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      sitting.end();
                      router.push(exitHref);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-elevated"
                  >
                    Back to Question Sets
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRetakeSet()}
                    disabled={retaking}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.08] px-4 py-2.5 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-500/15 dark:text-emerald-300 disabled:opacity-60"
                  >
                    {retaking ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden />}
                    <span>Practice Set Again</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-[22px] border border-border-subtle bg-surface/95 px-6 py-16 text-center shadow-card backdrop-blur-md">
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400" />
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
                  <Check className="h-6 w-6" aria-hidden />
                </span>
                <h2 className="mt-4 text-lg font-extrabold text-primary">
                  {mode === "review" ? "No mistakes to review" : "Nothing left here"}
                </h2>
                <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-text-secondary">
                  {mode === "review"
                    ? "Every question you last got wrong, you've since got right. Nicely done."
                    : subject
                      ? `Try another difficulty or mode in ${subject.name} — or exit practice to start another subject.`
                      : "Try another level or switch to a different mode — or exit practice to choose a subject."}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("new");
                      setTopicId("");
                      setDifficulty("");
                      void fetchNext({ mode: "new", topic: "", difficulty: "" });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5"
                  >
                    Practise something new
                  </button>
                  {isProctoredStudio && (
                    <button
                      type="button"
                      onClick={() => {
                        sitting.end();
                        router.push(exitHref);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-elevated"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden />
                      <span>Exit to pick another subject</span>
                    </button>
                  )}
                </div>
              </div>
            )
          ) : (
            <article className={cn("relative overflow-hidden rounded-[22px] border border-border-subtle bg-surface/95 shadow-card backdrop-blur-md transition-opacity duration-200", loading && "opacity-60")}>
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400" />

              {/* Question Metadata Header */}
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle/80 bg-elevated/35 px-5 py-3.5 sm:px-7">
                <div className="flex flex-wrap items-center gap-2 text-3xs font-bold uppercase tracking-wider">
                  <span className={cn("rounded-full px-2.5 py-0.5 font-extrabold", DIFFICULTY_BADGE[question.difficulty])}>
                    {question.difficulty}
                  </span>
                  {question.subject && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-text-secondary">
                      <BookOpen className="h-3 w-3 text-indigo-500" aria-hidden />
                      {question.subject}
                    </span>
                  )}
                  {question.topic && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-text-muted">
                      <Layers className="h-3 w-3" aria-hidden />
                      {question.topic}
                    </span>
                  )}
                </div>
                <span className="rounded-full border border-indigo-500/20 bg-indigo-500/[0.07] px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  {TYPE_LABEL[question.type]}
                </span>
              </header>

              {/* Question & Options Stage */}
              <div className="p-5 sm:p-7">
                <QuestionView
                  question={question}
                  selected={result?.selected ?? selected}
                  numeric={result?.numeric_value != null ? String(result.numeric_value) : numeric}
                  onSelect={setSelected}
                  onNumeric={setNumeric}
                  disabled={!!result}
                  reveal={result ? { correct: result.key.correct ?? null, numeric: question.type === "numeric" ? { min: result.key.min ?? null, max: result.key.max ?? null } : undefined } : undefined}
                />

                {/* Worked Solution Reveal */}
                {result && (
                  <div
                    className={cn(
                      "mt-6 overflow-hidden rounded-2xl border shadow-subtle",
                      result.correct
                        ? "border-emerald-500/35 bg-gradient-to-br from-emerald-500/[0.08] via-surface to-surface"
                        : "border-rose-500/35 bg-gradient-to-br from-rose-500/[0.08] via-surface to-surface"
                    )}
                    role="status"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-border-subtle/70 px-4 py-3 sm:px-5">
                      <div className="flex items-center gap-2">
                        {result.correct ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden />
                        ) : (
                          <XCircle className="h-5 w-5 text-rose-500" aria-hidden />
                        )}
                        <p className={cn("text-sm font-extrabold", result.correct ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>
                          {result.correct ? "Correct!" : "Not quite — review the worked solution"}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-4 sm:px-5">
                      {result.explanation ? (
                        <MathMarkdown>{result.explanation}</MathMarkdown>
                      ) : (
                        <p className="text-xs text-text-muted">No written solution for this one.</p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border-subtle/60 pt-3 text-2xs">
                        {reported ? (
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">Thanks — we&apos;ll check it.</span>
                        ) : reporting ? (
                          <span className="flex flex-wrap gap-1.5" role="group" aria-label="What is wrong?">
                            {REASONS.map(([id, label]) => (
                              <button
                                key={id}
                                type="button"
                                onClick={() => void report(id)}
                                className="rounded-full border border-border-strong bg-surface px-2.5 py-1 font-semibold text-text-secondary transition-colors hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-300"
                              >
                                {label}
                              </button>
                            ))}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setReporting(true)}
                            className="inline-flex items-center gap-1.5 font-semibold text-text-muted transition-colors hover:text-primary"
                          >
                            <Flag className="h-3 w-3" aria-hidden /> Report a problem with this question
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle/80 bg-elevated/35 px-5 py-4 sm:px-7">
                <span className="flex items-center gap-2 text-3xs font-medium text-text-muted">
                  <kbd className="rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-text-secondary shadow-subtle">
                    Enter
                  </kbd>
                  <span>{result ? (setProgress?.run_completed ? "to finish this set" : "for the next question") : "to check answer"}</span>
                </span>
                {result ? (
                  <button
                    type="button"
                    onClick={() => void fetchNext()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/30 active:translate-y-0"
                  >
                    <span>{setProgress?.run_completed ? "Finish Set" : "Next question"}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void check()}
                    disabled={!answered || checking}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/30 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-md"
                  >
                    {checking && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                    <span>Check answer</span>
                  </button>
                )}
              </footer>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
