"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Check, ChevronLeft, ChevronRight, Library, ListChecks, Loader2, Plus, Search, Sparkles, Wand2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { QuestionSetPicker } from "@/components/dashboard/softSkills/QuestionSetPicker";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  type AdminSoftSkillQuestion,
  type QuestionSetCategoryFilter,
  type QuestionSetItem,
  type SoftSkillCategory,
  type SoftSkillDifficulty,
} from "@/types/softSkill";

export type SoftSkillBuildMode = "set" | "auto_fill" | "manual";

export interface SoftSkillBuilderState {
  durationMinutes: number;
  passPercentage: number;
  maxAttempts: string;
  mode: SoftSkillBuildMode;
  selectedSet: QuestionSetItem | null;
  composition: Record<SoftSkillCategory, number>;
  autoFillDifficulty?: "all" | SoftSkillDifficulty;
  selectedQuestionIds: number[];
}

interface ContestSoftSkillBuilderProps {
  /** e.g. "/tpo/contests/soft-skill-question-sets" or "/admin/contests/soft-skill-question-sets" */
  setsPath: string;
  /** e.g. "/tpo/contests/soft-skill-question-bank" or "/admin/contests/soft-skill-question-bank" */
  bankPath: string;
  value: SoftSkillBuilderState;
  onChange: (next: SoftSkillBuilderState) => void;
  presetTrack?: QuestionSetCategoryFilter;
  variant?: "default" | "premium";
}

const DIFFICULTY_BADGE: Record<string, string> = {
  easy: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  medium: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  hard: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
};

export function createInitialSoftSkillBuilderState(durationMinutes = 45, maxAttempts = ""): SoftSkillBuilderState {
  return {
    durationMinutes,
    passPercentage: 60,
    maxAttempts,
    mode: "set",
    selectedSet: null,
    composition: {
      aptitude: 15,
      reasoning: 10,
      english: 10,
      situational: 0,
    },
    autoFillDifficulty: "all",
    selectedQuestionIds: [],
  };
}

export function presetCompositionForTrack(track: QuestionSetCategoryFilter): Record<SoftSkillCategory, number> {
  if (track === "aptitude") return { aptitude: 25, reasoning: 0, english: 0, situational: 0 };
  if (track === "reasoning") return { aptitude: 0, reasoning: 25, english: 0, situational: 0 };
  if (track === "english") return { aptitude: 0, reasoning: 0, english: 25, situational: 0 };
  if (track === "situational") return { aptitude: 0, reasoning: 0, english: 0, situational: 25 };
  return { aptitude: 10, reasoning: 7, english: 5, situational: 3 };
}

export function countSoftSkillSelections(state: SoftSkillBuilderState): number {
  if (state.mode === "set") return state.selectedSet ? state.selectedSet.question_count : 0;
  if (state.mode === "auto_fill") {
    return CATEGORY_ORDER.reduce((sum, cat) => sum + Math.max(0, state.composition[cat] || 0), 0);
  }
  return state.selectedQuestionIds.length;
}

/**
 * Unified Soft Skills test builder embedded inside Mock Contests (TPO) and
 * Platform Contests (SuperAdmin/Ops) creation modals. Supports:
 *   1. Ready-Made Question Set (171+ papers across Soft Skills & 25-set topic tracks)
 *   2. Auto-Fill from Shared Bank (Aptitude / Reasoning / English / Situational + difficulty)
 *   3. Pick Specific MCQs across the full paginated question bank + inline Custom MCQ authoring
 */
