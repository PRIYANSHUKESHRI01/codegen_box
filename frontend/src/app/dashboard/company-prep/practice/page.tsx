"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Eye,
  EyeOff,
  Flag,
  Headphones,
  Layers,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  MessagesSquare,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Unlock,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Wordmark } from "@/components/brand/Logo";
import { RoomBackdrop } from "@/components/dashboard/interviews/room/RoomBackdrop";
import { StudyProctorGate, type StudySittingContext } from "@/components/proctoring/StudyProctorGate";
import { DifficultyBadge } from "@/components/problems/DifficultyBadge";
import { proctoredSolveHref, solveHref } from "@/components/practice/SolveButton";
import { categoryMeta } from "@/components/company-prep/categoryMeta";
import { hpEase } from "@/components/portal/kit";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { api, ApiError } from "@/lib/api";
import { curatedPracticeHref, splitQuestion } from "@/lib/companyPrep";
import { useAuthGuard } from "@/lib/useAuthGuard";
import {
  companyPracticeHref,
  filterQuestionsByTrack,
  groupQuestionsByPaperSet,
  isQuestionPracticed,
  parsePrepQuestion,
  trackFromRoundName,
  type PracticeTrack,
  type PrepQuestion,
} from "@/lib/companyPrepPractice";
import { speak, stopSpeaking } from "@/lib/vocabulary/speak";
import { cn } from "@/lib/utils";
import type { CompanyPrepDetail, CompanyPrepUserAttempt } from "@/types/companyPrep";

export default function CompanyPrepPracticePage() {
  return (
    <Suspense fallback={<SessionLoader label="Loading PYQ practice list..." />}>
      <CompanyPrepPracticeContent />
    </Suspense>
  );
}

interface LocalDraft {
  selectedOption: string | null;
  responseText: string;
  checked: boolean;
  isCorrect: boolean | null;
  solutionVisible: boolean;
}

