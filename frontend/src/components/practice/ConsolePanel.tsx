"use client";

import { memo, useState } from "react";
import { ChevronDown, ChevronUp, Loader2, Maximize2, Minimize2, RefreshCw, Terminal, TriangleAlert } from "lucide-react";
import { ProblemExample, RunResponse } from "@/types/problem";
import { cn } from "@/lib/utils";
import { JudgingView, type RunProgress } from "./JudgingView";
import { VerdictView, describeVerdict } from "./VerdictView";
import { SqlResultGrid } from "@/components/sql/SqlResultGrid";

export type { RunProgress } from "./JudgingView";

export type ConsoleTab = "testcase" | "result";
export type LastAction = "run" | "submit" | null;
export type RunState = "idle" | "running" | "done" | "error";

interface ConsolePanelProps {
  examples: ProblemExample[];
  activeExample: number;
  onSelectExample: (idx: number) => void;
  activeTab: ConsoleTab;
  onTabChange: (tab: ConsoleTab) => void;
  lastAction: LastAction;
  runState: RunState;
  runResult: RunResponse | null;
  errorMessage: string | null;
  /** Where a run in flight is (sending / queued / running) and how many cases it will judge. */
  progress?: RunProgress | null;
  /** Date.now() when the run in flight was started — drives the live timer. */
  startedAt?: number;
  /** Changes with every finished run, so each verdict plays its reveal once (and tab-switching never replays it). */
  resultKey?: number;
  /** How many cases a Run and a Submit judge — drawn while the judge works, before the server says. */
  caseCounts?: { samples: number; total: number } | null;
  /** After a Run passes every sample case: submit it for real. */
  onSubmit?: () => void;
  /** After a failure to reach the judge: try the same action again. */
  onRetry?: () => void;
  /** Whether this is a SQL query problem (improves status & empty-state copy). */
  isSql?: boolean;
  /** Optional expand/restore console height toggle for desktop split layout. */
  expanded?: boolean;
  onToggleExpand?: () => void;
  /** Optional collapse-to-bar toggle so the code editor gets full height while typing. */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const ConsolePanel = memo(function ConsolePanel({
  examples,
  activeExample,
  onSelectExample,
  activeTab,
  onTabChange,
  lastAction,
  runState,
  runResult,
  errorMessage,
  progress,
  startedAt,
  resultKey = 0,
  caseCounts,
  onSubmit,
  onRetry,
  isSql = false,
  expanded = false,
  onToggleExpand,
  collapsed = false,
  onToggleCollapse,
}: ConsolePanelProps) {
  // A small, always-visible cue on the Result tab, so the outcome is clear even while looking at the Testcase tab —
  // but only once the verdict has actually been revealed, never ahead of it.
  const [settledKey, setSettledKey] = useState<number | null>(null);
  const verdictMeta = runState === "done" && runResult && settledKey === resultKey ? describeVerdict(runResult, lastAction) : null;
  const verdictTone = verdictMeta?.tone ?? null;

  return (
    <div className="flex h-full flex-col bg-surface border-t border-border-subtle">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-elevated/40 px-3 pt-2" role="tablist">
        <div className="flex items-center gap-1">
          <button
            role="tab"
            aria-selected={activeTab === "testcase"}
            onClick={() => onTabChange("testcase")}
            className={cn(
              "rounded-t-control px-3 py-1.5 text-2xs font-bold transition-colors border-b-2",
              activeTab === "testcase"
                ? "border-accent-primary bg-surface text-primary"
                : "border-transparent text-text-muted hover:text-primary"
            )}
          >
            {isSql ? "Sample Tables" : "Testcase"}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "result"}
            onClick={() => onTabChange("result")}
            className={cn(
              "flex items-center gap-1.5 rounded-t-control px-3 py-1.5 text-2xs font-bold transition-colors border-b-2",
              activeTab === "result"
                ? "border-accent-primary bg-surface text-primary"
                : "border-transparent text-text-muted hover:text-primary"
            )}
          >
            <span>Result</span>
            {runState === "running" && <Loader2 className="h-3 w-3 animate-spin text-accent-primary" aria-label="Running" />}
            {verdictTone && (
              <span
                data-testid="result-tab-dot"
                aria-hidden
                className={cn("h-1.5 w-1.5 rounded-full", verdictTone === "success" ? "bg-status-success" : verdictTone === "warning" ? "bg-status-warning" : "bg-status-danger")}
              />
            )}
            {runState === "error" && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-status-danger" />}
          </button>
        </div>

        <div className="flex items-center gap-1 mb-1">
          {onToggleExpand && !collapsed && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-[11px] font-semibold text-text-muted hover:text-primary hover:bg-surface transition-colors"
              title={expanded ? "Restore console height" : "Expand console"}
              aria-label={expanded ? "Restore console height" : "Expand console"}
            >
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{expanded ? "Restore" : "Expand"}</span>
            </button>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-[11px] font-semibold text-text-muted hover:text-primary hover:bg-surface transition-colors"
              title={collapsed ? "Show console" : "Minimize console to expand editor"}
              aria-label={collapsed ? "Show console" : "Minimize console"}
            >
              {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{collapsed ? "Open" : "Hide"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Both panes stay mounted (just hidden): flipping to Testcase and back must not replay a verdict. */}
      <div className="min-h-0 flex-1">
        <div className={cn("h-full overflow-y-auto", activeTab !== "testcase" && "hidden")}>
          <div className="p-4">
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {examples.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => onSelectExample(idx)}
                  className={cn(
                    "rounded-control border px-2.5 py-1 text-2xs font-bold transition-colors",
                    activeExample === idx
                      ? "border-accent-primary/30 bg-accent-primary/10 text-accent-primary"
                      : "border-border-subtle text-text-muted hover:text-primary"
                  )}
                >
                  Case {idx + 1}
                </button>
              ))}
            </div>
            {examples[activeExample]?.tables && examples[activeExample]?.expected_table ? (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="text-3xs font-bold uppercase tracking-wide text-text-muted">Input Tables</div>
                  {examples[activeExample].tables!.map((tbl, tIdx) => (
                    <SqlResultGrid
                      key={tbl.name ?? tIdx}
                      title={tbl.name}
                      columns={tbl.columns.map((c) => c.split(" ")[0])}
                      rows={tbl.rows}
                      compact
                    />
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="text-3xs font-bold uppercase tracking-wide text-text-muted">Expected Output</div>
                  <SqlResultGrid
                    columns={examples[activeExample].expected_table!.columns}
                    rows={examples[activeExample].expected_table!.rows}
                    compact
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2 font-mono text-xs text-text-secondary">
                <div>
                  <div className="mb-1 text-3xs uppercase tracking-wide text-text-muted">Input</div>
                  <div className="rounded-control border border-border-subtle bg-elevated/60 px-3 py-2">{examples[activeExample]?.input}</div>
                </div>
                <div>
                  <div className="mb-1 text-3xs uppercase tracking-wide text-text-muted">Expected Output</div>
                  <div className="rounded-control border border-border-subtle bg-elevated/60 px-3 py-2">{examples[activeExample]?.output}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={cn("h-full overflow-y-auto", activeTab !== "result" && "hidden")}>
          <ResultTab
            runState={runState}
            runResult={runResult}
            errorMessage={errorMessage}
            lastAction={lastAction}
            progress={progress ?? { phase: "sending" }}
            startedAt={startedAt ?? 0}
            resultKey={resultKey}
            fallbackCases={lastAction === "submit" ? (caseCounts?.total ?? 0) : (caseCounts?.samples ?? examples.length)}
            isSql={isSql}
            onSubmit={onSubmit}
            onRetry={onRetry}
            onSettled={() => setSettledKey(resultKey)}
          />
        </div>
      </div>
    </div>
  );
});

function ResultTab({
  runState,
  runResult,
  errorMessage,
  lastAction,
  progress,
  startedAt,
  resultKey,
  fallbackCases,
  isSql = false,
  onSubmit,
  onRetry,
  onSettled,
}: {
  runState: RunState;
  runResult: RunResponse | null;
  errorMessage: string | null;
  lastAction: LastAction;
  progress: RunProgress;
  startedAt: number;
  resultKey: number;
  fallbackCases: number;
  isSql?: boolean;
  onSubmit?: () => void;
  onRetry?: () => void;
  onSettled: () => void;
}) {
  if (runState === "idle") {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center">
        <div className="flex flex-col items-center gap-2 text-xs text-text-muted">
          <Terminal className="h-5 w-5 text-text-muted/60" />
          <span>{isSql ? "Run your SQL query to see output tables here." : "Run your code to see program output here."}</span>
          <span className="text-[11px] text-text-muted/80">
            Press <kbd className="rounded border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[10px]">Ctrl+Enter</kbd> to Run ·{" "}
            <kbd className="rounded border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[10px]">Ctrl+Shift+Enter</kbd> to Submit
          </span>
        </div>
      </div>
    );
  }

  if (runState === "running") {
    return <JudgingView action={lastAction === "submit" ? "submit" : "run"} progress={progress} startedAt={startedAt} fallbackCases={fallbackCases} isSql={isSql} />;
  }

  if (runState === "error") {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center">
        <div role="alert" className="flex max-w-xs flex-col items-center gap-2.5 text-xs text-status-danger">
          <TriangleAlert className="h-5 w-5" />
          <span>{errorMessage ?? "Something went wrong running your code."}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-control border border-border-strong bg-elevated px-3 py-1.5 text-2xs font-bold text-primary transition-colors hover:bg-surface-hover"
            >
              <RefreshCw className="h-3 w-3" aria-hidden /> Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!runResult) return null;

  return <VerdictView key={resultKey} result={runResult} action={lastAction} onSubmit={onSubmit} onSettled={onSettled} />;
}
