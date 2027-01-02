"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  GitBranch,
  Layers,
  Library,
  ListChecks,
  PlayCircle,
  Search,
  SearchX,
  Sparkles,
  Trophy,
  X,
  type LucideIcon,
} from "lucide-react";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ListPagination } from "@/components/dashboard/softSkills/ListPagination";
import { HP_TONES, HpCard, HpIconTile, HpPill, type HpTone } from "@/components/portal/kit";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  DEFAULT_VIEW,
  libraryViewToApiQuery,
  libraryViewToSearch,
  parseLibraryView,
  type LibraryViewState,
  type PerPage,
} from "@/lib/softSkillSets";
import {
  ASSESSMENT_TYPE_LABELS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  SET_CATEGORY_LABELS,
  SET_CATEGORY_SHORT_LABELS,
  type QuestionSetCategory,
  type QuestionSetCategoryFilter,
  type SoftSkillAssessmentSummary,
  type SoftSkillCategory,
  type SoftSkillLibraryResponse,
  type SoftSkillListStatus,
} from "@/types/softSkill";

const STATUS_FILTERS: { id: SoftSkillListStatus; label: string }[] = [
  { id: "all", label: "All sets" },
  { id: "not_attempted", label: "Not attempted" },
  { id: "in_progress", label: "In progress" },
  { id: "completed", label: "Completed" },
];

const TRACK_META: Record<
  QuestionSetCategoryFilter,
  {
    tone: HpTone;
    icon: LucideIcon;
    activeTab: string;
    topBar: string;
  }
> = {
  all: {
    tone: "indigo",
    icon: Layers,
    activeTab:
      "border-transparent bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-[0_8px_20px_-6px_rgba(99,102,241,0.6)]",
    topBar: "from-indigo-500 via-violet-500 to-sky-400",
  },
  combined: {
    tone: "indigo",
    icon: Brain,
    activeTab:
      "border-transparent bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-[0_8px_20px_-6px_rgba(99,102,241,0.6)]",
    topBar: "from-indigo-500 via-violet-500 to-fuchsia-500",
  },
  aptitude: {
    tone: "sky",
    icon: Calculator,
    activeTab:
      "border-transparent bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-[0_8px_20px_-6px_rgba(14,165,233,0.6)]",
    topBar: "from-sky-400 via-blue-500 to-indigo-500",
  },
  reasoning: {
    tone: "amber",
    icon: GitBranch,
    activeTab:
      "border-transparent bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-[0_8px_20px_-6px_rgba(245,158,11,0.55)]",
    topBar: "from-amber-400 via-orange-500 to-rose-400",
  },
  english: {
    tone: "teal",
    icon: BookOpen,
    activeTab:
      "border-transparent bg-gradient-to-r from-teal-500 to-emerald-600 text-white shadow-[0_8px_20px_-6px_rgba(20,184,166,0.55)]",
    topBar: "from-teal-400 via-emerald-500 to-cyan-500",
  },
  situational: {
    tone: "violet",
    icon: Compass,
    activeTab:
      "border-transparent bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white shadow-[0_8px_20px_-6px_rgba(139,92,246,0.55)]",
    topBar: "from-violet-500 via-fuchsia-500 to-pink-500",
  },
};

const CHIP_TONE_BY_CAT: Record<SoftSkillCategory, string> = {
  aptitude: "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-1 ring-inset ring-sky-500/20",
  reasoning: "bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-1 ring-inset ring-amber-500/20",
  english: "bg-teal-500/10 text-teal-700 dark:text-teal-300 ring-1 ring-inset ring-teal-500/20",
  situational: "bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-1 ring-inset ring-violet-500/20",
};

/** How many assigned tests show before "Show all" — they are few, and the ones that matter most, so they are never paged. */
const ASSIGNED_PREVIEW = 4;

