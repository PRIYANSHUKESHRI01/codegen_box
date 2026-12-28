"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BookOpenCheck } from "lucide-react";
import { HpCard } from "@/components/portal/kit";
import { cn } from "@/lib/utils";
import { TOPIC_GRADIENTS, TOPIC_COLORS, type ArticleTopicSummary, type TopicColor } from "@/types/article";
import { TopicIcon } from "./topicIcons";

export function ArticleTopicCard({ topic }: { topic: ArticleTopicSummary }) {
  const color: TopicColor = topic.color ?? "indigo";
  const total = topic.published_articles_count ?? 0;
  const read = topic.read_count ?? 0;
  const progressPct = total > 0 ? Math.round((read / total) * 100) : 0;

  return (
    <motion.div whileHover={{ y: -3 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }} className="h-full">
      <Link href={`/dashboard/articles/topic?topicSlug=${topic.slug}`} className="block h-full">
        <HpCard interactive className="group flex h-full flex-col justify-between p-5 space-y-4 lc-card-hover">
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center border bg-gradient-to-br transition-transform duration-300 group-hover:scale-110", TOPIC_GRADIENTS[color], TOPIC_COLORS[color])}>
                <TopicIcon name={topic.icon} className="w-5 h-5" />
              </div>
              {total > 0 && read >= total && (
                <span className="flex items-center gap-1 rounded-full bg-status-success/10 px-2 py-0.5 text-3xs font-bold text-status-success">
                  <BookOpenCheck className="w-3.5 h-3.5" />
                  Complete
                </span>
              )}
            </div>

            <div>
              <h3 className="text-sm font-extrabold text-primary group-hover:text-accent-primary transition-colors">{topic.name}</h3>
              {topic.description && <p className="text-xs text-text-secondary mt-1 leading-relaxed line-clamp-2">{topic.description}</p>}
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between text-2xs font-semibold text-text-muted">
              <span>
                {total} article{total === 1 ? "" : "s"}
                {topic.total_reading_minutes ? <> · {topic.total_reading_minutes} min</> : null}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-text-muted group-hover:text-accent-primary group-hover:translate-x-1 transition-all" />
            </div>

            {total > 0 && (
              <div className="h-1.5 rounded-full bg-elevated overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-[width] duration-700", read > 0 ? "bg-gradient-to-r from-emerald-500 to-teal-500" : "bg-transparent")}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>
        </HpCard>
      </Link>
    </motion.div>
  );
}
