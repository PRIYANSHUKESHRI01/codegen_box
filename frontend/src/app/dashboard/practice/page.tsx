"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { Suspense, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Swords,
  ArrowRight,
  Search,
  Target,
  Flame,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Sparkles,
  Percent,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { TopicMasteryList } from "@/components/dashboard/student/TopicMasteryList";
import { StatTile } from "@/components/dashboard/student/StatTile";
import { RecentSubmissionsCard, SolvedBreakdownCard } from "@/components/dashboard/student/ProgressCards";
import { UsageLimitBanner } from "@/components/billing/UsageLimitBanner";
import { CompanyBadgeList } from "@/components/problems/CompanyBadge";
import { SolveButton, solveHref } from "@/components/practice/SolveButton";
import { useResilientNavigation } from "@/lib/useResilientNavigation";
import { RETURN_TO_PARAM, safeReturnTo } from "@/lib/backNav";
import { COMPANY_ICONS } from "@/components/icons/CompanyIcons";
import { ProblemSummary } from "@/types/problem";
import { getCachedCatalog } from "@/lib/catalogCache";
import { matchesProblemSearch } from "@/lib/problemSearch";
import { cn } from "@/lib/utils";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { useEntitlements } from "@/lib/useEntitlements";
import { useMyStats } from "@/lib/useMyStats";

export default function PracticeArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-xs text-text-muted">
          Loading Practice Arena...
        </div>
      }
    >
      <PracticeArenaPageContent />
    </Suspense>
  );
}

const PAGE_SIZE = 10;

type DifficultyFilter = "all" | "easy" | "medium" | "hard";
type TypeFilter = "all" | "coding" | "sql";

const DIFFICULTY_FILTERS: { key: DifficultyFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "easy", label: "Easy" },
  { key: "medium", label: "Medium" },
  { key: "hard", label: "Hard" },
];

/** LeetCode-style compact pagination: first, last, a window around current, "…" for gaps. */
function pageNumbersWithEllipsis(current: number, total: number): (number | "ellipsis")[] {
  const keep = new Set<number>([1, total]);
  for (let d = -1; d <= 1; d++) {
    const p = current + d;
    if (p >= 1 && p <= total) keep.add(p);
  }
  const sorted = Array.from(keep).sort((a, b) => a - b);
  const result: (number | "ellipsis")[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (prev && p - prev > 1) result.push("ellipsis");
    result.push(p);
    prev = p;
  }
  return result;
}

