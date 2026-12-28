"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BrainCircuit, Newspaper, Search, Sparkles, X } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ArticleTopicCard } from "@/components/dashboard/articles/ArticleTopicCard";
import { LearningCentreNav } from "@/components/learningCentre/LearningCentreNav";
import { LearningCentreError, LearningCentreSkeleton } from "@/components/learningCentre/LearningCentreUi";
import { HpCard, HpHero, HpIconTile, HpPill, hpBtn } from "@/components/portal/kit";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api, ApiError } from "@/lib/api";
import type { ArticleTopicSummary } from "@/types/article";

export default function ArticlesTopicsPage() {
  const { status } = useAuthGuard(["user"]);
  const [topics, setTopics] = useState<ArticleTopicSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ topics: ArticleTopicSummary[] }>("/articles/topics");
      setTopics(res.topics);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load articles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready") load();
  }, [status, load]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (t) => t.name.toLowerCase().includes(q) || (t.description ?? "").toLowerCase().includes(q)
    );
  }, [topics, searchQuery]);

  const totalArticles = useMemo(() => topics.reduce((sum, t) => sum + (t.published_articles_count ?? 0), 0), [topics]);
  const readArticles = useMemo(() => topics.reduce((sum, t) => sum + (t.read_count ?? 0), 0), [topics]);

  if (status !== "ready") return <SessionLoader />;

  return (
    <DashboardShell
      role="user"
      title="Reading Hub"
      subtitle="Curated technical & career guides — now paired with a Gemini AI Companion for instant summaries, ELI5 analogies & mini-quizzes."
      back={{ href: "/dashboard/learning-centre", label: "Learning Centre" }}
    >
      <div className="space-y-6">
        <LearningCentreNav />

        {loading ? (
          <LearningCentreSkeleton variant="cards" />
        ) : error ? (
          <LearningCentreError message={error} onRetry={load} />
        ) : (
          <>
            <HpHero
              eyebrow={
                <>
                  <HpPill tone="emerald" dot pulse size="sm">
                    Gemini Reading Companion
                  </HpPill>
                  {totalArticles > 0 && (
                    <HpPill tone="slate" size="sm">
                      {readArticles} of {totalArticles} read
                    </HpPill>
                  )}
                </>
              }
              title="Read faster, remember more"
              description="Open any article to generate a 3-bullet summary, an everyday analogy, or an instant 3-question comprehension check."
              leading={<HpIconTile icon={Newspaper} tone="emerald" size="xl" />}
              actions={
                <Link href="/dashboard/learning-centre/studio?template=flashcard-quiz-forge" className={hpBtn("primary", "md")}>
                  <BrainCircuit className="h-4 w-4" />
                  Forge Flashcards in Study Lab
                </Link>
              }
            />

            {topics.length === 0 ? (
              <HpCard spotlight={false} className="p-16 text-center space-y-2">
                <Sparkles className="w-8 h-8 text-text-muted mx-auto" />
                <p className="text-xs font-medium text-text-muted">No articles published yet — check back soon.</p>
              </HpCard>
            ) : (
              <section className="space-y-4" aria-label="Reading topics">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-primary">Reading paths</h2>
                    <p className="text-2xs text-text-muted">
                      Showing {filteredTopics.length} of {topics.length} topic{topics.length === 1 ? "" : "s"}
                    </p>
                  </div>

                  {topics.length > 3 && (
                    <div className="relative w-full sm:w-72">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search reading topics..."
                        aria-label="Search reading topics"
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
                  )}
                </div>

                {filteredTopics.length === 0 ? (
                  <HpCard spotlight={false} className="p-12 text-center space-y-3">
                    <Newspaper className="w-8 h-8 text-text-muted mx-auto" />
                    <p className="text-xs font-semibold text-text-secondary">No topics match &ldquo;{searchQuery}&rdquo;.</p>
                    <button type="button" onClick={() => setSearchQuery("")} className={hpBtn("secondary", "sm")}>
                      Clear search
                    </button>
                  </HpCard>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredTopics.map((topic) => (
                      <ArticleTopicCard key={topic.id} topic={topic} />
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
