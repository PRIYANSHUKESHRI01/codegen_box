"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { AnimatePresence } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  PenLine,
  Plus,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { HpButton, HpIconTile, HpPill, hpInput, hpLabel, type HpTone } from "@/components/portal/kit";
import { ScIconButton, ScNotice, ScReveal, ScSegmented } from "@/components/portal/screeningKit";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  type BankQuestion,
  type DisciplineOption,
  type QuestionCategory,
  type QuestionDifficulty,
  type QuestionDifficultyFilter,
} from "@/types/interview";

const ALL_CATEGORIES = Object.keys(CATEGORY_LABELS) as QuestionCategory[];
const DIFFICULTIES: { id: QuestionDifficultyFilter; label: string; short: string }[] = [
  { id: "easy", label: "Easy", short: "Easy" },
  { id: "medium", label: "Medium", short: "Medium" },
  { id: "hard", label: "Hard", short: "Hard" },
  { id: "mixed", label: "Progressive Mix", short: "Mix" },
];
const QUESTION_COUNTS = [3, 5, 8, 10, 12, 15];
const DURATION_OPTIONS = [
  { seconds: 60, label: "1 min" },
  { seconds: 120, label: "2 min" },
  { seconds: 150, label: "2.5 min" },
  { seconds: 180, label: "3 min" },
  { seconds: 240, label: "4 min" },
];

export const DEFAULT_DISCIPLINES: DisciplineOption[] = [
  { key: "", label: "Software / CS & IT" },
  { key: "ece", label: "ECE (Electronics)" },
  { key: "eee", label: "EEE (Electrical)" },
  { key: "mech", label: "Mechanical Core" },
  { key: "civil", label: "Civil Engineering" },
  { key: "mba", label: "Management / MBA" },
];

const STREAM_TECH_SUGGESTIONS: Record<string, string[]> = {
  "": ["React", "Next.js", "Node.js", "Java", "Python", "SQL", "DBMS", "Operating Systems", "Computer Networks", "OOP", "System Design", "Docker", "AWS"],
  cse: ["React", "Node.js", "Java", "Python", "SQL", "DBMS", "OS", "Data Structures", "System Design", "AWS"],
  ece: ["Embedded C", "Microcontrollers", "UART/SPI/I2C", "RTOS", "Digital Logic", "VLSI", "Signals & Systems"],
  eee: ["Power Systems", "Control Systems", "Power Electronics", "Electrical Machines", "PLC/SCADA", "Circuit Theory"],
  mech: ["Thermodynamics", "Strength of Materials", "Fluid Mechanics", "CAD/GD&T", "Manufacturing", "Heat Transfer"],
  civil: ["Structural Analysis", "Concrete Technology", "Geotechnical", "Surveying", "Fluid Mechanics", "AutoCAD"],
  mba: ["Case Study", "Product Sense", "STAR Method", "Market Sizing", "Financial Modeling", "Stakeholder Management"],
};

export interface GeneratePanelPreset {
  applyKey: number | string;
  role?: string;
  difficulty?: QuestionDifficultyFilter;
  categories?: QuestionCategory[];
  count?: number;
  techStack?: string[];
  durationSeconds?: number;
  discipline?: string | null;
  customInstructions?: string | null;
}

export interface GeneratePanelMeta {
  role: string;
  techStack: string[];
  difficulty: QuestionDifficultyFilter;
  discipline: string | null;
}