function PracticeArenaPageContent() {
  const { status } = useAuthGuard(["user"]);
  const router = useRouter();
  const nav = useResilientNavigation();
  const searchParams = useSearchParams();

  const returnTo = useMemo(
    () => safeReturnTo(searchParams.get(RETURN_TO_PARAM)),
    [searchParams]
  );

  // A drive's "Prepare" page links here with a curated slug list (and the company name).
  const slugsParam = searchParams.get("slugs");
  const companyParam = searchParams.get("company");
  const curatedSlugs = useMemo(
    () => (slugsParam ? new Set(slugsParam.split(",").map((s) => s.trim()).filter(Boolean)) : null),
    [slugsParam]
  );

  const initialTypeParam = searchParams.get("type");
  const initialDiffParam = searchParams.get("difficulty");
  const initialCompanyTagParam = searchParams.get("companyTag");
  const initialQueryParam = searchParams.get("q") ?? "";
  const initialPageParam = Math.max(1, Number(searchParams.get("page")) || 1);

  // The problem being opened right now: its Solve button answers at once, the rest wait their turn.
  const [openingSlug, setOpeningSlug] = useState<string | null>(null);

  // If the navigation never lands (offline, or they came back with Back and this page was restored from
  // memory), don't leave the list stuck on "Opening…".
  useEffect(() => {
    if (!openingSlug) return;
    const giveUp = setTimeout(() => setOpeningSlug(null), 12_000);
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setOpeningSlug(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      clearTimeout(giveUp);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [openingSlug]);

  const [query, setQuery] = useState(initialQueryParam);
  const deferredQuery = useDeferredValue(query);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(
    initialTypeParam === "sql" || initialTypeParam === "coding" ? initialTypeParam : "all"
  );
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>(
    initialDiffParam === "easy" || initialDiffParam === "medium" || initialDiffParam === "hard"
      ? initialDiffParam
      : "all"
  );
  // "all" means no company filter applied — distinct from the pre-existing
  // `companyParam`/`curatedSlugs` drive-recommendation feature.
  const [companyTagFilter, setCompanyTagFilter] = useState<string>(initialCompanyTagParam || "all");
  const [showAllCompanies, setShowAllCompanies] = useState(false);
  const [companiesOverflow, setCompaniesOverflow] = useState(false);
  const companiesWrapRef = useRef<HTMLDivElement | null>(null);
  const [page, setPage] = useState(initialPageParam);
  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [problemsLoading, setProblemsLoading] = useState(true);

  const { stats } = useMyStats(status === "ready");
  const entitlements = useEntitlements(status === "ready");

  useEffect(() => {
    if (status !== "ready") return;
    let cancelled = false;

    getCachedCatalog<{ problems: ProblemSummary[] }>("/problems")
      .then((res) => {
        if (!cancelled) setProblems(res.problems);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setProblemsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [status]);

  const didInitFiltersRef = useRef(false);
  useEffect(() => {
    if (!didInitFiltersRef.current) {
      didInitFiltersRef.current = true;
      return;
    }
    setPage(1);
  }, [query, typeFilter, difficultyFilter, companyTagFilter, slugsParam]);

  const normalizedQuery = query.trim().toLowerCase();

  const matchesQuery = (p: ProblemSummary) => matchesProblemSearch(p, normalizedQuery);

  const matchesType = (p: ProblemSummary) =>
    typeFilter === "all" || (p.problem_type ?? "coding") === typeFilter;

  const matchesDifficulty = (p: ProblemSummary) =>
    difficultyFilter === "all" || p.difficulty === difficultyFilter;

  const matchesCompanyTag = (p: ProblemSummary) =>
    companyTagFilter === "all" || (p.companies?.includes(companyTagFilter) ?? false);

  // Scoped datasets so Track -> Difficulty -> Companies update in real time:
  // clicking "SQL Queries" hides coding-only companies & updates every counter immediately.
  const queryScopedProblems = useMemo(
    () => problems.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [problems, normalizedQuery]
  );

  const trackScopedProblems = useMemo(
    () => queryScopedProblems.filter(matchesType),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryScopedProblems, typeFilter]
  );

  const companyScopedProblems = useMemo(
    () => trackScopedProblems.filter(matchesDifficulty),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trackScopedProblems, difficultyFilter]
  );

  const availableCompanyStats = useMemo(() => {
    const counts = new Map<string, number>();
    companyScopedProblems.forEach((p) =>
      p.companies?.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1))
    );
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => {
        if (a.name === companyTagFilter) return -1;
        if (b.name === companyTagFilter) return 1;
        return b.count - a.count || a.name.localeCompare(b.name);
      });
  }, [companyScopedProblems, companyTagFilter]);

  useEffect(() => {
    if (problemsLoading) return;
    if (
      companyTagFilter !== "all" &&
      !availableCompanyStats.some((c) => c.name === companyTagFilter)
    ) {
      setCompanyTagFilter("all");
    }
  }, [problemsLoading, availableCompanyStats, companyTagFilter]);

  useEffect(() => {
    setShowAllCompanies(false);
  }, [typeFilter, difficultyFilter]);

  const currentArenaHref = useMemo(() => {
    const params = new URLSearchParams();
    if (slugsParam) params.set("slugs", slugsParam);
    if (companyParam) params.set("company", companyParam);
    if (!curatedSlugs) {
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (difficultyFilter !== "all") params.set("difficulty", difficultyFilter);
      if (companyTagFilter !== "all") params.set("companyTag", companyTagFilter);
      if (deferredQuery.trim()) params.set("q", deferredQuery.trim());
      if (page > 1) params.set("page", String(page));
    }
    if (returnTo?.href) params.set(RETURN_TO_PARAM, returnTo.href);
    const qs = params.toString();
    return qs ? `/dashboard/practice?${qs}` : "/dashboard/practice";
  }, [slugsParam, companyParam, curatedSlugs, typeFilter, difficultyFilter, companyTagFilter, deferredQuery, page, returnTo]);

  useEffect(() => {
    if (status !== "ready" || typeof window === "undefined") return;
    if (window.location.pathname !== "/dashboard/practice") return;
    const current = window.location.pathname + window.location.search;
    if (current !== currentArenaHref) {
      window.history.replaceState(null, "", currentArenaHref);
    }
  }, [status, currentArenaHref]);

  const solveReturnTo = currentArenaHref === "/dashboard/practice" ? null : currentArenaHref;

  const openProblem = (slug: string) => {
    if (openingSlug) return;
    setOpeningSlug(slug);
    nav.go(solveHref(slug, solveReturnTo));
  };

  useLayoutEffect(() => {
    const el = companiesWrapRef.current;
    if (!el) {
      setCompaniesOverflow(false);
      return;
    }
    const measure = () => {
      if (showAllCompanies) {
        // When expanded, keep the "Show less" button visible as long as height exceeds 2 rows (~76px)
        setCompaniesOverflow(el.scrollHeight > 76);
      } else {
        setCompaniesOverflow(el.scrollHeight > el.clientHeight + 2);
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [availableCompanyStats, showAllCompanies]);

  if (status !== "ready") {
    return (
      <SessionLoader />
    );
  }

  const recommended = curatedSlugs
    ? problems.filter((p) => curatedSlugs.has(p.slug) && matchesQuery(p))
    : [];

  // Full catalog mode: every problem matching the filters, paginated.
  const catalogFiltered = curatedSlugs
    ? []
    : companyScopedProblems.filter(matchesCompanyTag);
  const catalogPageCount = Math.max(1, Math.ceil(catalogFiltered.length / PAGE_SIZE));
  const catalogPage = Math.min(page, catalogPageCount);
  const paginatedCatalog = catalogFiltered.slice((catalogPage - 1) * PAGE_SIZE, catalogPage * PAGE_SIZE);

  const displayList = curatedSlugs ? recommended : paginatedCatalog;

  const totalSubs = stats?.verdict_stats.reduce((s, v) => s + v.count, 0) ?? 0;
  const accepted = stats?.verdict_stats.find((v) => v.status === "accepted")?.count ?? 0;
  const acceptanceRate = totalSubs > 0 ? Math.round((accepted / totalSubs) * 100) : 0;

  return (
    <DashboardShell
      role="user"
      title="Practice Arena"
      subtitle="The real problem catalog, your real progress."
      back={returnTo ?? undefined}
      actionButton={{
        label: "Browse Contests",
        icon: Swords,
        onClick: () => router.push("/dashboard/contests"),
      }}
    >
      {entitlements && (
        <UsageLimitBanner
          label="practice problems"
          used={entitlements.practice_problems_used_today}
          max={entitlements.max_practice_problems_per_day}
        />
      )}

      {/* KPI strip — every value real */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Problems Solved"
          value={stats?.solved.total_solved ?? 0}
          icon={CheckCircle2}
          tone="success"
          hint={`${stats?.solved.hard.solved ?? 0} hard problems`}
        />
        <StatTile
          label="Solved This Week"
          value={stats?.weekly_goals.solved_this_week.current ?? 0}
          suffix={`/ ${stats?.weekly_goals.solved_this_week.target ?? 20}`}
          icon={Target}
          tone="secondary"
          hint="Your weekly goal"
        />
        <StatTile
          label="Current Streak"
          value={stats?.streak.current ?? 0}
          suffix="days"
          icon={Flame}
          tone="warning"
          hint="Solve one problem to extend it"
        />
        <StatTile
          label="Acceptance Rate"
          value={`${acceptanceRate}%`}
          icon={Percent}
          tone="primary"
          hint={`${accepted} of ${totalSubs} submissions`}
        />
      </div>

      {/* Recommended + topic ladder */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-primary flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent-secondary" />
                <span>{curatedSlugs ? "Recommended For You" : "Problem Catalog"}</span>
                {!curatedSlugs && !problemsLoading && (
                  <span className="px-1.5 py-0.5 rounded bg-elevated border border-border-subtle text-3xs font-mono font-bold text-text-muted">
                    {problems.length} total
                  </span>
                )}
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                {curatedSlugs
                  ? `Curated by AptRun staff for ${companyParam ?? "your"} interviews.`
                  : "Search in real time by #number, title, company (e.g. Capgemini), difficulty, or tag."}
              </p>
            </div>
            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search #number, name, company, easy/medium/hard..."
                aria-label="Search Practice Arena problems"
                className="pl-8 pr-8 py-1.5 w-full sm:w-72 rounded-control bg-surface border border-border-subtle text-xs text-primary placeholder:text-text-muted outline-none focus:border-accent-primary transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {!curatedSlugs && !problemsLoading && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { key: "all", label: "All Tracks", count: queryScopedProblems.length },
                    { key: "coding", label: "DSA & Coding", count: queryScopedProblems.filter((p) => (p.problem_type ?? "coding") === "coding").length },
                    { key: "sql", label: "SQL Queries", count: queryScopedProblems.filter((p) => p.problem_type === "sql").length },
                  ] as const
                ).map((item) => {
                  const active = typeFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => setTypeFilter(item.key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-control text-2xs font-bold transition-colors border",
                        active
                          ? "bg-primary text-background border-transparent"
                          : "bg-surface border-border-subtle text-text-secondary hover:text-primary hover:border-accent-primary/40"
                      )}
                    >
                      {item.key === "sql" && <Database className="w-3 h-3 text-sky-400" />}
                      {item.label} <span className="opacity-70 font-mono">({item.count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!curatedSlugs && !problemsLoading && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {DIFFICULTY_FILTERS.map(({ key, label }) => {
                  const count =
                    key === "all"
                      ? trackScopedProblems.length
                      : trackScopedProblems.filter((p) => p.difficulty === key).length;
                  const active = difficultyFilter === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setDifficultyFilter(key)}
                      className={cn(
                        "px-2.5 py-1 rounded-control text-2xs font-bold transition-colors border",
                        active
                          ? key === "easy"
                            ? "bg-status-success text-white border-transparent"
                            : key === "medium"
                            ? "bg-status-warning text-white border-transparent"
                            : key === "hard"
                            ? "bg-status-danger text-white border-transparent"
                            : "bg-accent-primary text-white border-transparent"
                          : "bg-elevated border-border-subtle text-text-muted hover:text-primary hover:border-accent-primary/40"
                      )}
                    >
                      {label} <span className="opacity-70 font-mono">({count})</span>
                    </button>
                  );
                })}
              </div>

              {(query || typeFilter !== "all" || difficultyFilter !== "all" || companyTagFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setTypeFilter("all");
                    setDifficultyFilter("all");
                    setCompanyTagFilter("all");
                  }}
                  className="inline-flex items-center gap-1 text-2xs font-bold text-text-muted hover:text-primary transition-colors"
                >
                  <X className="w-3 h-3" />
                  Clear filters
                </button>
              )}
            </div>
          )}

          {!curatedSlugs && !problemsLoading && availableCompanyStats.length > 0 && (
            <div className="space-y-1.5">
              <div
                ref={companiesWrapRef}
                data-testid="company-filter-list"
                className={cn(
                  "flex items-center gap-1.5 flex-wrap transition-all",
                  !showAllCompanies && "max-h-[4.25rem] overflow-hidden"
                )}
              >
                <button
                  onClick={() => setCompanyTagFilter("all")}
                  className={cn(
                    "px-2.5 py-1 rounded-control text-2xs font-bold transition-colors border",
                    companyTagFilter === "all"
                      ? "bg-accent-primary text-white border-transparent"
                      : "bg-elevated border-border-subtle text-text-muted hover:text-primary hover:border-accent-primary/40"
                  )}
                >
                  All Companies{" "}
                  <span className="opacity-70 font-mono">
                    ({companyScopedProblems.filter((p) => p.companies && p.companies.length > 0).length})
                  </span>
                </button>
                {availableCompanyStats.map(({ name: company, count }) => {
                  const Icon = COMPANY_ICONS[company];
                  const active = companyTagFilter === company;
                  return (
                    <button
                      key={company}
                      onClick={() => setCompanyTagFilter(company)}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-control text-2xs font-bold transition-colors border",
                        active
                          ? "bg-accent-primary text-white border-transparent"
                          : "bg-elevated border-border-subtle text-text-muted hover:text-primary hover:border-accent-primary/40"
                      )}
                    >
                      {Icon && <Icon className="w-3 h-3 shrink-0" />}
                      {company} <span className="opacity-70 font-mono">({count})</span>
                    </button>
                  );
                })}
              </div>

              {(companiesOverflow || showAllCompanies || availableCompanyStats.length > 10) && (
                <button
                  type="button"
                  onClick={() => setShowAllCompanies((v) => !v)}
                  className="inline-flex items-center gap-1 text-2xs font-bold text-accent-primary hover:underline"
                >
                  {showAllCompanies ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      Show less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      Show all {availableCompanyStats.length} companies
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {curatedSlugs && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-control bg-accent-primary/10 border border-accent-primary/25 text-xs">
              <span className="text-accent-primary font-semibold">
                Showing {recommended.length} problem{recommended.length === 1 ? "" : "s"} recommended for your{" "}
                {companyParam ?? "company"} prep
              </span>
              <button
                onClick={() => router.push("/dashboard/practice")}
                className="font-bold text-accent-primary hover:underline flex items-center gap-1 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear filter</span>
              </button>
            </div>
          )}

          <div className="rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden">
          <div className="divide-y divide-border-subtle">
            {problemsLoading ? (
              <div className="p-8 text-center text-xs text-text-muted">Loading problems...</div>
            ) : displayList.length === 0 ? (
              <div className="p-8 text-center text-xs text-text-muted">
                {query || difficultyFilter !== "all" || companyTagFilter !== "all"
                  ? "No problems match your filters."
                  : "No recommended problems found."}
              </div>
            ) : (
              displayList.map((problem) => (
                <div
                  key={problem.id}
                  aria-busy={openingSlug === problem.slug}
                  className={cn(
                    "relative p-4 flex items-center justify-between gap-4 transition-all duration-200",
                    openingSlug === problem.slug
                      ? "bg-accent-primary/5 ring-1 ring-inset ring-accent-primary/30"
                      : "hover:bg-surface-hover/60",
                    openingSlug && openingSlug !== problem.slug && "opacity-60"
                  )}
                >
                  {openingSlug === problem.slug && (
                    <>
                      <span aria-hidden className="judge-bar absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-accent-primary/10" />
                      <span role="status" className="sr-only">
                        Opening {problem.title}…
                      </span>
                    </>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={cn(
                          "px-1.5 py-0.5 text-3xs font-bold rounded capitalize",
                          problem.difficulty === "easy"
                            ? "bg-status-success/15 text-status-success"
                            : problem.difficulty === "medium"
                            ? "bg-status-warning/15 text-status-warning"
                            : "bg-status-danger/15 text-status-danger"
                        )}
                      >
                        {problem.difficulty}
                      </span>
                      {problem.problem_type === "sql" && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-3xs font-bold rounded bg-sky-500/15 text-sky-400 border border-sky-500/25">
                          <Database className="w-2.5 h-2.5" />
                          SQL
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-primary truncate">
                      {problem.serial_number}. {problem.title}
                    </h3>
                    {problem.companies && problem.companies.length > 0 && (
                      <CompanyBadgeList companies={problem.companies} size="xs" className="mt-1.5" />
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      {problem.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 rounded bg-elevated border border-border-subtle text-3xs text-text-muted"
                        >
                          {tag}
                        </span>
                      ))}
                      {problem.acceptance_rate !== null && (
                        <span className="text-3xs text-text-muted font-mono">
                          {problem.acceptance_rate}% accepted
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {problem.solved && (
                      <CheckCircle2
                        className="w-4 h-4 text-status-success shrink-0"
                        aria-label="Solved"
                      />
                    )}
                    <SolveButton
                      slug={problem.slug}
                      returnTo={solveReturnTo}
                      opening={openingSlug === problem.slug}
                      disabled={openingSlug !== null}
                      onOpen={openProblem}
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          {!curatedSlugs && !problemsLoading && catalogPageCount > 1 && (
            <div className="p-3 border-t border-border-subtle flex items-center justify-between gap-3 flex-wrap">
              <span className="text-2xs text-text-muted">
                Showing {(catalogPage - 1) * PAGE_SIZE + 1}–
                {Math.min(catalogPage * PAGE_SIZE, catalogFiltered.length)} of {catalogFiltered.length}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={catalogPage === 1}
                  className="px-2.5 py-1 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                  Previous
                </button>
                {pageNumbersWithEllipsis(catalogPage, catalogPageCount).map((p, i) =>
                  p === "ellipsis" ? (
                    <span key={`ellipsis-${i}`} className="px-1.5 text-text-muted text-xs">
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={cn(
                        "w-7 h-7 rounded-control text-2xs font-bold transition-colors border",
                        p === catalogPage
                          ? "bg-accent-primary text-white border-transparent"
                          : "bg-elevated hover:bg-surface-hover text-text-secondary border-border-subtle"
                      )}
                    >
                      {p}
                    </button>
                  )
                )}
                <button
                  onClick={() => setPage((p) => Math.min(catalogPageCount, p + 1))}
                  disabled={catalogPage === catalogPageCount}
                  className="px-2.5 py-1 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                  Next
                </button>
              </div>
            </div>
          )}
          </div>
        </section>

        <section className="space-y-6">
          <div className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm text-primary flex items-center gap-2">
                <Target className="w-4 h-4 text-accent-secondary" />
                <span>Topic Ladder</span>
              </h3>
              <Link href="/dashboard/reports" className="text-2xs font-semibold text-accent-primary hover:underline">
                Details
              </Link>
            </div>
            {stats && stats.topic_mastery.length > 0 ? (
              <TopicMasteryList topics={stats.topic_mastery} limit={6} />
            ) : (
              <p className="text-xs text-text-muted text-center py-6">Solve a few problems to see this fill in.</p>
            )}
          </div>

          <SolvedBreakdownCard stats={stats} />

          <div className="p-5 rounded-panel bg-surface border border-accent-primary/25 shadow-subtle space-y-3">
            <h3 className="font-bold text-sm text-primary flex items-center gap-2">
              <Swords className="w-4 h-4 text-accent-primary" />
              <span>Rated Contests</span>
            </h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Compete head-to-head against real deadlines and a real rating that goes up or down — a different way
              to practice than solving on your own.
            </p>
            <Link
              href="/dashboard/contests"
              className="w-full py-2.5 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold transition-all shadow-subtle hover:shadow-glow flex items-center justify-center gap-1.5"
            >
              <span>Browse Contests</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </div>

      {/* Latest attempts, moved here from the Overview: this is where problems are solved, so it is where a student wants to see them. */}
      <RecentSubmissionsCard submissions={stats?.recent_submissions ?? []} loading={!stats} seeAll={{ href: "/dashboard/reports", label: "Full history" }} />
    </DashboardShell>
  );
}
