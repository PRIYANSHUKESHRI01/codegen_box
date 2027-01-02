"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Loader2, Mic, ArrowRight, Trophy, Sparkles, AlertTriangle, MessagesSquare, Volume2, Search, X, CheckCircle2 } from "lucide-react";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { FreeTrialBanner } from "@/components/billing/FreeTrialBanner";
import { LearningCentreNav } from "@/components/learningCentre/LearningCentreNav";
import { LearningCentreError, LearningCentreSkeleton } from "@/components/learningCentre/LearningCentreUi";
import { HpCard, HpHero, HpIconTile, HpPill, HpStagger, HpItem, hpBtn } from "@/components/portal/kit";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  SPEAKING_PASS_THRESHOLD,
  type Difficulty,
  type SpeakingPromptDetail,
  type SpeakingPromptSummary,
  type SpeakingPurpose,
} from "@/types/learningCentre";

type DifficultyFilter = Difficulty | "all";

const DIFFICULTY_FILTERS: { key: DifficultyFilter; label: string }[] = [
  { key: "all", label: "All levels" },
  { key: "beginner", label: "Beginner" },
  { key: "intermediate", label: "Intermediate" },
  { key: "advanced", label: "Advanced" },
];

const DIFFICULTY_BADGE: Record<Difficulty, string> = {
  beginner: "bg-status-success/10 text-status-success border-status-success/25",
  intermediate: "bg-status-warning/10 text-status-warning border-status-warning/25",
  advanced: "bg-status-danger/10 text-status-danger border-status-danger/25",
};

const PURPOSES: { key: SpeakingPurpose; label: string; hint: string }[] = [
  { key: "interview", label: "Interview answer", hint: "What you'd say to an interviewer" },
  { key: "workplace", label: "At work", hint: "Talking to a manager, teammate or client" },
  { key: "tech", label: "Explain tech", hint: "Making a technical topic clear" },
  { key: "everyday", label: "Everyday English", hint: "Natural everyday conversation" },
];

const LEVELS: { key: Difficulty; label: string }[] = [
  { key: "beginner", label: "Beginner" },
  { key: "intermediate", label: "Intermediate" },
  { key: "advanced", label: "Advanced" },
];

const TOPIC_IDEAS = [
  "Introduce myself in an interview",
  "Why should we hire you?",
  "My final-year project",
  "A tough deadline I handled",
  "Explaining my skills to a client",
  "Asking my manager for feedback",
];

const MAX_TOPIC_LENGTH = 80;

