"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  Crosshair,
  History,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useDomainPrepCopy } from "@/lib/departments";
import { Reveal, ScoreRing } from "@/components/dashboard/vaultAi/vaultKit";
import type { CoreHomeAvailable } from "@/types/core";

const pct = (n: number | null) => (n === null ? "—" : `${n}%`);
const tone = (accuracy: number | null) =>
  accuracy === null
    ? "bg-border-strong"
    : accuracy >= 75
      ? "bg-gradient-to-r from-emerald-500 to-teal-500"
      : accuracy >= 50
        ? "bg-gradient-to-r from-amber-500 to-orange-500"
        : "bg-gradient-to-r from-rose-500 to-pink-500";

/** Where a student stands in Core Prep, and the next useful thing to do. Shared by the Core Prep page and the Core home layout. */
export function CoreHomeBody({ home }: { home: CoreHomeAvailable }) {
  const { summary, plan } = home;
  const copy = useDomainPrepCopy();
  const [subjectQuery, setSubjectQuery] = useState("");
  const limitLeft = plan.practice_limit === null ? null : Math.max(0, plan.practice_limit - plan.practice_used_today);

  const totalQuestions = useMemo(
    () => home.subjects.reduce((acc, s) => acc + (s.questions || 0), 0),
    [home.subjects]
  );

  const filteredSubjects = useMemo(() => {
    const q = subjectQuery.trim().toLowerCase();
    if (!q) return home.subjects;
    return home.subjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [home.subjects, subjectQuery]);

  const masteryPct =
    summary.topics_total > 0 ? Math.round((summary.topics_mastered / summary.topics_total) * 100) : 0;

  return (
    <div className="space-y-6">
      {home.in_progress && (
        <Reveal>
          <Link
            href={`/dashboard/core/session?id=${home.in_progress.session}`}
            className="group relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/12 via-amber-500/[0.06] to-transparent px-5 py-3.5 shadow-subtle transition-all hover:border-amber-500/55 hover:shadow-card"
          >
            <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-amber-500" />
            <span className="flex items-center gap-3 text-sm font-bold text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300">
                <Clock3 className="h-4 w-4 animate-pulse" aria-hidden />
              </span>
              <span>
                You have a test in progress{home.in_progress.test ? ` — ${home.in_progress.test}` : ""}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm transition-transform group-hover:translate-x-0.5">
              Resume <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </Reveal>
      )}

      {/* Command Hero: Discipline Overview + Animated Mastery Ring + 4 Metric Tiles + Weekly Pace */}
      <Reveal>
        <div className="relative isolate overflow-hidden rounded-2xl border border-indigo-500/20 bg-surface shadow-[0_14px_40px_-24px_rgba(79,70,229,0.45)]">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/[0.08] via-violet-500/[0.04] to-transparent" />
            <div className="va-drift absolute -right-20 -top-24 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" />
            <div className="va-drift absolute -bottom-28 left-1/4 h-56 w-56 rounded-full bg-sky-400/12 blur-3xl [animation-delay:-7s]" />
            <div className="absolute inset-0 opacity-50 [background-image:radial-gradient(rgba(99,102,241,0.12)_1px,transparent_1.2px)] [background-size:22px_22px] [mask-image:linear-gradient(100deg,transparent_30%,#000_100%)]" />
          </div>
          <span aria-hidden className="va-sheen absolute inset-x-0 top-0 h-[3px] overflow-hidden bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400" />

          <div className="p-5 sm:p-6 space-y-5">
            {/* Top summary row */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 text-white shadow-lg shadow-indigo-500/30 ring-1 ring-inset ring-white/25">
                  <Layers className="h-6 w-6" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {home.discipline && (
                      <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 ring-1 ring-inset ring-indigo-500/25 dark:text-indigo-300">
                        {home.discipline.name}
                      </span>
                    )}
                    <span className="rounded-full border border-border-subtle bg-surface/80 px-2.5 py-0.5 text-[10px] font-bold text-text-secondary">
                      {home.subjects.length} {home.subjects.length === 1 ? "Subject" : "Subjects"} · {totalQuestions.toLocaleString("en-IN")} Questions
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-primary sm:text-xl">
                    {copy.label} Command Center
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                    Build strong technical accuracy topic-by-topic with worked explanations and proctored timed tests.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3 self-start rounded-2xl border border-border-subtle bg-surface/85 py-2.5 pl-3 pr-4 shadow-subtle backdrop-blur-sm sm:self-center">
                <ScoreRing
                  value={summary.accuracy ?? masteryPct}
                  size={64}
                  stroke={6}
                  tone={summary.accuracy !== null && summary.accuracy >= 75 ? "emerald" : "indigo"}
                  label={summary.accuracy !== null ? "Overall accuracy" : "Topic mastery"}
                >
                  <span className="tabular text-sm font-extrabold text-primary">
                    {summary.accuracy !== null ? `${summary.accuracy}%` : `${masteryPct}%`}
                  </span>
                </ScoreRing>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    {summary.accuracy !== null ? "Accuracy" : "Mastery"}
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-primary tabular">
                    {summary.topics_mastered}/{summary.topics_total}{" "}
                    <span className="font-semibold text-text-muted">topics</span>
                  </p>
                </div>
              </div>
            </div>

            {/* 4 Color-Coded Metric Tiles */}
            <dl className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              {[
                {
                  k: "Questions answered",
                  v: summary.answered.toLocaleString("en-IN"),
                  sub: summary.answered > 0 ? "Keep the streak going" : "Start practising below",
                  icon: BookOpenCheck,
                  tile: "from-indigo-500 to-violet-600",
                  hoverGlow: "hover:border-indigo-500/40 hover:shadow-[0_18px_40px_-18px_rgba(99,102,241,0.45)]",
                  bloom: "from-indigo-500/15 to-violet-500/5",
                },
                {
                  k: "Accuracy",
                  v: pct(summary.accuracy),
                  sub: summary.accuracy !== null ? (summary.accuracy >= 75 ? "Strong command" : "Target 75%+") : "Needs answers",
                  icon: Target,
                  tile: "from-emerald-500 to-teal-600",
                  hoverGlow: "hover:border-emerald-500/40 hover:shadow-[0_18px_40px_-18px_rgba(16,185,129,0.45)]",
                  bloom: "from-emerald-500/15 to-teal-500/5",
                },
                {
                  k: "Topics mastered",
                  v: `${summary.topics_mastered}/${summary.topics_total}`,
                  sub: `${masteryPct}% syllabus cleared`,
                  icon: CheckCircle2,
                  tile: "from-sky-500 to-cyan-600",
                  hoverGlow: "hover:border-sky-500/40 hover:shadow-[0_18px_40px_-18px_rgba(14,165,233,0.45)]",
                  bloom: "from-sky-500/15 to-cyan-500/5",
                },
                {
                  k: "Tests taken",
                  v: `${summary.tests_taken}${summary.avg_test_percent !== null ? ` · avg ${summary.avg_test_percent}%` : ""}`,
                  sub: `${home.tests_available} proctored ${home.tests_available === 1 ? "test" : "tests"} ready`,
                  icon: Timer,
                  tile: "from-amber-500 to-orange-600",
                  hoverGlow: "hover:border-amber-500/40 hover:shadow-[0_18px_40px_-18px_rgba(245,158,11,0.45)]",
                  bloom: "from-amber-500/15 to-orange-500/5",
                },
              ].map((s) => (
                <div
                  key={s.k}
                  className={cn(
                    "group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface/90 p-4 shadow-subtle backdrop-blur-sm transition-all duration-300 ease-out hover:-translate-y-1",
                    s.hoverGlow
                  )}
                >
                  <div aria-hidden className={cn("pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br opacity-0 blur-xl transition-opacity duration-300 group-hover:opacity-100", s.bloom)} />
                  <div className="relative flex items-center justify-between gap-2">
                    <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ring-1 ring-inset ring-white/25 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3", s.tile)}>
                      <s.icon className="h-4 w-4" aria-hidden />
                    </span>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-text-muted text-right">{s.k}</dt>
                  </div>
                  <dd className="tabular relative mt-3 text-xl font-black tracking-tight text-primary">{s.v}</dd>
                  <p className="relative mt-0.5 text-[11px] font-medium text-text-muted">{s.sub}</p>
                </div>
              ))}
            </dl>

            {/* Weekly Goals Embedded Cards */}
            {home.week && (
              <section aria-label="This week" className="rounded-2xl border border-border-subtle bg-elevated/40 p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-text-secondary">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden />
                    This Week&apos;s Momentum
                  </h2>
                  <span className="text-[11px] font-semibold text-text-muted">Weekly pace targets</span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "Practice questions", ...home.week.questions, gradient: "from-indigo-500 to-violet-500" },
                    { label: "Timed tests", ...home.week.tests, gradient: "from-sky-500 to-cyan-500" },
                  ].map((g) => {
                    const share = Math.min(100, g.target > 0 ? Math.round((g.current / g.target) * 100) : 0);
                    return (
                      <div key={g.label} className="rounded-xl border border-border-subtle bg-surface/85 p-3.5 shadow-subtle transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-indigo-500/35 hover:shadow-card">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-text-secondary">{g.label}</span>
                          <span className="flex items-center gap-2">
                            <span className="tabular font-extrabold text-primary">
                              {g.current} / {g.target}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold tabular",
                                share >= 100
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                  : "bg-elevated text-text-muted border border-border-subtle"
                              )}
                            >
                              {share}%
                            </span>
                          </span>
                        </div>
                        <div
                          className="mt-2 h-2 overflow-hidden rounded-full bg-elevated"
                          role="progressbar"
                          aria-label={g.label}
                          aria-valuemin={0}
                          aria-valuemax={g.target}
                          aria-valuenow={Math.min(g.current, g.target)}
                        >
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-500",
                              share >= 100 ? "bg-gradient-to-r from-emerald-400 to-teal-500" : cn("bg-gradient-to-r", g.gradient)
                            )}
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      </Reveal>

      {/* Practice Modes */}
      <section aria-labelledby="practice-heading" className="space-y-3.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="practice-heading" className="text-base font-extrabold tracking-tight text-primary">
              Practise
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              Instant feedback and a worked solution after every question.
            </p>
          </div>
          {plan.practice_limit !== null && (
            <p className="rounded-full border border-border-subtle bg-surface px-3.5 py-1 text-2xs font-semibold text-text-secondary shadow-subtle">
              {limitLeft} of {plan.practice_limit} left today ·{" "}
              <Link href="/dashboard/billing" className="font-bold text-accent-primary hover:underline">
                Upgrade for unlimited
              </Link>
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              mode: "new",
              title: "New questions",
              body: "Questions you haven't tried yet.",
              badge: "Recommended",
              icon: Crosshair,
              tile: "from-indigo-500 to-violet-600",
              hairline: "from-indigo-500 to-violet-500",
              chip: "bg-indigo-500/10 text-indigo-700 ring-indigo-500/25 dark:text-indigo-300",
              glow: "hover:border-indigo-500/45 hover:shadow-[0_22px_50px_-22px_rgba(99,102,241,0.55)]",
              bloom: "bg-[radial-gradient(80%_80%_at_100%_0%,rgba(99,102,241,0.12),transparent_60%)]",
              ctaText: "Start",
            },
            {
              mode: "weak",
              title: "My weak topics",
              body: home.weakest_topics.length
                ? `Starting with ${home.weakest_topics[0].topic}.`
                : "Appears once we've seen a few of your answers.",
              badge: home.weakest_topics.length ? `${home.weakest_topics.length} flagged` : "Adaptive",
              icon: TrendingUp,
              tile: "from-amber-500 to-orange-600",
              hairline: "from-amber-500 to-orange-500",
              chip: "bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300",
              glow: "hover:border-amber-500/45 hover:shadow-[0_22px_50px_-22px_rgba(245,158,11,0.55)]",
              bloom: "bg-[radial-gradient(80%_80%_at_100%_0%,rgba(245,158,11,0.12),transparent_60%)]",
              ctaText: "Start",
            },
            {
              mode: "review",
              title: "Review mistakes",
              body: "Questions you last got wrong.",
              badge: "Fix Gaps",
              icon: History,
              tile: "from-emerald-500 to-teal-600",
              hairline: "from-emerald-500 to-teal-500",
              chip: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300",
              glow: "hover:border-emerald-500/45 hover:shadow-[0_22px_50px_-22px_rgba(16,185,129,0.55)]",
              bloom: "bg-[radial-gradient(80%_80%_at_100%_0%,rgba(16,185,129,0.12),transparent_60%)]",
              ctaText: "Start",
            },
          ].map((m, idx) => (
            <Reveal key={m.mode} delay={idx * 0.05}>
              <Link
                href={`/dashboard/core/practice?mode=${m.mode}`}
                className={cn(
                  "group relative flex h-full flex-col gap-3.5 overflow-hidden rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle transition-all duration-300 ease-out hover:-translate-y-1.5",
                  m.glow
                )}
              >
                <span
                  aria-hidden
                  className={cn("absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r opacity-75 transition-opacity duration-300 group-hover:opacity-100", m.hairline)}
                />
                <div aria-hidden className={cn("pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100", m.bloom)} />

                <div className="relative flex items-start justify-between gap-2">
                  <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ring-1 ring-inset ring-white/25 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3", m.tile)}>
                    <m.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ring-1 ring-inset", m.chip)}>
                    {m.badge}
                  </span>
                </div>

                <div className="relative">
                  <h3 className="text-15 font-extrabold text-primary transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                    {m.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">{m.body}</p>
                </div>

                <div className="relative mt-auto flex items-center justify-between border-t border-border-subtle pt-3 text-xs font-bold">
                  <span className="text-[11px] font-medium text-text-muted">Worked solution included</span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2.5 py-1 text-indigo-600 transition-all duration-200 group-hover:bg-indigo-600 group-hover:text-white dark:text-indigo-300">
                    {m.ctaText} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Main Workspace Split: Subjects Directory (Left) + Focus & Timed Tests (Right) */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Left: Subjects Mastery Directory */}
        <section aria-labelledby="subjects-heading" className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-subtle">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-elevated/35 px-5 py-4">
            <div>
              <h2 id="subjects-heading" className="text-sm font-extrabold text-primary">
                Your subjects
              </h2>
              <p className="mt-0.5 text-[11px] text-text-muted">
                Open any subject to practise structured question sets or targeted topics.
              </p>
            </div>

            {home.subjects.length > 5 && (
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" aria-hidden />
                <input
                  value={subjectQuery}
                  onChange={(e) => setSubjectQuery(e.target.value)}
                  placeholder="Filter subjects..."
                  aria-label="Filter subjects"
                  className="w-full rounded-xl border border-border-subtle bg-surface py-1.5 pl-8 pr-7 text-xs text-primary outline-none transition focus:border-accent-primary"
                />
                {subjectQuery && (
                  <button
                    type="button"
                    onClick={() => setSubjectQuery("")}
                    aria-label="Clear subject filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredSubjects.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-text-muted">
              No subject matched &ldquo;{subjectQuery}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-2.5 p-4">
              {filteredSubjects.map((s) => {
                const topicPct = s.topics_total > 0 ? Math.round((s.topics_mastered / s.topics_total) * 100) : 0;
                return (
                  <li key={s.id}>
                    <Link
                      href={`/dashboard/core/subject?id=${s.id}`}
                      className="group flex items-center gap-3.5 rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3.5 shadow-xs transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-indigo-500/40 hover:bg-surface hover:shadow-card"
                    >
                      <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface font-mono text-[10px] font-extrabold uppercase text-text-secondary shadow-xs transition-all duration-200 group-hover:border-indigo-500/35 group-hover:bg-indigo-500/10 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 sm:flex">
                        {s.code.slice(0, 4)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="truncate text-xs font-extrabold text-primary transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                            {s.name}
                          </span>
                          <div className="flex shrink-0 items-center gap-2">
                            {(s.sets_count ?? 0) > 0 && (
                              <span
                                className={cn(
                                  "tabular rounded-full px-2 py-0.5 text-[10px] font-extrabold ring-1 ring-inset",
                                  (s.sets_completed ?? 0) >= (s.sets_count ?? 0)
                                    ? "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300"
                                    : "bg-indigo-500/10 text-indigo-700 ring-indigo-500/25 dark:text-indigo-300"
                                )}
                              >
                                {s.sets_completed ?? 0}/{s.sets_count} Sets
                              </span>
                            )}
                            <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-[10px] font-bold text-text-secondary">
                              {s.questions} {s.questions === 1 ? "Q" : "Qs"}
                            </span>
                            <span
                              className={cn(
                                "tabular rounded-full px-2 py-0.5 text-[10px] font-extrabold ring-1 ring-inset",
                                s.accuracy === null
                                  ? "bg-surface text-text-muted ring-border-subtle"
                                  : s.accuracy >= 75
                                    ? "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300"
                                    : s.accuracy >= 50
                                      ? "bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300"
                                      : "bg-rose-500/10 text-rose-700 ring-rose-500/25 dark:text-rose-300"
                              )}
                            >
                              {s.attempts > 0 ? `${pct(s.accuracy)} · ${s.attempts} ans` : "Not started"}
                            </span>
                          </div>
                        </div>

                        <div
                          className="mt-2 h-2 overflow-hidden rounded-full bg-surface border border-border-subtle/50"
                          role="img"
                          aria-label={s.accuracy === null ? "Not started" : `${s.accuracy}% accuracy`}
                        >
                          <div
                            className={cn("h-full rounded-full transition-all duration-500", tone(s.accuracy))}
                            style={{ width: `${s.accuracy ?? 0}%` }}
                          />
                        </div>

                        <div className="mt-1 flex items-center justify-between text-[11px] text-text-muted">
                          <span>
                            {s.topics_mastered}/{s.topics_total} topics mastered
                          </span>
                          <span className="tabular font-semibold">{topicPct}% syllabus</span>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-text-muted transition-all duration-200 group-hover:translate-x-1 group-hover:text-indigo-500" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Rail: Weak Topics Focus + Proctored Timed Tests */}
        <div className="space-y-6">
          <section aria-labelledby="weak-heading" className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-subtle">
            <div className="flex items-center justify-between border-b border-border-subtle bg-elevated/35 px-5 py-3.5">
              <h2 id="weak-heading" className="text-sm font-extrabold text-primary">
                Where to focus
              </h2>
              {home.weakest_topics.length > 0 && (
                <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-extrabold text-rose-600 ring-1 ring-inset ring-rose-500/25 dark:text-rose-300">
                  Top Priority
                </span>
              )}
            </div>
            {home.weakest_topics.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500">
                  <Target className="h-5 w-5" aria-hidden />
                </span>
                <p className="mt-2.5 text-xs font-bold text-primary">Adaptive topic radar ready</p>
                <p className="mx-auto mt-1 max-w-xs text-[11px] leading-relaxed text-text-muted">
                  Answer a few questions and your lowest-accuracy topics will automatically surface here for targeted revision.
                </p>
              </div>
            ) : (
              <ul className="space-y-2 p-3.5">
                {home.weakest_topics.map((t, idx) => (
                  <li key={t.topic_id}>
                    <Link
                      href={`/dashboard/core/practice?subject=${t.subject_id}&topic=${t.topic_id}`}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/35 px-3.5 py-2.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-500/35 hover:bg-surface hover:shadow-card"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 font-mono text-[10px] font-extrabold text-rose-600 transition-transform duration-200 group-hover:scale-110 dark:text-rose-300">
                          #{idx + 1}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-bold text-primary transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                            {t.topic}
                          </span>
                          <span className="block truncate text-3xs text-text-muted">{t.subject}</span>
                        </span>
                      </span>
                      <span className="tabular shrink-0 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-2xs font-extrabold text-rose-600 ring-1 ring-inset ring-rose-500/25 dark:text-rose-300">
                        {t.accuracy}%
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="tests-heading" className="group relative overflow-hidden rounded-2xl border border-indigo-500/20 bg-surface p-5 shadow-subtle transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-[0_20px_48px_-22px_rgba(79,70,229,0.45)]">
            <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500" />
            <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-sky-500/10 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md ring-1 ring-inset ring-white/25 transition-transform duration-300 group-hover:scale-105">
                  <Timer className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h2 id="tests-heading" className="text-sm font-extrabold text-primary">
                    Timed tests
                  </h2>
                  <p className="mt-0.5 text-[11px] font-semibold text-text-muted">
                    {home.tests_available > 0 ? `${home.tests_available} proctored available` : "Exam simulation"}
                  </p>
                </div>
              </div>
              {home.tests_available > 0 && (
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-300">
                  {home.tests_available} Open
                </span>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-text-secondary">
              {home.tests_available > 0
                ? `${home.tests_available} test${home.tests_available === 1 ? "" : "s"} available — proctored, with a clock and negative marking like the real thing.`
                : `No tests have been published for ${copy.yours} yet.`}
            </p>

            {!plan.tests_access && plan.free_test_tries !== null && (
              <p className="mt-2.5 rounded-xl border border-border-subtle bg-elevated/50 px-3 py-2 text-[11px] text-text-secondary">
                Your plan includes {plan.free_test_tries} free test{plan.free_test_tries === 1 ? "" : "s"} (
                {plan.free_test_tries_used ?? 0} used).{" "}
                <Link href="/dashboard/billing" className="font-bold text-accent-primary hover:underline">
                  Upgrade
                </Link>{" "}
                for unlimited.
              </p>
            )}

            <Link
              href="/dashboard/core/tests"
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/35"
            >
              <span>See all tests</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            {home.recent_results.length > 0 && (
              <div className="mt-4 border-t border-border-subtle pt-3.5">
                <p className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-text-muted">
                  <Trophy className="h-3 w-3 text-amber-500" aria-hidden /> Recent results
                </p>
                <ul className="space-y-1.5">
                  {home.recent_results.map((r) => (
                    <li key={r.session}>
                      <Link
                        href={`/dashboard/core/result?id=${r.session}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/40 px-3 py-2 text-xs transition-colors hover:border-indigo-500/35 hover:bg-surface-hover"
                      >
                        <span className="min-w-0 truncate font-semibold text-primary">{r.test ?? "Test"}</span>
                        <span
                          className={cn(
                            "tabular shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                            r.passed
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          )}
                        >
                          {r.score_percent !== null ? `${Math.round(r.score_percent)}%` : "—"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-surface/70 px-4 py-3 text-2xs leading-relaxed text-text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
        <span>
          {copy.label} practice and tests are proctored — camera on, fullscreen, no switching tabs. They don&apos;t count towards your readiness score or Vault profile yet.
        </span>
      </div>
    </div>
  );
}
