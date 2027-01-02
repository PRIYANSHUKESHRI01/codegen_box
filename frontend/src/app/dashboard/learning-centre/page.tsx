"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Sparkles,
  Mic,
  Headphones,
  SpellCheck2,
  Newspaper,
  Flame,
  Trophy,
  BookOpen,
  ArrowRight,
  Layers,
  MessagesSquare,
  Wand2,
  RefreshCw,
  CheckCircle2,
  Compass,
  Loader2,
} from "lucide-react";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ModuleCard } from "@/components/dashboard/learningCentre/ModuleCard";
import { LearningCentreNav } from "@/components/learningCentre/LearningCentreNav";
import { HpCard, HpHero, HpIconTile, HpPill, HpStatCard, HpStagger, HpItem, hpBtn } from "@/components/portal/kit";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { useLearningCentreOverview } from "@/lib/useLearningCentreOverview";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { LearningCoachBrief } from "@/types/learningCentre";

const FOCUS_HREF: Record<LearningCoachBrief["focus_module"], string> = {
  studio: "/dashboard/learning-centre/studio",
  speaking: "/dashboard/learning-centre/speaking",
  listening: "/dashboard/learning-centre/listening",
  vocabulary: "/dashboard/learning-centre/vocabulary",
  reading: "/dashboard/articles",
};

const FOCUS_LABEL: Record<LearningCoachBrief["focus_module"], string> = {
  studio: "Open Study Lab",
  speaking: "Go to Speaking Practice",
  listening: "Go to Listening Lab",
  vocabulary: "Go to Vocabulary Sprint",
  reading: "Open Reading Hub",
};

const STUDIO_QUICK_MODES = [
  {
    slug: "flashcard-quiz-forge",
    label: "Flashcard & Quiz Forge",
    hint: "Flip decks + graded MCQs",
    icon: Layers,
    tone: "text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/25",
  },
  {
    slug: "answer-code-reviewer",
    label: "Answer & Code Reviewer",
    hint: "Scorecard & 10/10 rewrite",
    icon: Wand2,
    tone: "text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/25",
  },
  {
    slug: "interview-roleplay-studio",
    label: "Interview & Call Drill",
    hint: "Scenario prompts & feedback",
    icon: MessagesSquare,
    tone: "text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/25",
  },
  {
    slug: "aptitude-reasoning-lab",
    label: "Aptitude & Concept Lab",
    hint: "Shortcuts & timed checks",
    icon: Compass,
    tone: "text-indigo-600 dark:text-indigo-300 bg-indigo-500/10 border-indigo-500/25",
  },
];