interface GenerateQuestionsPanelProps {
  /** Pre-filled from the linked drive's role_title or blueprint — still editable. */
  defaultRole?: string;
  /** Only meaningful for Ops generating questions for a `company`-type interview. */
  companyId?: number;
  /** Fires with accepted bank-question ids (and current studio metadata) every time staged questions or metadata change. */
  onAcceptedChange?: (bankIds: number[], meta: GeneratePanelMeta) => void;
  /**
   * When supplied, switches each generated card to immediate single-question attach mode
   * (used by ManageInterviewQuestionsModal on already-created interviews).
   */
  onAddNow?: (q: BankQuestion) => Promise<void>;
  /** "premium" uses the portal kit aesthetic; "default" fits standard admin panels. */
  variant?: "default" | "premium";
  /** Optional controlled staged question list so a parent studio can share state with bank pickers. */
  stagedQuestions?: BankQuestion[];
  onStagedQuestionsChange?: (questions: BankQuestion[]) => void;
  /** Optional preset applied whenever `preset.applyKey` changes (e.g. clicking a blueprint). */
  preset?: GeneratePanelPreset | null;
  /** Available engineering/academic streams shown in the Discipline selector. */
  disciplines?: DisciplineOption[];
}

const PREMIUM_DIFFICULTY_TONE: Record<QuestionDifficulty, HpTone> = { easy: "teal", medium: "amber", hard: "rose" };

/**
 * Interactive AI Interview Question Studio embedded across interview creation & management modals:
 * choose role, academic stream, tech stack tags, progressive/fixed difficulty, focus areas, question count,
 * per-question answer duration, and optional TPO rubric instructions — then review, inspect the AI rubric,
 * edit inline, reorder, regenerate individually, or append before saving.
 */
