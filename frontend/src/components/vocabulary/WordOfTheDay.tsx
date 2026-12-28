"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, Sparkles } from "lucide-react";
import { HpCard } from "@/components/portal/kit";
import { ExampleSentence, HearButton, StatusChip } from "./vocabularyUi";
import { VocabularyWordAiCoach } from "./VocabularyWordAiCoach";
import type { VocabularyOverview } from "@/types/learningCentre";

/** A different word every day, the same for every student — now with optional Gemini Word Lab coaching. */
export function WordOfTheDay({ word }: { word: NonNullable<VocabularyOverview["word_of_the_day"]> }) {
  const [labOpen, setLabOpen] = useState(false);

  return (
    <HpCard className="flex h-full flex-col gap-3 p-5" aria-label="Word of the day">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wide text-accent-primary">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          Word of the day
        </p>
        <StatusChip status={word.status} />
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-2xl font-extrabold leading-tight tracking-tight text-primary">{word.word}</h3>
          <p className="mt-0.5 text-xs font-bold italic text-text-secondary">{word.part_of_speech}</p>
        </div>
        <HearButton text={word.word} />
      </div>

      <p className="text-sm font-semibold leading-snug text-primary">{word.meaning}</p>
      <ExampleSentence example={word.example} word={word.word} className="border-l-4 border-accent-primary/40 pl-3 text-xs leading-relaxed text-text-secondary" />

      {labOpen && <VocabularyWordAiCoach wordId={word.id} word={word.word} />}

      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <Link
          href={`/dashboard/learning-centre/vocabulary/words?q=${encodeURIComponent(word.word)}`}
          className="text-2xs font-bold text-accent-primary hover:underline"
        >
          See in word bank
        </Link>
        <button
          type="button"
          onClick={() => setLabOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 text-3xs font-bold text-accent-primary hover:bg-indigo-500/20 transition-colors"
        >
          <Sparkles className="h-3 w-3" />
          {labOpen ? "Hide AI Lab" : "Practice with Gemini"}
        </button>
      </div>
    </HpCard>
  );
}
