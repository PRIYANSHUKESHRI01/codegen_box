"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  Clock,
  Layers,
  Loader2,
  Mic,
  Plus,
  Rocket,
  Search,
  Wand2,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { HpButton, HpPill, hpInput, hpLabel } from "@/components/portal/kit";
import { ScNotice } from "@/components/portal/screeningKit";
import { audienceForRequest, BranchAudienceField, EVERYONE, type BranchAudience } from "@/components/branches/BranchAudienceField";
import {
  DEFAULT_DISCIPLINES,
  GenerateQuestionsPanel,
  type GeneratePanelMeta,
  type GeneratePanelPreset,
} from "@/components/dashboard/interviews/GenerateQuestionsPanel";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  type BankQuestion,
  type DisciplineOption,
  type MockInterviewBlueprint,
  type QuestionCategory,
  type QuestionDifficultyFilter,
} from "@/types/interview";

const BASE_PATH = "/tpo/interviews";
const ALL_BANK_CATEGORIES = Object.keys(CATEGORY_LABELS) as QuestionCategory[];
const DIFFICULTY_LABEL: Record<QuestionDifficultyFilter, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  mixed: "Progressive Mix",
};

/**
 * Two-column TPO Mock AI Interview Studio modal:
 * left column configures round metadata, branch audience, launch mode & schedule;
 * right column lets TPOs apply quick-start blueprints, generate questions with AI
 * (tuning difficulty mix, tech stack chips, stream, count, duration, and rubric),
 * or pick existing questions from the shared bank — then commits everything atomically.
 */