export default function LearningCentrePage() {
  const { status } = useAuthGuard(["user"]);
  const router = useRouter();
  const { overview, loading } = useLearningCentreOverview();

  const [coach, setCoach] = useState<LearningCoachBrief | null>(null);
  const [coachLoading, setCoachLoading] = useState(true);
  const [refreshingCoach, setRefreshingCoach] = useState(false);

  const loadCoach = useCallback(async (refresh = false) => {
    if (refresh) setRefreshingCoach(true);
    else setCoachLoading(true);
    try {
      const res = await api.get<{ coach: LearningCoachBrief }>(`/learning-centre/coach${refresh ? "?refresh=1" : ""}`);
      setCoach(res.coach);
    } catch {
      /* non-fatal */
    } finally {
      setCoachLoading(false);
      setRefreshingCoach(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready") void loadCoach(false);
  }, [status, loadCoach]);

  if (status !== "ready") return <SessionLoader />;

  const speakingBest = overview?.best_speaking_score;
  const activitySpark =
    overview?.recent_activity && overview.recent_activity.some((n) => n > 0)
      ? overview.recent_activity
      : undefined;

  return (
    <DashboardShell
      role="user"
      title="Learning Centre"
      subtitle="Structured practice labs to build flashcards, polish interview answers, score your spoken English, and train your ear."
      back={{ href: "/dashboard", label: "Overview" }}
    >
      <HpStagger className="space-y-6">
        <HpItem>
          <LearningCentreNav />
        </HpItem>

        {/* ── Hero + Quick Lab Launchers ─────────────────────────────────── */}
        <HpItem>
          <HpHero
            eyebrow={
              <>
                <span className="lc-gemini-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-3xs font-extrabold uppercase tracking-wider text-white shadow-subtle">
                  <Sparkles className="h-3 w-3" />
                  Placement Skill Labs
                </span>
                <HpPill tone="indigo" dot pulse size="sm">
                  Structured Practice
                </HpPill>
              </>
            }
            title="Master interviews, concepts & fluency faster"
            description="Generate interactive flashcard decks & graded MCQs, get structured critiques on your answers & code, record spoken passages for audio scoring, and train your ear."
            leading={<HpIconTile icon={Sparkles} tone="indigo" size="xl" />}
            actions={
              <Link href="/dashboard/learning-centre/studio" className={hpBtn("primary", "md")}>
                <Layers className="h-4 w-4" />
                Open Study Lab
                <ArrowRight className="h-4 w-4" />
              </Link>
            }
          >
            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
              <span className="text-3xs font-bold uppercase tracking-wider text-text-muted mr-1">Jump directly to:</span>
              {STUDIO_QUICK_MODES.map((m) => {
                const Icon = m.icon;
                return (
                  <Link
                    key={m.slug}
                    href={`/dashboard/learning-centre/studio?template=${m.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface/90 px-3 py-1.5 text-2xs font-bold text-text-secondary hover:border-accent-primary/45 hover:text-accent-primary hover:-translate-y-0.5 transition-all shadow-subtle"
                  >
                    <Icon className="h-3.5 w-3.5 text-accent-primary" />
                    {m.label}
                  </Link>
                );
              })}
            </div>
          </HpHero>
        </HpItem>

        {/* ── Stats strip ──────────────────────────────────────────────────── */}
        <HpItem>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <HpStatCard
              label="Practice Sessions"
              value={loading ? "—" : overview?.total_sessions ?? 0}
              icon={BookOpen}
              tone="indigo"
              loading={loading}
              spark={activitySpark}
              hint="7-day momentum"
            />
            <HpStatCard
              label="Best Speaking Score"
              value={loading ? "—" : speakingBest !== null && speakingBest !== undefined ? speakingBest : "—"}
              suffix={speakingBest !== null && speakingBest !== undefined ? "%" : undefined}
              icon={Trophy}
              tone="emerald"
              loading={loading}
              hint={speakingBest ? "Audio-scored clarity & flow" : "Record your first take"}
            />
            <HpStatCard
              label="Day Streak"
              value={loading ? "—" : overview?.day_streak ?? 0}
              icon={Flame}
              tone="amber"
              loading={loading}
              hint="Consecutive active days"
            />
            <HpStatCard
              label="Words Mastered"
              value={loading ? "—" : overview?.words_mastered_total ?? overview?.words_mastered_this_week ?? 0}
              icon={SpellCheck2}
              tone="sky"
              loading={loading}
              hint={
                overview?.words_mastered_total !== undefined
                  ? `${overview.words_mastered_this_week} this week`
                  : "Spaced repetition"
              }
            />
          </div>
        </HpItem>

        {/* ── Flagship AI Study Studio + Gemini Personalized Coach ─────────── */}
        <HpItem>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Flagship Studio Spotlight */}
            <HpCard featured className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5 lc-aurora-hero">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <HpIconTile icon={Layers} tone="violet" size="lg" />
                    <div>
                      <span className="text-3xs font-bold uppercase tracking-wider text-accent-primary">Flagship Workspace</span>
                      <h2 className="text-lg font-extrabold tracking-tight text-primary">Interactive Study Lab</h2>
                    </div>
                  </div>
                  <HpPill tone="violet" size="sm">
                    {overview?.studio_threads_count ? `${overview.studio_threads_count} saved packs` : "4 Study Tools"}
                  </HpPill>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Purpose-built placement study tools — forge interactive flip flashcards &amp; graded MCQs from your notes, get structured answer &amp; code critiques, and practice interview scenarios.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {STUDIO_QUICK_MODES.map((m) => {
                    const Icon = m.icon;
                    return (
                      <motion.button
                        key={m.slug}
                        whileHover={{ y: -2 }}
                        type="button"
                        onClick={() => router.push(`/dashboard/learning-centre/studio?template=${m.slug}`)}
                        className="group flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface/90 p-3 text-left shadow-subtle hover:border-accent-primary/40 hover:shadow-card transition-all"
                      >
                        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border", m.tone)}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-primary group-hover:text-accent-primary transition-colors truncate">
                            {m.label}
                          </p>
                          <p className="text-3xs text-text-muted truncate">{m.hint}</p>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-text-muted group-hover:text-accent-primary group-hover:translate-x-0.5 transition-all" />
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border-subtle pt-3">
                <span className="text-2xs font-semibold text-text-muted">
                  Saved study decks · Interactive MCQs &amp; rewrites
                </span>
                <Link
                  href="/dashboard/learning-centre/studio"
                  className="inline-flex items-center gap-1 text-xs font-bold text-accent-primary hover:underline"
                >
                  Open Study Lab
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </HpCard>

            {/* Personalized Daily Gemini Coach */}
            <HpCard className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <HpIconTile icon={Compass} tone="teal" size="md" />
                    <div>
                      <span className="text-3xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-300">
                        Gemini Daily Coach
                      </span>
                      <h3 className="text-sm font-extrabold text-primary">Your Highest-ROI Next Step</h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadCoach(true)}
                    disabled={refreshingCoach || coachLoading}
                    title="Refresh AI recommendation"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-elevated text-text-secondary hover:border-accent-primary/40 hover:text-primary transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={cn("h-3.5 w-3.5", refreshingCoach && "animate-spin")} />
                  </button>
                </div>

                {coachLoading ? (
                  <div className="space-y-2.5 py-3">
                    <div className="flex items-center gap-2 text-2xs font-semibold text-text-muted">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-primary" />
                      Analyzing your Learning Centre progress…
                    </div>
                    <div className="hp-skeleton h-4 w-3/4" />
                    <div className="hp-skeleton h-3 w-full" />
                    <div className="hp-skeleton h-3 w-5/6" />
                  </div>
                ) : coach ? (
                  <div className="space-y-3">
                    <div>
                      <h4 className="text-base font-extrabold text-primary leading-snug">{coach.headline}</h4>
                      <p className="mt-1 text-xs text-text-secondary leading-relaxed">{coach.reason}</p>
                    </div>

                    <ul className="space-y-2 rounded-xl border border-border-subtle bg-elevated/60 p-3">
                      {coach.action_steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2 text-2xs font-semibold text-primary">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-success" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>

                    <p className="text-2xs italic text-text-muted">{coach.encouragement}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <h4 className="text-base font-extrabold text-primary leading-snug">
                        Build momentum in 5 minutes today
                      </h4>
                      <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                        Generate a quick flashcard deck in Study Lab or complete a short Vocabulary Sprint to keep your recall sharp.
                      </p>
                    </div>
                    <ul className="space-y-2 rounded-xl border border-border-subtle bg-elevated/60 p-3">
                      <li className="flex items-start gap-2 text-2xs font-semibold text-primary">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-success" />
                        <span>Turn any core CS topic into flip cards &amp; 3 placement MCQs</span>
                      </li>
                      <li className="flex items-start gap-2 text-2xs font-semibold text-primary">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-success" />
                        <span>Record a 60-second spoken answer for instant AI pacing feedback</span>
                      </li>
                    </ul>
                  </div>
                )}
              </div>

              {coach ? (
                <Link href={FOCUS_HREF[coach.focus_module]} className={hpBtn("secondary", "md", "w-full justify-between")}>
                  <span>{FOCUS_LABEL[coach.focus_module]}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : !coachLoading ? (
                <Link href="/dashboard/learning-centre/studio" className={hpBtn("secondary", "md", "w-full justify-between")}>
                  <span>Open Study Lab</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
            </HpCard>
          </div>
        </HpItem>

        {/* ── Core Practice Modules ────────────────────────────────────────── */}
        <HpItem>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-text-muted">
                Specialized AI Practice Labs
              </h2>
              <span className="text-2xs font-semibold text-text-muted">4 targeted skill trainers</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ModuleCard
                href="/dashboard/learning-centre/speaking"
                icon={Mic}
                color="indigo"
                title="Speaking Practice"
                description="Read passages aloud, get scored by Gemini audio AI on clarity, fluency & accuracy, plus an interviewer-ready ideal rewrite."
                meta={
                  speakingBest !== null && speakingBest !== undefined
                    ? `Best score ${speakingBest}%`
                    : "26 passages + AI generator"
                }
                badge="Gemini Audio + Coach"
              />
              <ModuleCard
                href="/dashboard/learning-centre/listening"
                icon={Headphones}
                color="sky"
                title="Listening Lab"
                description="Train your ear with multi-speaker conversations, passages, dictation, skill breakdowns & Gemini key-phrase debriefs."
                meta={
                  overview?.listening_lessons_total
                    ? `${overview.listening_lessons_passed ?? 0} of ${overview.listening_lessons_total} lessons passed`
                    : "Passages, conversations & dictation"
                }
                progressPct={
                  overview?.listening_lessons_total
                    ? Math.round((100 * (overview.listening_lessons_passed ?? 0)) / overview.listening_lessons_total)
                    : undefined
                }
                badge="Skill Tracker + AI"
              />
              <ModuleCard
                href="/dashboard/learning-centre/vocabulary"
                icon={SpellCheck2}
                color="amber"
                title="Vocabulary Sprint"
                description="Spaced-repetition decks with Gemini memory mnemonics, nuance notes, live sentence evaluation & instant topic quizzes."
                meta={
                  overview?.vocabulary_words_total
                    ? `${overview.words_mastered_total ?? 0} of ${overview.vocabulary_words_total} mastered${overview.vocabulary_due ? ` · ${overview.vocabulary_due} due` : ""}`
                    : "Daily word sprints"
                }
                progressPct={
                  overview?.vocabulary_words_total
                    ? Math.round((100 * (overview.words_mastered_total ?? 0)) / overview.vocabulary_words_total)
                    : undefined
                }
                badge="Smart SRS + AI"
              />
              <ModuleCard
                href="/dashboard/articles"
                icon={Newspaper}
                color="emerald"
                title="Reading Hub"
                description="Curated technical & career articles — now with a Gemini AI Companion for 3-bullet summaries, ELI5 analogies & instant quizzes."
                meta={
                  overview?.articles_total_count
                    ? `${overview.articles_read_count ?? 0} of ${overview.articles_total_count} articles read`
                    : "Self-paced knowledge base"
                }
                progressPct={
                  overview?.articles_total_count
                    ? Math.round((100 * (overview.articles_read_count ?? 0)) / overview.articles_total_count)
                    : undefined
                }
                badge="AI Companion"
              />
            </div>
          </div>
        </HpItem>
      </HpStagger>
    </DashboardShell>
  );
}
