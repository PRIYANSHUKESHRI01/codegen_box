"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MathMarkdown } from "./MathMarkdown";
import { NumericKeypad } from "./NumericKeypad";
import type { CoreOption, CoreType } from "@/types/core";

interface QuestionLike {
  type: CoreType;
  stem: string;
  image_url: string | null;
  options: CoreOption[];
  numeric_unit: string | null;
}

interface Props {
  question: QuestionLike;
  selected: string[];
  numeric: string;
  onSelect: (ids: string[]) => void;
  onNumeric: (value: string) => void;
  disabled?: boolean;
  /** Practice feedback: once set, options are coloured against the key and nothing can change. */
  reveal?: { correct: string[] | null; numeric?: { min: number | null; max: number | null } };
  /** Show the on-screen number pad under a numerical answer (timed tests do; practice uses the keyboard). */
  keypad?: boolean;
}

const LETTERS = "ABCDEF";

/**
 * One question as a student answers it — shared by practice and the timed test so the two never drift:
 * the stem and figure, then either options (a single choice or several) or a number box.
 *
 * Nothing here knows the answer unless `reveal` is passed (practice, after Check).
 */
export function QuestionView({ question, selected, numeric, onSelect, onNumeric, disabled = false, reveal, keypad = false }: Props) {
  const multi = question.type === "mcq_multi";

  const toggle = (id: string) => {
    if (disabled) return;
    if (multi) onSelect(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
    else onSelect(selected.includes(id) ? [] : [id]);
  };

  return (
    <div className="space-y-6">
      <MathMarkdown className="text-[15.5px] font-medium leading-[1.68] text-primary sm:text-base">{question.stem}</MathMarkdown>

      {question.image_url && (
        <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white p-3 shadow-subtle">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={question.image_url} alt="Figure for this question" className="mx-auto max-h-72 max-w-full rounded-lg object-contain" />
        </div>
      )}

      {question.type === "numeric" ? (
        <div className="space-y-3 rounded-2xl border border-border-subtle bg-elevated/40 p-4">
          <label className="block text-2xs font-bold uppercase tracking-wide text-text-secondary" htmlFor="core-numeric">
            Your answer {question.numeric_unit ? <span className="font-semibold normal-case text-text-muted">({question.numeric_unit})</span> : null}
          </label>
          <input
            id="core-numeric"
            inputMode="decimal"
            autoComplete="off"
            value={numeric}
            disabled={disabled}
            onChange={(e) => onNumeric(e.target.value.replace(/[^0-9eE+.\-]/g, ""))}
            placeholder="Type a number"
            className={cn(
              "tabular w-full max-w-xs rounded-xl border bg-surface px-4 py-3 font-mono text-base font-semibold text-primary shadow-subtle outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20",
              reveal
                ? reveal.numeric && numeric !== "" && Number(numeric) >= (reveal.numeric.min ?? -Infinity) - 1e-9 && Number(numeric) <= (reveal.numeric.max ?? Infinity) + 1e-9
                  ? "border-emerald-500 bg-emerald-500/[0.06]"
                  : "border-rose-500 bg-rose-500/[0.06]"
                : "border-border-subtle"
            )}
          />
          {keypad && !disabled && <NumericKeypad value={numeric} onChange={onNumeric} />}
          {reveal?.numeric && (
            <p className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <Check className="h-3.5 w-3.5" aria-hidden />
              Accepted answer: {reveal.numeric.min}
              {reveal.numeric.max !== null && reveal.numeric.max !== reveal.numeric.min ? ` to ${reveal.numeric.max}` : ""} {question.numeric_unit ?? ""}
            </p>
          )}
        </div>
      ) : (
        <div role={multi ? "group" : "radiogroup"} aria-label="Answer options" className="space-y-3">
          {multi && (
            <p className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/20 bg-indigo-500/[0.07] px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Select all that apply
            </p>
          )}
          {question.options.map((option, i) => {
            const chosen = selected.includes(option.id);
            const isKey = reveal?.correct?.includes(option.id) ?? false;
            const state = reveal ? (isKey ? "right" : chosen ? "wrong" : "idle") : chosen ? "chosen" : "idle";

            return (
              <button
                key={option.id}
                type="button"
                role={multi ? "checkbox" : "radio"}
                aria-checked={chosen}
                disabled={disabled}
                onClick={() => toggle(option.id)}
                className={cn(
                  "group relative flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-default",
                  state === "chosen" && "border-indigo-500 bg-gradient-to-r from-indigo-500/[0.11] via-violet-500/[0.06] to-transparent ring-1 ring-inset ring-indigo-500/30 shadow-card",
                  state === "right" && "border-emerald-500/75 bg-gradient-to-r from-emerald-500/[0.12] to-transparent ring-1 ring-inset ring-emerald-500/25 shadow-subtle",
                  state === "wrong" && "border-rose-500/75 bg-gradient-to-r from-rose-500/[0.11] to-transparent ring-1 ring-inset ring-rose-500/25 shadow-subtle",
                  state === "idle" &&
                    (disabled
                      ? "border-border-subtle bg-surface/60 opacity-75"
                      : "border-border-subtle bg-surface/95 shadow-subtle hover:-translate-y-0.5 hover:border-indigo-500/45 hover:bg-indigo-500/[0.03] hover:shadow-card")
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center text-xs font-extrabold transition-all duration-200",
                    multi ? "rounded-lg" : "rounded-full",
                    state === "chosen"
                      ? "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/30"
                      : state === "right"
                        ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/25"
                        : state === "wrong"
                          ? "bg-rose-500 text-white shadow-sm shadow-rose-500/25"
                          : "border border-border-subtle bg-elevated text-text-secondary group-hover:border-indigo-500/40 group-hover:bg-indigo-500/10 group-hover:text-indigo-600 dark:group-hover:text-indigo-300"
                  )}
                >
                  {state === "right" ? <Check className="h-4 w-4" aria-hidden /> : state === "wrong" ? <X className="h-4 w-4" aria-hidden /> : LETTERS[i]}
                </span>
                <span className="min-w-0 flex-1 text-[14.5px] leading-snug text-primary">
                  <MathMarkdown inline>{option.text}</MathMarkdown>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