export function CreateMockInterviewModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState<BranchAudience>(EVERYONE);
  const [qualifyingPercent, setQualifyingPercent] = useState("");
  const [publishNow, setPublishNow] = useState(false);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");

  // Blueprints loaded from /tpo/interviews/blueprints
  const [blueprints, setBlueprints] = useState<MockInterviewBlueprint[]>([]);
  const [disciplines, setDisciplines] = useState<DisciplineOption[]>(DEFAULT_DISCIPLINES);
  const [selectedBlueprintSlug, setSelectedBlueprintSlug] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<GeneratePanelPreset | null>(null);

  // Shared question staging list across "Generate with AI" and "Pick from Shared Bank"
  const [stagedQuestions, setStagedQuestions] = useState<BankQuestion[]>([]);
  const [studioMeta, setStudioMeta] = useState<GeneratePanelMeta>({
    role: "",
    techStack: [],
    difficulty: "mixed",
    discipline: null,
  });
  const [studioTab, setStudioTab] = useState<"ai" | "bank">("ai");

  // Shared Bank picker state
  const [bankSearch, setBankSearch] = useState("");
  const [bankCategory, setBankCategory] = useState<string>("all");
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([]);
  const [loadingBank, setLoadingBank] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get<{ blueprints: MockInterviewBlueprint[]; disciplines?: DisciplineOption[] }>(`${BASE_PATH}/blueprints`)
      .then((res) => {
        if (!active) return;
        setBlueprints(res.blueprints ?? []);
        if (res.disciplines && res.disciplines.length > 0) {
          setDisciplines(res.disciplines);
        }
      })
      .catch(() => {
        // Non-fatal: the studio still works cleanly if presets fail to load.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (studioTab !== "bank") return;
    let active = true;
    setLoadingBank(true);
    const params = new URLSearchParams();
    if (bankSearch.trim()) params.set("q", bankSearch.trim());
    if (bankCategory !== "all") params.set("category", bankCategory);
    params.set("per_page", "20");

    api
      .get<{ data?: BankQuestion[]; questions?: BankQuestion[] }>(`/interview-question-bank/browse?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setBankQuestions(res.data ?? res.questions ?? []);
      })
      .catch(() => {
        if (active) setBankQuestions([]);
      })
      .finally(() => {
        if (active) setLoadingBank(false);
      });

    return () => {
      active = false;
    };
  }, [studioTab, bankSearch, bankCategory]);

  const applyBlueprint = (bp: MockInterviewBlueprint) => {
    setSelectedBlueprintSlug(bp.slug);
    setTitle(bp.title);
    setDescription(bp.description ?? "");
    setActivePreset({
      applyKey: `${bp.slug}-${Date.now()}`,
      role: bp.role_title,
      difficulty: bp.difficulty,
      categories: bp.categories,
      count: bp.question_count,
      techStack: bp.tech_stack,
      durationSeconds: bp.duration_seconds,
      discipline: bp.discipline ?? "",
      customInstructions: bp.prompt_hint ?? "",
    });
    setStudioMeta({
      role: bp.role_title,
      techStack: bp.tech_stack,
      difficulty: bp.difficulty,
      discipline: bp.discipline,
    });
    setStudioTab("ai");
  };

  const toggleBankQuestion = (q: BankQuestion) => {
    setStagedQuestions((prev) => {
      const exists = prev.some((item) => item.id === q.id);
      if (exists) return prev.filter((item) => item.id !== q.id);
      return [...prev, q];
    });
  };

  const totalMinutes = Math.max(
    0,
    Math.round(stagedQuestions.reduce((sum, q) => sum + (q.expected_duration_seconds || 120), 0) / 60)
  );
  const stagedIds = new Set(stagedQuestions.map((q) => q.id));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (publishNow && stagedQuestions.length === 0) {
      setError("Stage at least one question before publishing immediately, or save as a draft first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post<{ interview: { slug: string } }>(BASE_PATH, {
        title: title.trim(),
        description: description.trim() || undefined,
        target_role: studioMeta.role || undefined,
        tech_stack: studioMeta.techStack.length > 0 ? studioMeta.techStack : undefined,
        difficulty_level: studioMeta.difficulty || undefined,
        discipline: studioMeta.discipline || undefined,
        branch_audience: audienceForRequest(audience),
        qualifying_score_percent: qualifyingPercent ? Number(qualifyingPercent) : undefined,
        opens_at: opensAt ? new Date(opensAt).toISOString() : undefined,
        closes_at: closesAt ? new Date(closesAt).toISOString() : undefined,
        question_ids: stagedQuestions.map((q) => q.id),
        publish_now: publishNow,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create mock interview.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      variant="premium"
      onClose={onClose}
      title="Mock AI Interview Studio"
      subtitle="Configure the round, tailor AI question generation, and stage your questions in one workspace"
      icon={Mic}
      size="5xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-2xs text-text-secondary">
            <HpPill tone={stagedQuestions.length > 0 ? "teal" : "slate"} size="sm">
              {stagedQuestions.length} question{stagedQuestions.length === 1 ? "" : "s"} staged
            </HpPill>
            {stagedQuestions.length > 0 && (
              <span className="inline-flex items-center gap-1 text-text-muted">
                <Clock className="h-3.5 w-3.5" aria-hidden /> ~{totalMinutes} min total
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <HpButton type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </HpButton>
            <HpButton
              type="submit"
              form="create-mock-interview-form"
              isLoading={saving}
              leftIcon={publishNow ? <Rocket className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            >
              {saving ? "Saving..." : publishNow ? "Publish Mock Interview" : "Create Draft"}
            </HpButton>
          </div>
        </div>
      }
    >
      {blueprints.length > 0 && (
        <div className="mb-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-text-secondary">
              <Layers className="h-3.5 w-3.5 text-indigo-500" aria-hidden /> Quick-Start Blueprints
            </span>
            <span className="text-3xs text-text-muted">Click any preset to autofill role, stack &amp; AI guidance</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {blueprints.map((bp) => {
              const selected = selectedBlueprintSlug === bp.slug;
              return (
                <button
                  key={bp.slug}
                  type="button"
                  onClick={() => applyBlueprint(bp)}
                  className={cn(
                    "group flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all",
                    selected
                      ? "border-indigo-500 bg-indigo-500/10 shadow-[0_6px_16px_-10px_rgba(79,70,229,0.5)]"
                      : "border-border-subtle bg-[rgb(var(--bg-surface-rgb))] hover:border-indigo-500/35 hover:bg-elevated/50"
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-2xs font-bold text-primary leading-tight">{bp.title}</p>
                    <p className="mt-0.5 text-3xs text-text-muted truncate max-w-[200px]">
                      {bp.question_count} Qs · {DIFFICULTY_LABEL[bp.difficulty]} · {bp.tech_stack.slice(0, 2).join(", ")}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <form id="create-mock-interview-form" onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Round Configuration & Publishing */}
        <div className="space-y-4 lg:col-span-5">
          <ScNotice tone="indigo">
            Only students in your college can access this mock interview. Generate custom questions with AI or pick from the shared bank on the right.
          </ScNotice>

          <div>
            <label htmlFor="mi-title" className={hpLabel}>
              Interview Title *
            </label>
            <input
              id="mi-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Pre-Placement Full-Stack SDE Mock"
              className={hpInput}
            />
          </div>

          <div>
            <label htmlFor="mi-desc" className={hpLabel}>
              Instructions / Round Overview
            </label>
            <textarea
              id="mi-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What topics students should prepare and how this round evaluates them..."
              className={cn(hpInput, "resize-y")}
            />
          </div>

          <BranchAudienceField value={audience} onChange={setAudience} />

          <div className="rounded-2xl border border-border-subtle bg-elevated/35 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className={cn(hpLabel, "mb-0")}>Launch Mode</span>
              <div className="inline-flex rounded-lg border border-border-subtle bg-[rgb(var(--bg-surface-rgb))] p-0.5">
                <button
                  type="button"
                  onClick={() => setPublishNow(false)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-3xs font-bold transition-colors",
                    !publishNow ? "bg-indigo-500 text-white" : "text-text-secondary hover:text-primary"
                  )}
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  onClick={() => setPublishNow(true)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-3xs font-bold transition-colors",
                    publishNow ? "bg-emerald-600 text-white" : "text-text-secondary hover:text-primary"
                  )}
                >
                  Publish Now
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="block text-3xs font-semibold text-text-secondary mb-1">Opens at (optional)</span>
                <input
                  type="datetime-local"
                  value={opensAt}
                  onChange={(e) => setOpensAt(e.target.value)}
                  className={cn(hpInput, "text-2xs")}
                />
              </label>
              <label className="block">
                <span className="block text-3xs font-semibold text-text-secondary mb-1">Closes at (optional)</span>
                <input
                  type="datetime-local"
                  value={closesAt}
                  onChange={(e) => setClosesAt(e.target.value)}
                  className={cn(hpInput, "text-2xs")}
                />
              </label>
            </div>

            <label className="block">
              <span className="block text-3xs font-semibold text-text-secondary mb-1">Qualifying Benchmark % (optional)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={qualifyingPercent}
                onChange={(e) => setQualifyingPercent(e.target.value)}
                placeholder="e.g. 65"
                className={cn(hpInput, "tabular")}
              />
            </label>
          </div>

          <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.04] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-2xs font-bold text-primary">Round Snapshot</span>
              <HpPill tone={studioMeta.difficulty === "hard" ? "rose" : studioMeta.difficulty === "easy" ? "teal" : "amber"} size="sm">
                {DIFFICULTY_LABEL[studioMeta.difficulty]}
              </HpPill>
            </div>
            <p className="text-2xs text-text-secondary">
              Target role: <span className="font-semibold text-primary">{studioMeta.role || "Not set yet"}</span>
            </p>
            {studioMeta.techStack.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {studioMeta.techStack.slice(0, 6).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-indigo-500/25 bg-[rgb(var(--bg-surface-rgb))] px-2 py-0.5 text-3xs font-medium text-text-secondary"
                  >
                    {tag}
                  </span>
                ))}
                {studioMeta.techStack.length > 6 && (
                  <span className="text-3xs text-text-muted self-center">+{studioMeta.techStack.length - 6}</span>
                )}
              </div>
            )}
          </div>

          {error && <ScNotice tone="rose">{error}</ScNotice>}
        </div>

        {/* Right Column: Question Studio */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated/40 p-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setStudioTab("ai")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-2xs font-bold transition-colors",
                  studioTab === "ai"
                    ? "bg-indigo-500 text-white shadow-sm"
                    : "text-text-secondary hover:text-primary"
                )}
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden />
                Generate with AI
              </button>
              <button
                type="button"
                onClick={() => setStudioTab("bank")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-2xs font-bold transition-colors",
                  studioTab === "bank"
                    ? "bg-indigo-500 text-white shadow-sm"
                    : "text-text-secondary hover:text-primary"
                )}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden />
                Pick from Shared Bank
              </button>
            </div>
            <HpPill tone={stagedQuestions.length > 0 ? "teal" : "slate"} size="sm">
              {stagedQuestions.length} Staged
            </HpPill>
          </div>

          {studioTab === "ai" ? (
            <GenerateQuestionsPanel
              variant="premium"
              stagedQuestions={stagedQuestions}
              onStagedQuestionsChange={setStagedQuestions}
              preset={activePreset}
              disciplines={disciplines}
              onAcceptedChange={(_, meta) => setStudioMeta(meta)}
            />
          ) : (
            <div className="space-y-3 rounded-[20px] border border-border-subtle bg-[rgb(var(--bg-surface-rgb))] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" aria-hidden />
                  <input
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    placeholder="Search bank questions (e.g. React, SQL, deadlock)..."
                    className={cn(hpInput, "pl-8")}
                  />
                </div>
                <select
                  value={bankCategory}
                  onChange={(e) => setBankCategory(e.target.value)}
                  aria-label="Filter shared bank by category"
                  className={cn(hpInput, "w-auto")}
                >
                  <option value="all">All focus areas</option>
                  {ALL_BANK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>

              {loadingBank ? (
                <div className="flex items-center justify-center gap-2 py-10 text-2xs text-text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading shared question bank...
                </div>
              ) : bankQuestions.length === 0 ? (
                <p className="py-8 text-center text-2xs text-text-muted">
                  No bank questions match your current filter. Try &ldquo;Generate with AI&rdquo; to author custom questions instantly.
                </p>
              ) : (
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {bankQuestions.map((q) => {
                    const added = stagedIds.has(q.id);
                    return (
                      <div
                        key={q.id}
                        className={cn(
                          "flex items-start justify-between gap-3 rounded-xl border p-3 transition-colors",
                          added ? "border-emerald-500/35 bg-emerald-500/[0.04]" : "border-border-subtle bg-elevated/30"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            <span className={cn("rounded-full border px-2 py-0.5 text-3xs font-bold uppercase", CATEGORY_COLORS[q.category])}>
                              {CATEGORY_LABELS[q.category]}
                            </span>
                            <HpPill tone={q.difficulty === "hard" ? "rose" : q.difficulty === "easy" ? "teal" : "amber"} size="sm" className="capitalize">
                              {q.difficulty}
                            </HpPill>
                          </div>
                          <p className="text-2xs font-medium leading-relaxed text-primary">{q.question_text}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleBankQuestion(q)}
                          className={cn(
                            "shrink-0 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-3xs font-bold transition-colors",
                            added
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-500 hover:text-white"
                          )}
                        >
                          {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          {added ? "Staged" : "Add"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {stagedQuestions.length > 0 && (
                <div className="border-t border-border-subtle pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-2xs font-bold text-primary">Staged Questions ({stagedQuestions.length})</span>
                    <button
                      type="button"
                      onClick={() => setStudioTab("ai")}
                      className="text-3xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
                    >
                      Edit / reorder in AI tab
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {stagedQuestions.map((q, idx) => (
                      <span
                        key={q.id}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border-subtle bg-elevated px-2.5 py-1 text-3xs text-text-secondary"
                      >
                        <span className="font-bold text-primary">#{idx + 1}</span>
                        <span className="truncate max-w-[200px]">{q.question_text}</span>
                        <button
                          type="button"
                          onClick={() => toggleBankQuestion(q)}
                          aria-label={`Remove staged question ${idx + 1}`}
                          className="text-text-muted hover:text-status-danger"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