function PromptCard({ prompt }: { prompt: SpeakingPromptSummary }) {
  const passed = prompt.best_score !== null && prompt.best_score >= SPEAKING_PASS_THRESHOLD;
  const estSeconds = Math.max(15, Math.round((prompt.word_count / 130) * 60));

  return (
    <motion.div whileHover={{ y: -3 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }} className="h-full">
      <Link href={`/dashboard/learning-centre/speaking/session?promptId=${prompt.id}`} className="block h-full">
        <HpCard interactive className="group flex h-full flex-col justify-between p-5 space-y-3 lc-card-hover">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <HpIconTile
                icon={prompt.is_mine ? Sparkles : Mic}
                tone={prompt.is_mine ? "violet" : "indigo"}
                size="md"
                className="transition-transform duration-300 group-hover:scale-110"
              />
              <span className={cn("rounded-full border px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wide", DIFFICULTY_BADGE[prompt.difficulty])}>
                {prompt.difficulty}
              </span>
            </div>

            <div>
              <h3 className="text-sm font-extrabold text-primary group-hover:text-accent-primary transition-colors">{prompt.title}</h3>
              <p className="text-xs text-text-muted mt-1">
                {prompt.category} · {prompt.word_count} words · ~{estSeconds}s
              </p>
              {prompt.is_mine && prompt.interest && (
                <p className="text-2xs font-semibold text-accent-primary mt-1.5 line-clamp-1">Made for you · {prompt.interest}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-2xs text-text-muted">
            {passed ? (
              <span className="flex items-center gap-1 font-bold text-status-success">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Passed · {prompt.best_score}%
              </span>
            ) : prompt.best_score !== null ? (
              <span className="flex items-center gap-1 font-bold text-status-warning">
                <Trophy className="w-3.5 h-3.5" />
                Best {prompt.best_score}% · aim for {SPEAKING_PASS_THRESHOLD}%
              </span>
            ) : (
              <span>{prompt.attempt_count > 0 ? `${prompt.attempt_count} attempt${prompt.attempt_count === 1 ? "" : "s"}` : "Not attempted"}</span>
            )}
            <ArrowRight className="w-3.5 h-3.5 text-text-muted group-hover:text-accent-primary group-hover:translate-x-1 transition-all" />
          </div>
        </HpCard>
      </Link>
    </motion.div>
  );
}

function Pill({ active, onClick, children, title }: { active: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={cn(
        "px-3 py-1.5 rounded-full text-2xs font-bold transition-all border",
        active
          ? "bg-accent-primary text-white border-transparent shadow-subtle"
          : "bg-elevated border-border-subtle text-text-muted hover:text-primary hover:border-accent-primary/40"
      )}
    >
      {children}
    </button>
  );
}

export default function SpeakingPracticeListPage() {
  const { status } = useAuthGuard(["user"]);
  const router = useRouter();

  const [library, setLibrary] = useState<SpeakingPromptSummary[]>([]);
  const [mine, setMine] = useState<SpeakingPromptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<DifficultyFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [topic, setTopic] = useState("");
  const [purpose, setPurpose] = useState<SpeakingPurpose>("interview");
  const [level, setLevel] = useState<Difficulty>("intermediate");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ prompts: SpeakingPromptSummary[]; my_prompts: SpeakingPromptSummary[] }>("/learning-centre/speaking/prompts");
      setLibrary(res.prompts);
      setMine(res.my_prompts ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load speaking prompts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready") load();
  }, [status, load]);

  const categories = useMemo(() => Array.from(new Set(library.map((p) => p.category))).sort(), [library]);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = topic.trim();
    if (trimmed.length < 3 || generating) return;

    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await api.post<{ prompt: SpeakingPromptDetail }>("/learning-centre/speaking/prompts/generate", {
        topic: trimmed,
        difficulty: level,
        purpose,
      });
      router.push(`/dashboard/learning-centre/speaking/session?promptId=${res.prompt.id}`);
    } catch (err) {
      setGenerateError(err instanceof ApiError ? err.message : "Couldn't write your passage. Please try again.");
      setGenerating(false);
    }
  };

  if (status !== "ready") return <SessionLoader />;

  const queryNorm = searchQuery.trim().toLowerCase();
  const filtered = library.filter(
    (p) =>
      (filter === "all" || p.difficulty === filter) &&
      (categoryFilter === "all" || p.category === categoryFilter) &&
      (!queryNorm || p.title.toLowerCase().includes(queryNorm) || p.category.toLowerCase().includes(queryNorm))
  );
  const hasFilters = filter !== "all" || categoryFilter !== "all" || queryNorm !== "";
  const bestOverall = [...library, ...mine].reduce<number | null>((best, p) => {
    if (p.best_score === null) return best;
    return best === null ? p.best_score : Math.max(best, p.best_score);
  }, null);

  return (
    <DashboardShell
      role="user"
      title="Speaking Practice"
      subtitle="Read passages aloud, hear reference phrasing, and get scored by Gemini audio AI with word-by-word coaching and ideal interview rewrites."
      back={{ href: "/dashboard/learning-centre", label: "Learning Centre" }}
    >
      <div className="space-y-6">
        <LearningCentreNav />
        <FreeTrialBanner feature="speaking" />

        {loading ? (
          <LearningCentreSkeleton variant="cards" />
        ) : error ? (
          <LearningCentreError message={error} onRetry={load} />
        ) : (
        <HpStagger className="space-y-7">
          {/* Studio Hero */}
          <HpItem>
            <HpHero
              eyebrow={
                <>
                  <HpPill tone="indigo" dot pulse size="sm">
                    Gemini Audio Scoring
                  </HpPill>
                  {bestOverall !== null && (
                    <HpPill tone="emerald" icon={Trophy} size="sm">
                      Best {bestOverall}%
                    </HpPill>
                  )}
                </>
              }
              title="Speak clearly under interview pressure"
              description="Listen to a reference read-through, record in one tap, and get scored on clarity, fluency, pace, and exact word accuracy — plus an interviewer-ready Gemini rewrite."
              leading={<HpIconTile icon={Mic} tone="indigo" size="xl" />}
              actions={
                <Link
                  href="/dashboard/learning-centre/studio?template=spoken-english-mentor"
                  className={hpBtn("secondary", "md")}
                >
                  <MessagesSquare className="h-4 w-4 text-accent-primary" />
                  Spoken English AI Mentor
                </Link>
              }
            >
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-text-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="h-4 w-4 text-accent-primary" />
                  Reference voice shadowing
                </span>
                <span>·</span>
                <span>{library.length} curated passages</span>
                {mine.length > 0 && (
                  <>
                    <span>·</span>
                    <span>{mine.length} made for you</span>
                  </>
                )}
              </div>
            </HpHero>
          </HpItem>

          {/* Create your own */}
          <HpItem>
            <HpCard featured className="p-5 sm:p-6">
              <form onSubmit={generate} className="space-y-4" aria-label="Write a passage about your own topic">
                <div className="flex items-start gap-3">
                  <HpIconTile icon={Sparkles} tone="violet" size="md" />
                  <div>
                    <h2 className="text-sm font-extrabold text-primary">Practice what you&apos;ll actually say</h2>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Tell Gemini the situation — an interview question, your project, a call with a client — and it writes a tailored read-aloud passage at your level.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="speaking-topic" className="text-2xs font-bold uppercase tracking-wide text-text-muted">
                    Your topic
                  </label>
                  <div className="relative">
                    <input
                      id="speaking-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value.slice(0, MAX_TOPIC_LENGTH))}
                      maxLength={MAX_TOPIC_LENGTH}
                      placeholder="e.g. Explaining my final-year project to an interviewer"
                      className="w-full rounded-xl bg-elevated border border-border-subtle focus:border-accent-primary focus:bg-surface focus:outline-none px-3.5 py-2.5 pr-14 text-sm font-medium text-primary placeholder:text-text-muted transition-all"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-3xs font-mono text-text-muted tabular-nums">
                      {topic.length}/{MAX_TOPIC_LENGTH}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TOPIC_IDEAS.map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => setTopic(idea)}
                        className="px-2.5 py-1 rounded-full text-2xs font-semibold bg-elevated border border-border-subtle text-text-secondary hover:text-primary hover:border-accent-primary/40 transition-colors"
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wide text-text-muted">What is it for?</span>
                    <div className="flex flex-wrap gap-1.5">
                      {PURPOSES.map((p) => (
                        <Pill key={p.key} active={purpose === p.key} onClick={() => setPurpose(p.key)} title={p.hint}>
                          {p.label}
                        </Pill>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wide text-text-muted">Your level</span>
                    <div className="flex flex-wrap gap-1.5">
                      {LEVELS.map((l) => (
                        <Pill key={l.key} active={level === l.key} onClick={() => setLevel(l.key)}>
                          {l.label}
                        </Pill>
                      ))}
                    </div>
                  </div>
                </div>

                {generateError && (
                  <div role="alert" className="flex items-start gap-2 p-3 rounded-control bg-status-danger/10 border border-status-danger/25 text-xs text-status-danger">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{generateError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={generating || topic.trim().length < 3}
                    className={hpBtn("primary", "md")}
                  >
                    {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {generating ? "Writing your passage…" : "Write my passage"}
                  </button>
                  <span className="text-2xs text-text-muted">Takes a few seconds · counts toward your daily AI practice</span>
                </div>
              </form>
            </HpCard>
          </HpItem>

          {/* Made for you */}
          {mine.length > 0 && (
            <HpItem>
              <section className="space-y-3" aria-label="Passages made for you">
                <h2 className="text-sm font-extrabold text-primary flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-accent-primary" />
                  Made for you
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {mine.map((prompt) => (
                    <PromptCard key={prompt.id} prompt={prompt} />
                  ))}
                </div>
              </section>
            </HpItem>
          )}

          {/* Library */}
          <HpItem>
            <section className="space-y-4" aria-label="Practice library">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold text-primary">Practice library</h2>
                  <p className="text-2xs text-text-muted">
                    Showing {filtered.length} of {library.length} passages
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search passages or topics..."
                    aria-label="Search speaking passages"
                    className="w-full rounded-xl border border-border-subtle bg-elevated py-2 pl-8 pr-8 text-xs font-medium text-primary placeholder:text-text-muted focus:border-accent-primary focus:bg-surface focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-text-muted hover:text-primary"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {DIFFICULTY_FILTERS.map(({ key, label }) => (
                    <Pill key={key} active={filter === key} onClick={() => setFilter(key)}>
                      {label}
                    </Pill>
                  ))}
                </div>
                {categories.length > 1 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Pill active={categoryFilter === "all"} onClick={() => setCategoryFilter("all")}>
                      All topics
                    </Pill>
                    {categories.map((c) => (
                      <Pill key={c} active={categoryFilter === c} onClick={() => setCategoryFilter(c)}>
                        {c}
                      </Pill>
                    ))}
                  </div>
                )}
              </div>

              {filtered.length === 0 ? (
                <HpCard spotlight={false} className="p-12 text-center space-y-3">
                  <Mic className="w-8 h-8 text-text-muted mx-auto" />
                  <p className="text-xs font-semibold text-text-secondary">No passages match these filters yet.</p>
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilter("all");
                        setCategoryFilter("all");
                        setSearchQuery("");
                      }}
                      className={hpBtn("secondary", "sm")}
                    >
                      Reset filters
                    </button>
                  )}
                </HpCard>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filtered.map((prompt) => (
                    <PromptCard key={prompt.id} prompt={prompt} />
                  ))}
                </div>
              )}
            </section>
          </HpItem>
        </HpStagger>
      )}
      </div>
    </DashboardShell>
  );
}
