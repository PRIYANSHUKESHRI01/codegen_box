"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  Rocket,
  Search,
  Users,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { LaunchpadResultRow, LaunchpadStatus, LaunchpadTrack } from "@/types/collegeAssessment";

export interface TpoLaunchpadProgramItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  track: LaunchpadTrack;
  status: LaunchpadStatus;
  is_open: boolean;
  duration_days: number;
  min_readiness_percent: number;
  passing_score_percent: number;
  starts_at: string | null;
  ends_at: string | null;
  published_at: string | null;
  read_only: boolean;
  enrolled_count: number;
  attempted_count: number;
  not_started_count: number;
  in_progress_count: number;
  completed_count: number;
}

interface TpoLaunchpadShowResponse {
  program: TpoLaunchpadProgramItem;
  summary: {
    enrolled: number;
    attempted: number;
    not_started: number;
    in_progress: number;
    completed: number;
    readiness_qualified: number;
    fully_qualified: number;
    avg_program_score: number | null;
  };
  branches: { code: string; label: string }[];
  rows: LaunchpadResultRow[];
}

interface Props {
  mode?: "overview" | "full";
}

function formatRemaining(endsAtIso: string | null): string | null {
  if (!endsAtIso) return null;
  const ms = new Date(endsAtIso).getTime() - Date.now();
  if (!Number.isFinite(ms)) return null;
  if (ms <= 0) return "Window ended";
  const mins = Math.floor(ms / 60000);
  const days = Math.floor(mins / (60 * 24));
  const hrs = Math.floor((mins % (60 * 24)) / 60);
  if (days > 0) return `${days}d ${hrs}h left`;
  return `${Math.max(1, hrs)}h left`;
}

