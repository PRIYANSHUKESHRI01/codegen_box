"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, FileCode2, Database, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { CompanyBadgeList } from "@/components/problems/CompanyBadge";
import { ContestProblemCreatorModal } from "@/components/admin/problems/ContestProblemCreatorModal";
import { type ToastTrigger } from "@/lib/toast";

interface ApiProblem {
  id: number;
  slug: string;
  title: string;
  serial_number: number;
  difficulty: "easy" | "medium" | "hard";
  problem_type?: "coding" | "sql";
  tags: string[];
  companies: string[] | null;
  created_at: string;
  submissions_count: number;
  accepted_submissions_count: number;
  acceptance_rate: number | null;
}

interface ApiPage<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
}

interface ProblemsResponse {
  problems: ApiPage<ApiProblem>;
  counts: { total: number; easy: number; medium: number; hard: number };
}

const DIFFICULTY_BADGE: Record<ApiProblem["difficulty"], string> = {
  easy: "bg-status-success/15 text-status-success border-status-success/30",
  medium: "bg-status-warning/15 text-status-warning border-status-warning/30",
  hard: "bg-status-danger/15 text-status-danger border-status-danger/30",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * The real problem catalog — replaces a hardcoded 5-row mock table (with
 * fabricated "In Review"/"Needs Testcases" statuses and a fake "Add
 * Problem" button that never called any API). Submission/acceptance
 * numbers here are live, computed from the real submissions table (see
 * AdminProblemController::index()) rather than Problem's own
 * total_submissions/acceptance_rate columns, which turned out to be static
 * seed flavor-text (e.g. "284,190 submissions" against a platform that has
 * recorded a few dozen real ones, total). No "Add Problem" action exists
 * here — problems are authored through a structured function-signature +
 * verified-test-case pipeline (see AdminProblemController::store()'s own
 * docblock), which has no quick-form equivalent yet; showing one that
 * didn't actually work would be the same kind of fabrication this panel
 * replaces.
 */
export function ProblemBankPanel({ triggerToast, readOnly = false }: { triggerToast: ToastTrigger; readOnly?: boolean }) {
  const [problems, setProblems] = useState<ApiProblem[]>([]);
  const [counts, setCounts] = useState<ProblemsResponse["counts"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [search, setSearch] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const [difficulty, setDifficulty] = useState<"" | ApiProblem["difficulty"]>("");
  const [problemType, setProblemType] = useState<"" | "coding" | "sql">("");
  const [creatorType, setCreatorType] = useState<"sql" | "coding" | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    (s: string, diff: string, pType: string) => {
      setLoading(true);
      const params = new URLSearchParams();
      if (s) params.set("search", s);
      if (diff) params.set("difficulty", diff);
      if (pType) params.set("problem_type", pType);
      api
        .get<ProblemsResponse>(`/admin/problems?${params.toString()}`)
        .then((res) => {
          setProblems(res.problems.data);
          setCounts(res.counts);
          setPage(res.problems.current_page);
          setHasMore(res.problems.current_page < res.problems.last_page);
        })
        .catch((err) => triggerToast(err instanceof ApiError ? err.message : "Failed to load the problem catalog.", "error"))
        .finally(() => setLoading(false));
    },
    [triggerToast]
  );

  useEffect(() => {
    load(searchDebounced, difficulty, problemType);
  }, [searchDebounced, difficulty, problemType, load]);

  const loadMore = () => {
    setLoadingMore(true);
    const params = new URLSearchParams({ page: String(page + 1) });
    if (searchDebounced) params.set("search", searchDebounced);
    if (difficulty) params.set("difficulty", difficulty);
    if (problemType) params.set("problem_type", problemType);
    api
      .get<ProblemsResponse>(`/admin/problems?${params.toString()}`)
      .then((res) => {
        setProblems((prev) => [...prev, ...res.problems.data]);
        setPage(res.problems.current_page);
        setHasMore(res.problems.current_page < res.problems.last_page);
      })
      .catch((err) => triggerToast(err instanceof ApiError ? err.message : "Failed to load more problems.", "error"))
      .finally(() => setLoadingMore(false));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-primary flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-accent-primary" />
            <span>Problem Bank</span>
          </h2>
          <p className="text-xs text-text-muted">{counts?.total ?? "—"} problem(s) in the catalog.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-control bg-surface border border-border-subtle text-primary placeholder-text-muted outline-none focus:border-accent-primary"
            />
          </div>
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => setCreatorType("sql")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
              >
                <Database className="w-3.5 h-3.5" />
                Create SQL Question
              </button>
              <button
                type="button"
                onClick={() => setCreatorType("coding")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Coding Question
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "", label: "All Tracks" },
            { id: "sql", label: "SQL Queries" },
            { id: "coding", label: "DSA & Coding" },
          ] as const
        ).map((t) => (
          <button
            key={t.id || "all"}
            type="button"
            onClick={() => setProblemType(t.id)}
            className={cn(
              "px-3 py-1 rounded-control text-2xs font-bold border transition-colors",
              problemType === t.id
                ? t.id === "sql"
                  ? "bg-sky-500 text-white border-sky-500"
                  : "bg-accent-primary text-white border-accent-primary"
                : "bg-surface text-text-secondary border-border-subtle hover:text-primary"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(["", "easy", "medium", "hard"] as const).map((d) => (
          <button
            key={d || "all"}
            onClick={() => setDifficulty(d)}
            className={cn(
              "p-3.5 rounded-panel border shadow-subtle text-left transition-colors",
              difficulty === d ? "border-accent-primary bg-accent-primary/5" : "border-border-subtle bg-surface hover:border-border-strong"
            )}
          >
            <span className="text-2xs font-semibold text-text-muted uppercase tracking-wider block">
              {d === "" ? "All" : d.charAt(0).toUpperCase() + d.slice(1)}
            </span>
            <span className="text-xl font-black text-primary mt-1 block font-mono">
              {counts ? (d === "" ? counts.total : counts[d]) : "—"}
            </span>
          </button>
        ))}
      </div>

      {creatorType && (
        <ContestProblemCreatorModal
          apiPrefix="/admin"
          initialType={creatorType}
          onClose={() => setCreatorType(null)}
          onCreated={() => {
            setCreatorType(null);
            load(searchDebounced, difficulty, problemType);
          }}
          onToast={triggerToast}
        />
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">Loading problem catalog...</div>
      ) : problems.length === 0 ? (
        <div className="p-8 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
          {searchDebounced ? "No problems match your search." : "No problems in the catalog yet."}
        </div>
      ) : (
        <div className="rounded-panel bg-surface border border-border-subtle overflow-hidden shadow-subtle">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-elevated/70 border-b border-border-subtle text-text-muted font-bold uppercase tracking-wider text-3xs">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Difficulty</th>
                  <th className="px-4 py-3">Tags</th>
                  <th className="px-4 py-3">Companies</th>
                  <th className="px-4 py-3">Added</th>
                  <th className="px-4 py-3 text-right">Real Submissions</th>
                  <th className="px-4 py-3 text-right">Real Acceptance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {problems.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-hover/60 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-text-muted">{p.serial_number}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-primary">{p.title}</span>
                        {p.problem_type === "sql" && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-sky-500/15 text-sky-400 border border-sky-500/30">
                            SQL
                          </span>
                        )}
                      </div>
                      <div className="text-3xs font-mono text-text-muted">/{p.slug}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("px-2 py-0.5 text-3xs font-bold rounded-full border", DIFFICULTY_BADGE[p.difficulty])}>
                        {p.difficulty.charAt(0).toUpperCase() + p.difficulty.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(p.tags ?? []).slice(0, 3).map((tag) => (
                          <span key={tag} className="px-1.5 py-0.5 text-3xs rounded bg-elevated text-text-secondary border border-border-subtle">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {p.companies && p.companies.length > 0 ? (
                        <CompanyBadgeList companies={p.companies} size="xs" />
                      ) : (
                        <span className="text-3xs text-text-muted">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-muted whitespace-nowrap">{formatDate(p.created_at)}</td>
                    <td className="px-4 py-3 text-right font-mono text-primary">{p.submissions_count}</td>
                    <td className="px-4 py-3 text-right font-mono text-text-secondary">
                      {p.acceptance_rate !== null ? `${p.acceptance_rate}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasMore && (
            <div className="p-3 border-t border-border-subtle flex justify-center">
              <button
                onClick={loadMore}
                disabled={loadingMore}
                className="px-4 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-50"
              >
                {loadingMore ? "Loading..." : "Load more"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
