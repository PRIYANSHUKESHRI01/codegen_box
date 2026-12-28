"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Copy,
  FileText,
  History,
  Layers,
  Loader2,
  MessagesSquare,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/dashboard/articles/MarkdownRenderer";
import { HpCard, HpIconTile, HpPill, hpBtn, type HpTone } from "@/components/portal/kit";
import { StructuredArtifacts } from "./StructuredArtifacts";
import type {
  StudioMessage,
  StudioMode,
  StudioResponseStyle,
  StudioTemplate,
  StudioThinkingLevel,
  StudioThread,
} from "@/types/learningCentre";

type LabKey = "flashcards" | "reviewer" | "roleplay" | "aptitude";

interface LabConfig {
  key: LabKey;
  title: string;
  shortTitle: string;
  tagline: string;
  templateSlug: string;
  mode: StudioMode;
  icon: LucideIcon;
  tone: HpTone;
  ctaLabel: string;
}

const LABS: LabConfig[] = [
  {
    key: "flashcards",
    title: "Flashcard & Quiz Forge",
    shortTitle: "Flashcards & Quiz",
    tagline: "Turn any syllabus topic, technical concept, or study notes into flip flashcards & graded MCQs.",
    templateSlug: "flashcard-quiz-forge",
    mode: "flashcards",
    icon: Layers,
    tone: "amber",
    ctaLabel: "Generate Flashcards & Quiz",
  },
  {
    key: "reviewer",
    title: "Answer & Code Reviewer",
    shortTitle: "Answer & Code Review",
    tagline: "Submit your interview answer, pitch, email, resume bullet, or code for structured critique & a 10/10 rewrite.",
    templateSlug: "answer-code-reviewer",
    mode: "reviewer",
    icon: Wand2,
    tone: "emerald",
    ctaLabel: "Review & Polish Draft",
  },
  {
    key: "roleplay",
    title: "Interview & Call Drill",
    shortTitle: "Interview Drill",
    tagline: "Get a realistic scenario prompt, write your response, and receive rubric-backed scoring & phrasing upgrades.",
    templateSlug: "interview-roleplay-studio",
    mode: "roleplay",
    icon: MessagesSquare,
    tone: "sky",
    ctaLabel: "Start Scenario Drill",
  },
  {
    key: "aptitude",
    title: "Aptitude & Concept Lab",
    shortTitle: "Aptitude & Concepts",
    tagline: "Build mental-math shortcuts, system design trade-off guides, and placement practice checks.",
    templateSlug: "aptitude-reasoning-lab",
    mode: "deep_dive",
    icon: Compass,
    tone: "indigo",
    ctaLabel: "Build Shortcut & Drill Pack",
  },
];

const FLASHCARD_PRESETS = [
  "ACID properties & Database Transactions",
  "OS Deadlocks, Mutexes & Semaphores",
  "React Hooks & Rendering Lifecycle",
  "REST vs GraphQL vs gRPC trade-offs",
];

const APTITUDE_PRESETS = [
  "Probability & Bayes Theorem shortcuts",
  "Time, Speed & Relative Motion patterns",
  "Permutations & Combinations edge cases",
  "CAP Theorem & Consistent Hashing",
];

const REVIEW_TYPES = [
  { key: "interview", label: "Interview Answer", placeholder: "Paste your answer to a technical or behavioral interview question..." },
  { key: "pitch", label: '"Tell Me About Yourself"', placeholder: "Paste your 60-second intro pitch (college, projects, strengths, goal)..." },
  { key: "resume", label: "Resume Bullet", placeholder: "Paste 1-3 project or internship bullet points from your resume..." },
  { key: "email", label: "Cold Email / Message", placeholder: "Paste your outreach email or recruiter follow-up message..." },
  { key: "code", label: "Code & Complexity", placeholder: "Paste your code snippet and problem statement for time/space & edge-case review..." },
] as const;

const SCENARIO_PRESETS = [
  { key: "hr-conflict", label: "HR Behavioral (Conflict / Deadline)", prompt: "Set up 1 realistic HR behavioral interview question about resolving a team conflict or tight deadline." },
  { key: "project-defense", label: "Final-Year Project Defense", prompt: "Set up 1 senior-engineer question grilling the architecture, database choice, and biggest bug in a student project." },
  { key: "recruiter-call", label: "Recruiter Screening Call", prompt: "Set up 1 realistic telephonic recruiter screening question about role fit, skills, and availability." },
  { key: "client-call", label: "Client Escalation Call", prompt: "Set up 1 realistic workplace call scenario where a project deliverable is delayed by 2 days and needs calm communication." },
];

