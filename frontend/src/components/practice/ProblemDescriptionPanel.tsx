"use client";

import { Fragment, memo, useState } from "react";
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Database,
  FileText,
  Lightbulb,
  ListChecks,
} from "lucide-react";
import { ProblemDetail } from "@/types/problem";
import { CompanyBadgeList } from "@/components/problems/CompanyBadge";
import { SqlResultGrid } from "@/components/sql/SqlResultGrid";

interface ProblemDescriptionPanelProps {
  problem: ProblemDetail;
  revealedHints: number;
  onRevealNextHint: () => void;
  preventCopy?: boolean;
}

/** Render inline markdown (`code` and **bold**) safely without raw backticks or asterisks leaking into UI. */
function InlineMarkdown({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
          return (
            <code
              key={idx}
              className="mx-0.5 rounded bg-elevated px-1.5 py-0.5 font-mono text-[12px] font-medium text-primary border border-border-subtle"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
          return (
            <strong key={idx} className="font-semibold text-primary">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </>
  );
}

/** Render multi-paragraph description text cleanly with paragraphs and bulleted/numbered lists. */
function DescriptionBody({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-3.5 text-[13.5px] leading-[1.75] text-text-secondary">
      {blocks.map((block, bIdx) => {
        const lines = block.split("\n").map((l) => l.trimEnd());
        const isBulletList = lines.length > 0 && lines.every((l) => /^[-*]\s+/.test(l.trim()) || /^\d+\.\s+/.test(l.trim()));

        if (isBulletList) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-1">
              {lines.map((line, lIdx) => {
                const cleaned = line.trim().replace(/^([-*]|\d+\.)\s+/, "");
                return (
                  <li key={lIdx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-accent-primary/70 shrink-0" />
                    <span className="flex-1">
                      <InlineMarkdown text={cleaned} />
                    </span>
                  </li>
                );
              })}
            </ul>
          );
        }

        return (
          <p key={bIdx} className="whitespace-pre-line">
            {lines.map((line, lIdx) => (
              <Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                <InlineMarkdown text={line} />
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

export const ProblemDescriptionPanel = memo(function ProblemDescriptionPanel({
  problem,
  revealedHints,
  onRevealNextHint,
  preventCopy = false,
}: ProblemDescriptionPanelProps) {
  // A problem imported without constraints/hints has them as null in the database; never assume an array.
  const constraints = problem.constraints ?? [];
  const hints = problem.hints ?? [];
  const isSql = problem.problem_type === "sql";
  const [showDdl, setShowDdl] = useState(false);
  const [copiedEx, setCopiedEx] = useState<number | null>(null);
  const schemaTables = problem.examples[0]?.tables ?? [];

  const handleCopyInput = async (idx: number, input: string) => {
    try {
      await navigator.clipboard.writeText(input);
      setCopiedEx(idx);
      setTimeout(() => setCopiedEx(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className={preventCopy ? "h-full overflow-y-auto select-none bg-surface/40" : "h-full overflow-y-auto bg-surface/40"}
      onCopy={preventCopy ? (e) => e.preventDefault() : undefined}
      onCut={preventCopy ? (e) => e.preventDefault() : undefined}
      onContextMenu={preventCopy ? (e) => e.preventDefault() : undefined}
    >
      <div className="p-5 sm:p-6 space-y-6 max-w-[74ch]">
        <div className="flex items-center justify-between gap-2 pb-1 border-b border-border-subtle/70">
          <div className="inline-flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-text-muted">
            <FileText className="w-3.5 h-3.5 text-accent-primary" />
            <span>Problem Statement</span>
          </div>
          {isSql && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 border border-sky-500/25 px-2 py-0.5 text-[10px] font-bold text-sky-400">
              <Database className="w-2.5 h-2.5" />
              SQL Query Challenge
            </span>
          )}
        </div>

        {problem.companies && problem.companies.length > 0 && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-panel bg-accent-primary/[0.04] border border-accent-primary/20">
            <Briefcase className="w-3.5 h-3.5 text-accent-primary shrink-0" />
            <span className="text-2xs font-bold text-text-muted uppercase tracking-wide shrink-0">Asked at</span>
            <CompanyBadgeList companies={problem.companies} size="sm" />
          </div>
        )}

        <DescriptionBody text={problem.description} />

        {/* SQL Schema Summary */}
        {isSql && (schemaTables.length > 0 || problem.sql_schema) && (
          <div className="rounded-panel border border-border-subtle bg-surface overflow-hidden shadow-subtle">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-border-subtle bg-elevated/60">
              <div className="flex items-center gap-2 text-xs font-bold text-primary">
                <Database className="w-3.5 h-3.5 text-sky-400" />
                <span>Database Schema</span>
                {problem.sql_order_sensitive && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-400">
                    Order Sensitive
                  </span>
                )}
              </div>
              {problem.sql_schema && (
                <button
                  type="button"
                  onClick={() => setShowDdl((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-primary hover:underline"
                >
                  {showDdl ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  <Code2 className="w-3 h-3" />
                  {showDdl ? "Hide DDL" : "View DDL"}
                </button>
              )}
            </div>

            {schemaTables.length > 0 && (
              <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {schemaTables.map((tbl, tIdx) => (
                  <div key={tbl.name ?? tIdx} className="rounded-control border border-border-subtle bg-elevated/35 p-2.5 space-y-1.5">
                    <div className="text-xs font-bold font-mono text-primary">{tbl.name}</div>
                    <div className="space-y-0.5">
                      {tbl.columns.map((colDef, cIdx) => {
                        const [cName, ...cType] = colDef.split(" ");
                        return (
                          <div key={cIdx} className="flex items-center justify-between gap-2 text-[11px] font-mono">
                            <span className="text-text-secondary truncate">{cName}</span>
                            <span className="text-[10px] text-text-muted uppercase">{cType.join(" ") || "TEXT"}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {showDdl && problem.sql_schema && (
              <pre className="px-3.5 py-2.5 border-t border-border-subtle bg-background/60 font-mono text-[11px] text-text-secondary overflow-x-auto">
                {problem.sql_schema}
              </pre>
            )}
          </div>
        )}

        {/* Examples */}
        <div className="space-y-3">
          {problem.examples.map((example, idx) => (
            <div key={idx} className="rounded-panel bg-surface border border-border-subtle p-4 space-y-2.5 shadow-subtle">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-primary">Example {idx + 1}</div>
                {!isSql && !preventCopy && (
                  <button
                    type="button"
                    onClick={() => void handleCopyInput(idx, example.input)}
                    className="inline-flex items-center gap-1 rounded-control px-2 py-0.5 text-[10px] font-semibold text-text-muted hover:text-primary hover:bg-elevated transition-colors"
                    title="Copy sample input"
                  >
                    {copiedEx === idx ? <Check className="w-3 h-3 text-status-success" /> : <Copy className="w-3 h-3" />}
                    {copiedEx === idx ? "Copied" : "Copy input"}
                  </button>
                )}
              </div>

              {isSql && example.tables && example.expected_table ? (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Input Tables</div>
                    {example.tables.map((tbl, tIdx) => (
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
                    <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Expected Output</div>
                    <SqlResultGrid
                      columns={example.expected_table.columns}
                      rows={example.expected_table.rows}
                      compact
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-control border border-border-subtle bg-elevated/45 p-3 font-mono text-[12.5px] text-text-secondary space-y-1.5 border-l-2 border-l-accent-primary/60">
                  <div className="break-words">
                    <span className="font-semibold text-text-muted">Input: </span>
                    <span className="text-primary">{example.input}</span>
                  </div>
                  <div className="break-words">
                    <span className="font-semibold text-text-muted">Output: </span>
                    <span className="text-status-success font-medium">{example.output}</span>
                  </div>
                </div>
              )}

              {example.explanation && (
                <div className="pt-0.5 text-text-muted font-sans text-13 leading-relaxed">
                  <span className="font-semibold text-text-secondary">Explanation: </span>
                  <InlineMarkdown text={example.explanation} />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Constraints */}
        {constraints.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-primary flex items-center gap-1.5 uppercase tracking-wide">
              <ListChecks className="w-3.5 h-3.5 text-accent-secondary" />
              Constraints
            </h3>
            <ul className="space-y-1.5 rounded-panel border border-border-subtle bg-surface p-3.5">
              {constraints.map((c, idx) => (
                <li key={idx} className="font-mono text-xs text-text-secondary pl-3.5 relative">
                  <span className="absolute left-0 top-1.5 w-1.5 h-1.5 rounded-full bg-accent-secondary/70" />
                  <InlineMarkdown text={c} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Hints */}
        {hints.length > 0 && (
          <div className="space-y-2.5 pb-4">
            <h3 className="text-xs font-bold text-primary flex items-center gap-1.5 uppercase tracking-wide">
              <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
              Hints ({revealedHints}/{hints.length})
            </h3>
            <div className="space-y-2">
              {hints.slice(0, revealedHints).map((hint, idx) => (
                <div
                  key={idx}
                  className="text-13 text-text-secondary leading-relaxed bg-amber-500/5 border border-amber-500/20 rounded-control p-3"
                >
                  <span className="font-bold text-amber-400">Hint {idx + 1}: </span>
                  <InlineMarkdown text={hint} />
                </div>
              ))}
              {revealedHints < hints.length && (
                <button
                  onClick={onRevealNextHint}
                  className="inline-flex items-center gap-1.5 rounded-control border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-400 hover:bg-amber-500/15 transition-colors"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Reveal hint {revealedHints + 1} of {hints.length}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
