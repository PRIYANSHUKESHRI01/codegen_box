"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, Search, AlertCircle, CheckCircle2, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { rowsToCsv, rowsToMarkdown } from "@/lib/sqlFormatter";

type CellValue = string | number | boolean | null | undefined;

interface SqlResultGridProps {
  columns: string[];
  rows: CellValue[][];
  title?: string;
  executionTimeMs?: number | null;
  truncated?: boolean;
  emptyLabel?: string;
  compact?: boolean;
  searchable?: boolean;
  exportable?: boolean;
  /** Optional expected columns/rows for visual row/cell diffing in SQL Judge verdicts. */
  compareAgainst?: {
    columns: string[];
    rows: CellValue[][];
  } | null;
  orderSensitive?: boolean;
}

function normalizeCell(val: CellValue): string {
  if (val === null || val === undefined) return "__NULL__";
  if (typeof val === "number") return String(Number(val.toFixed(6)));
  if (typeof val === "string" && val.trim() !== "" && !Number.isNaN(Number(val))) {
    return String(Number(Number(val).toFixed(6)));
  }
  return String(val);
}

function isNumericValue(val: CellValue): boolean {
  return typeof val === "number";
}

export function SqlResultGrid({
  columns,
  rows,
  title,
  executionTimeMs,
  truncated = false,
  emptyLabel = "Query returned 0 rows.",
  compact = false,
  searchable = false,
  exportable = false,
  compareAgainst = null,
  orderSensitive = false,
}: SqlResultGridProps) {
  const [filterText, setFilterText] = useState("");
  const [copiedType, setCopiedType] = useState<"csv" | "json" | "md" | null>(null);

  const filteredRows = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => row.some((cell) => String(cell ?? "NULL").toLowerCase().includes(q)));
  }, [rows, filterText]);

  const expectedRowSet = useMemo(() => {
    if (!compareAgainst) return null;
    const map = new Map<string, number>();
    for (const r of compareAgainst.rows) {
      const key = JSON.stringify(r.map(normalizeCell));
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [compareAgainst]);

  const columnsMatch = useMemo(() => {
    if (!compareAgainst) return true;
    if (columns.length !== compareAgainst.columns.length) return false;
    return columns.every((c, i) => c.trim().toLowerCase() === (compareAgainst.columns[i] ?? "").trim().toLowerCase());
  }, [columns, compareAgainst]);

  const handleCopy = async (kind: "csv" | "json" | "md") => {
    let text = "";
    const normalizedRows = filteredRows.map((r) => r.map((c) => (c === undefined ? null : c)));
    if (kind === "csv") text = rowsToCsv(columns, normalizedRows);
    else if (kind === "md") text = rowsToMarkdown(columns, normalizedRows);
    else {
      const objs = normalizedRows.map((r) => Object.fromEntries(columns.map((c, idx) => [c, r[idx] ?? null])));
      text = JSON.stringify(objs, null, 2);
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadCsv = () => {
    const csv = rowsToCsv(
      columns,
      filteredRows.map((r) => r.map((c) => (c === undefined ? null : c)))
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "query-result").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-panel border border-border-subtle bg-surface overflow-hidden shadow-subtle">
      {(title || executionTimeMs != null || searchable || exportable || columns.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-border-subtle bg-elevated/50">
          <div className="flex items-center gap-2 min-w-0">
            <Table2 className="w-3.5 h-3.5 text-accent-primary shrink-0" />
            {title && <span className="text-xs font-bold text-primary truncate">{title}</span>}
            <span className="inline-flex items-center gap-1 rounded-full bg-elevated border border-border-subtle px-2 py-0.5 font-mono text-[10px] font-semibold text-text-muted">
              {filteredRows.length} {filteredRows.length === 1 ? "row" : "rows"}
              {truncated ? "+" : ""}
            </span>
            {executionTimeMs != null && (
              <span className="inline-flex items-center rounded-full bg-status-success/10 border border-status-success/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-status-success">
                {executionTimeMs.toFixed(1)} ms
              </span>
            )}
            {compareAgainst && !columnsMatch && (
              <span className="inline-flex items-center gap-1 rounded-full bg-status-danger/10 border border-status-danger/30 px-2 py-0.5 text-[10px] font-bold text-status-danger">
                <AlertCircle className="w-3 h-3" /> Column names differ
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {searchable && rows.length > 0 && (
              <div className="relative">
                <Search className="w-3 h-3 text-text-muted absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter rows..."
                  className="pl-6 pr-2 py-1 text-[11px] w-32 sm:w-40 rounded-control bg-surface border border-border-subtle text-primary placeholder:text-text-muted outline-none focus:border-accent-primary"
                />
              </div>
            )}

            {exportable && columns.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handleCopy("csv")}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-control border border-border-subtle bg-surface text-[11px] font-semibold text-text-secondary hover:text-primary hover:border-accent-primary/40 transition-colors"
                  title="Copy as CSV"
                >
                  {copiedType === "csv" ? <Check className="w-3 h-3 text-status-success" /> : <Copy className="w-3 h-3" />}
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy("json")}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-control border border-border-subtle bg-surface text-[11px] font-semibold text-text-secondary hover:text-primary hover:border-accent-primary/40 transition-colors"
                  title="Copy as JSON"
                >
                  {copiedType === "json" ? <Check className="w-3 h-3 text-status-success" /> : <Copy className="w-3 h-3" />}
                  JSON
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-control border border-border-subtle bg-surface text-[11px] font-semibold text-text-secondary hover:text-primary hover:border-accent-primary/40 transition-colors"
                  title="Download CSV"
                >
                  <Download className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {columns.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-text-muted">{emptyLabel}</div>
      ) : (
        <div className={cn("overflow-auto", compact ? "max-h-56" : "max-h-[420px]")}>
          <table className="w-full border-collapse text-left font-mono text-xs">
            <thead className="sticky top-0 z-10 bg-elevated/95 backdrop-blur-sm border-b border-border-subtle">
              <tr>
                <th className="w-10 px-2.5 py-2 text-[10px] font-semibold text-text-muted border-r border-border-subtle/60 text-center select-none">
                  #
                </th>
                {columns.map((col, idx) => {
                  const expectedCol = compareAgainst?.columns[idx];
                  const colBad =
                    compareAgainst &&
                    expectedCol !== undefined &&
                    col.trim().toLowerCase() !== expectedCol.trim().toLowerCase();
                  return (
                    <th
                      key={`${col}-${idx}`}
                      className={cn(
                        "px-3 py-2 text-[11px] font-bold whitespace-nowrap border-r border-border-subtle/60 last:border-r-0",
                        colBad ? "bg-status-danger/10 text-status-danger" : "text-primary"
                      )}
                    >
                      {col}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/60">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-6 text-center font-sans text-xs text-text-muted">
                    {emptyLabel}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, rIdx) => {
                  let rowStatus: "ok" | "bad" | null = null;
                  if (compareAgainst) {
                    if (orderSensitive) {
                      const exp = compareAgainst.rows[rIdx];
                      rowStatus =
                        exp &&
                        exp.length === row.length &&
                        exp.every((v, cIdx) => normalizeCell(v) === normalizeCell(row[cIdx]))
                          ? "ok"
                          : "bad";
                    } else if (expectedRowSet) {
                      const key = JSON.stringify(row.map(normalizeCell));
                      rowStatus = expectedRowSet.has(key) ? "ok" : "bad";
                    }
                  }

                  return (
                    <tr
                      key={rIdx}
                      className={cn(
                        "transition-colors hover:bg-surface-hover/50",
                        rowStatus === "bad" && "bg-status-danger/5 hover:bg-status-danger/10",
                        rowStatus === "ok" && "bg-status-success/[0.03]"
                      )}
                    >
                      <td className="px-2.5 py-1.5 text-[10px] text-text-muted border-r border-border-subtle/60 text-center select-none">
                        <span className="inline-flex items-center gap-1">
                          {rowStatus === "ok" && <CheckCircle2 className="w-2.5 h-2.5 text-status-success" />}
                          {rowStatus === "bad" && <AlertCircle className="w-2.5 h-2.5 text-status-danger" />}
                          {rIdx + 1}
                        </span>
                      </td>
                      {columns.map((_, cIdx) => {
                        const cell = row[cIdx];
                        const expectedCell = compareAgainst && orderSensitive ? compareAgainst.rows[rIdx]?.[cIdx] : undefined;
                        const cellBad =
                          compareAgainst &&
                          orderSensitive &&
                          compareAgainst.rows[rIdx] !== undefined &&
                          normalizeCell(cell) !== normalizeCell(expectedCell);

                        return (
                          <td
                            key={cIdx}
                            className={cn(
                              "px-3 py-1.5 border-r border-border-subtle/40 last:border-r-0 whitespace-nowrap max-w-[320px] truncate",
                              isNumericValue(cell) ? "text-right tabular-nums text-sky-400" : "text-text-secondary",
                              cellBad && "bg-status-danger/15 font-semibold text-status-danger"
                            )}
                            title={cell === null || cell === undefined ? "NULL" : String(cell)}
                          >
                            {cell === null || cell === undefined ? (
                              <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold italic bg-elevated text-text-muted border border-border-subtle">
                                NULL
                              </span>
                            ) : (
                              String(cell)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {truncated && (
        <div className="px-3 py-1.5 border-t border-border-subtle bg-amber-500/5 text-[11px] text-amber-500">
          Showing first {rows.length} rows (output truncated to keep the workspace fast).
        </div>
      )}
    </div>
  );
}
