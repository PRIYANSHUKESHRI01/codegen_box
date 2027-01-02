"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { DifficultyBadge } from "@/components/listening/listeningUi";
import { HpCard, HpIconTile } from "@/components/portal/kit";
import { cn } from "@/lib/utils";
import { sessionHref } from "@/lib/vocabulary/format";
import { SegmentedProgress, deckIcon } from "./vocabularyUi";
import type { VocabularyDeckProgress } from "@/types/learningCentre";

/** One deck of words: what it's for, how far through it the student is, and a way in. */
export function DeckCard({ deck }: { deck: VocabularyDeckProgress }) {
  const Icon = deckIcon(deck.slug);
  const learned = deck.total - deck.new;
  const finished = deck.total > 0 && deck.new === 0;
  const action = learned === 0 ? "Start deck" : finished && deck.due === 0 ? "Practice" : "Continue";

  return (
    <motion.div whileHover={{ y: -3 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }} className="h-full">
      <Link
        href={sessionHref({ kind: "deck", deck: deck.slug })}
        className="block h-full focus-visible:outline-none"
        aria-label={`${deck.title}: ${learned} of ${deck.total} words learned. ${action}.`}
      >
        <HpCard interactive className="group flex h-full flex-col gap-4 p-5 lc-card-hover">
          <div className="flex items-start justify-between gap-3">
            <HpIconTile
              icon={Icon}
              tone="amber"
              size="md"
              className="transition-transform duration-300 group-hover:scale-110"
            />
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {deck.due > 0 && (
                <span className="rounded-full bg-accent-primary px-2 py-0.5 text-3xs font-bold uppercase tracking-wide text-white shadow-subtle">
                  {deck.due} due
                </span>
              )}
              <DifficultyBadge difficulty={deck.level} />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold text-primary transition-colors group-hover:text-accent-primary">{deck.title}</h3>
            <p className="mt-1 text-xs font-medium leading-relaxed text-text-secondary">{deck.tagline}</p>
          </div>

          <div className="space-y-2 border-t border-border-subtle pt-3">
            <SegmentedProgress mastered={deck.mastered} familiar={deck.familiar} learning={deck.learning} total={deck.total} />
            <div className="flex items-center justify-between text-2xs font-bold text-text-secondary">
              <span className="tabular-nums">
                {learned} of {deck.total} learned
              </span>
              <span className={cn("inline-flex items-center gap-1 text-accent-primary")}>
                {action}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </div>
          </div>
        </HpCard>
      </Link>
    </motion.div>
  );
}