export function ContestSoftSkillBuilder({
  setsPath,
  bankPath,
  value,
  onChange,
  presetTrack,
  variant = "default",
}: ContestSoftSkillBuilderProps) {
  const [bankCounts, setBankCounts] = useState<Partial<Record<SoftSkillCategory, number>>>({});
  const [difficultyCounts, setDifficultyCounts] = useState<Partial<Record<SoftSkillDifficulty, number>>>({});
  const [bankQuestions, setBankQuestions] = useState<AdminSoftSkillQuestion[]>([]);
  const [bankPage, setBankPage] = useState(1);
  const [bankLastPage, setBankLastPage] = useState(1);
  const [bankTotal, setBankTotal] = useState(0);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | SoftSkillCategory>(
    presetTrack && presetTrack !== "all" && presetTrack !== "combined" ? presetTrack : "all"
  );
  const [diffFilter, setDiffFilter] = useState<"all" | SoftSkillDifficulty>("all");

  // Sync manual category filter when top-level track preset changes
  useEffect(() => {
    if (!presetTrack) return;
    const nextCat: "all" | SoftSkillCategory =
      presetTrack !== "all" && presetTrack !== "combined" ? presetTrack : "all";
    setCatFilter(nextCat);
    setBankPage(1);
    if (nextCat !== "all") {
      setCustomCategory(nextCat);
    }
  }, [presetTrack]);

  // Inline custom MCQ creation
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customCategory, setCustomCategory] = useState<SoftSkillCategory>("aptitude");
  const [customDifficulty, setCustomDifficulty] = useState<SoftSkillDifficulty>("medium");
  const [customText, setCustomText] = useState("");
  const [customOptions, setCustomOptions] = useState(["", "", "", ""]);
  const [customCorrectIdx, setCustomCorrectIdx] = useState(0);
  const [savingCustom, setSavingCustom] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  const activeBankDifficulty =
    value.mode === "auto_fill" ? value.autoFillDifficulty ?? "all" : diffFilter;

  const loadBank = useCallback(async () => {
    setBankLoading(true);
    setBankError(null);
    const params = new URLSearchParams({ per_page: "30", page: String(bankPage) });
    if (search.trim()) params.set("search", search.trim());
    if (catFilter !== "all") params.set("category", catFilter);
    if (activeBankDifficulty !== "all") params.set("difficulty", activeBankDifficulty);
    try {
      const res = await api.get<{
        questions:
          | { data?: AdminSoftSkillQuestion[]; current_page?: number; last_page?: number; total?: number }
          | AdminSoftSkillQuestion[];
        counts: Partial<Record<SoftSkillCategory, number>>;
        difficulty_counts?: Partial<Record<SoftSkillDifficulty, number>>;
      }>(`${bankPath}?${params.toString()}`);
      setBankCounts(res.counts ?? {});
      setDifficultyCounts(res.difficulty_counts ?? {});
      if (Array.isArray(res.questions)) {
        setBankQuestions(res.questions);
        setBankPage(1);
        setBankLastPage(1);
        setBankTotal(res.questions.length);
      } else {
        const list = res.questions?.data ?? [];
        setBankQuestions(list);
        setBankLastPage(Math.max(1, Number(res.questions?.last_page ?? 1)));
        setBankTotal(Number(res.questions?.total ?? list.length));
      }
    } catch (err) {
      setBankError(err instanceof ApiError ? err.message : "Failed to load Soft Skills bank.");
    } finally {
      setBankLoading(false);
    }
  }, [bankPath, bankPage, search, catFilter, activeBankDifficulty]);

  useEffect(() => {
    void loadBank();
  }, [loadBank]);

  const toggleQuestion = (id: number) => {
    const exists = value.selectedQuestionIds.includes(id);
    onChange({
      ...value,
      selectedQuestionIds: exists
        ? value.selectedQuestionIds.filter((x) => x !== id)
        : [...value.selectedQuestionIds, id],
    });
  };

  const handleCreateCustomQuestion = async () => {
    if (!customText.trim() || customOptions.some((o) => !o.trim())) {
      setCustomError("Enter the question and all 4 options.");
      return;
    }
    setSavingCustom(true);
    setCustomError(null);
    try {
      const res = await api.post<{ question: AdminSoftSkillQuestion }>(bankPath, {
        category: customCategory,
        difficulty: customDifficulty,
        question_text: customText.trim(),
        options: customOptions.map((o) => o.trim()),
        correct_index: customCorrectIdx,
      });
      if (res.question) {
        onChange({
          ...value,
          mode: "manual",
          selectedQuestionIds: [...value.selectedQuestionIds, res.question.id],
        });
      }
      setCustomText("");
      setCustomOptions(["", "", "", ""]);
      setCustomCorrectIdx(0);
      setShowCustomForm(false);
      await loadBank();
    } catch (err) {
      setCustomError(err instanceof ApiError ? err.message : "Could not save custom MCQ.");
    } finally {
      setSavingCustom(false);
    }
  };

  const inputCls =
    variant === "premium"
      ? "w-full rounded-xl border border-border-subtle bg-[rgb(var(--bg-surface-rgb))] px-3 py-2 text-xs text-primary outline-none focus:border-indigo-500"
      : "w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary";

  const autoFillTotal = CATEGORY_ORDER.reduce((sum, cat) => sum + Math.max(0, value.composition[cat] || 0), 0);

  return (
    <div className="space-y-4">
      {/* Soft Skills Settings */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-elevated/40 p-3.5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-2xs font-bold text-text-secondary">Duration (minutes)</label>
          <input
            type="number"
            min={5}
            max={240}
            value={value.durationMinutes}
            onChange={(e) => onChange({ ...value, durationMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 45)) })}
            className={cn(inputCls, "tabular")}
          />
        </div>
        <div>
          <label className="mb-1 block text-2xs font-bold text-text-secondary">Pass Percentage (%)</label>
          <input
            type="number"
            min={1}
            max={100}
            value={value.passPercentage}
            onChange={(e) => onChange({ ...value, passPercentage: Math.max(1, Math.min(100, Number(e.target.value) || 60)) })}
            className={cn(inputCls, "tabular")}
          />
        </div>
        <div>
          <label className="mb-1 block text-2xs font-bold text-text-secondary">Max Attempts (blank = unlimited)</label>
          <input
            type="number"
            min={1}
            max={20}
            placeholder="Unlimited"
            value={value.maxAttempts}
            onChange={(e) => onChange({ ...value, maxAttempts: e.target.value })}
            className={cn(inputCls, "tabular")}
          />
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="space-y-3 border-t border-border-subtle pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-13 font-bold text-primary">Soft Skills Questions</p>
            <p className="text-2xs text-text-muted">
              Pick a Soft Skills Paper, Aptitude-only, or Logical-only question set, auto-fill categories, or select/author specific MCQs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border-subtle bg-elevated/60 p-1">
            {(
              [
                { id: "set", label: "Question Sets", icon: Library },
                { id: "auto_fill", label: "Auto-Fill Bank", icon: Wand2 },
                { id: "manual", label: `Pick MCQs (${value.selectedQuestionIds.length})`, icon: ListChecks },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChange({ ...value, mode: tab.id })}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-3xs font-bold transition-colors",
                    value.mode === tab.id
                      ? "bg-accent-primary text-white shadow-subtle"
                      : "text-text-secondary hover:text-primary"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {value.mode === "set" && (
          <QuestionSetPicker
            catalogueUrl={setsPath}
            defaultTrack={presetTrack}
            selected={value.selectedSet}
            onSelect={(set) =>
              onChange({
                ...value,
                selectedSet: set,
                durationMinutes: set?.duration_minutes ?? value.durationMinutes,
              })
            }
            listClassName="max-h-64 overflow-y-auto pr-1"
          />
        )}

        {value.mode === "auto_fill" && (
          <div className="space-y-3 rounded-2xl border border-border-subtle bg-elevated/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-2xs">
              <span className="font-semibold text-text-secondary">Questions to auto-pick from active bank</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "hard", "medium", "easy"] as const).map((diff) => {
                  const active = (value.autoFillDifficulty ?? "all") === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => onChange({ ...value, autoFillDifficulty: diff })}
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-3xs font-bold capitalize transition-colors",
                        active
                          ? "border-accent-primary bg-accent-primary text-white"
                          : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
                      )}
                    >
                      {diff === "all" ? "All Levels" : `${diff} Only`}
                    </button>
                  );
                })}
                <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-bold text-indigo-600 dark:text-indigo-300">
                  {autoFillTotal} total
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {CATEGORY_ORDER.map((cat) => {
                const inBank = bankCounts[cat] ?? 0;
                const val = value.composition[cat] ?? 0;
                const short = val > inBank;
                return (
                  <label key={cat} className="block rounded-xl border border-border-subtle bg-surface p-2.5">
                    <span className="block truncate text-3xs font-bold uppercase tracking-wide text-text-muted">
                      {CATEGORY_LABELS[cat]}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          composition: { ...value.composition, [cat]: Math.max(0, Number(e.target.value) || 0) },
                        })
                      }
                      className={cn(inputCls, "tabular mt-1.5 h-8 py-0 font-bold")}
                    />
                    <span className={cn("mt-1 block text-3xs", short ? "font-semibold text-amber-600 dark:text-amber-300" : "text-text-muted")}>
                      {inBank} in bank{short ? " (short)" : ""}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {value.mode === "manual" && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setBankPage(1);
                  }}
                  placeholder="Search Soft Skills MCQs..."
                  className={cn(inputCls, "pl-8")}
                />
              </div>
              <button
                type="button"
                onClick={() => setShowCustomForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-accent-primary/30 bg-accent-primary/10 px-3 py-2 text-3xs font-bold text-accent-primary hover:bg-accent-primary hover:text-white transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                {showCustomForm ? "Hide Custom MCQ" : "Create Custom MCQ"}
              </button>
            </div>

            {showCustomForm && (
              <div className="space-y-2.5 rounded-xl border border-accent-primary/30 bg-accent-primary/5 p-3">
                <div className="flex items-center gap-1.5 text-2xs font-bold text-primary">
                  <Sparkles className="h-3.5 w-3.5 text-accent-primary" />
                  New Soft Skills MCQ (saved to bank &amp; selected)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as SoftSkillCategory)}
                    className={inputCls}
                  >
                    {CATEGORY_ORDER.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={customDifficulty}
                    onChange={(e) => setCustomDifficulty(e.target.value as SoftSkillDifficulty)}
                    className={inputCls}
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="Enter question statement..."
                  className={inputCls}
                />
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {customOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name="custom-mcq-correct"
                        checked={customCorrectIdx === idx}
                        onChange={() => setCustomCorrectIdx(idx)}
                        title="Mark as correct option"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const next = [...customOptions];
                          next[idx] = e.target.value;
                          setCustomOptions(next);
                        }}
                        placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>
                {customError && <p className="text-3xs text-rose-500">{customError}</p>}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCustomForm(false)}
                    className="rounded-lg border border-border-subtle px-3 py-1 text-3xs font-bold text-text-secondary hover:text-primary"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingCustom}
                    onClick={() => void handleCreateCustomQuestion()}
                    className="inline-flex items-center gap-1 rounded-lg bg-accent-primary px-3 py-1 text-3xs font-bold text-white disabled:opacity-60"
                  >
                    {savingCustom && <Loader2 className="h-3 w-3 animate-spin" />}
                    Save &amp; Select MCQ
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {(["all", ...CATEGORY_ORDER] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setCatFilter(c);
                      setBankPage(1);
                    }}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-3xs font-bold transition-colors",
                      catFilter === c
                        ? "border-accent-primary bg-accent-primary text-white"
                        : "border-border-subtle bg-elevated/60 text-text-secondary hover:text-primary"
                    )}
                  >
                    {c === "all" ? "All Categories" : CATEGORY_LABELS[c]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                {(["all", "hard", "medium", "easy"] as const).map((d) => {
                  const cnt = d === "all" ? undefined : difficultyCounts[d];
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDiffFilter(d);
                        setBankPage(1);
                      }}
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-3xs font-bold capitalize transition-colors",
                        diffFilter === d
                          ? "border-indigo-500 bg-indigo-500 text-white"
                          : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
                      )}
                    >
                      {d === "all" ? "All Levels" : d}
                      {typeof cnt === "number" ? ` (${cnt})` : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {bankError && <p className="text-3xs text-rose-500">{bankError}</p>}

            <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-border-subtle bg-elevated/30 p-1.5">
              {bankLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-2xs text-text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading Soft Skills MCQs...
                </div>
              ) : bankQuestions.length === 0 ? (
                <p className="py-6 text-center text-2xs text-text-muted">No MCQs match your search.</p>
              ) : (
                bankQuestions.map((q) => {
                  const checked = value.selectedQuestionIds.includes(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => toggleQuestion(q.id)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors",
                        checked
                          ? "border-accent-primary/40 bg-accent-primary/10"
                          : "border-transparent hover:border-border-subtle hover:bg-surface"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                          checked ? "border-accent-primary bg-accent-primary text-white" : "border-border-subtle bg-surface"
                        )}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-3xs font-bold capitalize", DIFFICULTY_BADGE[q.difficulty] ?? "bg-elevated text-text-muted")}>
                        {q.difficulty}
                      </span>
                      <span className="shrink-0 rounded bg-indigo-500/10 px-1.5 py-0.5 text-3xs font-bold capitalize text-indigo-600 dark:text-indigo-300">
                        {q.category}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-primary">{q.question_text}</span>
                      {q.uploaded_by && (
                        <span
                          title={q.uploaded_by.label}
                          className="inline-flex max-w-[220px] shrink-0 items-center gap-1 rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-3xs font-bold text-teal-700 dark:text-teal-300"
                        >
                          <Building2 className="h-3 w-3 shrink-0" />
                          <span className="truncate">{q.uploaded_by.label}</span>
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
            {bankLastPage > 1 && (
              <div className="flex items-center justify-between text-3xs text-text-muted">
                <span>
                  Page <strong className="text-primary">{bankPage}</strong> of <strong className="text-primary">{bankLastPage}</strong> ({bankTotal} MCQs in bank)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={bankPage <= 1 || bankLoading}
                    onClick={() => setBankPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2 py-1 font-bold text-text-secondary hover:text-primary disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3 w-3" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={bankPage >= bankLastPage || bankLoading}
                    onClick={() => setBankPage((p) => Math.min(bankLastPage, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2 py-1 font-bold text-text-secondary hover:text-primary disabled:opacity-50"
                  >
                    Next <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
