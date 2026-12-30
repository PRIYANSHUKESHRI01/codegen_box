"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BarChart3,
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Filter,
  GraduationCap,
  Layers,
  Loader2,
  Medal,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Table2,
  Trophy,
  UserCheck,
  Users,
  UserX,
  XCircle,
} from "lucide-react";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { CodeViewModal, type CodeViewData } from "@/components/dashboard/CodeViewModal";
import { Modal } from "@/components/ui/Modal";
import {
  HpButton,
  HpCard,
  HpEmptyState,
  HpIconTile,
  HpItem,
  HpPill,
  HpProgress,
  HpSearch,
  HpSectionHeader,
  HpSkeletonCards,
  HpStagger,
  HpStatCard,
  HpTabs,
  hpBtn,
  hpTh,
  type HpTone,
} from "@/components/portal/kit";
import { HpErrorCard } from "@/components/portal/pipeline-kit";
import { api, ApiError } from "@/lib/api";
import { downloadContestCsv, downloadContestExcel, downloadContestPdf } from "@/lib/generateMockContestReport";
import { toast } from "@/lib/toast";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { cn, withMinDelay } from "@/lib/utils";
import type {
  TpoContestDetailedReport,
  TpoContestReportParticipant,
  TpoContestsOverviewResponse,
} from "@/types/contestReport";
import type { ContestParticipantSubmission } from "@/types/studentReport";

type ReportTab = "students" | "problems" | "cohorts" | "absent";
type StatusFilter = "all" | "solved" | "zero" | "not_started" | "proctoring_risk";

const PHASE_TONE: Record<string, HpTone> = {
  draft: "slate",
  cancelled: "rose",
  scheduled: "indigo",
  live: "sky",
  ended: "amber",
  finalized: "emerald",
};

const PROCTOR_META: Record<string, { label: string; tone: HpTone }> = {
  clean: { label: "Clean", tone: "emerald" },
  completed: { label: "Completed", tone: "emerald" },
  flagged: { label: "Flagged", tone: "amber" },
  locked: { label: "Locked", tone: "rose" },
  not_started: { label: "Not Started", tone: "slate" },
};

const VERDICT_LABEL: Record<string, string> = {
  accepted: "Accepted",
  wrong_answer: "Wrong Answer",
  runtime_error: "Runtime Error",
  compile_error: "Compile Error",
};

const VERDICT_TONE: Record<string, string> = {
  accepted: "text-emerald-600 dark:text-emerald-400",
  wrong_answer: "text-rose-600 dark:text-rose-400",
  runtime_error: "text-amber-600 dark:text-amber-400",
  compile_error: "text-amber-600 dark:text-amber-400",
};

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function TpoMockContestResultsPage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <TpoMockContestResultsContent />
    </Suspense>
  );
}

