"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Flame,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { CoreStudentShell } from "@/components/core/CoreStudentShell";
import { Reveal } from "@/components/dashboard/vaultAi/vaultKit";
import { api, ApiError } from "@/lib/api";
import { useQueryParams } from "@/lib/useQueryParams";
import { cn } from "@/lib/utils";
import type { CoreHomeAvailable, CoreQuestionSetSummary, CoreSubjectSetsResponse } from "@/types/core";

type StatusFilter = "all" | "pending" | "completed";

export default function CoreSubjectSetsPage() {
  const { params, ready } = useQueryParams();
  const subjectId = params.get("id") ?? "";

  return (
    <CoreStudentShell title="Subject Question Sets" subtitle="Structured mastery sets with worked solutions after every question.">
      {(home) => <SubjectSetsBody home={home} subjectId={subjectId} ready={ready} />}
    </CoreStudentShell>
  );
}

function SubjectSetsBody({
  home,
  subjectId,
  ready,
}: {
  home: CoreHomeAvailable;
  subjectId: string;
  ready: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<CoreSubjectSetsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [retakingId, setRetakingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!ready) return;
    if (!subjectId) {
      setError("No subject selected.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<CoreSubjectSetsResponse>(`/core/subjects/${subjectId}/sets`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't load sets for this subject.");
    } finally {
      setLoading(false);
    }
  }, [ready, subjectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredSets = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.sets.filter((set) => {
      if (filter === "completed" && !set.completed) return false;
      if (filter === "pending" && set.completed) return false;
      if (!q) return true;
      return (
        set.title.toLowerCase().includes(q) ||
        (set.focus_topic?.toLowerCase().includes(q) ?? false) ||
        `set ${set.set_number}`.includes(q)
      );
    });
  }, [data, filter, query]);

  const nextRecommended: CoreQuestionSetSummary | null = useMemo(() => {
    if (!data || data.sets.length === 0) return null;
    const inProg = data.sets.find((s) => !s.completed && s.answered_in_run > 0);
    if (inProg) return inProg;
    return data.sets.find((s) => !s.completed) ?? data.sets[0];
  }, [data]);

  const startOrRetake = async (set: CoreQuestionSetSummary) => {
    if (!data) return;
    if (set.run_completed) {
      setRetakingId(set.id);
      try {
        await api.post(`/core/sets/${set.id}/retake`);
      } finally {
        setRetakingId(null);
      }
    }
    router.push(`/dashboard/core/practice?subject=${data.subject.id}&set=${set.id}`);
  };

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="h-44 animate-pulse rounded-2xl border border-border-subtle bg-surface" aria-busy="true" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
        <p className="text-sm font-bold text-rose-700 dark:text-rose-300">{error ?? "Subject not found."}</p>
        <Link href="/dashboard/core" className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Core Prep
        </Link>
      </div>
    );
  }

  const { subject, summary, sets, topics } = data;
  const fallbackSubject = home.subjects.find((s) => s.id === subject.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/dashboard/core"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-2xs font-bold text-text-secondary shadow-subtle transition-all hover:-translate-y-0.5 hover:border-indigo-500/40 hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to Core Prep
        </Link>
        {fallbackSubject && (
          <span className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-2xs font-bold text-text-secondary shadow-subtle">
            {fallbackSubject.topics_mastered}/{fallbackSubject.topics_total} topics mastered
          </span>
        )}
      </div>

      {/* Hero Card + Top Set Completion Bar */}
      <Reveal>
        <div className="relative isolate overflow-hidden rounded-2xl border border-indigo-500/20 bg-surface shadow-[0_14px_40px_-24px_rgba(79,70,229,0.45)]">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/[0.08] via-violet-500/[0.04] to-transparent" />
            <div className="va-drift absolute -right-20 -top-24 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" />
            <div className="va-drift absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-emerald-400/10 blur-3xl [animation-delay:-7s]" />
          </div>
          <span aria-hidden className="va-sheen absolute inset-x-0 top-0 h-[3px] overflow-hidden bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400" />

          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 font-mono text-xs font-extrabold uppercase text-white shadow-lg shadow-indigo-500/30 ring-1 ring-inset ring-white/25">
                  {subject.code.slice(0, 4)}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 ring-1 ring-inset ring-indigo-500/25 dark:text-indigo-300">
                      {sets.length > 0 ? `${summary.sets_total} Hard Question Sets` : "Topic Practice"}
                    </span>
                    <span className="rounded-full border border-border-subtle bg-surface/80 px-2.5 py-0.5 text-[10px] font-bold text-text-secondary">
                      {subject.questions_count} Total Questions
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-primary sm:text-xl">
                    {subject.name}
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                    {sets.length > 0
                      ? `Master ${subject.name} across ${summary.sets_total} progressive sets (${summary.total_set_questions} curated hard questions with worked solutions).`
                      : `Practise ${subject.name} questions topic-by-topic with instant worked explanations.`}
                  </p>
                </div>
              </div>

              {sets.length > 0 && nextRecommended && (
                <button
                  type="button"
                  onClick={() => void startOrRetake(nextRecommended)}
                  disabled={retakingId === nextRecommended.id}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
                >
                  {retakingId === nextRecommended.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
                  )}
                  <span>
                    {nextRecommended.answered_in_run > 0 && !nextRecommended.run_completed
                      ? `Continue Set ${nextRecommended.set_number}`
                      : nextRecommended.completed
                        ? `Retake Set ${nextRecommended.set_number}`
                        : `Start Set ${nextRecommended.set_number}`}
                  </span>
                </button>
              )}
            </div>

            {sets.length > 0 && (
              <div className="rounded-2xl border border-border-subtle/80 bg-surface/85 p-4 shadow-subtle backdrop-blur-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-500" aria-hidden />
                    <span className="text-xs font-extrabold text-primary">
                      Set Completion Progress
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                    {summary.average_best_percent !== null && (
                      <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-300">
                        Avg Best Score: {summary.average_best_percent}%
                      </span>
                    )}
                    <span className="tabular font-extrabold text-primary">
                      <span className="text-indigo-600 dark:text-indigo-300">{summary.sets_completed}</span> of {summary.sets_total} sets completed ({summary.completion_percent}%)
                    </span>
                  </div>
                </div>

                <div
                  className="mt-2.5 h-3 overflow-hidden rounded-full border border-border-subtle/70 bg-elevated"
                  role="progressbar"
                  aria-valuenow={summary.sets_completed}
                  aria-valuemin={0}
                  aria-valuemax={summary.sets_total}
                  aria-label={`${summary.sets_completed} of ${summary.sets_total} sets completed`}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-500"
                    style={{ width: `${summary.completion_percent}%` }}
                  />
                </div>

                {/* Quick segment pips for 20 sets */}
                <div className="mt-2.5 grid grid-cols-10 gap-1 sm:grid-cols-[repeat(20,minmax(0,1fr))]">
                  {sets.map((s) => (
                    <span
                      key={s.id}
                      title={`Set ${s.set_number}: ${s.completed ? `Completed (${s.best_score_percent ?? 0}%)` : s.answered_in_run > 0 ? `${s.answered_in_run}/${s.question_count}` : "Not started"}`}
                      className={cn(
                        "h-1.5 rounded-full transition-colors",
                        s.completed
                          ? "bg-emerald-500"
                          : s.answered_in_run > 0
                            ? "bg-indigo-500"
                            : "bg-border-subtle"
                      )}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </Reveal>

      {sets.length > 0 ? (
        <>
          {/* Filter + Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-3 shadow-subtle">
            <div className="flex flex-wrap gap-1 rounded-xl border border-border-subtle/70 bg-elevated/70 p-1" role="group" aria-label="Filter question sets">
              {(
                [
                  ["all", `All Sets (${summary.sets_total})`],
                  ["pending", `Remaining (${Math.max(0, summary.sets_total - summary.sets_completed)})`],
                  ["completed", `Completed (${summary.sets_completed})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-2xs font-bold transition-all",
                    filter === key
                      ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25"
                      : "text-text-secondary hover:bg-surface/80 hover:text-primary"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search set title or topic..."
                aria-label="Search sets"
                className="w-full rounded-xl border border-border-subtle bg-elevated/70 py-1.5 pl-8 pr-7 text-xs text-primary outline-none transition focus:border-indigo-500 focus:bg-surface"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 20 Question Sets Grid */}
          {filteredSets.length === 0 ? (
            <div className="rounded-2xl border border-border-subtle bg-surface p-10 text-center text-xs text-text-muted">
              No question sets matched your filter.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredSets.map((set, idx) => {
                const progressPct = set.question_count > 0 ? Math.round((set.answered_in_run / set.question_count) * 100) : 0;
                const inProgress = !set.run_completed && set.answered_in_run > 0;
                const isRetaking = retakingId === set.id;

                return (
                  <Reveal key={set.id} delay={Math.min(idx * 0.025, 0.25)}>
                    <div
                      className={cn(
                        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-surface p-5 shadow-subtle transition-all duration-300 hover:-translate-y-1 hover:shadow-card",
                        set.completed
                          ? "border-emerald-500/35 hover:border-emerald-500/60"
                          : inProgress
                            ? "border-indigo-500/35 hover:border-indigo-500/60"
                            : "border-border-subtle hover:border-indigo-500/45"
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r transition-opacity duration-300",
                          set.completed
                            ? "from-emerald-500 via-teal-500 to-emerald-400 opacity-95"
                            : "from-indigo-500 via-violet-500 to-sky-400 opacity-75 group-hover:opacity-100"
                        )}
                      />

                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-lg px-2.5 py-1 font-mono text-[11px] font-extrabold tracking-tight",
                              set.completed
                                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                : "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300"
                            )}
                          >
                            SET {String(set.set_number).padStart(2, "0")}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-600 ring-1 ring-inset ring-rose-500/20 dark:text-rose-300">
                            <Flame className="h-2.5 w-2.5" aria-hidden />
                            {set.difficulty}
                          </span>
                        </div>

                        {set.completed ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" aria-hidden />
                            {set.best_score_percent ?? 0}%
                          </span>
                        ) : inProgress ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[10px] font-extrabold text-indigo-700 ring-1 ring-inset ring-indigo-500/25 dark:text-indigo-300">
                            In Progress
                          </span>
                        ) : (
                          <span className="rounded-full border border-border-subtle bg-elevated px-2.5 py-0.5 text-[10px] font-bold text-text-muted">
                            {set.question_count} Qs
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3.5 text-sm font-extrabold leading-snug text-primary transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                        {set.title}
                      </h3>
                      {set.focus_topic && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-text-secondary">
                          {set.focus_topic}
                        </p>
                      )}

                      <div className="mt-4 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-text-muted">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="h-3 w-3" aria-hidden />
                            {set.answered_in_run}/{set.question_count} answered
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock3 className="h-3 w-3" aria-hidden />
                            ~{set.estimated_minutes} min
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-500",
                              set.completed
                                ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                                : "bg-gradient-to-r from-indigo-500 to-violet-500"
                            )}
                            style={{ width: `${set.completed && !inProgress ? 100 : progressPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-auto pt-4">
                        <button
                          type="button"
                          onClick={() => void startOrRetake(set)}
                          disabled={isRetaking}
                          className={cn(
                            "flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all",
                            set.completed && set.run_completed
                              ? "border border-emerald-500/35 bg-emerald-500/[0.08] text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/20 hover:shadow-md hover:shadow-indigo-500/30"
                          )}
                        >
                          {isRetaking ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                          ) : set.completed && set.run_completed ? (
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                          ) : null}
                          <span>
                            {set.run_completed
                              ? "Practice Set Again"
                              : inProgress
                                ? `Continue (${set.answered_in_run}/${set.question_count})`
                                : "Start Set"}
                          </span>
                          {!set.run_completed && <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />}
                        </button>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Graceful fallback when a subject does not have structured sets yet */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-500/20 bg-surface p-5 shadow-subtle">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-300">
                <Sparkles className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-primary">
                  Curated Question Sets for {subject.name} coming soon
                </h3>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Practise all {subject.questions_count} published {subject.name} questions directly or pick a topic below.
                </p>
              </div>
            </div>
            <Link
              href={`/dashboard/core/practice?subject=${subject.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5"
            >
              Practise {subject.name} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>

          {topics.length > 0 && (
            <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-text-muted">
                <Layers className="h-3.5 w-3.5 text-indigo-500" aria-hidden />
                Drill by topic
              </h3>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {topics.map((t) => (
                  <Link
                    key={t.id}
                    href={`/dashboard/core/practice?subject=${subject.id}&topic=${t.id}`}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated/40 px-4 py-3 text-xs font-bold text-primary transition-all hover:-translate-y-0.5 hover:border-indigo-500/40 hover:bg-surface hover:shadow-card"
                  >
                    <span className="truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-300">{t.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-500" aria-hidden />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
