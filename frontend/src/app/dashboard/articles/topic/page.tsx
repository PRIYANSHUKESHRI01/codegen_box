"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ArticleListRow } from "@/components/dashboard/articles/ArticleListRow";
import { TopicIcon } from "@/components/dashboard/articles/topicIcons";
import { LearningCentreError, LearningCentreSkeleton } from "@/components/learningCentre/LearningCentreUi";
import { HpCard } from "@/components/portal/kit";
import { TOPIC_COLORS } from "@/types/article";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ArticleListItem, ArticleTopicSummary } from "@/types/article";

/** One topic's reading path, syllabus-style — click any article to start, or resume where a checkmark leaves off. */
export default function ArticleTopicPage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <ArticleTopicPageContent />
    </Suspense>
  );
}

function ArticleTopicPageContent() {
  const { status } = useAuthGuard(["user"]);
  const searchParams = useSearchParams();
  const topicSlug = searchParams.get("topicSlug") ?? "";

  const [topic, setTopic] = useState<ArticleTopicSummary | null>(null);
  const [articles, setArticles] = useState<ArticleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ topic: ArticleTopicSummary; articles: ArticleListItem[] }>(`/articles/topics/${topicSlug}`);
      setTopic(res.topic);
      setArticles(res.articles);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load this topic.");
    } finally {
      setLoading(false);
    }
  }, [topicSlug]);

  useEffect(() => {
    if (status === "ready") load();
  }, [status, load]);

  if (status !== "ready") return <SessionLoader />;

  const readCount = articles.filter((a) => a.is_read).length;
  const pct = articles.length > 0 ? Math.round((readCount / articles.length) * 100) : 0;

  return (
    <DashboardShell role="user" title={topic?.name ?? "Articles"} subtitle={topic?.description ?? undefined} back={{ href: "/dashboard/articles", label: "All Topics" }}>
      {loading ? (
        <LearningCentreSkeleton variant="list" />
      ) : error || !topic ? (
        <LearningCentreError message={error ?? "Topic not found."} onRetry={load} />
      ) : (
        <div className="space-y-6">
          <HpCard className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={cn(
                    "w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center border",
                    TOPIC_COLORS[topic.color ?? "indigo"]
                  )}
                >
                  <TopicIcon name={topic.icon} className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-primary">{topic.name}</h2>
                  {topic.description && <p className="text-xs text-text-secondary mt-0.5 max-w-2xl">{topic.description}</p>}
                </div>
              </div>

              <div className="shrink-0 text-left sm:text-right">
                <p className="text-xs font-extrabold text-primary tabular-nums">
                  {readCount} of {articles.length} read
                </p>
                <p className="text-3xs font-semibold text-text-muted">{pct}% complete</p>
              </div>
            </div>

            <div className="h-2 rounded-full bg-elevated overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-[width] duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
          </HpCard>

          <div className="space-y-2.5">
            {articles.map((article, idx) => (
              <ArticleListRow key={article.slug} article={article} index={idx} />
            ))}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
