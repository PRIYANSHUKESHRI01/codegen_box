"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Layers,
  Lightbulb,
  RotateCcw,
  RotateCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { StudioFlashcard, StudioQuizItem, StudioStructuredPayload } from "@/types/learningCentre";

const LETTERS = ["A", "B", "C", "D"];

function FlashcardDeck({ cards }: { cards: StudioFlashcard[] }) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [known, setKnown] = useState<number[]>([]);

  useEffect(() => {
    setIdx(0);
    setFlipped(false);
    setShowHint(false);
    setKnown([]);
  }, [cards]);

  const card = cards[idx];

  const go = useCallback(
    (next: number) => {
      if (cards.length === 0) return;
      setFlipped(false);
      setShowHint(false);
      setIdx((next + cards.length) % cards.length);
    },
    [cards.length]
  );

  const toggleKnown = (cardIndex: number, markKnown: boolean) => {
    setKnown((prev) => {
      const exists = prev.includes(cardIndex);
      if (markKnown && !exists) return [...prev, cardIndex];
      if (!markKnown && exists) return prev.filter((i) => i !== cardIndex);
      return prev;
    });
    if (markKnown && cards.length > 1) {
      go(cardIndex + 1);
    }
  };

  if (!card) return null;

  const isKnown = known.includes(idx);
  const masteryPct = Math.round((known.length / cards.length) * 100);

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          go(idx - 1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          go(idx + 1);
        } else if (e.key === " " && e.target === e.currentTarget) {
          e.preventDefault();
          setFlipped((f) => !f);
        }
      }}
      className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/[0.08] via-surface to-indigo-500/[0.05] p-4 sm:p-5 space-y-3.5 shadow-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-2xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Layers className="h-3.5 w-3.5" />
            Flashcards · {idx + 1} / {cards.length}
          </span>
          <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
            {known.length}/{cards.length} mastered
          </span>
        </div>

        <div className="flex items-center gap-1">
          {known.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setKnown([]);
                go(0);
              }}
              title="Reset mastered progress"
              className="mr-1 inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2 py-1 text-3xs font-bold text-text-secondary hover:text-primary transition-colors"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => go(idx - 1)}
            disabled={cards.length <= 1}
            aria-label="Previous flashcard"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle bg-surface text-text-secondary hover:border-amber-500/40 hover:text-primary disabled:opacity-40 transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => go(idx + 1)}
            disabled={cards.length <= 1}
            aria-label="Next flashcard"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle bg-surface text-text-secondary hover:border-amber-500/40 hover:text-primary disabled:opacity-40 transition-colors"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mastery progress bar */}
      <div className="h-1.5 w-full rounded-full bg-elevated overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-[width] duration-300"
          style={{ width: `${masteryPct}%` }}
        />
      </div>

      <motion.button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        whileHover={{ scale: 1.005 }}
        whileTap={{ scale: 0.992 }}
        className={cn(
          "w-full min-h-[140px] rounded-xl border p-5 text-left transition-all cursor-pointer",
          flipped
            ? "border-emerald-500/35 bg-emerald-500/[0.07] shadow-card"
            : "border-border-subtle bg-surface hover:border-amber-500/40 shadow-subtle"
        )}
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wide",
                flipped ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
              )}
            >
              {flipped ? "Answer" : "Prompt"}
            </span>
            {isKnown && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                <Check className="h-3 w-3" />
                Got it
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-3xs font-semibold text-text-muted">
            <RotateCw className="h-3 w-3" />
            Click to flip
          </span>
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={`${idx}-${flipped ? "b" : "f"}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="text-sm sm:text-base font-semibold leading-relaxed text-primary"
          >
            {flipped ? card.back : card.front}
          </motion.p>
        </AnimatePresence>
      </motion.button>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {cards.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={`Jump to card ${i + 1}`}
              className={cn(
                "h-2 rounded-full transition-all",
                i === idx ? "w-5 bg-amber-500" : known.includes(i) ? "w-2 bg-emerald-500" : "w-2 bg-border-strong hover:bg-text-muted"
              )}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          {card.hint && !flipped && (
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-2xs font-semibold text-text-muted hover:text-amber-600 dark:hover:text-amber-300 transition-colors"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {showHint ? "Hide hint" : "Hint"}
            </button>
          )}
          {flipped && (
            <>
              <button
                type="button"
                onClick={() => toggleKnown(idx, false)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-2xs font-bold transition-colors",
                  !isKnown
                    ? "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
                )}
              >
                Review again
              </button>
              <button
                type="button"
                onClick={() => toggleKnown(idx, true)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-2xs font-bold transition-colors",
                  isKnown
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "border-border-subtle bg-surface text-primary hover:border-emerald-500/45 hover:text-emerald-600"
                )}
              >
                <Check className="h-3 w-3" />
                Got it
              </button>
            </>
          )}
        </div>
      </div>

      {showHint && card.hint && !flipped && (
        <p className="rounded-lg border border-amber-500/20 bg-surface px-3 py-2 text-2xs font-medium text-text-secondary italic">
          Hint: {card.hint}
        </p>
      )}
      <p className="hidden sm:block text-3xs font-medium text-text-muted text-right">
        Space to flip · ← → to navigate
      </p>
    </div>
  );
}

export function InlineQuizBlock({ items }: { items: StudioQuizItem[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  useEffect(() => {
    setAnswers({});
  }, [items]);

  const answeredCount = Object.keys(answers).length;
  const correctCount = items.reduce((sum, q, qi) => (answers[qi] === q.correct_index ? sum + 1 : sum), 0);

  return (
    <div className="rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-500/[0.07] via-surface to-cyan-500/[0.04] p-4 sm:p-5 space-y-4 shadow-subtle">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-2xs font-extrabold uppercase tracking-wider text-accent-primary">
          <HelpCircle className="h-3.5 w-3.5" />
          Knowledge Check · {answeredCount}/{items.length} answered
        </span>

        <div className="flex items-center gap-2">
          {answeredCount === items.length && items.length > 0 && (
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-3xs font-extrabold",
                correctCount === items.length
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-indigo-500/15 text-accent-primary"
              )}
            >
              Score: {correctCount} / {items.length}
            </span>
          )}
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => setAnswers({})}
              className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-3xs font-bold text-text-secondary hover:text-primary transition-colors"
            >
              <RotateCcw className="h-3 w-3" />
              Retake
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {items.map((q, qi) => {
          const picked = answers[qi];
          const answered = picked !== undefined;
          const isCorrect = picked === q.correct_index;

          return (
            <div key={qi} className="rounded-xl border border-border-subtle bg-surface p-3.5 sm:p-4 space-y-2.5">
              <p className="text-xs sm:text-sm font-bold text-primary leading-snug">
                <span className="text-accent-primary mr-1.5">{qi + 1}.</span>
                {q.question}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, oi) => {
                  const chosen = picked === oi;
                  const right = oi === q.correct_index;

                  let style = "border-border-subtle bg-elevated text-primary hover:border-accent-primary/45 hover:bg-surface-hover";
                  if (answered) {
                    if (right) {
                      style = "border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
                    } else if (chosen && !right) {
                      style = "border-rose-500/50 bg-rose-500/12 text-rose-700 dark:text-rose-300";
                    } else {
                      style = "border-border-subtle bg-elevated/50 text-text-muted opacity-70";
                    }
                  }

                  return (
                    <button
                      key={oi}
                      type="button"
                      disabled={answered}
                      onClick={() => setAnswers((prev) => ({ ...prev, [qi]: oi }))}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-all",
                        style
                      )}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-3xs font-bold text-text-secondary border border-border-subtle">
                        {answered && right ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        ) : answered && chosen ? (
                          <XCircle className="h-3.5 w-3.5 text-rose-500" />
                        ) : (
                          LETTERS[oi]
                        )}
                      </span>
                      <span className="leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {answered && (
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "rounded-lg px-3 py-2 text-2xs font-medium",
                    isCorrect ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-800 dark:text-amber-300"
                  )}
                >
                  {q.explanation}
                </motion.p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StructuredArtifacts({
  payload,
}: {
  payload: StudioStructuredPayload | null;
  onFollowUp?: (prompt: string) => void;
  disabled?: boolean;
}) {
  if (!payload) return null;

  const takeaways = payload.key_takeaways ?? [];
  const flashcards = payload.flashcards ?? [];
  const quiz = payload.quiz ?? [];

  if (takeaways.length === 0 && flashcards.length === 0 && quiz.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4 pt-1">
      {takeaways.length > 0 && (
        <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/[0.05] p-3.5 sm:p-4 space-y-2">
          <p className="flex items-center gap-1.5 text-3xs font-bold uppercase tracking-wider text-accent-primary">
            <Sparkles className="h-3 w-3" />
            Key Takeaways
          </p>
          <ul className="space-y-1.5">
            {takeaways.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-primary leading-relaxed">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {flashcards.length > 0 && <FlashcardDeck cards={flashcards} />}
      {quiz.length > 0 && <InlineQuizBlock items={quiz} />}
    </div>
  );
}