export function GenerateQuestionsPanel({
  defaultRole,
  companyId,
  onAcceptedChange,
  onAddNow,
  variant = "default",
  stagedQuestions,
  onStagedQuestionsChange,
  preset,
  disciplines = DEFAULT_DISCIPLINES,
}: GenerateQuestionsPanelProps) {
  const isPremium = variant === "premium";

  const [role, setRole] = useState(defaultRole ?? "");
  const [difficulty, setDifficulty] = useState<QuestionDifficultyFilter>("mixed");
  const [discipline, setDiscipline] = useState<string>("");
  const [categories, setCategories] = useState<Set<QuestionCategory>>(new Set<QuestionCategory>(["technical"]));
  const [count, setCount] = useState("6");
  const [durationSeconds, setDurationSeconds] = useState(150);
  const [techStack, setTechStack] = useState<string[]>([]);
  const [techInput, setTechInput] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [showInstructions, setShowInstructions] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<number | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [savingEditId, setSavingEditId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [expandedRubricIds, setExpandedRubricIds] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const [internalQuestions, setInternalQuestions] = useState<BankQuestion[]>([]);
  const questions = stagedQuestions ?? internalQuestions;
  const setQuestions = (updater: BankQuestion[] | ((prev: BankQuestion[]) => BankQuestion[])) => {
    const next = typeof updater === "function" ? updater(questions) : updater;
    if (onStagedQuestionsChange) {
      onStagedQuestionsChange(next);
    } else {
      setInternalQuestions(next);
    }
  };

  // Draft state for inline editing a generated question
  const [editText, setEditText] = useState("");
  const [editDifficulty, setEditDifficulty] = useState<QuestionDifficulty>("medium");
  const [editDuration, setEditDuration] = useState(150);
  const [editRubric, setEditRubric] = useState("");

  useEffect(() => {
    if (defaultRole) setRole((current) => current || defaultRole);
  }, [defaultRole]);

  useEffect(() => {
    if (!preset) return;
    if (preset.role !== undefined) setRole(preset.role);
    if (preset.difficulty !== undefined) setDifficulty(preset.difficulty);
    if (preset.categories && preset.categories.length > 0) setCategories(new Set(preset.categories));
    if (preset.count !== undefined) setCount(String(Math.max(1, Math.min(15, preset.count))));
    if (preset.techStack !== undefined) setTechStack(preset.techStack);
    if (preset.durationSeconds !== undefined) setDurationSeconds(preset.durationSeconds);
    if (preset.discipline !== undefined) setDiscipline(preset.discipline ?? "");
    if (preset.customInstructions !== undefined) {
      const hint = preset.customInstructions ?? "";
      setCustomInstructions(hint);
      if (hint.trim()) setShowInstructions(true);
    }
  }, [preset]);

  useEffect(() => {
    onAcceptedChange?.(
      questions.map((q) => q.id),
      {
        role: role.trim(),
        techStack,
        difficulty,
        discipline: discipline || null,
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, role, techStack, difficulty, discipline]);

  const parsedCount = Math.max(1, Math.min(15, Number(count) || 6));
  const suggestions = useMemo(
    () => STREAM_TECH_SUGGESTIONS[discipline] ?? STREAM_TECH_SUGGESTIONS[""],
    [discipline]
  );

  const toggleCategory = (c: QuestionCategory) => {
    setCategories((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  };

  const addTechTag = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setTechStack((prev) => {
      const seen = new Set(prev.map((p) => p.toLowerCase()));
      const next = [...prev];
      for (const p of parts) {
        if (!seen.has(p.toLowerCase()) && next.length < 12) {
          seen.add(p.toLowerCase());
          next.push(p);
        }
      }
      return next;
    });
  };

  const toggleTechTag = (tag: string) => {
    setTechStack((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === tag.toLowerCase());
      if (exists) return prev.filter((t) => t.toLowerCase() !== tag.toLowerCase());
      if (prev.length >= 12) return prev;
      return [...prev, tag];
    });
  };

  const handleTechInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (techInput.trim()) {
        addTechTag(techInput);
        setTechInput("");
      }
    }
  };

  const generate = async (overrideCount?: number, overrideCategory?: QuestionCategory) => {
    if (!role.trim() || categories.size === 0) return null;
    setError(null);
    setGenerating(true);
    // Include any unsubmitted text typed into the tech input field
    const effectiveStack = techInput.trim()
      ? Array.from(new Set([...techStack, ...techInput.split(",").map((s) => s.trim()).filter(Boolean)]))
      : techStack;

    try {
      const res = await api.post<{ questions: BankQuestion[] }>("/interview-question-bank/generate", {
        role: role.trim(),
        difficulty,
        categories: overrideCategory ? [overrideCategory] : Array.from(categories),
        count: overrideCount ?? parsedCount,
        tech_stack: effectiveStack.length > 0 ? effectiveStack : undefined,
        skills: effectiveStack.length > 0 ? effectiveStack.join(", ") : undefined,
        expected_duration_seconds: durationSeconds,
        discipline: discipline || undefined,
        custom_instructions: customInstructions.trim() || undefined,
        company_id: companyId,
      });
      if (techInput.trim()) {
        setTechStack(effectiveStack);
        setTechInput("");
      }
      return res.questions;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't generate questions right now.");
      return null;
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateReplace = async () => {
    const result = await generate();
    if (result) {
      setQuestions(result);
      setEditingId(null);
    }
  };

  const handleGenerateAppend = async () => {
    const result = await generate();
    if (result) {
      setQuestions((prev) => {
        const seen = new Set(prev.map((q) => q.id));
        return [...prev, ...result.filter((q) => !seen.has(q.id))];
      });
    }
  };

  const handleRegenerateOne = async (q: BankQuestion) => {
    setRegeneratingId(q.id);
    const result = await generate(1, q.category);
    setRegeneratingId(null);
    if (result && result.length > 0) {
      setQuestions((prev) => prev.map((existing) => (existing.id === q.id ? result[0] : existing)));
      if (editingId === q.id) setEditingId(null);
    }
  };

  const handleRemove = (id: number) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setQuestions(next);
  };

  const startEdit = (q: BankQuestion) => {
    setEditingId(q.id);
    setEditText(q.question_text);
    setEditDifficulty(q.difficulty);
    setEditDuration(q.expected_duration_seconds || 150);
    setEditRubric(q.notes_for_reviewer ?? "");
  };

  const saveEdit = async (id: number) => {
    if (editText.trim().length < 10) {
      setError("Question text must be at least 10 characters.");
      return;
    }
    setSavingEditId(id);
    setError(null);
    try {
      const res = await api.patch<{ question: BankQuestion }>(`/interview-question-bank/${id}`, {
        question_text: editText.trim(),
        difficulty: editDifficulty,
        expected_duration_seconds: editDuration,
        notes_for_reviewer: editRubric.trim() || null,
      });
      setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...res.question } : q)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save changes to that question.");
    } finally {
      setSavingEditId(null);
    }
  };

  const toggleRubric = (id: number) => {
    setExpandedRubricIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddNow = async (q: BankQuestion) => {
    if (!onAddNow) return;
    setAddingId(q.id);
    setError(null);
    try {
      await onAddNow(q);
      setQuestions((prev) => prev.filter((existing) => existing.id !== q.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add that question.");
    } finally {
      setAddingId(null);
    }
  };

  const labelClass = isPremium ? hpLabel : "block text-2xs font-semibold text-text-secondary mb-1";
  const inputClass = isPremium
    ? hpInput
    : "w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary";

  const totalStagedMinutes = Math.max(
    1,
    Math.round(questions.reduce((sum, q) => sum + (q.expected_duration_seconds || 120), 0) / 60)
  );
  const estGenerateMinutes = Math.max(1, Math.round((parsedCount * durationSeconds) / 60));

  return (
    <div
      className={cn(
        isPremium
          ? "relative overflow-hidden rounded-[20px] border border-violet-500/20 bg-gradient-to-br from-violet-500/[0.06] via-transparent to-indigo-500/[0.05] p-4 sm:p-5"
          : "rounded-panel border border-accent-primary/20 bg-accent-primary/[0.03] p-4 space-y-4"
      )}
    >
      {isPremium && (
        <div
          aria-hidden
          className="pointer-events-none absolute -right-14 -top-16 h-44 w-44 rounded-full bg-gradient-to-br from-violet-500/20 to-indigo-500/5 blur-3xl"
        />
      )}

      <div className="relative space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {isPremium ? (
              <HpIconTile icon={Sparkles} tone="violet" size="sm" />
            ) : (
              <Sparkles className="h-4 w-4 shrink-0 text-accent-primary" />
            )}
            <div className="min-w-0">
              <h4 className={cn("font-bold text-primary", isPremium ? "text-13 tracking-tight" : "text-xs")}>
                Generate Questions with AI
              </h4>
              <p className="text-2xs text-text-muted">
                Tune difficulty, tech stack, count &amp; rubric — review or edit every question before attaching.
              </p>
            </div>
          </div>
          {isPremium && (
            <HpPill tone="violet" size="sm" className="shrink-0">
              AI Studio
            </HpPill>
          )}
        </div>

        {/* Form Controls */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="block">
              <span className={labelClass}>Role / Position *</span>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Full-Stack SDE, Data Analyst"
                className={inputClass}
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className={labelClass}>Engineering / Academic Stream</span>
              <select
                value={discipline}
                onChange={(e) => setDiscipline(e.target.value)}
                aria-label="Engineering or academic stream"
                className={inputClass}
              >
                {disciplines.map((d) => (
                  <option key={d.key || "default"} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Interactive Tech Stack / Skills Chips */}
          <div className="sm:col-span-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className={cn(labelClass, "mb-0")}>Tech Stack &amp; Core Topics</span>
              <span className="text-3xs text-text-muted">{techStack.length}/12 selected</span>
            </div>

            {techStack.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {techStack.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-2xs font-semibold text-indigo-700 dark:text-indigo-300"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => toggleTechTag(tag)}
                      aria-label={`Remove ${tag}`}
                      className="rounded-full p-0.5 hover:bg-indigo-500/20"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                value={techInput}
                onChange={(e) => setTechInput(e.target.value)}
                onKeyDown={handleTechInputKeyDown}
                placeholder="Add custom tech or topic (press Enter or comma, e.g. GraphQL, Redis)..."
                className={cn(inputClass, "flex-1")}
              />
              <button
                type="button"
                onClick={() => {
                  if (techInput.trim()) {
                    addTechTag(techInput);
                    setTechInput("");
                  }
                }}
                disabled={!techInput.trim()}
                className="shrink-0 rounded-control border border-border-subtle bg-elevated px-3 py-1.5 text-2xs font-semibold text-primary transition-colors hover:border-indigo-500/40 disabled:opacity-40"
              >
                + Add
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {suggestions.map((tag) => {
                const active = techStack.some((t) => t.toLowerCase() === tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTechTag(tag)}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-3xs font-medium transition-colors",
                      active
                        ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 font-semibold"
                        : "border-border-subtle bg-[rgb(var(--bg-surface-rgb))] text-text-muted hover:border-indigo-500/30 hover:text-primary"
                    )}
                  >
                    {active ? "✓ " : "+ "}
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty Selector (Easy / Medium / Hard / Progressive Mix) */}
          <div className="sm:col-span-2">
            <span className={labelClass}>Difficulty Level *</span>
            {isPremium ? (
              <ScSegmented<QuestionDifficultyFilter>
                label="Difficulty Level"
                value={difficulty}
                onChange={setDifficulty}
                options={DIFFICULTIES.map((d) => ({ id: d.id, label: d.label }))}
              />
            ) : (
              <div className="flex flex-wrap gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle w-fit">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficulty(d.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-control text-2xs font-bold transition-all",
                      difficulty === d.id ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Focus Area(s) */}
          <div className="sm:col-span-2">
            <span className={labelClass}>Focus Area(s) *</span>
            <div role="group" aria-label="Focus areas" className="flex flex-wrap gap-1.5">
              {ALL_CATEGORIES.map((c) => {
                const on = categories.has(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleCategory(c)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-2xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-95",
                      on
                        ? cn(CATEGORY_COLORS[c], "shadow-[0_4px_12px_-6px_rgba(99,102,241,0.45)]")
                        : "border-border-strong bg-[rgb(var(--bg-surface-rgb))] text-text-muted hover:border-indigo-500/30 hover:text-primary"
                    )}
                  >
                    {on && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
                    {CATEGORY_LABELS[c]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Number of Questions (quick presets + exact input 1..15) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className={cn(labelClass, "mb-0")}>Number of Questions</span>
              <span className="tabular text-3xs font-medium text-text-muted">~{estGenerateMinutes} min</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUESTION_COUNTS.map((presetCount) => (
                <button
                  key={presetCount}
                  type="button"
                  onClick={() => setCount(String(presetCount))}
                  className={cn(
                    "tabular rounded-control border px-2.5 py-1.5 text-2xs font-bold transition-colors",
                    parsedCount === presetCount
                      ? "border-indigo-500 bg-indigo-500 text-white"
                      : "border-border-subtle bg-[rgb(var(--bg-surface-rgb))] text-text-secondary hover:border-indigo-500/40"
                  )}
                >
                  {presetCount}
                </button>
              ))}
              <input
                type="number"
                aria-label="Custom number of questions"
                min={1}
                max={15}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                className={cn(inputClass, "tabular w-16 py-1.5 text-center")}
              />
            </div>
          </div>

          {/* Target Answer Time per Question */}
          <div>
            <span className={labelClass}>Answer Time / Question</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.seconds}
                  type="button"
                  onClick={() => setDurationSeconds(opt.seconds)}
                  className={cn(
                    "tabular rounded-control border px-2.5 py-1.5 text-2xs font-semibold transition-colors",
                    durationSeconds === opt.seconds
                      ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 font-bold"
                      : "border-border-subtle bg-[rgb(var(--bg-surface-rgb))] text-text-secondary hover:border-indigo-500/40"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Custom TPO Instructions */}
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => setShowInstructions((v) => !v)}
              className="inline-flex items-center gap-1.5 text-2xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
            >
              <Plus className={cn("h-3.5 w-3.5 transition-transform", showInstructions && "rotate-45")} />
              {showInstructions ? "Hide custom AI instructions" : "Add custom AI prompt instructions (optional)"}
            </button>
            {showInstructions && (
              <textarea
                rows={2}
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="e.g. Focus on campus placement coding trade-offs, avoid trick trivia, ask candidates to walk through real project incidents..."
                className={cn(inputClass, "mt-2 resize-y")}
              />
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {questions.length > 0 && !onAddNow && (
            <HpButton
              type="button"
              variant="secondary"
              onClick={handleGenerateAppend}
              disabled={generating || !role.trim() || categories.size === 0 || questions.length >= 25}
              leftIcon={<Plus className="h-4 w-4" />}
              className="flex-1 min-w-[160px]"
            >
              {generating ? "Generating..." : `Add +${parsedCount} More`}
            </HpButton>
          )}

          {isPremium ? (
            <HpButton
              type="button"
              onClick={handleGenerateReplace}
              disabled={generating || !role.trim() || categories.size === 0}
              isLoading={generating}
              leftIcon={<Wand2 className="h-4 w-4" />}
              className="flex-1 min-w-[180px]"
            >
              {generating
                ? "Generating questions..."
                : questions.length > 0
                ? `Regenerate All (${parsedCount})`
                : `Generate ${parsedCount} Questions`}
            </HpButton>
          ) : (
            <button
              type="button"
              onClick={handleGenerateReplace}
              disabled={generating || !role.trim() || categories.size === 0}
              className="flex-1 min-w-[180px] flex items-center justify-center gap-2 py-2.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  {questions.length > 0 ? `Regenerate All (${parsedCount})` : `Generate ${parsedCount} Questions`}
                </>
              )}
            </button>
          )}
        </div>

        {error && (
          <ScNotice tone="amber">
            {error}{" "}
            {onAddNow
              ? "You can still add questions from the bank below."
              : 'You can still save this interview or switch to "Pick from Shared Bank".'}
          </ScNotice>
        )}

        {/* Staged / Generated Questions Review List */}
        {questions.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-2xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                {questions.length} question{questions.length === 1 ? "" : "s"} staged · ~{totalStagedMinutes} min total
                {onAddNow ? " — click Add to attach one" : " — attached on create"}
              </div>
            </div>

            <div className="relative space-y-2">
              <AnimatePresence mode="popLayout" initial={false}>
                {questions.map((q, i) => {
                  const isEditing = editingId === q.id;
                  const rubricOpen = expandedRubricIds.has(q.id);
                  return (
                    <ScReveal key={q.id} index={i}>
                      <div className="group rounded-2xl border border-border-subtle bg-[rgb(var(--bg-surface-rgb))] p-3.5 shadow-[0_1px_2px_rgba(39,47,92,0.05)] transition-all duration-200 hover:border-indigo-500/25">
                        <div className="flex items-start gap-3">
                          <span className="tabular mt-0.5 hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-3xs font-bold text-violet-700 dark:text-violet-300 sm:flex">
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span className={cn("rounded-full border px-2 py-0.5 text-3xs font-bold uppercase tracking-wide", CATEGORY_COLORS[q.category])}>
                                {CATEGORY_LABELS[q.category]}
                              </span>
                              <HpPill tone={PREMIUM_DIFFICULTY_TONE[q.difficulty]} size="sm" className="capitalize">
                                {q.difficulty}
                              </HpPill>
                              <span className="tabular inline-flex items-center gap-1 text-3xs text-text-muted">
                                <Clock className="h-3 w-3" aria-hidden />
                                {Math.round((q.expected_duration_seconds || 120) / 60 * 10) / 10} min
                              </span>
                              {q.notes_for_reviewer && (
                                <button
                                  type="button"
                                  onClick={() => toggleRubric(q.id)}
                                  className="inline-flex items-center gap-1 rounded-full border border-border-subtle px-2 py-0.5 text-3xs font-semibold text-text-muted hover:border-indigo-500/30 hover:text-primary"
                                >
                                  <BookOpen className="h-3 w-3" />
                                  {rubricOpen ? "Hide rubric" : "Scoring rubric"}
                                </button>
                              )}
                            </div>

                            {isEditing ? (
                              <div className="space-y-2.5 pt-1">
                                <textarea
                                  rows={3}
                                  value={editText}
                                  onChange={(e) => setEditText(e.target.value)}
                                  aria-label="Edit question text"
                                  className={cn(inputClass, "resize-y")}
                                />
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={editDifficulty}
                                    onChange={(e) => setEditDifficulty(e.target.value as QuestionDifficulty)}
                                    aria-label="Edit difficulty"
                                    className={cn(inputClass, "w-auto py-1")}
                                  >
                                    <option value="easy">Easy</option>
                                    <option value="medium">Medium</option>
                                    <option value="hard">Hard</option>
                                  </select>
                                  <select
                                    value={editDuration}
                                    onChange={(e) => setEditDuration(Number(e.target.value))}
                                    aria-label="Edit expected duration"
                                    className={cn(inputClass, "w-auto py-1")}
                                  >
                                    {DURATION_OPTIONS.map((opt) => (
                                      <option key={opt.seconds} value={opt.seconds}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <input
                                  value={editRubric}
                                  onChange={(e) => setEditRubric(e.target.value)}
                                  placeholder="AI scoring rubric / what good looks like..."
                                  className={inputClass}
                                />
                                <div className="flex items-center gap-2">
                                  <HpButton
                                    type="button"
                                    size="sm"
                                    onClick={() => saveEdit(q.id)}
                                    isLoading={savingEditId === q.id}
                                  >
                                    Save
                                  </HpButton>
                                  <HpButton
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setEditingId(null)}
                                    disabled={savingEditId === q.id}
                                  >
                                    Cancel
                                  </HpButton>
                                </div>
                              </div>
                            ) : (
                              <>
                                <p className="text-13 font-medium leading-relaxed text-primary">{q.question_text}</p>
                                {rubricOpen && q.notes_for_reviewer && (
                                  <p className="mt-2 rounded-control border border-indigo-500/20 bg-indigo-500/[0.05] px-2.5 py-2 text-2xs text-text-secondary">
                                    <span className="font-bold text-primary">AI Scoring Rubric: </span>
                                    {q.notes_for_reviewer}
                                  </p>
                                )}
                              </>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5">
                            {!onAddNow && questions.length > 1 && (
                              <>
                                <ScIconButton
                                  icon={ArrowUp}
                                  label="Move up"
                                  onClick={() => moveQuestion(i, -1)}
                                  disabled={i === 0}
                                />
                                <ScIconButton
                                  icon={ArrowDown}
                                  label="Move down"
                                  onClick={() => moveQuestion(i, 1)}
                                  disabled={i === questions.length - 1}
                                />
                              </>
                            )}
                            <ScIconButton
                              icon={PenLine}
                              label="Edit question"
                              onClick={() => (isEditing ? setEditingId(null) : startEdit(q))}
                            />
                            <ScIconButton
                              icon={regeneratingId === q.id ? Loader2 : RotateCcw}
                              spinning={regeneratingId === q.id}
                              label="Regenerate this question"
                              tone="accent"
                              onClick={() => handleRegenerateOne(q)}
                              disabled={regeneratingId === q.id || addingId === q.id}
                            />
                            {onAddNow ? (
                              <HpButton
                                type="button"
                                variant="soft"
                                size="sm"
                                title="Add to interview"
                                onClick={() => handleAddNow(q)}
                                disabled={addingId === q.id || regeneratingId === q.id}
                                isLoading={addingId === q.id}
                                leftIcon={<Plus className="h-3.5 w-3.5" />}
                              >
                                Add
                              </HpButton>
                            ) : (
                              <ScIconButton icon={X} label="Remove" tone="danger" onClick={() => handleRemove(q.id)} />
                            )}
                          </div>
                        </div>
                      </div>
                    </ScReveal>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