const TRACK_TABS: { id: PracticeTrack; label: string; shortLabel: string; icon: typeof ListChecks }[] = [
  { id: "all", label: "All PYQs", shortLabel: "All", icon: ListChecks },
  { id: "technical", label: "Aptitude & Technical", shortLabel: "Aptitude & Tech", icon: Cpu },
  { id: "coding", label: "Coding Assessment", shortLabel: "Coding", icon: Code2 },
  { id: "communication", label: "Communication & Verbal", shortLabel: "Communication", icon: Headphones },
  { id: "voice-sets", label: "AI-Scored Voice Sets", shortLabel: "AI Voice", icon: Mic },
  { id: "hr", label: "Technical & HR Interview", shortLabel: "Interview & HR", icon: MessagesSquare },
];

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function CompanyPrepPracticeContent() {
  const { status } = useAuthGuard(["user"]);
  const searchParams = useSearchParams();
  const companySlug = searchParams.get("company") || "accenture";
  const roundFilter = searchParams.get("round") || null;
  const trackParam = (searchParams.get("track") as PracticeTrack | null) ?? (roundFilter ? trackFromRoundName(roundFilter) : "all");
  const modeParam = searchParams.get("mode") === "test" ? "test" : "practice";
  const initialProctored = searchParams.get("proctored") !== "0";
  const initialQid = Number(searchParams.get("qid") || 0) || null;
  const initialView = searchParams.get("view") === "studio" ? "studio" : "list";
  const initialLockRound = searchParams.get("lockRound") === "1";
  const initialSetParam = Number(searchParams.get("set") || 0) || null;

  const backHref = `/dashboard/company-prep/view?company=${encodeURIComponent(companySlug)}`;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<CompanyPrepDetail | null>(null);

  const [activeTrack, setActiveTrack] = useState<PracticeTrack>(trackParam);
  const [activeRoundFilter, setActiveRoundFilter] = useState<string | null>(roundFilter);
  const [proctored, setProctored] = useState<boolean>(initialProctored);
  const [activeView, setActiveView] = useState<"list" | "studio">(initialView);
  const [studioQid, setStudioQid] = useState<number | null>(initialQid);
  const [studioMode, setStudioMode] = useState<"practice" | "test">(modeParam);
  const [selectedSet, setSelectedSet] = useState<number | "all" | null>(initialSetParam);
  const [proctoredActive, setProctoredActive] = useState(false);

  const isRoundLocked = (initialLockRound || Boolean(activeRoundFilter)) && activeTrack !== "all";

  useEffect(() => {
    setActiveTrack(trackParam);
    setActiveRoundFilter(roundFilter);
    setProctored(initialProctored);
    setActiveView(initialView);
    setStudioQid(initialQid);
    setStudioMode(modeParam);
    setSelectedSet(initialSetParam);
  }, [trackParam, roundFilter, initialProctored, initialView, initialQid, modeParam, initialSetParam]);

  useEffect(() => {
    if (status !== "ready") return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .get<CompanyPrepDetail>(`/company-prep/${encodeURIComponent(companySlug)}`)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : "Could not load PYQ practice pack.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [status, companySlug]);

  const handleTrackChange = useCallback(
    (nextTrack: PracticeTrack) => {
      if (isRoundLocked) return;
      setActiveTrack(nextTrack);
      setActiveRoundFilter(null);
      setSelectedSet(null);
      setActiveView("list");
      setStudioQid(null);
      if (typeof window !== "undefined") {
        const nextUrl = companyPracticeHref(companySlug, {
          track: nextTrack,
          mode: nextTrack === "technical" ? "test" : "practice",
          proctored,
        });
        window.history.replaceState(window.history.state, "", nextUrl);
      }
    },
    [companySlug, proctored, isRoundLocked]
  );

  const handleClearRoundFilter = useCallback(() => {
    if (isRoundLocked) return;
    setActiveRoundFilter(null);
    if (typeof window !== "undefined") {
      const nextUrl = companyPracticeHref(companySlug, {
        track: activeTrack,
        mode: studioMode,
        proctored,
      });
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [companySlug, activeTrack, studioMode, proctored, isRoundLocked]);

  const handleSetChange = useCallback(
    (nextSet: number | "all") => {
      setSelectedSet(nextSet);
      if (typeof window !== "undefined") {
        const nextUrl = companyPracticeHref(companySlug, {
          track: activeTrack,
          round: activeRoundFilter,
          mode: studioMode,
          proctored,
          lockRound: isRoundLocked,
          setNumber: typeof nextSet === "number" ? nextSet : null,
        });
        window.history.replaceState(window.history.state, "", nextUrl);
      }
    },
    [companySlug, activeTrack, activeRoundFilter, studioMode, proctored, isRoundLocked]
  );

  const handleToggleProctored = useCallback(
    (next: boolean) => {
      setProctored(next);
      if (typeof window !== "undefined") {
        const nextUrl = companyPracticeHref(companySlug, {
          track: activeTrack,
          round: activeRoundFilter,
          mode: studioMode,
          proctored: next,
          lockRound: isRoundLocked,
          setNumber: typeof selectedSet === "number" ? selectedSet : null,
        });
        window.history.replaceState(window.history.state, "", nextUrl);
      }
    },
    [companySlug, activeTrack, activeRoundFilter, studioMode, isRoundLocked, selectedSet]
  );

  const handleAttemptSaved = useCallback((questionId: number, attempt: CompanyPrepUserAttempt) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        prep_questions: prev.prep_questions.map((q) =>
          q.id === questionId ? { ...q, user_attempt: attempt } : q
        ),
      };
    });
  }, []);

  if (status !== "ready" || loading) {
    return <SessionLoader label="Loading PYQ practice pack..." />;
  }

  if (error || !data) {
    return (
      <DashboardShell role="user" title="PYQ Practice Explorer" back={{ href: backHref, label: "Company PYQs" }}>
        <div role="alert" className="mx-auto max-w-md space-y-4 rounded-2xl border border-rose-500/25 bg-rose-500/[0.05] p-8 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-500" aria-hidden />
          <p className="text-sm font-bold text-primary">{error ?? "Company pack not found."}</p>
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to {companySlug} PYQs
          </Link>
        </div>
      </DashboardShell>
    );
  }

  const allQuestions = data.prep_questions ?? [];
  const baseTrackQuestions = (() => {
    let list =
      activeTrack === "all"
        ? (() => {
            const nonCoding = allQuestions.filter((q) => q.category !== "Coding" && !q.problem_slug);
            return nonCoding.length > 0 ? nonCoding : allQuestions;
          })()
        : filterQuestionsByTrack(allQuestions, activeTrack);

    if (activeRoundFilter) {
      const narrowed = list.filter((q) => q.round_name === activeRoundFilter);
      if (narrowed.length > 0) list = narrowed;
    }
    return list;
  })();

  const availableSets = groupQuestionsByPaperSet(baseTrackQuestions);
  const resolvedSetNumber: number | "all" =
    availableSets.length <= 1
      ? "all"
      : selectedSet === "all"
        ? "all"
        : typeof selectedSet === "number" && availableSets.some((s) => s.setNumber === selectedSet)
          ? selectedSet
          : availableSets[0].setNumber;

  const studioQuestions =
    resolvedSetNumber === "all"
      ? baseTrackQuestions
      : baseTrackQuestions.filter((q) => (q.set_number && q.set_number > 0 ? q.set_number : 1) === resolvedSetNumber);

  const trackMeta = TRACK_TABS.find((t) => t.id === activeTrack) ?? TRACK_TABS[0];
  const activeSetMeta = typeof resolvedSetNumber === "number" ? availableSets.find((s) => s.setNumber === resolvedSetNumber) ?? null : null;
  const shellTitle = `${data.company.name} · ${activeRoundFilter ?? trackMeta.label}`;
  const currentListUrl = companyPracticeHref(companySlug, {
    track: activeTrack,
    round: activeRoundFilter,
    mode: studioMode,
    proctored,
    lockRound: isRoundLocked,
    setNumber: typeof resolvedSetNumber === "number" ? resolvedSetNumber : null,
  });

  const openQuestionInStudio = (qid: number | null, modeOverride?: "practice" | "test") => {
    setStudioQid(qid);
    if (modeOverride) setStudioMode(modeOverride);
    setActiveView("studio");
  };

  const exitStudioToList = () => {
    setProctoredActive(false);
    setActiveView("list");
    setStudioQid(null);
  };

  return (
    <DashboardShell
      role="user"
      title={shellTitle}
      subtitle="Browse every paper set & question first, then solve in single-camera proctored or free practice mode"
      hideChrome={activeView === "studio" && proctored && proctoredActive}
      fullBleed={activeView === "studio" && proctored && proctoredActive}
      back={{ href: backHref, label: `${data.company.name} PYQs` }}
    >
      {activeView === "list" ? (
        <QuestionListExplorer
          detail={data}
          activeTrack={activeTrack}
          roundFilter={activeRoundFilter}
          isRoundLocked={isRoundLocked}
          paperSets={availableSets}
          activeSet={resolvedSetNumber}
          proctored={proctored}
          backHref={backHref}
          listReturnTo={currentListUrl}
          onTrackChange={handleTrackChange}
          onSetChange={handleSetChange}
          onClearRoundFilter={handleClearRoundFilter}
          onToggleProctored={handleToggleProctored}
          onStartQuestion={(qid, modeOverride) => openQuestionInStudio(qid, modeOverride)}
        />
      ) : proctored ? (
        <StudyProctorGate
          kind="company_pyq"
          subject={companySlug}
          backHref={currentListUrl}
          fullBleed
          onActiveChange={setProctoredActive}
        >
          {(sitting) => (
            <StudioWorkspace
              companySlug={companySlug}
              companyName={data.company.name}
              roundLabel={activeSetMeta ? `${activeRoundFilter ?? trackMeta.label} (${activeSetMeta.label})` : (activeRoundFilter ?? trackMeta.label)}
              mode={studioMode}
              questions={studioQuestions}
              allQuestions={allQuestions}
              initialQid={studioQid}
              listReturnTo={currentListUrl}
              sitting={sitting}
              onBackToList={exitStudioToList}
              onAttemptSaved={handleAttemptSaved}
            />
          )}
        </StudyProctorGate>
      ) : (
        <StudioWorkspace
          companySlug={companySlug}
          companyName={data.company.name}
          roundLabel={activeSetMeta ? `${activeRoundFilter ?? trackMeta.label} (${activeSetMeta.label})` : (activeRoundFilter ?? trackMeta.label)}
          mode={studioMode}
          questions={studioQuestions}
          allQuestions={allQuestions}
          initialQid={studioQid}
          listReturnTo={currentListUrl}
          onBackToList={exitStudioToList}
          onAttemptSaved={handleAttemptSaved}
        />
      )}
    </DashboardShell>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * LIST-FIRST QUESTION EXPLORER
 * ═══════════════════════════════════════════════════════════════════════════ */

function QuestionListExplorer({
  detail,
  activeTrack,
  roundFilter,
  isRoundLocked,
  paperSets,
  activeSet,
  proctored,
  backHref,
  listReturnTo,
  onTrackChange,
  onSetChange,
  onClearRoundFilter,
  onToggleProctored,
  onStartQuestion,
}: {
  detail: CompanyPrepDetail;
  activeTrack: PracticeTrack;
  roundFilter: string | null;
  isRoundLocked: boolean;
  paperSets: ReturnType<typeof groupQuestionsByPaperSet>;
  activeSet: number | "all";
  proctored: boolean;
  backHref: string;
  listReturnTo: string;
  onTrackChange: (track: PracticeTrack) => void;
  onSetChange: (nextSet: number | "all") => void;
  onClearRoundFilter: () => void;
  onToggleProctored: (proctored: boolean) => void;
  onStartQuestion: (qid: number | null, mode?: "practice" | "test") => void;
}) {
  const { company, prep_questions: allQuestions, recommended_problems: recommended, practice_suite } = detail;
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState<number | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "solved" | "pending">("all");

  useEffect(() => {
    setSearch("");
    setYearFilter("all");
    setStatusFilter("all");
  }, [activeTrack, activeSet]);

  const speakingPrompts = practice_suite?.speaking_prompts ?? [];

  const trackCounts: Record<PracticeTrack, number> = useMemo(
    () => ({
      all: allQuestions.length,
      technical: filterQuestionsByTrack(allQuestions, "technical").length,
      coding: filterQuestionsByTrack(allQuestions, "coding").length,
      communication: filterQuestionsByTrack(allQuestions, "communication").length,
      "voice-sets": speakingPrompts.length,
      hr: filterQuestionsByTrack(allQuestions, "hr").length,
    }),
    [allQuestions, speakingPrompts.length]
  );

  const trackQuestions = useMemo(() => {
    if (activeTrack === "voice-sets") return [];
    const base = filterQuestionsByTrack(allQuestions, activeTrack);
    const roundScoped = roundFilter
      ? (() => {
          const narrowed = base.filter((q) => q.round_name === roundFilter);
          return narrowed.length > 0 ? narrowed : base;
        })()
      : base;
    if (activeSet === "all" || paperSets.length <= 1) return roundScoped;
    return roundScoped.filter((q) => (q.set_number && q.set_number > 0 ? q.set_number : 1) === activeSet);
  }, [allQuestions, activeTrack, roundFilter, activeSet, paperSets.length]);

  const years = useMemo(
    () => Array.from(new Set(trackQuestions.map((q) => q.asked_year))).sort((a, b) => b - a),
    [trackQuestions]
  );

  const filteredQuestions = useMemo(() => {
    const tokens = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return trackQuestions.filter((q) => {
      if (yearFilter !== "all" && q.asked_year !== yearFilter) return false;
      const done = isQuestionPracticed(q);
      if (statusFilter === "solved" && !done) return false;
      if (statusFilter === "pending" && done) return false;
      if (tokens.length > 0) {
        const hay = `${q.question} ${q.round_name ?? ""} ${q.category} ${q.asked_year}`.toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
  }, [trackQuestions, yearFilter, statusFilter, search]);

  const filteredVoiceSets = useMemo(() => {
    const tokens = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return speakingPrompts.filter((sp) => {
      const passed = sp.best_score !== null && sp.best_score >= 70;
      if (statusFilter === "solved" && !passed) return false;
      if (statusFilter === "pending" && passed) return false;
      if (tokens.length > 0) {
        const hay = `${sp.title} ${sp.category} ${sp.difficulty}`.toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
  }, [speakingPrompts, search, statusFilter]);

  const codingSlugs = useMemo(
    () =>
      (activeTrack === "coding" ? trackQuestions : allQuestions)
        .map((q) => q.problem?.slug ?? q.problem_slug)
        .filter((s): s is string => Boolean(s)),
    [activeTrack, trackQuestions, allQuestions]
  );

  const firstUnsolvedCodingSlug =
    trackQuestions.find((q) => q.problem?.available && !q.problem.solved)?.problem?.slug ?? codingSlugs[0] ?? null;

  const startCodingHref = firstUnsolvedCodingSlug
    ? proctored
      ? proctoredSolveHref(firstUnsolvedCodingSlug, listReturnTo, { slugs: codingSlugs, company: company.name })
      : solveHref(firstUnsolvedCodingSlug, listReturnTo)
    : null;

  const doneCount =
    activeTrack === "voice-sets"
      ? speakingPrompts.filter((s) => s.best_score !== null).length
      : trackQuestions.filter(isQuestionPracticed).length;
  const totalCount = activeTrack === "voice-sets" ? speakingPrompts.length : trackQuestions.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const recommendedSlugs = recommended.filter((p) => p.available).map((p) => p.problem_slug);
  const fullArenaHref = curatedPracticeHref(Array.from(new Set([...codingSlugs, ...recommendedSlugs])), company.name);

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      {/* Top Track Switcher + Mode Toggle Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: hpEase }}
        className="rounded-[26px] border border-border-subtle bg-surface p-5 shadow-[var(--hp-edge),var(--hp-shadow)] sm:p-6 space-y-5"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={backHref}
                className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-elevated px-3 py-1 text-3xs font-bold text-text-secondary transition-colors hover:border-indigo-500/40 hover:text-primary"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden />
                {company.name} Hub
              </Link>
              <span className="tabular rounded-full bg-indigo-500/10 px-3 py-1 text-3xs font-extrabold text-indigo-700 dark:text-indigo-300">
                {doneCount}/{totalCount} completed ({pct}%)
              </span>
              {roundFilter && !isRoundLocked && (
                <button
                  type="button"
                  onClick={onClearRoundFilter}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-3xs font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                >
                  <span>Round: {roundFilter}</span>
                  <X className="h-3 w-3" aria-hidden />
                </button>
              )}
              {isRoundLocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-3xs font-bold text-violet-700 dark:text-violet-300">
                  <Lock className="h-3 w-3" aria-hidden />
                  Dedicated Round Focus
                </span>
              )}
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-primary sm:text-xl">
              {roundFilter ?? TRACK_TABS.find((t) => t.id === activeTrack)?.label}
              {typeof activeSet === "number" && paperSets.length > 1 ? ` · Set ${activeSet}` : ""} — Choose a Question to Solve
            </h2>
            <p className="text-xs text-text-muted">
              {paperSets.length > 1
                ? "Select any year-wise paper set below, inspect its questions, or launch the complete paper under proctoring."
                : "Browse all questions below and click Solve on any question you want to attempt, or launch the full sequential session."}
            </p>
          </div>

          {/* Right Controls: Proctored vs Free Mode + Launch Full Round */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {activeTrack !== "voice-sets" && (
              <div
                role="group"
                aria-label="Practice mode"
                className="inline-flex rounded-xl border border-border-subtle bg-elevated/80 p-1"
              >
                <button
                  type="button"
                  onClick={() => onToggleProctored(true)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-2xs font-bold transition-all",
                    proctored
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-text-secondary hover:text-primary"
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                  Proctored (Single-Cam)
                </button>
                <button
                  type="button"
                  onClick={() => onToggleProctored(false)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-2xs font-bold transition-all",
                    !proctored
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-text-secondary hover:text-primary"
                  )}
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden />
                  Free Practice
                </button>
              </div>
            )}

            {activeTrack === "coding" && startCodingHref ? (
              <Link
                href={startCodingHref}
                className="hp-btn-sheen inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:-translate-y-0.5"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
                {proctored ? "Start Coding Pack (Proctored)" : "Start Coding Pack (Free)"}
              </Link>
            ) : activeTrack !== "voice-sets" && trackQuestions.length > 0 ? (
              <button
                type="button"
                onClick={() => onStartQuestion(null, activeTrack === "technical" ? "test" : "practice")}
                className="hp-btn-sheen inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:-translate-y-0.5"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
                {typeof activeSet === "number" && paperSets.length > 1
                  ? `Start Set ${activeSet} Paper (${trackQuestions.length} Qs)`
                  : `Start Sequential (${trackQuestions.length} Qs)`}
              </button>
            ) : null}
          </div>
        </div>

        {/* Cross-Round Track Tabs — strictly hidden when user opened a dedicated Round (e.g. Round 1 only) */}
        {!isRoundLocked && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {TRACK_TABS.filter((t) => trackCounts[t.id] > 0).map((tab) => {
              const Icon = tab.icon;
              const active = activeTrack === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTrackChange(tab.id)}
                  className={cn(
                    "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all",
                    active
                      ? "border-transparent bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-[0_8px_20px_-8px_rgba(99,102,241,0.7)]"
                      : "border-border-subtle bg-elevated/60 text-text-secondary hover:border-indigo-500/40 hover:text-primary"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  <span>{tab.shortLabel}</span>
                  <span
                    className={cn(
                      "tabular rounded-full px-1.5 py-0.5 text-3xs font-extrabold",
                      active ? "bg-white/20 text-white" : "bg-surface text-text-muted"
                    )}
                  >
                    {trackCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Year-Wise Paper Set Selector (rendered cleanly when round has 2+ paper sets) */}
        {activeTrack !== "voice-sets" && paperSets.length > 1 && (
          <div className="space-y-2.5 border-t border-border-subtle/80 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-3xs font-extrabold uppercase tracking-[0.12em] text-text-muted">
                <Layers className="h-3.5 w-3.5 text-indigo-500" aria-hidden />
                Year-Wise Exam Paper Sets ({paperSets.length} Sets)
              </span>
              <button
                type="button"
                onClick={() => onSetChange("all")}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 text-3xs font-bold transition-colors",
                  activeSet === "all"
                    ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    : "border-border-subtle bg-elevated/60 text-text-muted hover:text-primary"
                )}
              >
                Show All {paperSets.reduce((sum, s) => sum + s.total, 0)} Questions
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {paperSets.map((set) => {
                const selected = activeSet === set.setNumber;
                return (
                  <button
                    key={set.setNumber}
                    type="button"
                    onClick={() => onSetChange(set.setNumber)}
                    className={cn(
                      "group relative flex cursor-pointer flex-col justify-between gap-2 overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-200",
                      selected
                        ? "border-indigo-500 bg-indigo-500/[0.08] shadow-[0_12px_26px_-14px_rgba(99,102,241,0.55)] ring-1 ring-indigo-500/30"
                        : "border-border-subtle bg-elevated/45 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:bg-surface"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-3xs font-extrabold uppercase tracking-wider",
                          selected
                            ? "bg-indigo-600 text-white"
                            : "bg-surface text-text-secondary ring-1 ring-inset ring-border-subtle"
                        )}
                      >
                        Set {set.setNumber}
                      </span>
                      <span className="tabular text-3xs font-bold text-text-muted">
                        {set.total} {set.total === 1 ? "Q" : "Qs"}
                      </span>
                    </div>
                    <div>
                      <p className={cn("text-xs font-extrabold", selected ? "text-primary" : "text-text-secondary group-hover:text-primary")}>
                        {set.year > 0 ? `${set.year} Drive Paper` : set.label}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface ring-1 ring-inset ring-border-subtle">
                          <div
                            style={{ width: `${set.pct}%` }}
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                          />
                        </div>
                        <span className="tabular text-3xs font-bold text-text-muted">
                          {set.completed}/{set.total}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Search & Filter Row */}
        <div className="flex flex-col gap-3 border-t border-border-subtle/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter questions by title, topic, or keyword..."
              className="h-10 w-full rounded-xl border border-border-subtle bg-elevated/60 pl-10 pr-9 text-xs text-primary placeholder:text-text-muted focus:border-indigo-500/60 focus:bg-surface focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["all", "pending", "solved"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "cursor-pointer rounded-lg border px-2.5 py-1.5 text-2xs font-bold capitalize transition-colors",
                  statusFilter === s
                    ? "border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300"
                    : "border-border-subtle bg-elevated/50 text-text-muted hover:text-primary"
                )}
              >
                {s === "all" ? "All Status" : s === "pending" ? "Unsolved" : "Completed"}
              </button>
            ))}

            {years.length > 1 && (
              <select
                aria-label="Filter by year"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value === "all" ? "all" : Number(e.target.value))}
                className="h-8 cursor-pointer rounded-lg border border-border-subtle bg-elevated/60 px-2.5 text-2xs font-bold text-primary focus:outline-none"
              >
                <option value="all">All Years</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </motion.div>

      {/* AI-SCORED VOICE SETS LIST */}
      {activeTrack === "voice-sets" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredVoiceSets.map((sp, i) => {
            const estSeconds = Math.max(15, Math.round((sp.word_count / 130) * 60));
            return (
              <motion.div
                key={sp.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.03 }}
                className="group flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/45 hover:shadow-[0_18px_36px_-22px_rgba(245,158,11,0.45)]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-3xs font-bold text-amber-700 dark:text-amber-300">
                      <Mic className="h-3 w-3" aria-hidden />
                      {sp.category}
                    </span>
                    <span className="rounded-full border border-border-subtle bg-elevated px-2.5 py-0.5 text-3xs font-bold capitalize text-text-secondary">
                      {sp.difficulty} · {sp.word_count}w (~{estSeconds}s)
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-primary group-hover:text-amber-600 dark:group-hover:text-amber-300 transition-colors">
                    {sp.title}
                  </h3>
                </div>

                <div className="flex items-center justify-between border-t border-border-subtle pt-3">
                  {sp.best_score !== null ? (
                    <span className="inline-flex items-center gap-1 text-2xs font-bold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                      Best Score: {sp.best_score}% ({sp.attempt_count} tries)
                    </span>
                  ) : (
                    <span className="text-2xs text-text-muted">Instant AI Pronunciation &amp; WPM Scoring</span>
                  )}

                  <Link
                    href={`/dashboard/learning-centre/speaking/session?promptId=${sp.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-500 to-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all hover:-translate-y-0.5"
                  >
                    Practice Now
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* STANDARD & CODING PYQ LIST */}
      {activeTrack !== "voice-sets" && (
        <>
          {filteredQuestions.length === 0 ? (
            <div className="rounded-2xl border border-border-subtle bg-surface p-10 text-center space-y-2">
              <p className="text-sm font-bold text-primary">No questions match these filters.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setYearFilter("all");
                  setStatusFilter("all");
                }}
                className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <ul className="space-y-3">
              {filteredQuestions.map((q, idx) => {
                const parsed = parsePrepQuestion(q);
                const { title, preview } = splitQuestion(q.question);
                const meta = categoryMeta(q.category);
                const CatIcon = meta.icon;
                const solved = Boolean(q.problem?.solved);
                const practiced = isQuestionPracticed(q);
                const codingSlug = q.problem?.slug ?? q.problem_slug ?? null;
                const isCoding = parsed.kind === "coding" && codingSlug && q.problem?.available;

                const codingActionHref = isCoding
                  ? proctored
                    ? proctoredSolveHref(codingSlug, listReturnTo, { slugs: codingSlugs, company: company.name })
                    : solveHref(codingSlug, listReturnTo)
                  : null;

                return (
                  <motion.li
                    key={q.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(idx, 10) * 0.025 }}
                    className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-4 shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-500/45 hover:shadow-[0_16px_34px_-22px_rgba(79,70,229,0.5)] sm:p-5"
                  >
                    <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1 transition-all group-hover:w-1.5", meta.bar)} />

                    <div className="flex flex-col justify-between gap-4 pl-2 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="tabular flex h-6 min-w-6 items-center justify-center rounded-md bg-elevated px-1.5 font-mono text-3xs font-extrabold text-text-muted ring-1 ring-inset ring-border-subtle">
                            #{idx + 1}
                          </span>
                          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-bold ring-1 ring-inset", meta.soft)}>
                            <CatIcon className="h-3 w-3" aria-hidden />
                            {q.category}
                          </span>
                          {q.round_name && (
                            <span className="rounded-full bg-elevated px-2.5 py-0.5 text-3xs font-bold text-text-secondary">
                              {q.round_name}
                            </span>
                          )}
                          <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-3xs font-bold text-sky-700 ring-1 ring-inset ring-sky-500/25 dark:text-sky-300">
                            {q.asked_year}
                          </span>
                          {parsed.kind === "communication" && (
                            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-3xs font-bold text-amber-700 dark:text-amber-300">
                              {parsed.subType}
                            </span>
                          )}
                          {isCoding && q.problem && (
                            <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold text-indigo-700 dark:text-indigo-300">
                              {q.problem.sample_count} sample · {q.problem.total_cases} total cases
                            </span>
                          )}
                          {solved || (practiced && q.user_attempt?.is_correct !== false) ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" aria-hidden />
                              {solved ? "Solved" : "Completed"}
                            </span>
                          ) : practiced && q.user_attempt?.is_correct === false ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2 py-0.5 text-3xs font-bold text-rose-600 dark:text-rose-300">
                              <XCircle className="h-3 w-3" aria-hidden />
                              Attempted
                            </span>
                          ) : null}
                        </div>

                        <h3 className="text-sm font-extrabold leading-snug text-primary group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                          {title}
                        </h3>
                        {preview && <p className="line-clamp-2 text-xs text-text-muted">{preview}</p>}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {codingActionHref ? (
                          <Link
                            href={codingActionHref}
                            className="hp-btn-sheen inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:-translate-y-0.5"
                          >
                            {proctored ? <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> : <Code2 className="h-3.5 w-3.5" aria-hidden />}
                            {solved ? "Solve Again" : proctored ? "Solve (Proctored)" : "Solve in Editor"}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onStartQuestion(q.id, "practice")}
                            className="hp-btn-sheen inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:-translate-y-0.5"
                          >
                            {proctored && <ShieldCheck className="h-3.5 w-3.5" aria-hidden />}
                            {practiced ? "Practice Again" : "Solve Question"}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}

          {/* In Coding track, also surface the curated Recommended DSA Problems */}
          {activeTrack === "coding" && recommended.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-border-subtle">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-primary">
                    Frequently Tested DSA Picks for {company.name} ({recommended.length})
                  </h3>
                  <p className="text-2xs text-text-muted">Additional high-frequency coding problems recommended for {company.name}</p>
                </div>
                <Link href={fullArenaHref} className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300">
                  Open in Practice Arena <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {recommended
                  .filter((p) => p.available)
                  .map((p) => {
                    const href = proctored
                      ? proctoredSolveHref(p.problem_slug, listReturnTo, { slugs: codingSlugs, company: company.name })
                      : solveHref(p.problem_slug, listReturnTo);
                    return (
                      <Link
                        key={p.problem_slug}
                        href={href}
                        className="group flex flex-col justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-subtle transition-all hover:-translate-y-1 hover:border-indigo-500/45"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            {p.difficulty && <DifficultyBadge difficulty={p.difficulty.toLowerCase() as "easy" | "medium" | "hard"} />}
                            {p.solved && (
                              <span className="inline-flex items-center gap-1 text-3xs font-bold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" /> Solved
                              </span>
                            )}
                          </div>
                          <h4 className="text-xs font-bold text-primary group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                            {p.title ?? p.problem_slug}
                          </h4>
                          {p.topic_tag && <p className="text-3xs text-text-muted">{p.topic_tag}</p>}
                        </div>
                        <span className="inline-flex items-center gap-1 text-2xs font-bold text-indigo-600 dark:text-indigo-300">
                          {proctored ? "Solve (Proctored)" : "Solve in Editor"}
                          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </Link>
                    );
                  })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * INTERACTIVE STUDIO WORKSPACE (SINGLE-CAM PROCTORED OR FREE)
 * ═══════════════════════════════════════════════════════════════════════════ */

function StudioWorkspace({
  companySlug,
  companyName,
  roundLabel,
  mode,
  questions,
  allQuestions,
  initialQid,
  listReturnTo,
  sitting,
  onBackToList,
  onAttemptSaved,
}: {
  companySlug: string;
  companyName: string;
  roundLabel: string;
  mode: "practice" | "test";
  questions: PrepQuestion[];
  allQuestions: PrepQuestion[];
  initialQid: number | null;
  listReturnTo: string;
  sitting?: StudySittingContext;
  onBackToList: () => void;
  onAttemptSaved: (questionId: number, attempt: CompanyPrepUserAttempt) => void;
}) {
  const isProctored = Boolean(sitting?.sittingId);

  const initialIdx = useMemo(() => {
    if (!initialQid) return 0;
    const found = questions.findIndex((q) => q.id === initialQid);
    return found >= 0 ? found : 0;
  }, [questions, initialQid]);

  const [index, setIndex] = useState(initialIdx);
  const [flagged, setFlagged] = useState<Set<number>>(() => new Set());
  const [drafts, setDrafts] = useState<Record<number, LocalDraft>>(() => {
    const init: Record<number, LocalDraft> = {};
    for (const q of questions) {
      init[q.id] = {
        selectedOption: mode === "practice" ? (q.user_attempt?.selected_option ?? null) : null,
        responseText: mode === "practice" ? (q.user_attempt?.response_text ?? "") : "",
        checked: false,
        isCorrect: null,
        solutionVisible: false,
      };
    }
    return init;
  });

  const [stage, setStage] = useState<"active" | "submitting" | "finished">("active");
  const [savingOne, setSavingOne] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const totalTestSeconds = mode === "test" ? Math.max(300, questions.length * 120) : 0;
  const [speakingAudio, setSpeakingAudio] = useState(false);
  const [hidePromptText, setHidePromptText] = useState(false);
  const [listeningMic, setListeningMic] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  const codingSlugs = useMemo(
    () =>
      (questions.some((q) => q.category === "Coding") ? questions : allQuestions)
        .map((q) => q.problem?.slug ?? q.problem_slug)
        .filter((s): s is string => Boolean(s)),
    [questions, allQuestions]
  );

  const current = questions[index];
  const parsed = useMemo(() => parsePrepQuestion(current), [current]);
  const draft = drafts[current.id] ?? {
    selectedOption: null,
    responseText: "",
    checked: false,
    isCorrect: null,
    solutionVisible: false,
  };

  useEffect(() => {
    if (stage !== "active") return;
    const t = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [stage]);

  useEffect(() => {
    stopSpeaking();
    setSpeakingAudio(false);
    setHidePromptText(parsed.kind === "communication" && parsed.listenFirst);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        /* ignore */
      }
      setListeningMic(false);
    }
  }, [current.id, parsed]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          /* ignore */
        }
      }
    };
  }, []);

  const updateDraft = useCallback((qid: number, patch: Partial<LocalDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [qid]: {
        ...(prev[qid] ?? {
          selectedOption: null,
          responseText: "",
          checked: false,
          isCorrect: null,
          solutionVisible: false,
        }),
        ...patch,
      },
    }));
  }, []);

  const persistSingle = useCallback(
    async (q: PrepQuestion, nextDraft: LocalDraft) => {
      setSavingOne(true);
      setSubmitError(null);
      try {
        const res = await api.post<{ attempt: CompanyPrepUserAttempt }>(
          `/company-prep/${encodeURIComponent(companySlug)}/questions/${q.id}/attempt`,
          {
            mode: isProctored ? "proctored" : "inline",
            sitting_id: sitting?.sittingId ?? undefined,
            selected_option: nextDraft.selectedOption,
            response_text: nextDraft.responseText.trim() || null,
            is_correct: nextDraft.isCorrect,
          }
        );
        onAttemptSaved(q.id, res.attempt);
      } catch (err) {
        if (sitting?.sittingRefused(err)) {
          sitting.restart();
          return;
        }
        setSubmitError(err instanceof ApiError ? err.message : "Could not save attempt.");
      } finally {
        setSavingOne(false);
      }
    },
    [companySlug, isProctored, sitting, onAttemptSaved]
  );

  const handleCheckCurrentMcq = async () => {
    if (parsed.kind !== "mcq" || !draft.selectedOption) return;
    const isCorrect = parsed.correctKey ? draft.selectedOption === parsed.correctKey : null;
    const next: LocalDraft = { ...draft, checked: true, isCorrect, solutionVisible: true };
    updateDraft(current.id, next);
    await persistSingle(current, next);
  };

  const handleMarkPracticed = async () => {
    const next: LocalDraft = { ...draft, checked: true, isCorrect: true, solutionVisible: true };
    updateDraft(current.id, next);
    await persistSingle(current, next);
  };

  const handleFinishSession = useCallback(async () => {
    if (stage !== "active") return;
    setStage("submitting");
    setSubmitError(null);

    const payloadAttempts: {
      question_id: number;
      selected_option: string | null;
      response_text: string | null;
      is_correct: boolean | null;
    }[] = [];

    const gradedDrafts = { ...drafts };

    for (const q of questions) {
      const p = parsePrepQuestion(q);
      const d = gradedDrafts[q.id];
      if (!d) continue;

      if (p.kind === "mcq" && d.selectedOption) {
        const right = p.correctKey ? d.selectedOption === p.correctKey : d.isCorrect;
        gradedDrafts[q.id] = { ...d, checked: true, isCorrect: right, solutionVisible: true };
        payloadAttempts.push({
          question_id: q.id,
          selected_option: d.selectedOption,
          response_text: null,
          is_correct: right,
        });
      } else if ((p.kind === "communication" || p.kind === "behavioral") && (d.checked || d.responseText.trim().length > 0)) {
        gradedDrafts[q.id] = { ...d, checked: true, isCorrect: true, solutionVisible: true };
        payloadAttempts.push({
          question_id: q.id,
          selected_option: null,
          response_text: d.responseText.trim() || "Practiced in studio",
          is_correct: true,
        });
      }
    }

    setDrafts(gradedDrafts);

    try {
      if (payloadAttempts.length > 0) {
        const res = await api.post<{ attempts: (CompanyPrepUserAttempt & { question_id: number })[] }>(
          `/company-prep/${encodeURIComponent(companySlug)}/practice-session/submit`,
          {
            mode: isProctored ? "proctored" : "inline",
            sitting_id: sitting?.sittingId ?? undefined,
            complete_sitting: true,
            attempts: payloadAttempts,
          }
        );
        res.attempts.forEach((a) => onAttemptSaved(a.question_id, a));
      }
      sitting?.end();
      setStage("finished");
    } catch (err) {
      if (sitting?.sittingRefused(err)) {
        sitting.restart();
        return;
      }
      sitting?.end();
      setSubmitError(err instanceof ApiError ? err.message : "Saved locally — server sync failed.");
      setStage("finished");
    }
  }, [stage, drafts, questions, companySlug, isProctored, sitting, onAttemptSaved]);

  useEffect(() => {
    if (mode === "test" && stage === "active" && totalTestSeconds > 0 && elapsedSeconds >= totalTestSeconds) {
      void handleFinishSession();
    }
  }, [mode, stage, totalTestSeconds, elapsedSeconds, handleFinishSession]);

  const toggleDictation = () => {
    if (listeningMic && recognitionRef.current) {
      recognitionRef.current.stop();
      setListeningMic(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSubmitError("Live speech-to-text is available in Chrome/Edge. You can still speak aloud and type your notes below.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      const baseText = draft.responseText ? `${draft.responseText.trim()} ` : "";
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        updateDraft(current.id, { responseText: `${baseText}${transcript}`.trim() });
      };
      rec.onerror = () => setListeningMic(false);
      rec.onend = () => setListeningMic(false);
      recognitionRef.current = rec;
      rec.start();
      setListeningMic(true);
      setSubmitError(null);
    } catch {
      setListeningMic(false);
    }
  };

  const handlePlayAudio = (text: string) => {
    if (speakingAudio) {
      stopSpeaking();
      setSpeakingAudio(false);
      return;
    }
    setSpeakingAudio(true);
    speak(text);
    window.setTimeout(() => setSpeakingAudio(false), Math.min(18000, Math.max(2500, text.length * 75)));
  };

  const toggleFlag = (qid: number) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(qid)) next.delete(qid);
      else next.add(qid);
      return next;
    });
  };

  const handleExitToList = () => {
    sitting?.end();
    onBackToList();
  };

  const scorecard = useMemo(() => {
    let mcqTotal = 0;
    let mcqAttempted = 0;
    let mcqCorrect = 0;
    let practicedTotal = 0;

    for (const q of questions) {
      const p = parsePrepQuestion(q);
      const d = drafts[q.id];
      if (p.kind === "mcq") {
        mcqTotal += 1;
        if (d?.selectedOption) mcqAttempted += 1;
        if (d?.isCorrect === true) mcqCorrect += 1;
      }
      if (d?.checked || (d?.responseText?.trim().length ?? 0) > 0 || (p.kind === "mcq" && d?.selectedOption)) {
        practicedTotal += 1;
      }
    }

    const accuracy = mcqTotal > 0 ? Math.round((mcqCorrect / mcqTotal) * 100) : Math.round((practicedTotal / questions.length) * 100);
    return { mcqTotal, mcqAttempted, mcqCorrect, practicedTotal, accuracy };
  }, [questions, drafts]);

  if (stage === "finished") {
    return (
      <div className={cn("relative flex min-h-0 flex-1 flex-col overflow-y-auto", isProctored ? "bg-page p-4 sm:p-8" : "py-4")}>
        {isProctored && <RoomBackdrop />}
        <div className="relative z-10 mx-auto w-full max-w-4xl space-y-6 pb-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[26px] border border-border-subtle bg-surface/95 p-6 shadow-card backdrop-blur-md sm:p-8"
          >
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg">
                  <Trophy className="h-7 w-7" aria-hidden />
                </span>
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                    {isProctored ? "Proctored Practice Completed · No Dual Phone" : "Practice Session Completed"}
                  </span>
                  <h2 className="mt-1 text-xl font-extrabold text-primary">
                    {companyName} · {roundLabel}
                  </h2>
                  <p className="text-xs text-text-muted">
                    Time spent: {formatClock(elapsedSeconds)} · {scorecard.practicedTotal}/{questions.length} questions completed
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (sitting?.sittingId) sitting.restart();
                    else {
                      setStage("active");
                      setElapsedSeconds(0);
                      setIndex(0);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-xs font-bold text-primary hover:border-indigo-500/45"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  Retake Session
                </button>
                <button
                  type="button"
                  onClick={handleExitToList}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                  Back to Question List
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-border-subtle bg-elevated/60 p-4 text-center">
                <p className="tabular text-2xl font-black text-primary">{scorecard.accuracy}%</p>
                <p className="mt-0.5 text-2xs font-semibold text-text-muted">{scorecard.mcqTotal > 0 ? "MCQ Accuracy" : "Completion"}</p>
              </div>
              <div className="rounded-2xl border border-border-subtle bg-elevated/60 p-4 text-center">
                <p className="tabular text-2xl font-black text-primary">
                  {scorecard.practicedTotal}/{questions.length}
                </p>
                <p className="mt-0.5 text-2xs font-semibold text-text-muted">Practiced</p>
              </div>
              <div className="rounded-2xl border border-border-subtle bg-elevated/60 p-4 text-center">
                <p className="tabular text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {scorecard.mcqTotal > 0 ? `${scorecard.mcqCorrect}/${scorecard.mcqTotal}` : "—"}
                </p>
                <p className="mt-0.5 text-2xs font-semibold text-text-muted">MCQs Correct</p>
              </div>
              <div className="rounded-2xl border border-border-subtle bg-elevated/60 p-4 text-center">
                <p className="tabular text-2xl font-black text-primary">{formatClock(elapsedSeconds)}</p>
                <p className="mt-0.5 text-2xs font-semibold text-text-muted">Duration</p>
              </div>
            </div>
          </motion.div>

          {/* Solution Review */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-primary">Question-by-Question Review &amp; Verified Solutions</h3>
            {questions.map((q, qi) => {
              const p = parsePrepQuestion(q);
              const d = drafts[q.id];
              return (
                <div key={q.id} className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-primary">
                      Q{qi + 1} · {q.round_name ?? q.category} ({q.asked_year})
                    </span>
                    {p.kind === "mcq" && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-3xs font-bold",
                          d?.isCorrect === true
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            : d?.selectedOption
                              ? "bg-rose-500/12 text-rose-600 dark:text-rose-300"
                              : "bg-elevated text-text-muted"
                        )}
                      >
                        {d?.isCorrect === true ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" /> Correct ({d.selectedOption})
                          </>
                        ) : d?.selectedOption ? (
                          <>
                            <XCircle className="h-3 w-3" /> Picked {d.selectedOption} · Answer {p.correctKey ?? "—"}
                          </>
                        ) : (
                          "Skipped"
                        )}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-xs font-semibold leading-relaxed text-primary">{q.question}</p>
                  {d?.responseText?.trim() && (
                    <div className="rounded-xl border border-border-subtle bg-elevated/60 p-3 text-xs text-text-secondary">
                      <span className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Your Practice Response</span>
                      {d.responseText}
                    </div>
                  )}
                  {q.answer_notes && (
                    <div className="whitespace-pre-wrap rounded-xl border border-indigo-500/15 bg-indigo-500/[0.04] p-3.5 font-mono text-2xs leading-relaxed text-text-secondary">
                      {q.answer_notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative flex min-h-0 flex-1 flex-col", isProctored ? "overflow-hidden bg-page" : "mx-auto w-full max-w-5xl space-y-5 pb-12")}>
      {isProctored && <RoomBackdrop />}

      {isProctored && (
        <header className="relative z-10 shrink-0 border-b border-border-subtle/80 bg-surface/85 px-4 py-3 pr-56 backdrop-blur-md sm:px-8 sm:pr-60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Wordmark className="text-xl" />
              <span className="hidden h-5 w-px bg-border-strong sm:block" aria-hidden />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-xs font-extrabold text-primary">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden />
                  <span className="truncate">
                    {companyName} · {roundLabel}
                  </span>
                </p>
                <p className="flex items-center gap-1.5 text-3xs font-semibold text-emerald-600 dark:text-emerald-300">
                  <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden />
                  Single-Camera Proctored · No Dual-Phone Required
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated/70 px-3 py-1.5 font-mono text-xs font-bold text-primary">
                <Clock className="h-3.5 w-3.5 text-indigo-500" aria-hidden />
                {mode === "test" ? formatClock(Math.max(0, totalTestSeconds - elapsedSeconds)) : formatClock(elapsedSeconds)}
              </span>
              <button
                type="button"
                onClick={() => void handleFinishSession()}
                disabled={stage === "submitting"}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
              >
                {stage === "submitting" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trophy className="h-3.5 w-3.5" />}
                Finish &amp; Review
              </button>
              <button
                type="button"
                onClick={handleExitToList}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-border-strong bg-surface px-3 py-2 text-xs font-bold text-text-secondary hover:text-primary"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden />
                <span className="hidden sm:inline">Question List</span>
              </button>
            </div>
          </div>
        </header>
      )}

      <div className={cn("relative z-10 flex-1 min-h-0 overflow-y-auto", isProctored ? "px-4 py-6 sm:px-8" : "")}>
        <div className="mx-auto max-w-5xl space-y-5">
          {!isProctored && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-subtle">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleExitToList}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated px-3 py-1.5 text-2xs font-bold text-primary hover:border-indigo-500/40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                  Question List
                </button>
                <div>
                  <h2 className="text-sm font-extrabold text-primary">
                    {companyName} · {roundLabel}
                  </h2>
                  <p className="text-2xs text-text-muted">Free practice mode</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleFinishSession()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm"
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden />
                Finish &amp; Review
              </button>
            </div>
          )}

          {/* Question Palette Strip */}
          <div className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-border-subtle bg-surface/95 p-3 shadow-subtle [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="mr-1 shrink-0 text-3xs font-extrabold uppercase tracking-wider text-text-muted">
              Questions ({questions.length})
            </span>
            {questions.map((q, qi) => {
              const d = drafts[q.id];
              const active = qi === index;
              const isFlag = flagged.has(q.id);
              const done = d?.checked || Boolean(d?.selectedOption) || Boolean(d?.responseText?.trim());
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setIndex(qi)}
                  className={cn(
                    "relative flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl px-2 font-mono text-xs font-bold transition-all",
                    active
                      ? "bg-indigo-500 text-white shadow-sm ring-2 ring-indigo-500/30"
                      : d?.isCorrect === true
                        ? "bg-emerald-500/15 text-emerald-700 ring-1 ring-inset ring-emerald-500/30 dark:text-emerald-300"
                        : d?.isCorrect === false
                          ? "bg-rose-500/15 text-rose-600 ring-1 ring-inset ring-rose-500/30 dark:text-rose-300"
                          : done
                            ? "bg-indigo-500/12 text-indigo-700 ring-1 ring-inset ring-indigo-500/25 dark:text-indigo-300"
                            : "bg-elevated text-text-secondary hover:text-primary"
                  )}
                >
                  {qi + 1}
                  {isFlag && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500" aria-label="Flagged" />}
                </button>
              );
            })}
          </div>

          {submitError && (
            <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
              {submitError}
            </div>
          )}

          {/* Active Question Card */}
          <div className="space-y-5 rounded-[26px] border border-border-subtle bg-surface/95 p-5 shadow-card backdrop-blur-md sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-indigo-500/12 px-3 py-1 text-3xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  Question {index + 1} of {questions.length}
                </span>
                <span className="rounded-full bg-elevated px-2.5 py-1 text-3xs font-bold text-text-secondary">
                  {current.round_name ?? current.category}
                </span>
                <span className="rounded-full bg-sky-500/10 px-2.5 py-1 text-3xs font-bold text-sky-700 dark:text-sky-300">
                  Asked {current.asked_year}
                </span>
              </div>

              <button
                type="button"
                onClick={() => toggleFlag(current.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-2xs font-bold transition-colors",
                  flagged.has(current.id)
                    ? "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    : "border-border-subtle bg-elevated/50 text-text-muted hover:text-primary"
                )}
              >
                <Flag className="h-3.5 w-3.5" aria-hidden />
                {flagged.has(current.id) ? "Flagged" : "Flag for review"}
              </button>
            </div>

            {parsed.kind === "mcq" && (
              <div className="space-y-4">
                <p className="whitespace-pre-wrap text-sm font-semibold leading-relaxed text-primary sm:text-15">{parsed.stem}</p>
                {parsed.codeBlock && (
                  <pre className="overflow-x-auto rounded-2xl border border-border-subtle bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                    {parsed.codeBlock}
                  </pre>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Select option">
                  {parsed.options.map((opt) => {
                    const selected = draft.selectedOption === opt.key;
                    const showGrade = mode === "practice" && draft.checked;
                    const rightOpt = showGrade && parsed.correctKey === opt.key;
                    const wrongPicked = showGrade && selected && draft.isCorrect === false;

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => updateDraft(current.id, { selectedOption: opt.key })}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left text-xs font-semibold transition-all sm:text-13",
                          rightOpt
                            ? "border-emerald-500 bg-emerald-500/10 text-primary"
                            : wrongPicked
                              ? "border-rose-500 bg-rose-500/10 text-primary"
                              : selected
                                ? "border-indigo-500 bg-indigo-500/12 text-primary ring-2 ring-indigo-500/20"
                                : "border-border-subtle bg-elevated/50 text-text-secondary hover:border-border-strong hover:text-primary"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold",
                            rightOpt
                              ? "bg-emerald-500 text-white"
                              : wrongPicked
                                ? "bg-rose-500 text-white"
                                : selected
                                  ? "bg-indigo-500 text-white"
                                  : "bg-surface text-text-muted ring-1 ring-inset ring-border-subtle"
                          )}
                        >
                          {opt.key}
                        </span>
                        <span className="min-w-0 flex-1">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {mode === "practice" && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={!draft.selectedOption || savingOne}
                      onClick={() => void handleCheckCurrentMcq()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {savingOne ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      Check Answer &amp; Show Solution
                    </button>
                    {draft.checked && draft.isCorrect === true && (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        Correct! Option {draft.selectedOption} matches the verified solution.
                      </span>
                    )}
                    {draft.checked && draft.isCorrect === false && (
                      <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                        Incorrect — verified answer is Option {parsed.correctKey}.
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {parsed.kind === "communication" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-3 py-1 text-2xs font-bold text-amber-700 dark:text-amber-300">
                    <Headphones className="h-3.5 w-3.5" aria-hidden />
                    {parsed.subType} · Target ~{parsed.recommendedSeconds}s
                  </span>
                  {parsed.spokenPrompt && (
                    <div className="flex flex-wrap items-center gap-2">
                      {parsed.listenFirst && (
                        <button
                          type="button"
                          onClick={() => setHidePromptText((v) => !v)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated px-3 py-1.5 text-2xs font-bold text-text-secondary hover:text-primary"
                        >
                          {hidePromptText ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          {hidePromptText ? "Reveal Prompt Text" : "Hide Text (Audio Mode)"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePlayAudio(parsed.spokenPrompt!)}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors",
                          speakingAudio ? "bg-amber-500 text-white" : "bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                        )}
                      >
                        <Volume2 className="h-4 w-4" aria-hidden />
                        {speakingAudio ? "Stop Audio" : "Play Prompt Audio"}
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-sm font-bold text-primary">{parsed.instruction}</p>

                {parsed.spokenPrompt && (
                  <div
                    className={cn(
                      "rounded-2xl border border-border-subtle bg-elevated/60 p-4 text-15 font-medium leading-relaxed text-primary transition-all",
                      hidePromptText && "select-none blur-md"
                    )}
                  >
                    “{parsed.spokenPrompt}”
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                      Your Spoken / Typed Response
                    </label>
                    <button
                      type="button"
                      onClick={toggleDictation}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-2xs font-bold transition-all",
                        listeningMic
                          ? "animate-pulse bg-rose-500 text-white"
                          : "border border-border-strong bg-elevated text-primary hover:border-indigo-500/45"
                      )}
                    >
                      {listeningMic ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-indigo-500" />}
                      {listeningMic ? "Stop Voice Capture" : "Speak Response (Mic-to-Text)"}
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={draft.responseText}
                    onChange={(e) => updateDraft(current.id, { responseText: e.target.value })}
                    placeholder="Speak using the Mic button above or type your response/notes here..."
                    className="w-full rounded-2xl border border-border-subtle bg-elevated/50 p-3.5 text-sm text-primary placeholder:text-text-muted focus:border-indigo-500/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={savingOne}
                    onClick={() => void handleMarkPracticed()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-600 disabled:opacity-50"
                  >
                    {savingOne ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    Save Practice &amp; View Model Rubric
                  </button>
                </div>
              </div>
            )}

            {parsed.kind === "behavioral" && (() => {
              const words = draft.responseText.trim() ? draft.responseText.trim().split(/\s+/).length : 0;
              const isEssay = parsed.subMode === "essay";
              const isTechnicalOpen = parsed.subMode === "technical";
              return (
                <div className="space-y-4">
                  <p className="whitespace-pre-wrap text-sm font-bold leading-relaxed text-primary sm:text-15">{parsed.prompt}</p>
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                        {isEssay
                          ? "Written Essay Draft (Target: 200–300 words)"
                          : isTechnicalOpen
                            ? "Your SQL / Debugging / Technical Solution"
                            : parsed.isHr
                              ? "Your HR Response Blueprint"
                              : "STAR Draft (Situation · Task · Action · Result)"}
                      </span>
                      {isEssay ? (
                        <span
                          className={cn(
                            "tabular rounded-full px-2.5 py-1 text-3xs font-bold",
                            words >= 180
                              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                          )}
                        >
                          {words} words
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={toggleDictation}
                          className={cn(
                            "inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-2xs font-bold transition-all",
                            listeningMic
                              ? "animate-pulse bg-rose-500 text-white"
                              : "border border-border-strong bg-elevated text-primary hover:border-emerald-500/45"
                          )}
                        >
                          {listeningMic ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-emerald-500" />}
                          {listeningMic ? "Stop Dictation" : isTechnicalOpen ? "Dictate Explanation" : "Speak STAR Answer"}
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={isEssay ? 8 : isTechnicalOpen ? 6 : 4}
                      value={draft.responseText}
                      onChange={(e) => updateDraft(current.id, { responseText: e.target.value })}
                      placeholder={
                        isEssay
                          ? "Write a well-structured essay (introduction, balanced technical/business body paragraphs, concise conclusion)..."
                          : isTechnicalOpen
                            ? "Write your SQL query, bug diagnosis, or crisp structured technical explanation..."
                            : "Structure your answer: Situation -> Task -> Action -> measurable Result..."
                      }
                      className={cn(
                        "w-full rounded-2xl border border-border-subtle bg-elevated/50 p-3.5 text-sm text-primary placeholder:text-text-muted focus:border-emerald-500/60 focus:outline-none",
                        isTechnicalOpen && "font-mono text-xs"
                      )}
                    />
                    <button
                      type="button"
                      disabled={savingOne}
                      onClick={() => void handleMarkPracticed()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {savingOne ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      {isEssay
                        ? "Save Essay & View Model Answer"
                        : isTechnicalOpen
                          ? "Save Solution & View Model Answer"
                          : "Save Answer & Compare with Model STAR"}
                    </button>
                  </div>
                </div>
              );
            })()}

            {parsed.kind === "coding" && (
              <div className="space-y-4">
                <h3 className="text-base font-extrabold text-primary">{parsed.title}</h3>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{parsed.body}</p>
                {parsed.problemSlug && (
                  <Link
                    href={proctoredSolveHref(parsed.problemSlug, listReturnTo, { slugs: codingSlugs, company: companyName })}
                    onClick={() => sitting?.end()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm"
                  >
                    <Code2 className="h-4 w-4" aria-hidden />
                    Open in AptRun Proctored Code Editor ({current.problem?.total_cases ?? 0} Test Cases)
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                )}
              </div>
            )}

            {current.answer_notes && mode === "practice" && (
              <div className="border-t border-border-subtle pt-3">
                <button
                  type="button"
                  onClick={() => updateDraft(current.id, { solutionVisible: !draft.solutionVisible })}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300"
                >
                  {draft.solutionVisible ? "Hide Verified Solution & Rubric" : "Reveal Verified Solution & Rubric"}
                </button>
                {draft.solutionVisible && (
                  <div className="mt-3 whitespace-pre-wrap rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.04] p-4 font-mono text-xs leading-relaxed text-text-secondary">
                    {current.answer_notes}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-bold text-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                Previous
              </button>

              {index < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2 text-xs font-bold text-white shadow-sm"
                >
                  Next Question
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleFinishSession()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-emerald-500 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm"
                >
                  <Trophy className="h-3.5 w-3.5" aria-hidden />
                  Finish &amp; Review
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