function TpoMockContestResultsContent() {
  const { status } = useAuthGuard(["admin_tpo"]);
  const searchParams = useSearchParams();
  const initialSlug = searchParams.get("slug") ?? "";

  const [overview, setOverview] = useState<TpoContestsOverviewResponse | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlug);
  const [report, setReport] = useState<TpoContestDetailedReport | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOverviewTable, setShowOverviewTable] = useState(false);

  const [activeTab, setActiveTab] = useState<ReportTab>("students");
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [exporting, setExporting] = useState<"excel" | "pdf" | "csv" | null>(null);

  const [inspectingStudent, setInspectingStudent] = useState<TpoContestReportParticipant | null>(null);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setError(null);
    try {
      const res = await api.get<TpoContestsOverviewResponse>("/tpo/contests/reports/overview");
      setOverview(res);
      const target =
        initialSlug && res.contests.some((c) => c.slug === initialSlug)
          ? initialSlug
          : res.contests[0]?.slug ?? "";
      if (target) {
        setSelectedSlug(target);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load mock contests overview.");
    } finally {
      setOverviewLoading(false);
    }
  }, [initialSlug]);

  const loadDetailedReport = useCallback(async (slug: string) => {
    if (!slug) {
      setReport(null);
      return;
    }
    setReportLoading(true);
    setError(null);
    try {
      const res = await api.get<TpoContestDetailedReport>(`/tpo/contests/${encodeURIComponent(slug)}/report`);
      setReport(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load contest report.");
      setReport(null);
    } finally {
      setReportLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready") {
      void loadOverview();
    }
  }, [status, loadOverview]);

  useEffect(() => {
    if (status === "ready" && selectedSlug) {
      void loadDetailedReport(selectedSlug);
    }
  }, [status, selectedSlug, loadDetailedReport]);

  const handleSelectContest = (slug: string) => {
    setSelectedSlug(slug);
    setBranchFilter("all");
    setSectionFilter("all");
    setStatusFilter("all");
    setSearch("");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/admin/mock-contests/results?slug=${encodeURIComponent(slug)}`);
    }
  };

  const branches = useMemo(() => {
    if (!report) return [];
    const set = new Set<string>();
    report.participants.forEach((p) => {
      if (p.branch_code) set.add(p.branch_code);
    });
    report.absent_students.forEach((a) => {
      if (a.branch) set.add(a.branch);
    });
    return Array.from(set).sort();
  }, [report]);

  const sections = useMemo(() => {
    if (!report) return [];
    const set = new Set<string>();
    report.participants.forEach((p) => {
      if (p.section) set.add(p.section);
    });
    report.absent_students.forEach((a) => {
      if (a.section) set.add(a.section);
    });
    return Array.from(set).sort();
  }, [report]);

  const filteredParticipants = useMemo(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();
    return report.participants.filter((p) => {
      if (branchFilter !== "all" && (p.branch_code ?? "") !== branchFilter) return false;
      if (sectionFilter !== "all" && (p.section ?? "") !== sectionFilter) return false;
      if (statusFilter === "solved" && p.solved_count <= 0) return false;
      if (statusFilter === "zero" && p.score > 0) return false;
      if (statusFilter === "not_started" && p.attendance_status !== "not_started") return false;
      if (statusFilter === "proctoring_risk" && p.proctoring.status !== "flagged" && p.proctoring.status !== "locked") {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.roll_number ?? "").toLowerCase().includes(q)
      );
    });
  }, [report, search, branchFilter, sectionFilter, statusFilter]);

  const filteredAbsent = useMemo(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();
    return report.absent_students.filter((a) => {
      if (branchFilter !== "all" && (a.branch ?? "") !== branchFilter) return false;
      if (sectionFilter !== "all" && (a.section ?? "") !== sectionFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.roll_number ?? "").toLowerCase().includes(q)
      );
    });
  }, [report, search, branchFilter, sectionFilter]);

  const recordExport = async () => {
    if (!report) return;
    try {
      const res = await api.post<{ last_report_exported_at: string | null }>(
        `/tpo/contests/${encodeURIComponent(report.contest.slug)}/report/exported`,
        {}
      );
      setReport((prev) =>
        prev ? { ...prev, contest: { ...prev.contest, last_report_exported_at: res.last_report_exported_at } } : prev
      );
    } catch {
      // Non-critical audit timestamp ping
    }
  };

  const handleExport = async (kind: "excel" | "pdf" | "csv") => {
    if (!report || exporting) return;
    setExporting(kind);
    try {
      if (kind === "excel") {
        await downloadContestExcel(report, filteredParticipants);
        toast.success("Excel workbook downloaded.");
      } else if (kind === "pdf") {
        downloadContestPdf(report, filteredParticipants);
        toast.success("PDF report downloaded.");
      } else {
        downloadContestCsv(report, filteredParticipants);
        toast.success("CSV report downloaded.");
      }
      await recordExport();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate report download.");
    } finally {
      setExporting(null);
    }
  };

  if (status !== "ready") {
    return <SessionLoader />;
  }

  return (
    <DashboardShell
      role="admin_tpo"
      currentTpoView="tpo"
      title="Mock Contest Reports"
      subtitle="Contest-wise analytics, student Q1–Q3 solve matrix, proctoring audit, and downloadable Excel/PDF/CSV reports for your college."
    >
      <HpStagger className="space-y-6">
        <HpItem>
          {overview && overview.contests.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select mock contest"
                  value={selectedSlug}
                  onChange={(e) => handleSelectContest(e.target.value)}
                  className="h-9 rounded-control border border-border-subtle bg-surface px-3 text-xs font-semibold text-primary shadow-sm focus:border-accent-primary focus:outline-none"
                >
                  {overview.contests.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.title} ({c.registered_count} reg · {c.phase})
                    </option>
                  ))}
                </select>

                <HpButton
                  variant={showOverviewTable ? "secondary" : "ghost"}
                  size="sm"
                  leftIcon={<BarChart3 className="h-3.5 w-3.5" />}
                  onClick={() => setShowOverviewTable((v) => !v)}
                >
                  {showOverviewTable ? "Hide All-Contests Table" : `Compare All (${overview.contests.length})`}
                </HpButton>
              </div>
            </div>
          )}
        </HpItem>

        {error && (
          <HpItem>
            <HpErrorCard message={error} onRetry={() => void loadOverview()} />
          </HpItem>
        )}

        {overviewLoading && (
          <HpItem>
            <HpSkeletonCards count={4} />
          </HpItem>
        )}

        {!overviewLoading && overview && overview.contests.length === 0 && (
          <HpItem>
            <HpEmptyState
              icon={Swords}
              title="No mock contests created yet"
              description="Create and publish a college mock contest first — every registration, submission, and proctoring report will appear here automatically."
              action={
                <Link href="/admin/mock-contests" className={hpBtn("primary", "md")}>
                  Go to Mock Contests
                </Link>
              }
            />
          </HpItem>
        )}

        {/* Comparative All-Contests Table */}
        {!overviewLoading && overview && overview.contests.length > 0 && showOverviewTable && (
          <HpItem>
            <HpCard className="p-5">
              <HpSectionHeader
                title="All Mock Contests — College Overview"
                subtitle={`${overview.overall.total_contests} mock contests · ${overview.overall.total_registrations} total registrations · ${overview.overall.total_appeared} appeared · ${overview.overall.overall_avg_score_pct}% avg score`}
              />
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border-subtle">
                      <th className={hpTh}>Contest</th>
                      <th className={hpTh}>Phase</th>
                      <th className={hpTh}>Schedule</th>
                      <th className={hpTh}>Reg / Appeared</th>
                      <th className={hpTh}>Avg Score</th>
                      <th className={hpTh}>Top Score</th>
                      <th className={hpTh}>Proctoring</th>
                      <th className={hpTh}>Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {overview.contests.map((c) => (
                      <tr
                        key={c.slug}
                        className={cn(
                          "transition-colors hover:bg-elevated/40",
                          c.slug === selectedSlug && "bg-accent-primary/[0.04]"
                        )}
                      >
                        <td className="px-3 py-2.5 font-semibold text-primary">
                          <div>{c.title}</div>
                          <div className="text-3xs font-normal text-text-muted">
                            {c.problem_count} questions · {c.total_points} pts
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <HpPill tone={PHASE_TONE[c.phase] ?? "slate"} size="sm">
                            {c.phase}
                          </HpPill>
                        </td>
                        <td className="px-3 py-2.5 text-2xs text-text-secondary">{formatDateTime(c.start_at)}</td>
                        <td className="px-3 py-2.5 tabular font-semibold text-primary">
                          {c.registered_count} / {c.appeared_count}
                        </td>
                        <td className="px-3 py-2.5 tabular text-text-primary">
                          {c.avg_score} / {c.total_points} ({c.avg_score_pct}%)
                        </td>
                        <td className="px-3 py-2.5 tabular font-semibold text-emerald-600 dark:text-emerald-300">
                          {c.highest_score}
                        </td>
                        <td className="px-3 py-2.5 text-2xs">
                          {c.locked_count > 0 ? (
                            <HpPill tone="rose" size="sm">
                              {c.locked_count} locked
                            </HpPill>
                          ) : c.flagged_count > 0 ? (
                            <HpPill tone="amber" size="sm">
                              {c.flagged_count} flagged
                            </HpPill>
                          ) : (
                            <HpPill tone="emerald" size="sm">
                              Clean
                            </HpPill>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <HpButton
                            variant={c.slug === selectedSlug ? "secondary" : "ghost"}
                            size="sm"
                            onClick={() => handleSelectContest(c.slug)}
                          >
                            {c.slug === selectedSlug ? "Selected" : "Inspect"}
                          </HpButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </HpCard>
          </HpItem>
        )}

        {reportLoading && (
          <HpItem>
            <HpSkeletonCards count={4} />
          </HpItem>
        )}

        {!reportLoading && report && (
          <>
            {/* Selected Contest Header + Download Controls */}
            <HpItem>
              <HpCard className="p-5 sm:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-3.5">
                    <HpIconTile icon={Trophy} tone={PHASE_TONE[report.contest.phase] ?? "indigo"} size="lg" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-extrabold tracking-tight text-primary">{report.contest.title}</h2>
                        {report.contest.contest_format && (
                          <HpPill tone={report.contest.contest_format === "soft_skills" ? "violet" : report.contest.contest_format === "sql" ? "sky" : "indigo"} size="sm">
                            {report.contest.contest_format === "soft_skills"
                              ? "Soft Skills"
                              : report.contest.contest_format === "sql"
                                ? "SQL"
                                : report.contest.contest_format === "coding_sql"
                                  ? "Coding + SQL"
                                  : "Coding (DSA)"}
                          </HpPill>
                        )}
                        <HpPill tone={PHASE_TONE[report.contest.phase] ?? "slate"} size="sm">
                          {report.contest.phase}
                        </HpPill>
                        <HpPill tone={report.contest.is_finalized ? "emerald" : "amber"} size="sm">
                          {report.contest.is_finalized ? "Finalized Ranks" : "Live Provisional Ranks"}
                        </HpPill>
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        {report.college?.name ?? "Your College"} · {formatDateTime(report.contest.start_at)} to{" "}
                        {formatDateTime(report.contest.end_at)} · {report.contest.problem_count} questions ({report.contest.total_points} pts)
                      </p>
                      {report.contest.last_report_exported_at && (
                        <p className="mt-0.5 text-3xs text-text-muted">
                          Last exported: {formatDateTime(report.contest.last_report_exported_at)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <HpButton
                      variant="secondary"
                      size="sm"
                      leftIcon={exporting === "excel" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />}
                      onClick={() => void handleExport("excel")}
                      disabled={Boolean(exporting)}
                    >
                      Download Excel
                    </HpButton>
                    <HpButton
                      variant="secondary"
                      size="sm"
                      leftIcon={exporting === "pdf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5 text-rose-600" />}
                      onClick={() => void handleExport("pdf")}
                      disabled={Boolean(exporting)}
                    >
                      Download PDF
                    </HpButton>
                    <HpButton
                      variant="ghost"
                      size="sm"
                      leftIcon={exporting === "csv" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      onClick={() => void handleExport("csv")}
                      disabled={Boolean(exporting)}
                    >
                      CSV
                    </HpButton>
                  </div>
                </div>
              </HpCard>
            </HpItem>

            {/* KPI Strip */}
            <HpItem>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <HpStatCard
                  label="Appeared / Registered"
                  value={`${report.summary.appeared_count} / ${report.summary.registered_count}`}
                  icon={Users}
                  tone="sky"
                  hint={`${report.summary.turnout_pct}% of ${report.summary.eligible_students_count} eligible students`}
                />
                <HpStatCard
                  label="Average Score"
                  value={`${report.summary.avg_score} / ${report.contest.total_points}`}
                  icon={Award}
                  tone="indigo"
                  hint={`${report.summary.avg_score_pct}% avg · Median ${report.summary.median_score}`}
                />
                <HpStatCard
                  label="Highest / Solved >= 1"
                  value={`${report.summary.highest_score} pts`}
                  icon={Trophy}
                  tone="emerald"
                  hint={`${report.summary.solved_any_count} solved >= 1 · ${report.summary.full_score_count} full score`}
                />
                <HpStatCard
                  label="Proctoring Health"
                  value={`${report.summary.proctoring_clean_count} clean`}
                  icon={report.summary.proctoring_locked_count > 0 ? ShieldAlert : ShieldCheck}
                  tone={report.summary.proctoring_locked_count > 0 ? "rose" : report.summary.proctoring_flagged_count > 0 ? "amber" : "emerald"}
                  hint={`${report.summary.proctoring_flagged_count} flagged · ${report.summary.proctoring_locked_count} locked`}
                />
              </div>
            </HpItem>

            {/* Tabs & Filters */}
            <HpItem>
              <HpCard className="p-5">
                <div className="flex flex-col gap-3 border-b border-border-subtle pb-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <HpTabs<ReportTab>
                      value={activeTab}
                      onChange={setActiveTab}
                      tabs={[
                        { id: "students", label: "Student Results", count: filteredParticipants.length },
                        { id: "problems", label: report.contest.contest_format === "soft_skills" ? "Category Analytics" : "Problem Analytics", count: report.problems.length },
                        { id: "cohorts", label: "Branch & Section", count: report.branch_breakdown.length },
                        { id: "absent", label: "Not Appeared", count: filteredAbsent.length },
                      ]}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <HpSearch
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search name, roll no, email"
                        aria-label="Search students"
                        wrapperClassName="w-full sm:w-60"
                      />
                      {branches.length > 0 && (
                        <select
                          aria-label="Filter by branch"
                          value={branchFilter}
                          onChange={(e) => setBranchFilter(e.target.value)}
                          className="h-9 rounded-control border border-border-subtle bg-elevated px-2.5 text-xs font-medium text-primary"
                        >
                          <option value="all">All Branches</option>
                          {branches.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      )}
                      {sections.length > 0 && (
                        <select
                          aria-label="Filter by section"
                          value={sectionFilter}
                          onChange={(e) => setSectionFilter(e.target.value)}
                          className="h-9 rounded-control border border-border-subtle bg-elevated px-2.5 text-xs font-medium text-primary"
                        >
                          <option value="all">All Sections</option>
                          {sections.map((s) => (
                            <option key={s} value={s}>
                              Sec {s}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {activeTab === "students" && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-3xs font-bold uppercase tracking-wider text-text-muted mr-1">
                        <Filter className="h-3 w-3" />
                        Quick Filter:
                      </span>
                      {(
                        [
                          ["all", "All"],
                          ["solved", "Solved >= 1"],
                          ["zero", "Zero Score"],
                          ["not_started", "Not Started"],
                          ["proctoring_risk", "Flagged / Locked"],
                        ] as [StatusFilter, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setStatusFilter(id)}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-3xs font-bold transition-colors",
                            statusFilter === id
                              ? "bg-accent-primary text-white"
                              : "bg-elevated text-text-secondary hover:text-primary"
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tab 1: Ranked Student Matrix */}
                {activeTab === "students" && (
                  <div className="mt-4 overflow-x-auto">
                    {filteredParticipants.length === 0 ? (
                      <p className="py-10 text-center text-xs text-text-muted">
                        No students match the selected contest filters.
                      </p>
                    ) : (
                      <table className="w-full min-w-[920px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-border-subtle">
                            <th className={hpTh}>Rank</th>
                            <th className={hpTh}>Student</th>
                            <th className={hpTh}>Branch / Sec</th>
                            <th className={hpTh}>Score</th>
                            <th className={hpTh}>Solved</th>
                            <th className={hpTh}>Proctoring</th>
                            {report.problems.map((p) => (
                              <th key={p.contest_problem_id} className={hpTh} title={p.title}>
                                {p.label} ({p.points})
                              </th>
                            ))}
                            <th className={hpTh}>Submissions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {filteredParticipants.map((p) => {
                            const procMeta = PROCTOR_META[p.proctoring.status] ?? {
                              label: p.proctoring.status,
                              tone: "slate" as HpTone,
                            };
                            return (
                              <tr key={p.participant_id} className="transition-colors hover:bg-elevated/45">
                                <td className="px-3 py-2.5">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={cn(
                                        "inline-flex h-6 w-6 items-center justify-center rounded-full border text-3xs font-extrabold",
                                        p.rank <= 3
                                          ? "border-amber-500/35 bg-amber-500/15 text-amber-600 dark:text-amber-300"
                                          : "border-border-subtle bg-elevated text-text-secondary"
                                      )}
                                    >
                                      {p.rank <= 3 ? <Medal className="h-3 w-3" /> : p.rank}
                                    </span>
                                    <span className="tabular font-bold text-primary">#{p.rank}</span>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-semibold text-primary">{p.name}</div>
                                  <div className="text-3xs text-text-muted">
                                    {p.roll_number ?? "No Roll"} · {p.email}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-2xs text-text-secondary">
                                  <div>{p.branch_code ?? "—"}</div>
                                  <div className="text-3xs text-text-muted">
                                    {p.section ? `Sec ${p.section}` : "No Sec"}
                                    {p.study_year ? ` · Yr ${p.study_year}` : ""}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-mono font-bold text-primary">
                                    {p.score} / {p.total_points}{" "}
                                    <span className="text-3xs font-semibold text-text-muted">({p.score_pct}%)</span>
                                  </div>
                                  <div className="mt-1 w-24">
                                    <HpProgress value={p.score_pct} tone={p.score_pct >= 60 ? "emerald" : p.score_pct > 0 ? "sky" : "slate"} />
                                  </div>
                                  {p.penalty_minutes > 0 && (
                                    <div className="mt-0.5 text-3xs text-text-muted">+{p.penalty_minutes}m penalty</div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 tabular font-semibold text-primary">
                                  {p.solved_count}/{report.problems.length}
                                  <div className="text-3xs font-normal text-text-muted">{p.total_submissions} attempts</div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <HpPill tone={procMeta.tone} size="sm">
                                    {procMeta.label}
                                    {p.proctoring.violation_count > 0 ? ` (${p.proctoring.violation_count})` : ""}
                                  </HpPill>
                                  {p.proctoring.risk_level && (
                                    <div className="mt-0.5 text-3xs capitalize text-text-muted">
                                      Risk: {p.proctoring.risk_level}
                                    </div>
                                  )}
                                </td>
                                {p.problem_results.map((pr) => (
                                  <td key={pr.contest_problem_id} className="px-3 py-2.5">
                                    {pr.status === "solved" ? (
                                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                                        <CheckCircle2 className="h-3 w-3" />+{pr.points_awarded}
                                      </span>
                                    ) : pr.status === "attempted" ? (
                                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 px-2 py-0.5 text-3xs font-bold text-amber-700 dark:text-amber-300">
                                        <XCircle className="h-3 w-3" />
                                        {pr.attempts}x
                                      </span>
                                    ) : (
                                      <span className="text-3xs text-text-muted">—</span>
                                    )}
                                  </td>
                                ))}
                                <td className="px-3 py-2.5">
                                  <HpButton
                                    variant="ghost"
                                    size="sm"
                                    leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
                                    onClick={() => setInspectingStudent(p)}
                                  >
                                    {report.contest.contest_format === "soft_skills" ? "Breakdown" : "Inspect"}
                                  </HpButton>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {/* Tab 2: Problem-Wise Analytics */}
                {activeTab === "problems" && (
                  <div className="mt-4 overflow-x-auto">
                    {report.problems.length === 0 ? (
                      <p className="py-10 text-center text-xs text-text-muted">No problems attached to this contest yet.</p>
                    ) : (
                      <table className="w-full min-w-[720px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-border-subtle">
                            <th className={hpTh}>Question</th>
                            <th className={hpTh}>Type</th>
                            <th className={hpTh}>Difficulty</th>
                            <th className={hpTh}>Max Pts</th>
                            <th className={hpTh}>Attempted</th>
                            <th className={hpTh}>Solved</th>
                            <th className={hpTh}>Solve Rate</th>
                            <th className={hpTh}>Acceptance Rate</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {report.problems.map((prob) => (
                            <tr key={prob.contest_problem_id} className="hover:bg-elevated/40">
                              <td className="px-3 py-3 font-semibold text-primary">
                                {prob.label}. {prob.title}
                              </td>
                              <td className="px-3 py-3 uppercase text-3xs font-bold text-text-secondary">
                                {prob.problem_type}
                              </td>
                              <td className="px-3 py-3 capitalize">
                                <HpPill
                                  tone={prob.difficulty === "easy" ? "teal" : prob.difficulty === "hard" ? "rose" : "amber"}
                                  size="sm"
                                >
                                  {prob.difficulty}
                                </HpPill>
                              </td>
                              <td className="px-3 py-3 tabular font-bold text-primary">{prob.points}</td>
                              <td className="px-3 py-3 tabular text-text-secondary">{prob.attempted_users}</td>
                              <td className="px-3 py-3 tabular font-semibold text-emerald-600 dark:text-emerald-300">
                                {prob.solved_users}
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-24">
                                    <HpProgress value={prob.solve_rate_pct} tone="sky" />
                                  </div>
                                  <span className="tabular font-semibold">{prob.solve_rate_pct}%</span>
                                </div>
                              </td>
                              <td className="px-3 py-3 tabular text-text-secondary">
                                {prob.acceptance_rate_pct}% ({prob.accepted_submissions}/{prob.total_submissions})
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {/* Tab 3: Branch & Section Comparison */}
                {activeTab === "cohorts" && (
                  <div className="mt-4 grid gap-5 lg:grid-cols-2">
                    <CohortBreakdownCard title="Branch-Wise Performance" icon={GraduationCap} rows={report.branch_breakdown} maxPoints={report.contest.total_points} />
                    <CohortBreakdownCard title="Section-Wise Performance" icon={Layers} rows={report.section_breakdown} maxPoints={report.contest.total_points} />
                  </div>
                )}

                {/* Tab 4: Not Appeared / Not Registered Students */}
                {activeTab === "absent" && (
                  <div className="mt-4">
                    {filteredAbsent.length === 0 ? (
                      <p className="py-10 text-center text-xs text-text-muted">
                        All matching eligible college students have registered for this mock contest.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] text-left text-xs">
                          <thead>
                            <tr className="border-b border-border-subtle">
                              <th className={hpTh}>Roll Number</th>
                              <th className={hpTh}>Student</th>
                              <th className={hpTh}>Email</th>
                              <th className={hpTh}>Branch</th>
                              <th className={hpTh}>Section</th>
                              <th className={hpTh}>Year</th>
                              <th className={hpTh}>Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-subtle">
                            {filteredAbsent.map((a) => (
                              <tr key={a.user_id} className="hover:bg-elevated/40">
                                <td className="px-3 py-2.5 font-mono text-text-secondary">{a.roll_number ?? "—"}</td>
                                <td className="px-3 py-2.5 font-semibold text-primary">{a.name}</td>
                                <td className="px-3 py-2.5 text-text-muted">{a.email}</td>
                                <td className="px-3 py-2.5">{a.branch ?? "—"}</td>
                                <td className="px-3 py-2.5">{a.section ?? "—"}</td>
                                <td className="px-3 py-2.5">{a.study_year ?? "—"}</td>
                                <td className="px-3 py-2.5">
                                  <HpPill tone="amber" icon={UserX} size="sm">
                                    Not Registered
                                  </HpPill>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </HpCard>
            </HpItem>
          </>
        )}
      </HpStagger>

      {inspectingStudent && report && (
        <StudentSubmissionsDrawer
          contestSlug={report.contest.slug}
          contestTitle={report.contest.title}
          isSoftSkills={report.contest.contest_format === "soft_skills"}
          problems={report.problems}
          student={inspectingStudent}
          onClose={() => setInspectingStudent(null)}
        />
      )}
    </DashboardShell>
  );
}

function CohortBreakdownCard({
  title,
  icon: Icon,
  rows,
  maxPoints,
}: {
  title: string;
  icon: typeof GraduationCap;
  rows: TpoContestDetailedReport["branch_breakdown"];
  maxPoints: number;
}) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-elevated/35 p-4">
      <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
        <Icon className="h-4 w-4 text-accent-primary" />
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-primary">{title}</h3>
      </div>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-text-muted">No cohort data available yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border-subtle">
                <th className={hpTh}>Group</th>
                <th className={hpTh}>Reg / App</th>
                <th className={hpTh}>Solved &gt;= 1</th>
                <th className={hpTh}>Avg Score</th>
                <th className={hpTh}>Highest</th>
                <th className={hpTh}>Locked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {rows.map((r) => (
                <tr key={r.label}>
                  <td className="px-2.5 py-2 font-semibold text-primary">{r.label}</td>
                  <td className="px-2.5 py-2 tabular">
                    {r.participants_count} / {r.appeared_count}
                  </td>
                  <td className="px-2.5 py-2 tabular">{r.solved_any_count}</td>
                  <td className="px-2.5 py-2 tabular">
                    {r.avg_score} / {maxPoints} ({r.avg_score_pct}%)
                  </td>
                  <td className="px-2.5 py-2 tabular font-semibold text-emerald-600 dark:text-emerald-300">
                    {r.highest_score}
                  </td>
                  <td className="px-2.5 py-2 tabular">
                    {r.locked_count > 0 ? <HpPill tone="rose" size="sm">{r.locked_count}</HpPill> : "0"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StudentSubmissionsDrawer({
  contestSlug,
  contestTitle,
  isSoftSkills,
  problems,
  student,
  onClose,
}: {
  contestSlug: string;
  contestTitle: string;
  isSoftSkills?: boolean;
  problems: TpoContestDetailedReport["problems"];
  student: TpoContestReportParticipant;
  onClose: () => void;
}) {
  const [submissions, setSubmissions] = useState<ContestParticipantSubmission[] | "loading" | "error">("loading");
  const [viewingCode, setViewingCode] = useState<CodeViewData | null>(null);

  useEffect(() => {
    if (isSoftSkills) return;
    setSubmissions("loading");
    api
      .get<{ submissions: ContestParticipantSubmission[] }>(
        `/tpo/contests/${encodeURIComponent(contestSlug)}/participants/${student.user_id}/submissions`
      )
      .then((res) => setSubmissions(res.submissions))
      .catch(() => setSubmissions("error"));
  }, [contestSlug, student.user_id, isSoftSkills]);

  const openCode = async (s: ContestParticipantSubmission) => {
    setViewingCode({
      title: s.problem_title,
      subtitle: `${contestTitle} — ${student.name}`,
      language: s.language,
      status: s.status,
      submittedAt: s.submitted_at,
      code: undefined,
    });
    try {
      const res = await withMinDelay(
        api.get<{ submission: { code: string | null } }>(
          `/tpo/students/${student.user_id}/contest-submissions/${s.id}`
        ),
        250
      );
      setViewingCode((prev) => (prev ? { ...prev, code: res.submission.code } : prev));
    } catch (err) {
      setViewingCode(null);
      toast.error(err instanceof ApiError ? err.message : "Failed to load submitted code.");
    }
  };

  return (
    <Modal onClose={onClose} title={`Submissions — ${student.name}`} icon={UserCheck} size="xl" bodyClassName="p-4 space-y-4">
      <div className="rounded-control border border-border-subtle bg-elevated/60 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-bold text-primary">{student.name}</div>
            <div className="text-3xs text-text-muted">
              {student.roll_number ?? student.email} · {student.branch_code ?? "No branch"}
              {student.section ? ` · Sec ${student.section}` : ""}
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono font-bold text-primary">
              Rank #{student.rank} · {student.score}/{student.total_points} pts ({student.score_pct}%)
            </div>
            <div className="text-3xs text-text-muted">
              Proctoring: {student.proctoring.status.toUpperCase()} ({student.proctoring.violation_count} violations)
            </div>
          </div>
        </div>
      </div>

      {isSoftSkills ? (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-primary">Soft Skills Category Breakdown</h4>
          {student.problem_results.length === 0 ? (
            <p className="py-6 text-center text-xs text-text-muted">No category breakdown available.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {student.problem_results.map((pr) => {
                const meta = problems.find((p) => p.contest_problem_id === pr.contest_problem_id);
                return (
                  <div key={pr.contest_problem_id} className="rounded-control border border-border-subtle bg-surface p-3 text-xs">
                    <div className="text-3xs font-bold uppercase tracking-wide text-text-muted">
                      {meta?.title ?? pr.label}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-primary">
                      {pr.status === "not_attempted" ? "Not attempted" : `${pr.points_awarded} / ${pr.max_points} correct`}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : submissions === "loading" ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading submissions...
        </div>
      ) : submissions === "error" ? (
        <p className="py-6 text-center text-xs text-rose-500">Failed to load submission attempts.</p>
      ) : submissions.length === 0 ? (
        <p className="py-6 text-center text-xs text-text-muted">No submissions recorded from this student in this contest.</p>
      ) : (
        <ul className="space-y-2">
          {submissions.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between gap-3 rounded-control border border-border-subtle bg-surface p-3 text-xs"
            >
              <div className="min-w-0">
                <div className="truncate font-semibold text-primary">{s.problem_title}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-3xs">
                  <span className={cn("font-bold", VERDICT_TONE[s.status] ?? "text-text-muted")}>
                    {VERDICT_LABEL[s.status] ?? s.status}
                  </span>
                  <span className="text-text-muted">· {s.language}</span>
                  {s.points_awarded != null && <span className="text-text-muted">· {s.points_awarded} pts</span>}
                  <span className="text-text-muted">· {formatDateTime(s.submitted_at)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void openCode(s)}
                className="flex shrink-0 items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1.5 text-3xs font-bold text-text-secondary hover:text-primary"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                View Code
              </button>
            </li>
          ))}
        </ul>
      )}

      <CodeViewModal data={viewingCode} onClose={() => setViewingCode(null)} />
    </Modal>
  );
}