export function TpoLaunchpadMonitorPanel({ mode = "full" }: Props) {
  const [programs, setPrograms] = useState<TpoLaunchpadProgramItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [detail, setDetail] = useState<TpoLaunchpadShowResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [statusFilter, setStatusFilter] = useState<"" | "attempted" | "enrolled" | "in_progress" | "completed">("");
  const [branchFilter, setBranchFilter] = useState("");
  const [qualFilter, setQualFilter] = useState("");
  const [search, setSearch] = useState("");
  const [exportingCsv, setExportingCsv] = useState(false);

  const loadPrograms = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const endpoint = mode === "overview" ? "/tpo/launchpad-programs?active_only=1" : "/tpo/launchpad-programs";
      const res = await api.get<{ programs: TpoLaunchpadProgramItem[] }>(endpoint);
      const list = res.programs ?? [];
      const activeList = mode === "overview" ? list.filter((p) => p.status === "published" && p.is_open !== false) : list;
      setPrograms(activeList);
      if (typeof window !== "undefined" && mode === "overview") {
        window.dispatchEvent(new CustomEvent("aptrun:tpo-launchpad-active", { detail: activeList.length > 0 }));
      }
      if (mode === "full" && activeList.length > 0) {
        setSelectedSlug((prev) => (prev && activeList.some((p) => p.slug === prev) ? prev : activeList[0].slug));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load Launchpad 2026 campaigns.");
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

  const loadDetail = useCallback(
    async (
      slug: string,
      overrides?: {
        st?: "" | "attempted" | "enrolled" | "in_progress" | "completed";
        br?: string;
        ql?: string;
        q?: string;
      }
    ) => {
      if (mode !== "full") return;
      try {
        setDetailLoading(true);
        const params = new URLSearchParams();
        const st = overrides?.st !== undefined ? overrides.st : statusFilter;
        const br = overrides?.br !== undefined ? overrides.br : branchFilter;
        const ql = overrides?.ql !== undefined ? overrides.ql : qualFilter;
        const q = overrides?.q !== undefined ? overrides.q : search;

        if (st) params.set("status", st);
        if (br) params.set("branch_code", br);
        if (ql) params.set("qualification", ql);
        if (q.trim()) params.set("q", q.trim());

        const qs = params.toString();
        const res = await api.get<TpoLaunchpadShowResponse>(
          `/tpo/launchpad-programs/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`
        );
        setDetail(res);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Could not load student participation data.");
      } finally {
        setDetailLoading(false);
      }
    },
    [mode, statusFilter, branchFilter, qualFilter, search]
  );

  useEffect(() => {
    if (mode === "full" && selectedSlug) {
      void loadDetail(selectedSlug);
    }
  }, [mode, selectedSlug, loadDetail]);

  const handleExportCsv = async () => {
    if (!selectedSlug) return;
    try {
      setExportingCsv(true);
      const params = new URLSearchParams();
      if (branchFilter) params.set("branch_code", branchFilter);
      if (statusFilter && statusFilter !== "attempted") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());
      const qs = params.toString();
      const blob = await api.getFile(
        `/tpo/launchpad-programs/${encodeURIComponent(selectedSlug)}/export${qs ? `?${qs}` : ""}`
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${selectedSlug}-college-report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExportingCsv(false);
    }
  };

  if (mode === "overview") {
    if (loading || programs.length === 0) return null;

    return (
      <section
        aria-label="Published Launchpad Programs for Your College"
        className="relative overflow-hidden rounded-[22px] border border-indigo-500/25 bg-surface bg-gradient-to-br from-indigo-500/[0.06] via-transparent to-emerald-500/[0.05] p-5 shadow-[var(--hp-edge),var(--hp-shadow)] space-y-5 transition-all duration-300 hover:border-indigo-500/45 sm:p-6"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500" />
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-pill bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-[0_4px_12px_-2px_rgba(79,70,229,0.45)]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                <Rocket className="h-3 w-3" /> Launchpad 2026
              </span>
              <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-elevated/80 px-2.5 py-1 text-[10px] font-bold text-text-secondary">
                <Eye className="h-3 w-3" /> Read-Only College Monitor
              </span>
            </div>
            <h3 className="text-lg font-extrabold tracking-tight text-primary">
              Active Launchpad Programs for Your College ({programs.length})
            </h3>
          </div>

          <Link
            href="/admin/launchpad"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_18px_-4px_rgba(79,70,229,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-4px_rgba(79,70,229,0.65)] hover:brightness-105 active:scale-[0.98]"
          >
            View Student Tracker
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className={cn("grid gap-4", programs.length > 1 ? "md:grid-cols-2" : "grid-cols-1")}>
          {programs.map((p) => {
            const pct = p.enrolled_count > 0 ? Math.round((p.attempted_count / p.enrolled_count) * 100) : 0;
            const timeLeft = formatRemaining(p.ends_at);
            return (
              <div
                key={p.id}
                className={cn(
                  "rounded-2xl border border-border-subtle border-t-2 bg-elevated/45 p-4 space-y-4 shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:bg-surface sm:p-5",
                  p.track === "tech" ? "border-t-violet-500" : "border-t-emerald-500"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={cn(
                      "rounded-pill border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide",
                      p.track === "tech"
                        ? "border-violet-500/30 bg-violet-500/12 text-violet-700 dark:text-violet-300"
                        : "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    )}
                  >
                    {p.track === "tech" ? "Tech Track · 21d" : "Non-Tech Track · 5d"}
                  </span>
                  <div className="flex items-center gap-2">
                    {timeLeft && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                        <Clock className="h-3 w-3" /> {timeLeft}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-pill border border-emerald-500/25 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                      {p.status}
                    </span>
                  </div>
                </div>

                <div className="text-sm font-extrabold leading-snug text-primary sm:text-15">{p.title}</div>

                <div className="grid grid-cols-2 gap-2.5 text-center tabular-nums sm:grid-cols-4">
                  <div className="rounded-xl border border-border-subtle bg-surface/80 p-2.5">
                    <div className="text-[10px] font-semibold text-text-muted">Targeted</div>
                    <div className="mt-0.5 text-base font-extrabold text-primary">{p.enrolled_count}</div>
                  </div>
                  <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/12 p-2.5">
                    <div className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">Attempted</div>
                    <div className="mt-0.5 text-base font-extrabold text-indigo-700 dark:text-indigo-300">{p.attempted_count}</div>
                  </div>
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/12 p-2.5">
                    <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">Not Started</div>
                    <div className="mt-0.5 text-base font-extrabold text-amber-700 dark:text-amber-300">{p.not_started_count}</div>
                  </div>
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/12 p-2.5">
                    <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">Completed</div>
                    <div className="mt-0.5 text-base font-extrabold text-emerald-700 dark:text-emerald-300">{p.completed_count}</div>
                  </div>
                </div>

                <div className="space-y-1.5 tabular-nums">
                  <div className="flex items-center justify-between text-[11px] text-text-muted">
                    <span>Participation rate</span>
                    <span className="font-bold text-primary">{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface ring-1 ring-inset ring-border-subtle">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden flex flex-wrap items-center justify-between gap-4 rounded-panel border border-indigo-500/25 bg-surface p-6 shadow-subtle">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500" />
        <div className="space-y-1.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300 shadow-sm">
              <Rocket className="h-3.5 w-3.5" /> Mellow Vault Launchpad 2026
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-border-subtle bg-elevated px-3 py-1 text-[11px] font-bold text-text-secondary">
              <Eye className="h-3.5 w-3.5" /> Read-Only College Monitor
            </span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight text-primary">
            College Participation &amp; Attempt Tracker
          </h2>
          <p className="text-xs text-text-muted">
            Live read-only view of how many students from your college have attempted, are in progress, completed all 3 assessments, or have not attempted yet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadPrograms();
            if (selectedSlug) void loadDetail(selectedSlug);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill border border-border-subtle bg-elevated px-4 py-2 text-xs font-bold text-primary transition-all duration-150 hover:border-indigo-500/40 hover:bg-surface-hover active:scale-[0.98]"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", (loading || detailLoading) && "animate-spin")} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-panel border border-border-subtle bg-surface p-12 text-xs text-text-muted">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Launchpad campaigns...
        </div>
      ) : programs.length === 0 ? (
        <div className="rounded-panel border border-dashed border-border-subtle bg-surface p-12 text-center space-y-2">
          <Users className="mx-auto h-9 w-9 text-text-muted/60" />
          <p className="text-sm font-extrabold text-primary">
            No Launchpad 2026 program published for your college yet
          </p>
          <p className="text-xs text-text-muted">
            Once Mellow Vault publishes a Launchpad campaign targeting your college, you will receive an email &amp; notification and see student attempts here.
          </p>
        </div>
      ) : (
        <>
          {programs.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {programs.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => setSelectedSlug(p.slug)}
                  className={cn(
                    "cursor-pointer rounded-pill border px-4 py-1.5 text-xs font-bold transition-all duration-150",
                    selectedSlug === p.slug
                      ? "border-indigo-600 bg-indigo-600 text-white shadow-subtle"
                      : "border-border-subtle bg-surface text-text-secondary hover:border-indigo-500/40 hover:bg-surface-hover"
                  )}
                >
                  {p.track === "tech" ? "Tech Track (21d)" : "Non-Tech Track (5d)"} · {p.attempted_count}/{p.enrolled_count} Attempted
                </button>
              ))}
            </div>
          )}

          {detail && (
            <div className="rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-primary">{detail.program.title}</h3>
                  <p className="text-xs text-text-muted">
                    {detail.program.track === "tech" ? "Tech Track (21 Days)" : "Non-Tech Track (5 Days)"}
                    {detail.program.ends_at ? ` · Closes ${new Date(detail.program.ends_at).toLocaleString()}` : ""}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={exportingCsv}
                  onClick={() => void handleExportCsv()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-subtle transition-all duration-150 hover:bg-emerald-700 disabled:opacity-50"
                >
                  {exportingCsv ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  Export College CSV
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                <div className="rounded-xl border border-border-subtle bg-elevated/50 p-3">
                  <div className="text-[11px] font-bold text-text-muted">Total Enrolled</div>
                  <div className="text-xl font-extrabold text-primary">{detail.summary.enrolled}</div>
                </div>
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3">
                  <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">Attempted</div>
                  <div className="text-xl font-extrabold text-indigo-700 dark:text-indigo-300">{detail.summary.attempted}</div>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                  <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">Not Attempted</div>
                  <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300">{detail.summary.not_started}</div>
                </div>
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Completed (3/3)</div>
                  <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">{detail.summary.completed}</div>
                </div>
                <div className="rounded-xl border border-border-subtle bg-elevated/50 p-3">
                  <div className="text-[11px] font-bold text-text-muted">Readiness 60%+</div>
                  <div className="text-xl font-extrabold text-primary">{detail.summary.readiness_qualified}</div>
                </div>
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Qualified</div>
                  <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">{detail.summary.fully_qualified}</div>
                </div>
              </div>

              {/* Filter Tabs & Search */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: "", label: "All Students" },
                    { key: "attempted", label: "Attempted" },
                    { key: "enrolled", label: "Not Attempted Yet" },
                    { key: "in_progress", label: "In Progress" },
                    { key: "completed", label: "Completed (3/3)" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key || "all"}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.key);
                      if (selectedSlug) void loadDetail(selectedSlug, { st: tab.key });
                    }}
                    className={cn(
                      "cursor-pointer rounded-pill border px-3 py-1 text-[11px] font-bold transition-all duration-150",
                      statusFilter === tab.key
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-border-subtle bg-surface text-text-secondary hover:border-indigo-500/40 hover:bg-surface-hover"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}

                <select
                  aria-label="Filter by branch"
                  value={branchFilter}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBranchFilter(v);
                    if (selectedSlug) void loadDetail(selectedSlug, { br: v });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">All Branches</option>
                  {detail.branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by qualification"
                  value={qualFilter}
                  onChange={(e) => {
                    const v = e.target.value;
                    setQualFilter(v);
                    if (selectedSlug) void loadDetail(selectedSlug, { ql: v });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">All Qualification</option>
                  <option value="fully_qualified">Qualified</option>
                  <option value="readiness_ready">Readiness 60%+</option>
                  <option value="below_benchmark">Below Benchmark</option>
                </select>

                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && selectedSlug) void loadDetail(selectedSlug);
                    }}
                    placeholder="Search student name, email, roll no..."
                    className="w-full rounded-lg border border-border-subtle bg-surface pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              {detailLoading ? (
                <div className="p-8 text-center text-xs text-text-muted">
                  <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" /> Loading student attempts...
                </div>
              ) : detail.rows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-subtle p-8 text-center text-xs text-text-muted">
                  No students match the current filter.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border-subtle">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-muted/60 text-[11px] uppercase text-text-muted">
                      <tr>
                        <th className="p-3">Student</th>
                        <th className="p-3">Branch</th>
                        <th className="p-3">Attempt Status</th>
                        <th className="p-3">Readiness</th>
                        <th className="p-3">Assessment 1</th>
                        <th className="p-3">Assessment 2</th>
                        <th className="p-3">Assessment 3</th>
                        <th className="p-3">Avg Score</th>
                        <th className="p-3">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {detail.rows.map((row) => (
                        <tr key={row.enrollment_id} className="hover:bg-surface-hover">
                          <td className="p-3">
                            <div className="font-bold text-primary">{row.student.name ?? "Student"}</div>
                            <div className="text-[11px] text-text-muted">
                              {row.student.email}
                              {row.student.roll_number ? ` · ${row.student.roll_number}` : ""}
                            </div>
                          </td>
                          <td className="p-3 text-text-secondary">
                            {row.student.branch || row.student.branch_code || row.student.department || "—"}
                          </td>
                          <td className="p-3">
                            {row.status === "enrolled" ? (
                              <span className="rounded-pill bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                Not Attempted
                              </span>
                            ) : row.status === "in_progress" ? (
                              <span className="rounded-pill bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                                In Progress
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-pill bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" /> Completed
                              </span>
                            )}
                          </td>
                          <td className="p-3 font-extrabold">
                            <span className={row.readiness_qualified ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>
                              {row.readiness_score}%
                            </span>
                          </td>
                          {[row.assessment_1, row.assessment_2, row.assessment_3].map((slot, idx) => (
                            <td key={idx} className="p-3">
                              <div className="font-bold text-primary">
                                {slot.overall_score_percent !== null
                                  ? `${slot.overall_score_percent}%`
                                  : slot.status === "assigned"
                                    ? "Pending"
                                    : slot.status.replace("_", " ")}
                              </div>
                              {slot.blocked_by_proctoring && (
                                <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                                  Proctoring Locked
                                </span>
                              )}
                            </td>
                          ))}
                          <td className="p-3 font-extrabold text-primary">
                            {row.program_avg_score !== null ? `${row.program_avg_score}%` : "—"}
                          </td>
                          <td className="p-3">
                            {row.fully_qualified ? (
                              <span className="rounded-pill bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                Qualified
                              </span>
                            ) : (
                              <span className="text-[11px] text-text-muted">
                                {row.assessments_completed}/3 Done
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
