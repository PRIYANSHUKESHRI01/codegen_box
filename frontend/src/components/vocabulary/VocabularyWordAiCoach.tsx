"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Lightbulb, Loader2, Send, Sparkles, Wand2, XCircle } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { hpBtn } from "@/components/portal/kit";
import type { VocabDeepDiveResult, VocabSentenceCoachResult } from "@/types/learningCentre";

/**
 * Gemini AI Companion for any Vocabulary word:
 *  1) Deep-Dive: generates vivid mnemonic, register/nuance note, & interview examples
 *  2) Sentence Builder Coach: student writes a sentence using the word -> Gemini scores & polishes it
 */
export function VocabularyWordAiCoach({ wordId, word }: { wordId: number; word: string }) {
  const [deepDive, setDeepDive] = useState<VocabDeepDiveResult | null>(null);
  const [loadingDive, setLoadingDive] = useState(false);
  const [diveError, setDiveError] = useState<string | null>(null);

  const [sentence, setSentence] = useState("");
  const [coaching, setCoaching] = useState(false);
  const [coachResult, setCoachResult] = useState<VocabSentenceCoachResult | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);

  const runDeepDive = async () => {
    if (loadingDive) return;
    setLoadingDive(true);
    setDiveError(null);
    try {
      const res = await api.post<VocabDeepDiveResult>(`/learning-centre/vocabulary/words/${wordId}/deep-dive`, {});
      setDeepDive(res);
    } catch (err) {
      setDiveError(err instanceof ApiError ? err.message : "Could not load Gemini deep-dive.");
    } finally {
      setLoadingDive(false);
    }
  };

  const runSentenceCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = sentence.trim();
    if (s.length < 6 || coaching) return;
    setCoaching(true);
    setCoachError(null);
    try {
      const res = await api.post<VocabSentenceCoachResult>(`/learning-centre/vocabulary/words/${wordId}/coach-sentence`, {
        sentence: s,
      });
      setCoachResult(res);
    } catch (err) {
      setCoachError(err instanceof ApiError ? err.message : "Could not evaluate your sentence.");
    } finally {
      setCoaching(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.04] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-3xs font-extrabold uppercase tracking-wider text-accent-primary">
          <Sparkles className="h-3.5 w-3.5" />
          Gemini Word Lab · &ldquo;{word}&rdquo;
        </span>
        {!deepDive && (
          <button type="button" onClick={runDeepDive} disabled={loadingDive} className={hpBtn("soft", "sm")}>
            {loadingDive ? <Loader2 className="h-3 w-3 animate-spin" /> : <Lightbulb className="h-3 w-3" />}
            {loadingDive ? "Thinking…" : "Memory Hook & Nuance"}
          </button>
        )}
      </div>

      {diveError && <p className="text-2xs font-semibold text-status-danger">{diveError}</p>}

      {deepDive && (
        <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-2.5 text-xs">
          {deepDive.ai_mnemonic && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-2.5">
              <p className="text-3xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">Memory Hook</p>
              <p className="mt-0.5 font-medium text-primary">{deepDive.ai_mnemonic}</p>
            </div>
          )}
          {deepDive.ai_nuance_note && (
            <div className="rounded-xl border border-border-subtle bg-surface p-2.5">
              <p className="text-3xs font-bold uppercase tracking-wide text-text-muted">Usage Nuance</p>
              <p className="mt-0.5 text-text-secondary">{deepDive.ai_nuance_note}</p>
            </div>
          )}
          {deepDive.interview_examples.length > 0 && (
            <div className="space-y-1">
              <p className="text-3xs font-bold uppercase tracking-wide text-text-muted">Interview Examples</p>
              {deepDive.interview_examples.map((ex, i) => (
                <p key={i} className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-primary border border-border-subtle">
                  &ldquo;{ex}&rdquo;
                </p>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Interactive sentence builder */}
      <form onSubmit={runSentenceCoach} className="space-y-2 border-t border-border-subtle pt-2.5">
        <label className="block text-3xs font-bold uppercase tracking-wider text-text-muted">
          Write your own sentence using &ldquo;{word}&rdquo; (Gemini grades it)
        </label>
        <div className="flex gap-2">
          <input
            value={sentence}
            onChange={(e) => setSentence(e.target.value.slice(0, 320))}
            placeholder={`e.g. Write a sentence with "${word}"...`}
            className="min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={coaching || sentence.trim().length < 6}
            className={hpBtn("primary", "sm", "shrink-0")}
          >
            {coaching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Check
          </button>
        </div>
        {coachError && <p className="text-2xs font-semibold text-status-danger">{coachError}</p>}
        {coachResult && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "rounded-xl border p-3 text-xs space-y-1.5",
              coachResult.used_correctly
                ? "border-emerald-500/30 bg-emerald-500/10"
                : "border-amber-500/30 bg-amber-500/10"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-primary">
                {coachResult.used_correctly ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-500" />
                )}
                Score: {coachResult.score}%
              </span>
              <span className="text-3xs font-bold text-text-secondary">
                {coachResult.grammar_ok ? "Grammar clean" : "Grammar tweak suggested"}
              </span>
            </div>
            <p className="text-text-primary font-medium">{coachResult.feedback}</p>
            {coachResult.polished_sentence && (
              <p className="flex items-start gap-1.5 text-2xs text-text-secondary pt-0.5">
                <Wand2 className="h-3.5 w-3.5 shrink-0 text-accent-primary mt-0.5" />
                <span>
                  Polished: <strong className="text-primary">{coachResult.polished_sentence}</strong>
                </span>
              </p>
            )}
          </motion.div>
        )}
      </form>
    </div>
  );
}