const DEPTH_OPTIONS: { key: "quick" | "balanced" | "deep"; label: string; style: StudioResponseStyle; thinking: StudioThinkingLevel }[] = [
  { key: "quick", label: "Quick Revision", style: "concise", thinking: "low" },
  { key: "balanced", label: "Placement Ready", style: "guided", thinking: "medium" },
  { key: "deep", label: "Deep Mastery", style: "exam_ready", thinking: "high" },
];

function labFromParams(templateSlug: string | null, mode?: StudioMode | null): LabKey {
  if (templateSlug === "answer-code-reviewer" || templateSlug === "spoken-english-mentor" || mode === "reviewer") {
    return "reviewer";
  }
  if (templateSlug === "interview-roleplay-studio" || mode === "roleplay") {
    return "roleplay";
  }
  if (templateSlug === "aptitude-reasoning-lab" || templateSlug === "concept-deep-dive" || templateSlug === "system-design-whiteboard" || mode === "deep_dive" || mode === "socratic") {
    return "aptitude";
  }
  return "flashcards";
}

function sanitizeErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.message.includes("SQLSTATE") || err.message.includes("select * from")) {
      return "Study Lab is completing database setup. Please try again in a moment.";
    }
    return err.message;
  }
  return fallback;
}

export function StudioWorkbench() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialThreadId = searchParams.get("threadId");
  const initialTemplate = searchParams.get("template");
  const initialPrompt = searchParams.get("prompt");
  const contextType = searchParams.get("contextType") as StudioThread["context_type"] | null;
  const contextRefId = searchParams.get("contextId");

  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<StudioTemplate[]>([]);
  const [threads, setThreads] = useState<StudioThread[]>([]);
  const [activeThread, setActiveThread] = useState<StudioThread | null>(null);
  const [activeLab, setActiveLab] = useState<LabKey>(() => labFromParams(initialTemplate));
  const [historyOpen, setHistoryOpen] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [packSearch, setPackSearch] = useState("");

  // Structured tool inputs
  const [topicInput, setTopicInput] = useState(initialPrompt ?? "");
  const [notesInput, setNotesInput] = useState("");
  const [showNotesBox, setShowNotesBox] = useState(false);
  const [depth, setDepth] = useState<"quick" | "balanced" | "deep">("balanced");

  // Reviewer inputs
  const [reviewType, setReviewType] = useState<(typeof REVIEW_TYPES)[number]["key"]>("interview");
  const [draftText, setDraftText] = useState("");
  const [targetRole, setTargetRole] = useState("");

  // Interview Drill inputs
  const [scenarioKey, setScenarioKey] = useState(SCENARIO_PRESETS[0].key);
  const [scenarioContext, setScenarioContext] = useState("");
  const [drillAnswer, setDrillAnswer] = useState("");

  const currentLab = useMemo(() => LABS.find((l) => l.key === activeLab) ?? LABS[0], [activeLab]);
  const currentTemplate = useMemo(
    () => templates.find((t) => t.slug === currentLab.templateSlug) ?? null,
    [templates, currentLab.templateSlug]
  );
  const filteredThreads = useMemo(() => {
    const q = packSearch.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => t.title.toLowerCase().includes(q));
  }, [threads, packSearch]);

  const openThread = useCallback(async (id: number) => {
    try {
      const res = await api.get<{ thread: StudioThread }>(`/learning-centre/studio/threads/${id}`);
      setActiveThread(res.thread);
      setActiveLab(labFromParams(res.thread.template_slug, res.thread.mode));
      setError(null);
    } catch (err) {
      setError(sanitizeErrorMessage(err, "Could not open saved study pack."));
    }
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{
        templates: StudioTemplate[];
        threads: StudioThread[];
      }>("/learning-centre/studio");

      setTemplates(res.templates ?? []);
      setThreads(res.threads ?? []);
      if ((res.threads ?? []).length > 0 && window.innerWidth >= 1024) {
        setHistoryOpen(true);
      }

      if (initialThreadId && !Number.isNaN(Number(initialThreadId))) {
        await openThread(Number(initialThreadId));
      } else if (contextType && contextRefId) {
        const created = await api.post<{ thread: StudioThread }>("/learning-centre/studio/threads", {
          template_slug: initialTemplate ?? "flashcard-quiz-forge",
          context_type: contextType,
          context_ref_id: Number(contextRefId),
        });
        setActiveThread(created.thread);
        setActiveLab(labFromParams(created.thread.template_slug, created.thread.mode));
        setThreads((prev) => [created.thread, ...prev]);
      } else if (initialTemplate) {
        setActiveLab(labFromParams(initialTemplate));
      }
    } catch (err) {
      setError(sanitizeErrorMessage(err, "Could not load Study Lab right now."));
    } finally {
      setLoading(false);
    }
  }, [contextRefId, contextType, initialTemplate, initialThreadId, openThread]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  const switchLab = (key: LabKey) => {
    setActiveLab(key);
    setActiveThread(null);
    setError(null);
    setDrillAnswer("");
  };

  const resetCurrentLab = () => {
    setActiveThread(null);
    setError(null);
    setDrillAnswer("");
  };

  const runStructuredGeneration = async ({
    prompt,
    title,
    contextTitle,
    contextExcerpt,
    reuseThread,
  }: {
    prompt: string;
    title: string;
    contextTitle?: string;
    contextExcerpt?: string;
    reuseThread?: StudioThread | null;
  }) => {
    if (generating || !prompt.trim()) return;
    setGenerating(true);
    setError(null);

    const depthCfg = DEPTH_OPTIONS.find((d) => d.key === depth) ?? DEPTH_OPTIONS[1];

    try {
      let thread = reuseThread ?? null;
      if (!thread) {
        const created = await api.post<{ thread: StudioThread }>("/learning-centre/studio/threads", {
          template_slug: currentTemplate?.slug ?? currentLab.templateSlug,
          title: title.slice(0, 110),
          mode: currentLab.mode,
          thinking_level: depthCfg.thinking,
          response_style: depthCfg.style,
          temperature: currentTemplate?.default_temperature ?? 0.5,
          ...(contextExcerpt?.trim()
            ? {
                context_type: "custom",
                context_title: contextTitle ?? "Attached Study Notes",
                context_excerpt: contextExcerpt.trim().slice(0, 3500),
              }
            : {}),
        });
        thread = created.thread;
        router.replace(`/dashboard/learning-centre/studio?threadId=${thread.id}`);
      }

      const res = await api.post<{
        thread: StudioThread;
        user_message: StudioMessage;
        model_message: StudioMessage;
      }>(`/learning-centre/studio/threads/${thread.id}/messages`, {
        message: prompt.trim().slice(0, 4000),
      });

      const nextMessages = [...(thread.messages ?? []), res.user_message, res.model_message];
      const updated: StudioThread = { ...thread, ...res.thread, messages: nextMessages };
      setActiveThread(updated);
      setThreads((prev) => [res.thread, ...prev.filter((t) => t.id !== res.thread.id)]);
      setHistoryOpen(true);
    } catch (err) {
      setError(sanitizeErrorMessage(err, "Could not complete that request. Please try again."));
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateFlashcards = (overrideTopic?: string) => {
    const topic = (overrideTopic ?? topicInput).trim();
    if (!topic && !notesInput.trim() && !activeThread?.context_excerpt) return;
    if (overrideTopic) setTopicInput(overrideTopic);

    const subject = topic || activeThread?.context_title || "Attached study notes";
    const prompt = `Build an interactive revision study pack (4-5 flip flashcards, 3 placement MCQs with 4 options each, and key takeaways) for: ${subject}.`;

    void runStructuredGeneration({
      prompt,
      title: `Flashcards: ${subject}`,
      contextTitle: "Pasted Study Notes",
      contextExcerpt: notesInput,
      reuseThread: activeThread?.context_excerpt ? activeThread : null,
    });
  };

  const handleReviewDraft = () => {
    const draft = draftText.trim();
    if (!draft) return;
    const typeLabel = REVIEW_TYPES.find((r) => r.key === reviewType)?.label ?? "Draft";
    const roleLine = targetRole.trim() ? `Target role / context: ${targetRole.trim()}\n` : "";
    const prompt = `Review type: ${typeLabel}\n${roleLine}\nStudent submission:\n${draft}\n\nProvide structured strengths, concrete gaps to fix, and a polished 10/10 rewrite.`;

    void runStructuredGeneration({
      prompt,
      title: `Review: ${typeLabel}${targetRole.trim() ? ` (${targetRole.trim()})` : ""}`,
    });
  };

  const handleStartDrill = () => {
    const preset = SCENARIO_PRESETS.find((s) => s.key === scenarioKey) ?? SCENARIO_PRESETS[0];
    const extra = scenarioContext.trim() ? ` Candidate context: ${scenarioContext.trim()}.` : "";
    const prompt = `${preset.prompt}${extra} Do not give the candidate answer yet — present only the realistic interviewer prompt and 3 key evaluation signals in key_takeaways.`;

    void runStructuredGeneration({
      prompt,
      title: `Drill: ${preset.label}`,
    });
  };

  const handleEvaluateDrill = () => {
    const ans = drillAnswer.trim();
    if (!ans || !activeThread) return;
    setDrillAnswer("");
    const prompt = `Candidate's response:\n${ans}\n\nEvaluate this response structurally: list Strengths, Missing Signals / Gaps, and an Upgraded 10/10 Sample Answer.`;

    void runStructuredGeneration({
      prompt,
      title: activeThread.title,
      reuseThread: activeThread,
    });
  };

  const handleGenerateAptitude = (overrideTopic?: string) => {
    const topic = (overrideTopic ?? topicInput).trim();
    if (!topic) return;
    if (overrideTopic) setTopicInput(overrideTopic);

    const prompt = `Create a structured placement Aptitude & Concept pack for "${topic}": present the fastest mental model or shortcut, common exam traps, 3 revision flashcards, and 3 practice MCQs.`;
    void runStructuredGeneration({
      prompt,
      title: `Lab: ${topic}`,
    });
  };

  const handleDeleteThread = async (id: number) => {
    try {
      await api.delete(`/learning-centre/studio/threads/${id}`);
      setThreads((prev) => prev.filter((t) => t.id !== id));
      if (activeThread?.id === id) {
        resetCurrentLab();
      }
    } catch {
      /* ignore */
    }
  };

  const togglePin = async (t: StudioThread) => {
    try {
      const res = await api.patch<{ thread: StudioThread }>(`/learning-centre/studio/threads/${t.id}`, { pinned: !t.pinned });
      setThreads((prev) =>
        prev
          .map((row) => (row.id === t.id ? { ...row, pinned: res.thread.pinned } : row))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      );
    } catch {
      /* ignore */
    }
  };

  const copyMarkdown = async (msg: StudioMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      /* ignore */
    }
  };

  if (loading) {
    return (
      <div className="flex h-[460px] items-center justify-center gap-2.5 rounded-3xl border border-border-subtle bg-surface text-xs font-semibold text-text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent-primary" />
        Loading Study Lab…
      </div>
    );
  }

  const messages = activeThread?.messages ?? [];
  const modelMessages = messages.filter((m) => m.role === "model");
  const latestResult = modelMessages[modelMessages.length - 1] ?? null;

  const isRoleplayAwaitingAnswer = activeLab === "roleplay" && modelMessages.length === 1;
  const isRoleplayEvaluated = activeLab === "roleplay" && modelMessages.length >= 2;
  const reviewMeta = REVIEW_TYPES.find((r) => r.key === reviewType) ?? REVIEW_TYPES[0];

  return (
    <div className="space-y-5">
      {/* ── Top Lab Switcher + Saved Packs Toggle ──────────────────────── */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid flex-1 grid-cols-2 lg:grid-cols-4 gap-2.5">
            {LABS.map((lab) => {
              const Icon = lab.icon;
              const selected = activeLab === lab.key;
              return (
                <button
                  key={lab.key}
                  type="button"
                  onClick={() => switchLab(lab.key)}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl border p-3 text-left transition-all",
                    selected
                      ? "border-accent-primary/45 bg-surface shadow-card ring-1 ring-accent-primary/25"
                      : "border-border-subtle bg-surface/65 hover:border-border-strong hover:bg-surface"
                  )}
                >
                  <HpIconTile icon={Icon} tone={lab.tone} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-xs font-extrabold", selected ? "text-primary" : "text-text-secondary group-hover:text-primary")}>
                      {lab.shortTitle}
                    </p>
                    <p className="hidden sm:block truncate text-3xs text-text-muted">
                      {selected ? "Active lab" : "Switch tool"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className={hpBtn("secondary", "md", "shrink-0 self-start lg:self-stretch")}
          >
            {historyOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            <span>Saved Packs</span>
            <span className="rounded-full bg-elevated px-2 py-0.5 text-3xs font-extrabold text-primary">
              {threads.length}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ── Main 2-Zone Layout ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className={cn("space-y-5 order-2 lg:order-1", historyOpen ? "lg:col-span-8 xl:col-span-9" : "lg:col-span-12")}>
          {/* Grounded Context Banner (from Articles / Speaking / Listening) */}
          {activeThread?.context_title && (
            <HpCard spotlight={false} className="border-indigo-500/25 bg-indigo-500/[0.05] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <HpIconTile icon={BookOpen} tone="indigo" size="md" />
                <div className="min-w-0">
                  <p className="text-3xs font-bold uppercase tracking-wider text-accent-primary">
                    Grounded Study Material
                  </p>
                  <p className="truncate text-sm font-extrabold text-primary">{activeThread.context_title}</p>
                </div>
              </div>
              {messages.length === 0 && (
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => handleGenerateFlashcards(activeThread.context_title ?? undefined)}
                  className={hpBtn("primary", "sm", "shrink-0")}
                >
                  {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                  Build Flashcards &amp; Quiz
                </button>
              )}
            </HpCard>
          )}

          {/* ── Setup Form (shown when starting fresh OR editing inputs) ─── */}
          {(!latestResult || isRoleplayAwaitingAnswer) && (
            <HpCard featured className="p-5 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <HpIconTile icon={currentLab.icon} tone={currentLab.tone} size="lg" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <HpPill tone={currentLab.tone} size="sm">
                        Interactive Lab
                      </HpPill>
                    </div>
                    <h2 className="mt-1 text-lg sm:text-xl font-extrabold tracking-tight text-primary">
                      {currentLab.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-text-secondary max-w-2xl leading-relaxed">
                      {currentLab.tagline}
                    </p>
                  </div>
                </div>
              </div>

              {/* LAB 1: FLASHCARD & QUIZ FORGE */}
              {activeLab === "flashcards" && (
                <div className="space-y-4 border-t border-border-subtle pt-5">
                  <div className="space-y-2">
                    <label htmlFor="lab-topic" className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                      Topic or Syllabus Unit
                    </label>
                    <input
                      id="lab-topic"
                      value={topicInput}
                      onChange={(e) => setTopicInput(e.target.value.slice(0, 200))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleGenerateFlashcards();
                        }
                      }}
                      placeholder="e.g. ACID properties & Database Transactions, React Hooks, OS Deadlocks..."
                      className="w-full rounded-xl border border-border-strong bg-elevated/80 px-4 py-3 text-sm font-medium text-primary placeholder:text-text-muted focus:border-accent-primary focus:bg-surface focus:outline-none transition-all"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-3xs font-bold uppercase tracking-wider text-text-muted mr-1">Popular topics:</span>
                    {FLASHCARD_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={generating}
                        onClick={() => handleGenerateFlashcards(preset)}
                        className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-elevated/70 px-3 py-1 text-2xs font-semibold text-text-secondary hover:border-amber-500/45 hover:text-primary transition-all"
                      >
                        <Zap className="h-3 w-3 text-amber-500" />
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowNotesBox((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-2xs font-bold text-accent-primary hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {showNotesBox ? "Hide pasted lecture notes" : "+ Paste lecture notes or syllabus excerpt (optional)"}
                    </button>
                    {showNotesBox && (
                      <textarea
                        value={notesInput}
                        onChange={(e) => setNotesInput(e.target.value.slice(0, 3500))}
                        rows={4}
                        placeholder="Paste your class notes, definitions, or reading excerpt here to turn them into flashcards..."
                        className="w-full rounded-xl border border-border-subtle bg-elevated px-3.5 py-2.5 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
                      />
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated p-1 self-start">
                      {DEPTH_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setDepth(opt.key)}
                          className={cn(
                            "rounded-lg px-3 py-1.5 text-2xs font-bold transition-all",
                            depth === opt.key ? "bg-surface text-primary shadow-subtle" : "text-text-muted hover:text-primary"
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={generating || (!topicInput.trim() && !notesInput.trim())}
                      onClick={() => handleGenerateFlashcards()}
                      className={hpBtn("primary", "lg")}
                    >
                      {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
                      {generating ? "Generating Pack…" : currentLab.ctaLabel}
                    </button>
                  </div>
                </div>
              )}

              {/* LAB 2: ANSWER & CODE REVIEWER */}
              {activeLab === "reviewer" && (
                <div className="space-y-4 border-t border-border-subtle pt-5">
                  <div className="space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wider text-text-muted">What are we reviewing?</span>
                    <div className="flex flex-wrap gap-2">
                      {REVIEW_TYPES.map((rt) => (
                        <button
                          key={rt.key}
                          type="button"
                          onClick={() => setReviewType(rt.key)}
                          className={cn(
                            "rounded-xl border px-3 py-1.5 text-2xs font-bold transition-all",
                            reviewType === rt.key
                              ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                              : "border-border-subtle bg-elevated text-text-secondary hover:text-primary"
                          )}
                        >
                          {rt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="review-role" className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                      Target Role or Context (Optional)
                    </label>
                    <input
                      id="review-role"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value.slice(0, 120))}
                      placeholder="e.g. SDE Intern at Product Company, Data Analyst, Campus HR Round..."
                      className="w-full rounded-xl border border-border-subtle bg-elevated/80 px-3.5 py-2.5 text-xs font-medium text-primary placeholder:text-text-muted focus:border-accent-primary focus:bg-surface focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label htmlFor="review-draft" className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                        Your Draft / Code
                      </label>
                      <span className="font-mono text-3xs text-text-muted">{draftText.length}/3500</span>
                    </div>
                    <textarea
                      id="review-draft"
                      rows={6}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value.slice(0, 3500))}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && draftText.trim().length >= 10 && !generating) {
                          e.preventDefault();
                          handleReviewDraft();
                        }
                      }}
                      placeholder={reviewMeta.placeholder}
                      className={cn(
                        "w-full rounded-xl border border-border-strong bg-elevated/80 px-4 py-3 text-sm text-primary placeholder:text-text-muted focus:border-accent-primary focus:bg-surface focus:outline-none transition-all",
                        reviewType === "code" ? "font-mono text-xs" : "font-medium"
                      )}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="hidden sm:inline text-3xs font-medium text-text-muted">Tip: Press Ctrl + Enter to submit</span>
                    <button
                      type="button"
                      disabled={generating || draftText.trim().length < 10}
                      onClick={handleReviewDraft}
                      className={hpBtn("primary", "lg", "ml-auto")}
                    >
                      {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                      {generating ? "Reviewing Draft…" : currentLab.ctaLabel}
                    </button>
                  </div>
                </div>
              )}

              {/* LAB 3: INTERVIEW & CALL DRILL */}
              {activeLab === "roleplay" && !isRoleplayAwaitingAnswer && (
                <div className="space-y-4 border-t border-border-subtle pt-5">
                  <div className="space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wider text-text-muted">Choose a Scenario</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {SCENARIO_PRESETS.map((sc) => (
                        <button
                          key={sc.key}
                          type="button"
                          onClick={() => setScenarioKey(sc.key)}
                          className={cn(
                            "rounded-xl border px-3.5 py-3 text-left text-xs font-bold transition-all",
                            scenarioKey === sc.key
                              ? "border-sky-500/50 bg-sky-500/12 text-sky-700 dark:text-sky-300 shadow-subtle"
                              : "border-border-subtle bg-elevated/70 text-text-secondary hover:text-primary"
                          )}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="drill-ctx" className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                      Your Project / Role Context (Optional)
                    </label>
                    <input
                      id="drill-ctx"
                      value={scenarioContext}
                      onChange={(e) => setScenarioContext(e.target.value.slice(0, 180))}
                      placeholder="e.g. Built a real-time chat app with Next.js + Redis, targeting Backend Intern..."
                      className="w-full rounded-xl border border-border-subtle bg-elevated/80 px-3.5 py-2.5 text-xs font-medium text-primary placeholder:text-text-muted focus:border-accent-primary focus:bg-surface focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={generating}
                      onClick={handleStartDrill}
                      className={hpBtn("primary", "lg")}
                    >
                      {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessagesSquare className="h-4 w-4" />}
                      {generating ? "Preparing Scenario…" : currentLab.ctaLabel}
                    </button>
                  </div>
                </div>
              )}

              {/* LAB 3 STEP 2: SCENARIO PROMPT + ANSWER SUBMISSION */}
              {activeLab === "roleplay" && isRoleplayAwaitingAnswer && latestResult && (
                <div className="space-y-4 border-t border-border-subtle pt-5">
                  <div className="rounded-2xl border border-sky-500/25 bg-sky-500/[0.06] p-4 space-y-3">
                    <p className="text-3xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                      Interviewer Prompt
                    </p>
                    <div className="prose-sm max-w-none text-primary">
                      <MarkdownRenderer content={latestResult.content} />
                    </div>
                    {(latestResult.structured_payload?.key_takeaways?.length ?? 0) > 0 && (
                      <div className="border-t border-sky-500/20 pt-2.5 space-y-1">
                        <p className="text-3xs font-bold uppercase tracking-wider text-text-muted">Signals to Hit</p>
                        <ul className="space-y-1">
                          {latestResult.structured_payload!.key_takeaways!.map((sig, i) => (
                            <li key={i} className="text-2xs font-medium text-text-secondary flex items-start gap-1.5">
                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sky-500 mt-0.5" />
                              <span>{sig}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label htmlFor="drill-answer" className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                        Your Response
                      </label>
                      <span className="font-mono text-3xs text-text-muted">{drillAnswer.length}/3000</span>
                    </div>
                    <textarea
                      id="drill-answer"
                      rows={5}
                      value={drillAnswer}
                      onChange={(e) => setDrillAnswer(e.target.value.slice(0, 3000))}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && drillAnswer.trim().length >= 10 && !generating) {
                          e.preventDefault();
                          handleEvaluateDrill();
                        }
                      }}
                      placeholder="Write how you would answer this in the interview or call..."
                      className="w-full rounded-xl border border-border-strong bg-elevated/80 px-4 py-3 text-sm font-medium text-primary placeholder:text-text-muted focus:border-accent-primary focus:bg-surface focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onClick={resetCurrentLab} className={hpBtn("secondary", "md")}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Change Scenario
                    </button>
                    <button
                      type="button"
                      disabled={generating || drillAnswer.trim().length < 10}
                      onClick={handleEvaluateDrill}
                      className={hpBtn("primary", "lg")}
                    >
                      {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      {generating ? "Evaluating…" : "Evaluate My Response"}
                    </button>
                  </div>
                </div>
              )}

              {/* LAB 4: APTITUDE & CONCEPT LAB */}
              {activeLab === "aptitude" && (
                <div className="space-y-4 border-t border-border-subtle pt-5">
                  <div className="space-y-2">
                    <label htmlFor="apt-topic" className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                      Quant, Reasoning, or Core CS Topic
                    </label>
                    <input
                      id="apt-topic"
                      value={topicInput}
                      onChange={(e) => setTopicInput(e.target.value.slice(0, 200))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleGenerateAptitude();
                        }
                      }}
                      placeholder="e.g. Probability & Bayes shortcuts, N+1 SQL bottlenecks, Syllogisms..."
                      className="w-full rounded-xl border border-border-strong bg-elevated/80 px-4 py-3 text-sm font-medium text-primary placeholder:text-text-muted focus:border-accent-primary focus:bg-surface focus:outline-none transition-all"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-3xs font-bold uppercase tracking-wider text-text-muted mr-1">High-yield picks:</span>
                    {APTITUDE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={generating}
                        onClick={() => handleGenerateAptitude(preset)}
                        className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-elevated/70 px-3 py-1 text-2xs font-semibold text-text-secondary hover:border-indigo-500/45 hover:text-primary transition-all"
                      >
                        <Zap className="h-3 w-3 text-indigo-500" />
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated p-1 self-start">
                      {DEPTH_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setDepth(opt.key)}
                          className={cn(
                            "rounded-lg px-3 py-1.5 text-2xs font-bold transition-all",
                            depth === opt.key ? "bg-surface text-primary shadow-subtle" : "text-text-muted hover:text-primary"
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={generating || !topicInput.trim()}
                      onClick={() => handleGenerateAptitude()}
                      className={hpBtn("primary", "lg")}
                    >
                      {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Compass className="h-4 w-4" />}
                      {generating ? "Building Pack…" : currentLab.ctaLabel}
                    </button>
                  </div>
                </div>
              )}
            </HpCard>
          )}

          {/* ── Generating Status Banner ─────────────────────────────────── */}
          {generating && (
            <HpCard spotlight={false} role="status" className="border-accent-primary/30 bg-accent-primary/[0.04] p-4 flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-primary/15 text-accent-primary">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-primary">Building your {currentLab.shortTitle} pack…</p>
                <p className="text-2xs text-text-secondary">Structuring flashcards, placement checks, and crisp takeaways.</p>
              </div>
            </HpCard>
          )}

          {/* ── Structured Result Workspace ──────────────────────────────── */}
          {latestResult && !isRoleplayAwaitingAnswer && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <HpCard featured className="p-5 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <HpIconTile icon={currentLab.icon} tone={currentLab.tone} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <HpPill tone={currentLab.tone} size="sm">
                          {currentLab.shortTitle}
                        </HpPill>
                        {isRoleplayEvaluated && (
                          <HpPill tone="emerald" size="sm">
                            Evaluated
                          </HpPill>
                        )}
                      </div>
                      <h3 className="mt-1 truncate text-base sm:text-lg font-extrabold text-primary">
                        {activeThread?.title ?? currentLab.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyMarkdown(latestResult)}
                      className={hpBtn("secondary", "sm")}
                    >
                      {copiedId === latestResult.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedId === latestResult.id ? "Copied" : "Copy Notes"}
                    </button>
                    <button type="button" onClick={resetCurrentLab} className={hpBtn("primary", "sm")}>
                      <Plus className="h-3.5 w-3.5" />
                      New {currentLab.shortTitle}
                    </button>
                  </div>
                </div>

                {/* Structured Artifacts first for Flashcards/Quiz, or Summary/Critique */}
                {activeLab === "flashcards" ? (
                  <>
                    <StructuredArtifacts payload={latestResult.structured_payload} />
                    {latestResult.content && (
                      <div className="rounded-2xl border border-border-subtle bg-elevated/50 p-4 sm:p-5">
                        <p className="mb-2 text-3xs font-extrabold uppercase tracking-wider text-text-muted">
                          Concept Summary
                        </p>
                        <div className="prose-sm max-w-none text-primary">
                          <MarkdownRenderer content={latestResult.content} />
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {latestResult.content && (
                      <div className="prose-sm max-w-none text-primary">
                        <MarkdownRenderer content={latestResult.content} />
                      </div>
                    )}
                    <StructuredArtifacts payload={latestResult.structured_payload} />
                  </>
                )}
              </HpCard>
            </motion.div>
          )}
        </section>

        {/* ── Collapsible Saved Packs Rail ───────────────────────────────── */}
        {historyOpen && (
          <aside className="order-1 lg:order-2 lg:col-span-4 xl:col-span-3">
            <HpCard spotlight={false} className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary">
                  <History className="h-3.5 w-3.5 text-accent-primary" />
                  Saved Study Packs
                </span>
                <button type="button" onClick={resetCurrentLab} className={hpBtn("soft", "sm")}>
                  <Plus className="h-3 w-3" />
                  New
                </button>
              </div>

              {threads.length > 4 && (
                <input
                  type="search"
                  value={packSearch}
                  onChange={(e) => setPackSearch(e.target.value)}
                  placeholder="Filter saved packs..."
                  aria-label="Filter saved study packs"
                  className="w-full rounded-xl border border-border-subtle bg-elevated px-3 py-1.5 text-2xs font-medium text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
                />
              )}

              {threads.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-subtle p-5 text-center space-y-1">
                  <Layers className="mx-auto h-5 w-5 text-text-muted" />
                  <p className="text-xs font-bold text-primary">No saved packs yet</p>
                  <p className="text-3xs text-text-muted">
                    Generate flashcards, review a draft, or run an interview drill to save it here.
                  </p>
                </div>
              ) : filteredThreads.length === 0 ? (
                <p className="py-4 text-center text-2xs text-text-muted">No saved packs match &ldquo;{packSearch}&rdquo;.</p>
              ) : (
                <div className="space-y-1.5 max-h-[360px] lg:max-h-[540px] overflow-y-auto pr-0.5">
                  {filteredThreads.map((t) => {
                    const isCurrent = activeThread?.id === t.id;
                    const labKey = labFromParams(t.template_slug, t.mode);
                    const labMeta = LABS.find((l) => l.key === labKey) ?? LABS[0];
                    return (
                      <div
                        key={t.id}
                        className={cn(
                          "group flex items-center gap-2 rounded-xl px-2.5 py-2.5 transition-colors",
                          isCurrent ? "bg-accent-primary/10 ring-1 ring-accent-primary/30" : "hover:bg-elevated"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => void openThread(t.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-xs font-bold text-primary">{t.title}</p>
                          <p className="truncate text-3xs text-text-muted">{labMeta.shortTitle}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => void togglePin(t)}
                          aria-label={t.pinned ? "Unpin pack" : "Pin pack"}
                          className={cn(
                            "p-1 rounded-md transition-opacity",
                            t.pinned ? "text-amber-500 opacity-100" : "text-text-muted opacity-0 group-hover:opacity-100 hover:text-primary"
                          )}
                        >
                          <Pin className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteThread(t.id)}
                          aria-label="Delete pack"
                          className="p-1 rounded-md text-text-muted opacity-0 group-hover:opacity-100 hover:text-rose-500 transition-opacity"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </HpCard>
          </aside>
        )}
      </div>
    </div>
  );
}
