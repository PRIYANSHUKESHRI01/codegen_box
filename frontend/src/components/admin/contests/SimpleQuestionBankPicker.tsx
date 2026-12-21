"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Database, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  filterCatalogProblems,
  type DifficultyFilterId,
  type FilterableCatalogProblem,
  type TrackFilterId,
} from "@/lib/contestBuilder";

export interface SelectableProblem extends FilterableCatalogProblem {
  is_public?: boolean;
}

const PAGE_SIZE = 80;

const DIFFICULTY_BADGE: Record<string, string> = {
  easy: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  medium: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  hard: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
};

interface SimpleQuestionBankPickerProps {
  problems: SelectableProblem[];
  selectedIds: number[];
  onToggle: (problemId: number) => void;
  onClearSelection?: () => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  showCustomFilter?: boolean;
  emptyHint?: string;
  listClassName?: string;
}

/**
 * Simple multi-select question bank picker shared by TPO and SuperAdmin contest flows.
 * Users simply search/filter and check the questions they want to include.
 */
export function SimpleQuestionBankPicker({
  problems,
  selectedIds,
  onToggle,
  onClearSelection,
  loading = false,
  error = null,
  onRetry,
  showCustomFilter = false,
  emptyHint = "No questions available.",
  listClassName = "max-h-60",
}: SimpleQuestionBankPickerProps) {
  const [search, setSearch] = useState("");
  const [track, setTrack] = useState<TrackFilterId>("all");
  const [difficulty, setDifficulty] = useState<DifficultyFilterId>("all");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [search, track, difficulty]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const counts = useMemo(() => {
    const sql = problems.filter((p) => p.problem_type === "sql").length;
    const custom = problems.filter((p) => p.is_custom).length;
    return { all: problems.length, coding: problems.length - sql, sql, custom };
  }, [problems]);

  const filtered = useMemo(
    () => filterCatalogProblems(problems, { track, difficulty, search }),
    [problems, track, difficulty, search]
  );

  const visible = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-border-subtle bg-elevated/40 py-6 text-xs text-text-muted">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading question bank...
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-2xs text-rose-600 dark:text-rose-300">
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-rose-500/40 bg-surface px-2.5 py-1 text-3xs font-bold text-primary hover:bg-elevated"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Search + Selected count */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions by name or tag..."
            aria-label="Search question bank"
            className="w-full rounded-xl border border-border-subtle bg-elevated/60 py-2 pl-8 pr-3 text-xs text-primary placeholder:text-text-muted outline-none focus:border-accent-primary"
          />
        </div>
        {selectedIds.length > 0 && (
          <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-accent-primary/30 bg-accent-primary/10 px-2.5 py-1.5 text-3xs font-bold text-accent-primary">
            <span>{selectedIds.length} selected</span>
            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="ml-1 text-text-muted hover:text-primary"
                aria-label="Clear selected questions"
              >
                ×
              </button>
            )}
          </div>
        )}
      </div>

      {/* Compact Track & Difficulty Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "coding", label: `Coding (${counts.coding})` },
              { id: "sql", label: `SQL (${counts.sql})` },
              ...(showCustomFilter && counts.custom > 0 ? [{ id: "custom" as const, label: `Custom (${counts.custom})` }] : []),
            ] satisfies ReadonlyArray<{ id: TrackFilterId; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTrack(t.id)}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-3xs font-bold transition-colors",
                track === t.id
                  ? "border-accent-primary bg-accent-primary text-white"
                  : "border-border-subtle bg-elevated/60 text-text-secondary hover:text-primary"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(["all", "easy", "medium", "hard"] as const).map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => setDifficulty(diff)}
              className={cn(
                "rounded-full border px-2 py-0.5 text-3xs font-bold capitalize transition-colors",
                difficulty === diff
                  ? "border-primary bg-primary text-surface"
                  : "border-border-subtle bg-elevated/40 text-text-secondary hover:text-primary"
              )}
            >
              {diff === "all" ? "Any" : diff}
            </button>
          ))}
        </div>
      </div>

      {/* Checkbox Question List */}
      <div className={cn("space-y-1 overflow-y-auto rounded-xl border border-border-subtle bg-elevated/30 p-1.5", listClassName)}>
        {visible.length === 0 ? (
          <p className="py-6 text-center text-2xs text-text-muted">
            {search || difficulty !== "all" || track !== "all" ? "No questions match your search." : emptyHint}
          </p>
        ) : (
          <>
            {visible.map((p) => {
              const checked = selectedSet.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onToggle(p.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors",
                    checked
                      ? "border-accent-primary/40 bg-accent-primary/10"
                      : "border-transparent hover:border-border-subtle hover:bg-surface"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                      checked ? "border-accent-primary bg-accent-primary text-white" : "border-border-subtle bg-surface"
                    )}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <span
                    className={cn(
                      "w-14 shrink-0 rounded px-1.5 py-0.5 text-center text-3xs font-bold capitalize",
                      DIFFICULTY_BADGE[p.difficulty.toLowerCase()] ?? "bg-elevated text-text-muted"
                    )}
                  >
                    {p.difficulty}
                  </span>
                  {p.problem_type === "sql" && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-3xs font-bold text-sky-600 dark:text-sky-300">
                      <Database className="h-2.5 w-2.5" />
                      SQL
                    </span>
                  )}
                  {p.is_custom && (
                    <span className="shrink-0 rounded bg-violet-500/15 px-1.5 py-0.5 text-3xs font-bold text-violet-600 dark:text-violet-300">
                      Custom
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-medium text-primary">{p.title}</span>
                </button>
              );
            })}

            {filtered.length > visible.length && (
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                  className="rounded-lg px-3 py-1.5 text-3xs font-bold text-accent-primary hover:bg-surface"
                >
                  Show {Math.min(PAGE_SIZE, filtered.length - visible.length)} more ({filtered.length - visible.length} left)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