export default function SoftSkillsListPage() {
  const { status } = useAuthGuard(["user"]);

  // The view lives in the address bar (?q=&status=&page=&per=all) so a refresh, a shared link, or Back from a
  // test lands on the same page of the library. It is read once, after mount, so the static page renders neutrally.
  const [view, setView] = useState<LibraryViewState>(DEFAULT_VIEW);
  const [searchText, setSearchText] = useState("");
  const [viewReady, setViewReady] = useState(false);

  const [library, setLibrary] = useState<SoftSkillLibraryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assigned, setAssigned] = useState<SoftSkillAssessmentSummary[]>([]);
  const [showAllAssigned, setShowAllAssigned] = useState(false);

  const gridTop = useRef<HTMLDivElement>(null);
  const scrollOnLoad = useRef(false);
  const requestId = useRef(0);

  useEffect(() => {
    const initial = parseLibraryView(window.location.search);
    setView(initial);
    setSearchText(initial.q);
    setViewReady(true);
  }, []);

  // Typing waits briefly before asking the server (real-time feel without spamming requests), and always goes back to page 1.
  useEffect(() => {
    if (!viewReady || searchText.trim() === view.q.trim()) return;
    const timer = window.setTimeout(() => setView((v) => ({ ...v, q: searchText, page: 1 })), 180);
    return () => window.clearTimeout(timer);
  }, [searchText, view.q, viewReady]);

  useEffect(() => {
    if (!viewReady) return;
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${libraryViewToSearch(view)}`);
  }, [view, viewReady]);

  const loadLibrary = useCallback(async (current: LibraryViewState) => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<SoftSkillLibraryResponse>(`/soft-skills?${libraryViewToApiQuery("sets", current)}`);
      if (id !== requestId.current) return; // a newer request superseded this one
      setLibrary(res);
      // A page number past the end (a stale link) is clamped by the server; follow it so the URL stays honest.
      if (res.meta.page !== current.page && current.perPage !== "all") setView((v) => ({ ...v, page: res.meta.page }));
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load the Soft Skills sets.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready" && viewReady) loadLibrary(view);
  }, [status, viewReady, view, loadLibrary]);

  // The tests somebody scheduled for this student — fetched once, independent of the library's paging and search.
  useEffect(() => {
    if (status !== "ready") return;
    let cancelled = false;
    api
      .get<SoftSkillLibraryResponse>("/soft-skills?scope=assigned&per_page=all")
      .then((res) => !cancelled && setAssigned(res.assessments))
      .catch(() => undefined); // the library is the page; a failure here must not take it down
    return () => {
      cancelled = true;
    };
  }, [status]);

  useEffect(() => {
    if (!loading && scrollOnLoad.current) {
      scrollOnLoad.current = false;
      gridTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading]);

  const changePage = (page: number) => {
    scrollOnLoad.current = true;
    setView((v) => ({ ...v, page }));
  };
  const changePerPage = (perPage: PerPage) => setView((v) => ({ ...v, perPage, page: 1 }));
  const changeStatus = (next: SoftSkillListStatus) => setView((v) => ({ ...v, status: next, page: 1 }));
  const changeTrack = (next: QuestionSetCategoryFilter) =>
    setView((v) => {
      const updated = { ...v, page: 1 };
      if (next === "all") delete updated.track;
      else updated.track = next;
      return updated;
    });
  const clearFilters = () => {
    setSearchText("");
    setView((v) => ({ ...DEFAULT_VIEW, perPage: v.perPage }));
  };

  const counts = library?.counts;
  const categoryCounts = library?.category_counts;
  const activeTrack: QuestionSetCategoryFilter = view.track ?? "all";
  const filtersActive = view.q.trim() !== "" || view.status !== "all" || activeTrack !== "all";
  const sets = library?.assessments ?? [];
  const visibleAssigned = showAllAssigned ? assigned : assigned.slice(0, ASSIGNED_PREVIEW);
  const completionPct = useMemo(() => (counts && counts.sets > 0 ? Math.round((counts.sets_completed / counts.sets) * 100) : 0), [counts]);

  const trackTabs = useMemo<{ id: QuestionSetCategoryFilter; label: string }[]>(
    () => [
      { id: "all", label: "All Sets" },
      { id: "combined", label: SET_CATEGORY_LABELS.combined },
      { id: "aptitude", label: SET_CATEGORY_LABELS.aptitude },
      { id: "reasoning", label: SET_CATEGORY_LABELS.reasoning },
      { id: "english", label: SET_CATEGORY_LABELS.english },
      { id: "situational", label: SET_CATEGORY_LABELS.situational },
    ],
    []
  );

  if (status !== "ready") return <SessionLoader />;

  return (
    <DashboardShell
      role="user"
      title="Soft Skills"
      subtitle="Aptitude, reasoning, English and workplace judgment — the readiness check most placement drives screen on before the technical rounds."
    >
      <div className="space-y-8">
        {/* Assigned tests: what a college or hiring partner scheduled for this student. Few, and the ones that matter most. */}
        {assigned.length > 0 && (
          <section aria-labelledby="assigned-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <HpIconTile icon={Building2} tone="teal" size="md" />
                <div>
                  <h2 id="assigned-heading" className="flex items-center gap-2 text-base font-bold tracking-tight text-primary">
                    Assigned to you
                    <HpPill tone="teal" size="sm">
                      <span className="tabular">{assigned.length}</span>
                    </HpPill>
                  </h2>
                  <p className="text-2xs text-text-muted">Tests your college or a hiring partner set up for you.</p>
                </div>
              </div>
              {assigned.length > ASSIGNED_PREVIEW && (
                <button
                  type="button"
                  onClick={() => setShowAllAssigned((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-2xs font-bold text-indigo-600 shadow-subtle transition-all hover:-translate-y-px hover:border-indigo-500/40 dark:text-indigo-300"
                  aria-expanded={showAllAssigned}
                >
                  {showAllAssigned ? "Show fewer" : `Show all ${assigned.length}`}
                  <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showAllAssigned && "rotate-180")} aria-hidden />
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {visibleAssigned.map((assessment) => (
                <TestCard key={assessment.id} assessment={assessment} />
              ))}
            </div>
          </section>
        )}

        {/* The AptRun question-set library. */}
        <section aria-labelledby="sets-heading" className="space-y-5">
          {/* Modern Glass Hero Banner (works crisply in both Light & Dark mode) */}
          <HpCard featured spotlight className="relative overflow-hidden p-5 sm:p-6">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-14 -top-16 h-52 w-52 rounded-full bg-gradient-to-br from-indigo-500/20 via-violet-500/15 to-sky-400/10 blur-3xl dark:from-indigo-500/25 dark:via-violet-500/15 dark:to-sky-400/10"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-64 rounded-full bg-gradient-to-tr from-sky-400/10 to-violet-500/10 blur-3xl"
            />

            <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <HpIconTile icon={Library} tone={TRACK_META[activeTrack].tone} size="xl" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id="sets-heading" className="text-base sm:text-lg font-extrabold tracking-tight text-primary">
                      AptRun Soft Skills question sets
                    </h2>
                    <HpPill tone="indigo" icon={Sparkles} size="sm">
                      5 Tracks
                    </HpPill>
                  </div>
                  <p className="max-w-2xl text-xs leading-relaxed text-text-secondary">
                    Full Soft Skills papers alongside focused Quantitative Aptitude, Logical Reasoning, Verbal / English, and Situational Judgment sets. Pick a track and attempt any paper.
                  </p>
                </div>
              </div>

              {counts && counts.sets > 0 && (
                <div
                  className="w-full shrink-0 rounded-2xl border border-border-subtle bg-elevated/70 p-3.5 backdrop-blur-sm dark:bg-white/[0.04] lg:w-72"
                  aria-label="Your progress through the question sets"
                >
                  <div className="flex items-baseline justify-between gap-2 text-2xs">
                    <span className="font-semibold text-text-secondary">
                      <span className="tabular text-sm font-extrabold text-primary">{counts.sets_completed}</span> of{" "}
                      <span className="tabular font-bold text-primary">{counts.sets}</span> completed
                    </span>
                    <span className="tabular rounded-full bg-indigo-500/10 px-2 py-0.5 text-3xs font-extrabold text-indigo-700 dark:text-indigo-300">
                      {completionPct}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface ring-1 ring-inset ring-black/5 dark:bg-white/[0.06] dark:ring-white/10"
                    role="progressbar"
                    aria-valuenow={completionPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-500"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                  {counts.sets_in_progress > 0 && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-3xs font-semibold text-amber-700 dark:text-amber-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                      {counts.sets_in_progress} in progress — resume anytime
                    </p>
                  )}
                </div>
              )}
            </div>
          </HpCard>

          {/* Track tabs: Combined vs Aptitude Only vs Logical Reasoning vs Verbal vs Situational */}
          <div role="tablist" aria-label="Filter question sets by track" className="flex flex-wrap items-center gap-2">
            {trackTabs.map((t) => {
              const cnt = categoryCounts ? categoryCounts[t.id] : undefined;
              const active = activeTrack === t.id;
              const meta = TRACK_META[t.id];
              const Icon = meta.icon;
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => changeTrack(t.id)}
                  className={cn(
                    "group inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer",
                    active
                      ? meta.activeTab
                      : "border-border-subtle bg-surface/90 text-text-secondary shadow-subtle hover:-translate-y-px hover:border-border-strong hover:bg-surface hover:text-primary dark:bg-surface/80"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110",
                      active ? "text-white" : HP_TONES[meta.tone].text
                    )}
                    aria-hidden
                  />
                  {t.label}
                  {typeof cnt === "number" && (
                    <span
                      className={cn(
                        "tabular rounded-full px-2 py-0.5 text-3xs font-extrabold transition-colors",
                        active
                          ? "bg-white/20 text-white"
                          : "bg-elevated text-text-muted group-hover:text-primary dark:bg-white/[0.06]"
                      )}
                    >
                      {cnt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search + Status Filters Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filter sets by your progress"
              className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-border-subtle bg-elevated/70 p-1 dark:bg-white/[0.03]"
            >
              {STATUS_FILTERS.map((f) => {
                const active = view.status === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => changeStatus(f.id)}
                    className={cn(
                      "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer",
                      active
                        ? "bg-surface text-indigo-700 shadow-subtle ring-1 ring-black/5 dark:bg-surface dark:text-indigo-300 dark:ring-white/10"
                        : "text-text-muted hover:text-primary"
                    )}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            <label className="group relative block w-full sm:w-72">
              <span className="sr-only">Search question sets</span>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted transition-colors group-focus-within:text-indigo-500"
                aria-hidden
              />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setView((v) => ({ ...v, q: searchText, page: 1 }));
                  }
                }}
                placeholder="Search sets — e.g. 12 or Aptitude"
                maxLength={100}
                className="h-10 w-full rounded-2xl border border-border-strong bg-surface pl-10 pr-9 text-xs text-primary shadow-subtle outline-none transition-all placeholder:text-text-muted focus:border-indigo-500/60 focus:shadow-[0_0_0_4px_rgba(99,102,241,0.14)]"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-text-muted transition-colors hover:bg-elevated hover:text-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              )}
            </label>
          </div>

          <div ref={gridTop} className="scroll-mt-24" />

          {/* The grid */}
          {error && !library ? (
            <HpCard className="space-y-3 p-10 text-center" role="alert">
              <div className="mx-auto flex justify-center">
                <HpIconTile icon={AlertTriangle} tone="rose" size="lg" />
              </div>
              <p className="text-xs font-medium text-rose-600 dark:text-rose-300">{error}</p>
              <button
                type="button"
                onClick={() => loadLibrary(view)}
                className="rounded-xl bg-gradient-to-b from-indigo-500 to-violet-600 px-4 py-2 text-xs font-bold text-white shadow-subtle transition-all hover:-translate-y-px"
              >
                Try again
              </button>
            </HpCard>
          ) : !library && loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" role="status" aria-label="Loading question sets">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-48 animate-pulse rounded-[20px] border border-border-subtle bg-surface/80 shadow-subtle"
                />
              ))}
            </div>
          ) : sets.length === 0 ? (
            <HpCard className="space-y-3 p-14 text-center">
              <div className="mx-auto flex justify-center">
                <HpIconTile icon={filtersActive ? SearchX : Brain} tone={filtersActive ? "slate" : "indigo"} size="xl" />
              </div>
              {filtersActive ? (
                <>
                  <p className="text-sm font-bold text-primary">No sets match</p>
                  <p className="text-xs text-text-muted">Nothing fits that search and filter. Try another word, or clear them.</p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-bold text-text-secondary shadow-subtle transition-all hover:-translate-y-px hover:border-indigo-500/40 hover:text-primary"
                  >
                    Clear search and filters
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-bold text-primary">No question sets yet</p>
                  <p className="text-xs text-text-muted">AptRun&apos;s practice sets will appear here as soon as they are published — check back soon.</p>
                </>
              )}
            </HpCard>
          ) : (
            <div aria-busy={loading} className={cn("space-y-5 transition-opacity duration-200", loading && "opacity-60")}>
              {error && (
                <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-2xs font-medium text-rose-700 dark:text-rose-300">
                  {error}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {sets.map((set, idx) => (
                  <SetCard key={set.id} set={set} index={idx} />
                ))}
              </div>
              {library && <ListPagination meta={library.meta} noun="sets" onPage={changePage} onPerPage={changePerPage} busy={loading} />}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}

/** Where the student stands on one assessment — the same wording on every card. */
function ProgressLine({ assessment }: { assessment: SoftSkillAssessmentSummary }) {
  if (assessment.in_progress) {
    return (
      <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300">
        <PlayCircle className="h-3.5 w-3.5" aria-hidden />
        In progress — resume
      </span>
    );
  }
  if (assessment.is_campus_drive) {
    return (
      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
        {assessment.attempts_taken > 0 ? "Submitted" : "Not attempted"}
      </span>
    );
  }
  if (assessment.best_score_percent !== null) {
    const passed = assessment.pass_percentage !== null && assessment.best_score_percent >= assessment.pass_percentage;
    return (
      <span className={cn("inline-flex items-center gap-1.5 font-bold", passed ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300")}>
        {passed ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <Trophy className="h-3.5 w-3.5" aria-hidden />}
        Best {Math.round(assessment.best_score_percent)}%
        {assessment.attempts_taken > 1 && <span className="font-medium text-text-muted">· {assessment.attempts_taken} attempts</span>}
      </span>
    );
  }
  return <span className="font-medium text-text-muted">Not attempted</span>;
}

function CategoryChips({ assessment }: { assessment: SoftSkillAssessmentSummary }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {CATEGORY_ORDER.filter((cat) => assessment.category_composition[cat]).map((cat) => (
        <span key={cat} className={cn("rounded-full px-2.5 py-0.5 text-3xs font-semibold", CHIP_TONE_BY_CAT[cat])}>
          {assessment.category_composition[cat]} {CATEGORY_LABELS[cat].split(" ")[0]}
        </span>
      ))}
    </div>
  );
}

function CardFooter({ assessment }: { assessment: SoftSkillAssessmentSummary }) {
  return (
    <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-2xs text-text-muted">
      <ProgressLine assessment={assessment} />
      {!assessment.can_attempt ? (
        <span className="text-3xs font-bold">Attempts used up</span>
      ) : (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-elevated text-text-muted transition-all duration-200 group-hover:translate-x-0.5 group-hover:bg-indigo-500 group-hover:text-white dark:bg-white/[0.06]">
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </span>
      )}
    </div>
  );
}

/** One AptRun library set: "Set 12" or topic-focused set, what is in it, and where the student stands. */
function SetCard({ set, index }: { set: SoftSkillAssessmentSummary; index: number }) {
  const track: QuestionSetCategory = set.set_category ?? "combined";
  const isTopicOnly = track !== "combined";
  const label = !isTopicOnly && set.set_number !== null ? `Set ${set.set_number}` : set.title;
  const meta = TRACK_META[track] ?? TRACK_META.combined;
  const isCompleted = set.best_score_percent !== null;
  const isPassed =
    isCompleted && set.pass_percentage !== null && (set.best_score_percent ?? 0) >= set.pass_percentage;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index, 12) * 0.025, ease: [0.22, 1, 0.36, 1] }}
      className="h-full"
    >
      <Link
        href={`/dashboard/soft-skills/session?slug=${set.slug}`}
        className="group block h-full rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <HpCard interactive spotlight className="relative flex h-full flex-col gap-3.5 overflow-hidden p-5">
          {/* Top gradient accent hairline */}
          <span
            aria-hidden
            className={cn(
              "absolute inset-x-0 top-0 h-[3px] origin-left bg-gradient-to-r transition-transform duration-300 ease-out",
              isPassed ? "scale-x-100 from-emerald-400 to-teal-500" : cn("scale-x-0 group-hover:scale-x-100", meta.topBar)
            )}
          />

          <div className="flex items-start gap-3.5">
            <HpIconTile
              icon={isCompleted ? CheckCircle2 : meta.icon}
              tone={isCompleted ? (isPassed ? "emerald" : "amber") : meta.tone}
              size="md"
              className="transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="line-clamp-2 text-15 font-bold leading-snug tracking-tight text-primary transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                  {label}
                </h3>
                {isTopicOnly && (
                  <HpPill tone={meta.tone} size="sm" className="shrink-0">
                    {SET_CATEGORY_SHORT_LABELS[track]}
                  </HpPill>
                )}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-2xs text-text-muted">
                <span className="inline-flex items-center gap-1">
                  <ListChecks className="h-3.5 w-3.5" aria-hidden />
                  <span className="tabular font-semibold text-text-secondary">{set.question_count}</span> questions
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden />
                  <span className="tabular font-semibold text-text-secondary">{set.duration_minutes}</span> min
                </span>
              </p>
            </div>
          </div>

          <CategoryChips assessment={set} />

          {set.uploaded_by && (
            <div>
              <span
                title={set.uploaded_by.label}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-2.5 py-0.5 text-3xs font-bold text-teal-700 dark:text-teal-300"
              >
                <Building2 className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">{set.uploaded_by.label}</span>
              </span>
            </div>
          )}

          <div className="mt-auto">
            <CardFooter assessment={set} />
          </div>
        </HpCard>
      </Link>
    </motion.div>
  );
}

/** A test somebody scheduled for the student (a campus mock, a hiring partner's screening). */
function TestCard({ assessment }: { assessment: SoftSkillAssessmentSummary }) {
  const tone: HpTone = assessment.assessment_type === "company" ? "violet" : "sky";
  return (
    <Link
      href={`/dashboard/soft-skills/session?slug=${assessment.slug}`}
      className="group block h-full rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <HpCard interactive spotlight className="relative flex h-full flex-col gap-3.5 overflow-hidden p-5">
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-[3px] origin-left scale-x-100 bg-gradient-to-r from-sky-400 via-indigo-500 to-violet-500 opacity-80 transition-opacity group-hover:opacity-100"
        />
        <div className="flex items-start gap-3">
          <HpIconTile
            icon={Building2}
            tone={tone}
            size="md"
            className="transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="line-clamp-2 text-15 font-bold leading-snug tracking-tight text-primary transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                {assessment.title}
              </h3>
              <HpPill tone={tone} size="sm" className="shrink-0 uppercase tracking-wide">
                {ASSESSMENT_TYPE_LABELS[assessment.assessment_type]}
              </HpPill>
            </div>
            {assessment.company && <p className="mt-1 text-2xs font-semibold text-text-secondary">{assessment.company.name}</p>}
          </div>
        </div>
        <p className="flex items-center gap-3 text-2xs text-text-muted">
          <span className="inline-flex items-center gap-1">
            <ListChecks className="h-3.5 w-3.5" aria-hidden />
            <span className="tabular font-semibold text-text-secondary">{assessment.question_count}</span> questions
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            <span className="tabular font-semibold text-text-secondary">{assessment.duration_minutes}</span> min
          </span>
        </p>
        <div className="mt-auto">
          <CardFooter assessment={assessment} />
        </div>
      </HpCard>
    </Link>
  );
}
