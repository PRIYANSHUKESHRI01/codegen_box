"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Branch } from "@/lib/branches";
import { cn } from "@/lib/utils";

/**
 * "Which branch are these students in?" — radio chips scoped to the chosen department.
 * Starts on `blankLabel` ("My file has a branch column") so multi-branch sheets keep
 * working with zero extra clicks, while single-branch sheets can pick the exact branch
 * once and omit/leave blank the `branch` column in every row.
 */
export function BranchPicker({
  branches,
  value,
  onChange,
  label = "Branch / Programme",
  blankLabel = "My file has a branch column",
  hint,
  className,
}: {
  branches: Branch[];
  value: string;
  onChange: (code: string) => void;
  label?: string;
  blankLabel?: string;
  hint?: string;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const showSearch = branches.length > 10;

  const visibleBranches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter((b) => b.name.toLowerCase().includes(q) || b.short.toLowerCase().includes(q) || b.code.toLowerCase().includes(q));
  }, [branches, query]);

  if (branches.length === 0) return null;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-2xs font-bold uppercase tracking-wide text-text-muted">{label}</span>
        {showSearch && (
          <label className="relative block">
            <span className="sr-only">Filter branches</span>
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter branches…"
              className="h-7 w-40 rounded-lg border border-border-subtle bg-surface pl-6 pr-2 text-2xs text-primary placeholder:text-text-muted focus:border-indigo-500 focus:outline-none"
            />
          </label>
        )}
      </div>

      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        <button
          type="button"
          role="radio"
          aria-checked={value === ""}
          onClick={() => onChange("")}
          className={cn(
            "rounded-xl border px-3 py-2 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.98]",
            value === ""
              ? "border-transparent bg-sky-500/10 text-sky-700 ring-2 ring-sky-500/30 dark:text-sky-300"
              : "border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-primary"
          )}
        >
          {blankLabel}
        </button>

        {visibleBranches.map((b) => {
          const on = value === b.code;
          return (
            <button
              key={b.code}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(b.code)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.98]",
                on
                  ? "border-transparent bg-sky-500/10 text-sky-700 ring-2 ring-sky-500/30 dark:text-sky-300"
                  : "border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-primary"
              )}
            >
              <span>{b.name}</span>
              {b.short && b.short !== b.name && (
                <span className={cn("rounded px-1.5 py-px text-3xs font-extrabold", on ? "bg-sky-500/15" : "bg-elevated text-text-muted")}>
                  {b.short}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {hint && <p className="text-2xs leading-relaxed text-text-muted">{hint}</p>}
    </div>
  );
}
