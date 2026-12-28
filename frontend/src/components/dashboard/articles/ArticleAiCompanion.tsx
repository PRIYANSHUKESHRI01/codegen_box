"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { BrainCircuit, HelpCircle, Lightbulb, Loader2, Sparkles, Tag } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { MarkdownRenderer } from "@/components/dashboard/articles/MarkdownRenderer";
import { InlineQuizBlock } from "@/components/learningStudio/StructuredArtifacts";
import { HpCard, HpIconTile, HpPill, hpBtn } from "@/components/portal/kit";
import type { ArticleCompanionResult } from "@/types/learningCentre";

/**
 * Structured Reading Companion embedded inside the Reading Hub article viewer:
 *  - 3-Bullet Executive Summary
 *  - ELI5 Analogy
 *  - 3-Question Knowledge Check (interactive MCQs)
 *  - 1-click "Flashcards & Quiz in Study Lab"
 */
export function ArticleAiCompanion({ articleId, slug, title }: { articleId: number; slug: string; title: string }) {
  const [result, setResult] = useState<ArticleCompanionResult | null>(null);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAction = async (action: "summary" | "eli5" | "quiz") => {
    if (loadingAction) return;
    setLoadingAction(action);
    setError(null);
    try {
      const res = await api.post<ArticleCompanionResult>(`/articles/${slug}/ai-companion`, {
        action,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not generate study aid for this article.");
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <HpCard featured className="p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <HpIconTile icon={Sparkles} tone="indigo" size="md" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold text-primary">Gemini Reading Companion</h2>
              <HpPill tone="indigo" size="sm">
                AI Powered
              </HpPill>
            </div>
            <p className="text-2xs text-text-secondary">Summarize, simplify, or quiz yourself on &ldquo;{title}&rdquo;.</p>
          </div>
        </div>

        <Link
          href={`/dashboard/learning-centre/studio?template=flashcard-quiz-forge&contextType=article&contextId=${articleId}`}
          className={hpBtn("soft", "sm", "shrink-0")}
        >
          <BrainCircuit className="h-3.5 w-3.5" />
          Build Flashcards
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => runAction("summary")}
          disabled={!!loadingAction}
          className={hpBtn("secondary", "sm")}
        >
          {loadingAction === "summary" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-accent-primary" />}
          3-Bullet Summary
        </button>
        <button
          type="button"
          onClick={() => runAction("eli5")}
          disabled={!!loadingAction}
          className={hpBtn("secondary", "sm")}
        >
          {loadingAction === "eli5" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lightbulb className="h-3.5 w-3.5 text-amber-500" />}
          Explain with Analogy
        </button>
        <button
          type="button"
          onClick={() => runAction("quiz")}
          disabled={!!loadingAction}
          className={hpBtn("secondary", "sm")}
        >
          {loadingAction === "quiz" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <HelpCircle className="h-3.5 w-3.5 text-emerald-500" />}
          Quiz Me (3 MCQs)
        </button>
      </div>

      {error && <p className="text-2xs font-semibold text-status-danger">{error}</p>}

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3 border-t border-border-subtle pt-4"
        >
          {result.answer_markdown && (
            <div className="prose-sm max-w-none text-primary">
              <MarkdownRenderer content={result.answer_markdown} />
            </div>
          )}

          {result.bullets.length > 0 && (
            <ul className="space-y-1.5 rounded-xl border border-border-subtle bg-elevated/70 p-3.5">
              {result.bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2 text-xs font-medium text-primary">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent-primary shrink-0" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          )}

          {result.key_terms.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 text-text-muted" />
              {result.key_terms.map((t, i) => (
                <span key={i} className="rounded-full border border-border-subtle bg-elevated px-2.5 py-0.5 text-3xs font-bold text-text-secondary">
                  {t}
                </span>
              ))}
            </div>
          )}

          {result.quiz.length > 0 && <InlineQuizBlock items={result.quiz} />}
        </motion.div>
      )}
    </HpCard>
  );
}
