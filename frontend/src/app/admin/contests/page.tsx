"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Swords, Plus, Trophy, Loader2, Trash2, CheckCircle2, AlertTriangle, ShieldCheck, Search, Database, Building2, Users, Timer, Rocket, Pencil, Copy, Ban, FileSpreadsheet, Brain, Code2, Upload } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { DriveVisibilityPanel } from "@/components/admin/contests/DriveVisibilityPanel";
import { SimpleQuestionBankPicker } from "@/components/admin/contests/SimpleQuestionBankPicker";
import {
  ContestQuestionSourceToggle,
  ContestSourceEntryGate,
  ContestSourceStepBanner,
} from "@/components/admin/contests/ContestQuestionSourceToggle";
import {
  ContestSoftSkillBuilder,
  countSoftSkillSelections,
  createInitialSoftSkillBuilderState,
  presetCompositionForTrack,
  type SoftSkillBuilderState,
} from "@/components/admin/contests/ContestSoftSkillBuilder";
import { ManageSoftSkillQuestionsModal } from "@/components/dashboard/softSkills/ManageSoftSkillQuestionsModal";
import { ContestProblemCreatorModal } from "@/components/admin/problems/ContestProblemCreatorModal";
import { ContestParticipantsModal } from "@/components/dashboard/ContestParticipantsModal";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userCanEdit, userHasPermission } from "@/lib/auth";
import { ReadOnlyBanner } from "@/components/admin/ReadOnlyBanner";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { confirmDialog } from "@/lib/dialogs";
import { downloadContestExcel } from "@/lib/generateMockContestReport";
import { localDatetimeInputToUtcIso, utcIsoToLocalDatetimeInput } from "@/lib/datetime";
import {
  DURATION_PRESETS,
  applyDurationToStart,
  defaultContestSchedule,
  formatContestWindow,
  validateScheduleRange,
} from "@/lib/contestBuilder";
import type { TpoContestDetailedReport } from "@/types/contestReport";
import type { ContestFormat } from "@/types/liveContest";
import type { ProblemSummary } from "@/types/problem";
import type { ContestQuestionSource, QuestionUploadBatch } from "@/types/questionUpload";
import type { AppliedQuestionSet, QuestionSetCategoryFilter } from "@/types/softSkill";
import { Modal } from "@/components/ui/Modal";
import { AudienceChip, audienceForRequest, BranchAudienceField, EVERYONE, type BranchAudience } from "@/components/branches/BranchAudienceField";
import { useToast, type ToastTrigger } from "@/lib/toast";

type ContestType = "general" | "daily" | "company" | "tpo_mock";

interface AdminContestSoftSkillAssessment {
  id: number;
  slug: string;
  title: string;
  status: string;
  duration_minutes: number;
  pass_percentage: number;
  max_attempts: number | null;
  assessment_questions_count: number;
  sessions_count: number;
  applied_sets?: AppliedQuestionSet[];
}

interface AdminContest {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  start_at: string;
  end_at: string;
  is_rated: boolean;
  status: "draft" | "published" | "cancelled";
  contest_format?: ContestFormat;
  contest_problems_count?: number;
  soft_skill_assessment_id?: number | null;
  soft_skill_assessment?: AdminContestSoftSkillAssessment | null;
  finalized_at: string | null;
  participants_count: number;
  contest_type: ContestType;
  audience_scope?: "all" | "college" | "direct" | null;
  /** Which branches this is for; null = everyone. */
  branch_audience?: { disciplines?: string[]; branches?: string[] } | null;
  is_auto_generated: boolean;
  company: { id: number; name: string; logo: string | null } | null;
  placement_drive: { id: number; title: string } | null;
  owning_college: { id: number; name: string; short_code: string } | null;
  visibility_summary: { selected: number; live: number; pending: number } | null;
  college_ids: number[] | null;
  colleges?: { id: number; name: string; short_code: string }[];
}

const FORMAT_BADGE_META: Record<ContestFormat, { label: string; className: string }> = {
  coding: { label: "Coding (DSA)", className: "bg-indigo-500/15 text-indigo-400" },
  sql: { label: "SQL", className: "bg-sky-500/15 text-sky-400" },
  coding_sql: { label: "Coding + SQL", className: "bg-teal-500/15 text-teal-400" },
  soft_skills: { label: "Soft Skills", className: "bg-violet-500/15 text-violet-400" },
};

interface TargetCollegeOption {
  id: number;
  name: string;
  short_code: string | null;
  city: string | null;
}

interface CompanyOption {
  id: number;
  name: string;
  logo: string | null;
}

interface DriveOption {
  id: number;
  title: string;
  company_id: number;
}

const CONTEST_TYPE_LABEL: Record<ContestType, string> = {
  general: "General",
  daily: "Daily Challenge",
  company: "Company",
  tpo_mock: "TPO Mock",
};

const CONTEST_TYPE_BADGE_COLOR: Record<ContestType, string> = {
  general: "bg-elevated text-text-muted",
  daily: "bg-sky-500/15 text-sky-400",
  company: "bg-accent-secondary/15 text-accent-secondary",
  tpo_mock: "bg-cyan-500/15 text-cyan-400",
};

interface AdminContestProblem {
  id: number;
  points: number;
  display_order: number;
  problem: { id: number; slug: string; title: string; difficulty: string; problem_type?: "coding" | "sql" };
}

export default function AdminContestsPage() {
  const { status, user } = useAuthGuard(["admin_internal", "superadmin"]);
  const hasAccess = userHasPermission(user, "contests");
  const canEdit = userCanEdit(user, "contests");
  const isSuperAdmin = user?.role === "superadmin";
  const [contests, setContests] = useState<AdminContest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createPreset, setCreatePreset] = useState<{
    format?: ContestFormat;
    track?: QuestionSetCategoryFilter;
    source?: ContestQuestionSource;
    batchId?: number;
  } | null>(null);
  const [editingContest, setEditingContest] = useState<AdminContest | null>(null);
  const [managingContest, setManagingContest] = useState<AdminContest | null>(null);
  const [viewingParticipantsOf, setViewingParticipantsOf] = useState<AdminContest | null>(null);
  const [visibilityContest, setVisibilityContest] = useState<AdminContest | null>(null);
  const [typeFilter, setTypeFilter] = useState<"all" | ContestType>("all");
  const [formatFilter, setFormatFilter] = useState<"all" | ContestFormat>("all");
  const [search, setSearch] = useState("");
  const [busySlug, setBusySlug] = useState<string | null>(null);

  const triggerToast = useToast();

  const loadContests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ contests: AdminContest[] }>("/admin/contests");
      setContests(res.contests);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load contests.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready" && hasAccess) loadContests();
  }, [status, hasAccess, loadContests]);

  useEffect(() => {
    if (status !== "ready" || !hasAccess || !canEdit || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("create") === "1") {
      const fmt = params.get("format") as ContestFormat | null;
      const trk = params.get("track") as QuestionSetCategoryFilter | null;
      const src = params.get("source") as ContestQuestionSource | null;
      const batchIdRaw = Number(params.get("batch_id") ?? "0");
      setCreatePreset({
        format: fmt && ["coding", "sql", "coding_sql", "soft_skills"].includes(fmt) ? fmt : undefined,
        track: trk ?? undefined,
        source: src === "custom_upload" ? "custom_upload" : "aptrun_bank",
        batchId: Number.isFinite(batchIdRaw) && batchIdRaw > 0 ? batchIdRaw : undefined,
      });
      setShowCreate(true);
    }
  }, [status, hasAccess, canEdit]);

  const formatOf = (c: AdminContest): ContestFormat => c.contest_format ?? "coding";

  const filteredContests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contests.filter((c) => {
      if (typeFilter !== "all" && c.contest_type !== typeFilter) return false;
      if (formatFilter !== "all" && formatOf(c) !== formatFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.owning_college?.name ?? "").toLowerCase().includes(q) ||
        (c.owning_college?.short_code ?? "").toLowerCase().includes(q) ||
        (c.company?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [contests, typeFilter, formatFilter, search]);

  if (status !== "ready") {
    return (
      <SessionLoader />
    );
  }

  if (!hasAccess) {
    return (
      <DashboardShell role="admin_internal" title="Contests">
        <AccessDeniedNotice section="Contests" />
      </DashboardShell>
    );
  }

  const handleFinalize = async (contest: AdminContest) => {
    try {
      const res = await api.post<{ finalized?: boolean; already_finalized?: boolean; participants_ranked?: number }>(
        `/admin/contests/${contest.slug}/finalize`
      );
      triggerToast(res.already_finalized ? "Already finalized." : `Finalized — ${res.participants_ranked} participant(s) ranked.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to finalize.", "error");
    }
  };

  const handlePublish = async (contest: AdminContest) => {
    try {
      await api.post(`/admin/contests/${contest.slug}`, { status: "published" });
      triggerToast(`"${contest.title}" is now published.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to publish.", "error");
    }
  };

  const handleCancel = async (contest: AdminContest) => {
    const ok = await confirmDialog({
      title: `Cancel "${contest.title}"?`,
      message: "Students will no longer be able to participate once cancelled.",
      confirmLabel: "Cancel Contest",
      tone: "danger",
    });
    if (!ok) return;
    setBusySlug(contest.slug);
    try {
      await api.post(`/admin/contests/${contest.slug}`, { status: "cancelled" });
      triggerToast(`"${contest.title}" cancelled.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to cancel contest.", "error");
    } finally {
      setBusySlug(null);
    }
  };

  const handleDuplicate = async (contest: AdminContest) => {
    setBusySlug(contest.slug);
    try {
      await api.post(`/admin/contests/${contest.slug}/duplicate`, {});
      triggerToast(`"${contest.title}" duplicated as draft.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to duplicate contest.", "error");
    } finally {
      setBusySlug(null);
    }
  };

  const handleDelete = async (contest: AdminContest) => {
    const ok = await confirmDialog({
      title: `Delete "${contest.title}"?`,
      message:
        contest.participants_count > 0
          ? `This ${CONTEST_TYPE_LABEL[contest.contest_type]} contest has ${contest.participants_count} registered student(s). Deleting it permanently removes all registrations, submissions, and rankings.`
          : "This action cannot be undone.",
      confirmLabel: "Delete Permanently",
      tone: "danger",
    });
    if (!ok) return;
    setBusySlug(contest.slug);
    try {
      await api.delete(`/admin/contests/${contest.slug}`);
      triggerToast(`"${contest.title}" deleted.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to delete contest.", "error");
    } finally {
      setBusySlug(null);
    }
  };

  const handleExportReport = async (contest: AdminContest) => {
    setBusySlug(contest.slug);
    try {
      const data = await api.get<TpoContestDetailedReport>(`/admin/contests/${contest.slug}/report`);
      await downloadContestExcel(data);
      triggerToast(`Excel report downloaded for "${contest.title}".`);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to export contest report.", "error");
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <DashboardShell
      role={isSuperAdmin ? "superadmin" : "admin_internal"}
      title="Contests"
      subtitle={
        isSuperAdmin
          ? "Full oversight and control over all platform contests and college TPO mock contests."
          : "Create and curate platform-run rated contests — students only ever see published ones."
      }
      actionButton={canEdit ? { label: "New Contest", icon: Plus, onClick: () => setShowCreate(true) } : undefined}
    >
      {!canEdit && <ReadOnlyBanner section="Contests" />}
      {loading ? (
        <div className="p-10 flex items-center justify-center gap-2 text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading contests...
        </div>
      ) : contests.length === 0 ? (
        <div className="p-10 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
          No contests yet — click &quot;New Contest&quot; to create one.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", "All", contests.length],
                  ["tpo_mock", "TPO Mock", contests.filter((c) => c.contest_type === "tpo_mock").length],
                  ["general", "General", contests.filter((c) => c.contest_type === "general").length],
                  ["company", "Company", contests.filter((c) => c.contest_type === "company").length],
                  ["daily", "Daily", contests.filter((c) => c.contest_type === "daily").length],
                ] as const
              ).map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTypeFilter(id)}
                  className={cn(
                    "rounded-full px-3 py-1 text-2xs font-bold border transition-colors",
                    typeFilter === id
                      ? "bg-accent-primary text-white border-transparent"
                      : "bg-surface text-text-secondary border-border-subtle hover:text-primary"
                  )}
                >
                  {label} ({count})
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {canEdit && (
                <Link
                  href="/admin/contests/upload-questions"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-surface border border-border-subtle text-xs font-bold text-primary hover:bg-surface-hover transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 text-indigo-500" />
                  Upload Questions
                </Link>
              )}
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, college, company..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-control bg-surface border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "All Formats", contests.length],
                ["coding", "Coding (DSA)", contests.filter((c) => formatOf(c) === "coding").length],
                ["sql", "SQL", contests.filter((c) => formatOf(c) === "sql").length],
                ["coding_sql", "Coding + SQL", contests.filter((c) => formatOf(c) === "coding_sql").length],
                ["soft_skills", "Soft Skills", contests.filter((c) => formatOf(c) === "soft_skills").length],
              ] as const
            ).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFormatFilter(id)}
                className={cn(
                  "rounded-full px-3 py-1 text-2xs font-bold border transition-colors",
                  formatFilter === id
                    ? "bg-indigo-500 text-white border-transparent"
                    : "bg-surface text-text-secondary border-border-subtle hover:text-primary"
                )}
              >
                {label} ({count})
              </button>
            ))}
          </div>

          {filteredContests.length === 0 ? (
            <div className="p-8 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
              No contests match the active filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredContests.map((contest) => {
                const hasEnded = new Date(contest.end_at) < new Date();
                const canMutate = canEdit && (contest.contest_type !== "tpo_mock" || isSuperAdmin);
                const isBusy = busySlug === contest.slug;
                const format = formatOf(contest);
                const isSoftSkills = format === "soft_skills";
                const ss = contest.soft_skill_assessment;
                const formatBadge = FORMAT_BADGE_META[format] ?? FORMAT_BADGE_META.coding;
                const needsQuestions = isSoftSkills && (ss?.assessment_questions_count ?? 0) === 0;
                const FormatIcon = isSoftSkills ? Brain : format === "sql" ? Database : Swords;
                return (
                  <div key={contest.id} className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-control bg-accent-primary/10 border border-accent-primary/25 flex items-center justify-center text-accent-primary shrink-0">
                        <FormatIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-primary">{contest.title}</span>
                          <AudienceChip audience={contest.branch_audience} />
                          <span className={cn("px-1.5 py-0.5 text-3xs font-bold uppercase rounded", CONTEST_TYPE_BADGE_COLOR[contest.contest_type])}>
                            {CONTEST_TYPE_LABEL[contest.contest_type]}
                          </span>
                          <span className={cn("px-1.5 py-0.5 text-3xs font-bold uppercase rounded", formatBadge.className)}>
                            {formatBadge.label}
                          </span>
                          <span
                            className={cn(
                              "px-1.5 py-0.5 text-3xs font-bold uppercase rounded",
                              contest.status === "published"
                                ? "bg-status-success/15 text-status-success"
                                : contest.status === "draft"
                                ? "bg-elevated text-text-muted"
                                : "bg-status-danger/15 text-status-danger"
                            )}
                          >
                            {contest.status}
                          </span>
                          {contest.is_rated && (
                            <span className="px-1.5 py-0.5 text-3xs font-bold uppercase rounded bg-amber-500/10 text-amber-500">Rated</span>
                          )}
                          {contest.finalized_at && (
                            <span className="px-1.5 py-0.5 text-3xs font-bold uppercase rounded bg-status-success/15 text-status-success flex items-center gap-1">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              Finalized
                            </span>
                          )}
                          {contest.visibility_summary && (
                            <span
                              className={cn(
                                "px-1.5 py-0.5 text-3xs font-bold uppercase rounded flex items-center gap-1",
                                contest.visibility_summary.live > 0
                                  ? "bg-status-success/15 text-status-success"
                                  : "bg-status-warning/15 text-status-warning"
                              )}
                            >
                              {contest.visibility_summary.live > 0 ? <ShieldCheck className="w-2.5 h-2.5" /> : <AlertTriangle className="w-2.5 h-2.5" />}
                              {contest.visibility_summary.live}/{contest.visibility_summary.selected} targeted college{contest.visibility_summary.selected === 1 ? "" : "s"} live
                              {contest.visibility_summary.pending > 0 && ` · ${contest.visibility_summary.pending} more pending`}
                            </span>
                          )}
                          {contest.contest_type === "general" && contest.audience_scope === "college" && (
                            <span
                              title={contest.colleges?.map((c) => c.name).join(", ") || "Specific colleges"}
                              className="px-1.5 py-0.5 text-3xs font-bold uppercase rounded bg-indigo-500/15 text-indigo-400 flex items-center gap-1"
                            >
                              <Building2 className="w-2.5 h-2.5" />
                              {contest.colleges && contest.colleges.length > 0
                                ? `${contest.colleges.slice(0, 2).map((c) => c.short_code).join(", ")}${contest.colleges.length > 2 ? ` +${contest.colleges.length - 2}` : ""} only`
                                : `${contest.college_ids?.length ?? 0} targeted college(s)`}
                            </span>
                          )}
                          {contest.contest_type === "general" && contest.audience_scope === "direct" && (
                            <span className="px-1.5 py-0.5 text-3xs font-bold uppercase rounded bg-sky-500/15 text-sky-400 flex items-center gap-1">
                              <Users className="w-2.5 h-2.5" />
                              Direct Learners Only
                            </span>
                          )}
                        </div>
                        <div className="text-2xs text-text-muted mt-0.5">
                          {new Date(contest.start_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                          {" – "}
                          {new Date(contest.end_at).toLocaleString("en-IN", { hour: "numeric", minute: "2-digit" })} ·{" "}
                          {contest.participants_count} registered
                          {isSoftSkills && ss ? (
                            <> · {ss.assessment_questions_count} MCQs · {ss.duration_minutes}m · Pass {ss.pass_percentage}%</>
                          ) : typeof contest.contest_problems_count === "number" ? (
                            <> · {contest.contest_problems_count} problem{contest.contest_problems_count === 1 ? "" : "s"}</>
                          ) : null}
                          {contest.company && <> · {contest.company.name}</>}
                          {contest.owning_college && <> · {contest.owning_college.name} ({contest.owning_college.short_code})</>}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewingParticipantsOf(contest)}
                        disabled={contest.participants_count === 0 && (ss?.sessions_count ?? 0) === 0}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-50 disabled:hover:bg-elevated disabled:hover:text-text-secondary"
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        Participants
                      </button>

                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleExportReport(contest)}
                          disabled={isBusy}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-50"
                          title="Download Excel report"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                          Report
                        </button>
                      )}

                      {!canMutate ? (
                        !canEdit ? null : (
                          <span className="text-3xs text-text-muted italic px-1">Managed by {contest.owning_college?.name ?? "the owning college"}&apos;s TPO</span>
                        )
                      ) : (
                        <>
                          {((contest.contest_type === "company" && contest.placement_drive) ||
                            (contest.contest_type === "general" && contest.audience_scope === "college")) && (
                            <button
                              type="button"
                              onClick={() => setVisibilityContest(contest)}
                              className="px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors"
                            >
                              Visibility
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setManagingContest(contest)}
                            className="px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors"
                          >
                            {isSoftSkills ? "Questions" : "Problems"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingContest(contest)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicate(contest)}
                            disabled={isBusy}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-50"
                            title="Duplicate contest"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </button>
                          {contest.status === "draft" && (
                            <button
                              type="button"
                              onClick={() => handlePublish(contest)}
                              disabled={needsQuestions}
                              title={needsQuestions ? "Attach at least one Soft Skills question first" : undefined}
                              className="px-3 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-2xs font-bold transition-colors disabled:opacity-50"
                            >
                              Publish
                            </button>
                          )}
                          {contest.status === "published" && !hasEnded && (
                            <button
                              type="button"
                              onClick={() => void handleCancel(contest)}
                              disabled={isBusy}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-control bg-status-warning/15 hover:bg-status-warning/25 border border-status-warning/30 text-2xs font-bold text-status-warning transition-colors"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Cancel
                            </button>
                          )}
                          {contest.status === "published" && hasEnded && !contest.finalized_at && (
                            <button
                              type="button"
                              onClick={() => handleFinalize(contest)}
                              className="px-3 py-1.5 rounded-control bg-status-success/15 hover:bg-status-success/25 border border-status-success/30 text-2xs font-bold text-status-success transition-colors"
                            >
                              Finalize
                            </button>
                          )}
                          {(isSuperAdmin || (contest.status === "draft" && contest.participants_count === 0)) && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(contest)}
                              disabled={isBusy}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-control bg-status-danger/15 hover:bg-status-danger/25 border border-status-danger/30 text-2xs font-bold text-status-danger transition-colors disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {showCreate && (
        <CreateContestModal
          isSuperAdmin={isSuperAdmin}
          initialPreset={createPreset}
          onClose={() => {
            setShowCreate(false);
            setCreatePreset(null);
          }}
          onCreated={(created, meta) => {
            setShowCreate(false);
            setCreatePreset(null);
            loadContests();
            if (!created) return;
            if (meta.published) {
              triggerToast(`"${created.title}" created & published with ${meta.addedCount} question(s)!`, "success");
            } else if (meta.addedCount > 0) {
              triggerToast(`Contest draft created with ${meta.addedCount} question(s).`, "success");
            } else {
              triggerToast("Contest draft created — select questions below.", "success");
              setManagingContest(created);
            }
          }}
          onToast={triggerToast}
        />
      )}

      {editingContest && (
        <EditAdminContestModal
          contest={editingContest}
          isSuperAdmin={isSuperAdmin}
          onClose={() => setEditingContest(null)}
          onSaved={() => {
            setEditingContest(null);
            loadContests();
          }}
          onToast={triggerToast}
        />
      )}

      {managingContest &&
        (managingContest.contest_format === "soft_skills" && managingContest.soft_skill_assessment ? (
          <ManageSoftSkillQuestionsModal
            basePath="/admin/soft-skills"
            bankBasePath="/admin/contests/soft-skill-question-bank"
            setsPath="/admin/contests/soft-skill-question-sets"
            assessmentUrl={`/admin/contests/${managingContest.slug}/soft-skills`}
            assessmentSlug={managingContest.soft_skill_assessment.slug}
            assessmentTitle={managingContest.title}
            appliedSets={managingContest.soft_skill_assessment.applied_sets ?? []}
            lockedReason={
              managingContest.status === "cancelled"
                ? "This test is cancelled — questions can no longer be added to it."
                : managingContest.soft_skill_assessment.sessions_count > 0
                  ? "Candidates have already taken this test, so its questions can no longer change."
                  : null
            }
            onClose={() => {
              setManagingContest(null);
              loadContests();
            }}
            onToast={triggerToast}
          />
        ) : (
          <ManageProblemsModal
            contest={managingContest}
            onClose={() => setManagingContest(null)}
            onPublished={() => {
              setManagingContest(null);
              loadContests();
            }}
            onToast={triggerToast}
          />
        ))}

      {viewingParticipantsOf && (
        <ContestParticipantsModal
          basePath="/admin/contests"
          contestSlug={viewingParticipantsOf.slug}
          contestTitle={viewingParticipantsOf.title}
          onClose={() => setViewingParticipantsOf(null)}
        />
      )}

      {visibilityContest && (visibilityContest.placement_drive || visibilityContest.audience_scope === "college") && (
        <ManageVisibilityModal
          contest={visibilityContest}
          onClose={() => {
            setVisibilityContest(null);
            loadContests();
          }}
          onToast={triggerToast}
        />
      )}
    </DashboardShell>
  );
}

function GeneralCollegePicker({
  selectedIds,
  onChange,
}: {
  selectedIds: number[];
  onChange: (ids: number[]) => void;
}) {
  const [colleges, setColleges] = useState<TargetCollegeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .get<{ colleges: TargetCollegeOption[] }>("/admin/contests/target-colleges")
      .then((res) => setColleges(res.colleges ?? []))
      .catch(() => setColleges([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return colleges;
    return colleges.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.short_code ?? "").toLowerCase().includes(q) ||
        (c.city ?? "").toLowerCase().includes(q)
    );
  }, [colleges, search]);

  const toggle = (id: number) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  };

  return (
    <div className="rounded-control border border-border-subtle bg-elevated/50 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-2xs font-bold text-primary">
          Select Colleges ({selectedIds.length} selected)
        </span>
        <div className="flex items-center gap-2 text-3xs font-bold">
          <button
            type="button"
            onClick={() => onChange(colleges.map((c) => c.id))}
            className="text-accent-primary hover:underline"
          >
            Select all
          </button>
          <span className="text-text-muted">·</span>
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-text-muted hover:text-primary"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search college by name, code, or city..."
          className="w-full pl-8 pr-3 py-1.5 rounded-control bg-surface border border-border-subtle text-primary text-xs outline-none focus:border-accent-primary"
        />
      </div>

      {loading ? (
        <div className="py-4 flex items-center justify-center gap-2 text-2xs text-text-muted">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Loading colleges...
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-3 text-center text-3xs text-text-muted">No colleges match your search.</p>
      ) : (
        <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
          {filtered.map((c) => {
            const checked = selectedIds.includes(c.id);
            return (
              <label
                key={c.id}
                className={cn(
                  "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-control border text-xs cursor-pointer transition-colors",
                  checked
                    ? "border-accent-primary/40 bg-accent-primary/10 text-primary"
                    : "border-transparent hover:bg-surface text-text-secondary"
                )}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <input type="checkbox" checked={checked} onChange={() => toggle(c.id)} />
                  <span className="font-semibold truncate">{c.name}</span>
                </span>
                <span className="text-3xs font-mono text-text-muted shrink-0">
                  {c.short_code ?? ""}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ManageVisibilityModal({
  contest,
  onClose,
  onToast,
}: {
  contest: AdminContest;
  onClose: () => void;
  onToast: ToastTrigger;
}) {
  const [selectedCollegeIds, setSelectedCollegeIds] = useState<number[]>(contest.college_ids ?? []);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.post(`/admin/contests/${contest.slug}/colleges`, { college_ids: selectedCollegeIds });
      onToast("College targeting updated.");
      onClose();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : "Failed to save college targeting.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="College Visibility"
      subtitle={contest.title}
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-control border border-border-subtle text-text-muted hover:text-primary transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white font-bold transition-colors disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Targeting"}
          </button>
        </>
      }
    >
      {contest.contest_type === "company" && contest.placement_drive ? (
        <>
          <p className="text-3xs text-text-muted mb-3">
            Only students from the checked colleges (with an active drive mapping) will see this contest on their dashboard.
          </p>
          <DriveVisibilityPanel
            driveId={contest.placement_drive.id}
            onToast={onToast}
            targeting={{ selectedIds: selectedCollegeIds, onChange: setSelectedCollegeIds }}
          />
        </>
      ) : (
        <div className="space-y-3">
          <p className="text-3xs text-text-muted">
            Only students from the selected colleges will see this contest on their dashboard. Other colleges and direct learners will not see it.
          </p>
          <GeneralCollegePicker selectedIds={selectedCollegeIds} onChange={setSelectedCollegeIds} />
        </div>
      )}
    </Modal>
  );
}

function CreateContestModal({
  isSuperAdmin,
  initialPreset = null,
  onClose,
  onCreated,
  onToast,
}: {
  isSuperAdmin: boolean;
  initialPreset?: {
    format?: ContestFormat;
    track?: QuestionSetCategoryFilter;
    source?: ContestQuestionSource;
    batchId?: number;
  } | null;
  onClose: () => void;
  onCreated: (contest: AdminContest | undefined, meta: { addedCount: number; published: boolean }) => void;
  onToast: ToastTrigger;
}) {
  const initialSchedule = useMemo(() => defaultContestSchedule(90), []);
  const hasPreset = Boolean(initialPreset?.source || initialPreset?.batchId || initialPreset?.format);
  const initialFormat: ContestFormat = initialPreset?.format ?? "coding";
  const [modalStep, setModalStep] = useState<"source_choice" | "configure">(
    hasPreset ? "configure" : "source_choice"
  );
  const [contestType, setContestType] = useState<"general" | "company" | "tpo_mock">("general");
  const [contestFormat, setContestFormat] = useState<ContestFormat>(initialFormat);
  const [questionSource, setQuestionSource] = useState<ContestQuestionSource>(
    initialFormat === "coding" ? "aptrun_bank" : (initialPreset?.source ?? "aptrun_bank")
  );
  const [selectedUploadBatch, setSelectedUploadBatch] = useState<QuestionUploadBatch | null>(null);
  const [audienceScope, setAudienceScope] = useState<"all" | "college" | "direct">("all");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startAt, setStartAt] = useState(initialSchedule.startAt);
  const [endAt, setEndAt] = useState(initialSchedule.endAt);
  const [activeDuration, setActiveDuration] = useState<number | null>(90);
  const [isRated, setIsRated] = useState(initialFormat !== "soft_skills");
  const [audience, setAudience] = useState<BranchAudience>(EVERYONE);
  const [pointsPerQuestion, setPointsPerQuestion] = useState("100");
  const [catalog, setCatalog] = useState<ProblemSummary[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [companyTaggedSlugs, setCompanyTaggedSlugs] = useState<Set<string> | null>(null);
  const [selectedProblemIds, setSelectedProblemIds] = useState<number[]>([]);
  const [softSkillTrack, setSoftSkillTrack] = useState<QuestionSetCategoryFilter>(initialPreset?.track ?? "all");
  const [softSkillState, setSoftSkillState] = useState<SoftSkillBuilderState>(() =>
    createInitialSoftSkillBuilderState(45, "")
  );
  const [savingMode, setSavingMode] = useState<"draft" | "publish" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSoftSkills = contestFormat === "soft_skills";

  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [drives, setDrives] = useState<DriveOption[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedDriveId, setSelectedDriveId] = useState("");
  const [drivesLoading, setDrivesLoading] = useState(false);
  const [selectedCollegeIds, setSelectedCollegeIds] = useState<number[]>([]);
  const [colleges, setColleges] = useState<TargetCollegeOption[]>([]);
  const [owningCollegeId, setOwningCollegeId] = useState("");

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await api.get<{ problems: ProblemSummary[] }>("/problems");
      setCatalog(res?.problems ?? []);
    } catch (err) {
      setCatalogError(err instanceof ApiError ? err.message : "Failed to load question bank.");
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (contestType !== "company" || companies.length > 0) return;
    api
      .get<{ companies: CompanyOption[] }>("/admin/companies")
      .then((res) => setCompanies(res.companies))
      .catch(() => setCompanies([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contestType]);

  useEffect(() => {
    if (contestType !== "tpo_mock" || colleges.length > 0) return;
    api
      .get<{ colleges: TargetCollegeOption[] }>("/admin/contests/target-colleges")
      .then((res) => setColleges(res.colleges ?? []))
      .catch(() => setColleges([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contestType]);

  useEffect(() => {
    if (!selectedCompanyId) {
      setDrives([]);
      setCompanyTaggedSlugs(null);
      return;
    }
    setDrivesLoading(true);
    api
      .get<{ drives: DriveOption[] }>(`/admin/placement-drives?company_id=${selectedCompanyId}&status=published`)
      .then((res) => setDrives(res.drives))
      .catch(() => setDrives([]))
      .finally(() => setDrivesLoading(false));

    api
      .get<{ recommended_problems: { problem_slug: string }[] }>(`/admin/companies/${selectedCompanyId}/recommended-problems`)
      .then((res) => {
        const slugs = new Set((res?.recommended_problems ?? []).map((p) => p.problem_slug));
        setCompanyTaggedSlugs(slugs);
        setSelectedProblemIds((prev) => prev.filter((id) => {
          const item = catalog.find((p) => p.id === id);
          return item ? slugs.has(item.slug) : false;
        }));
      })
      .catch(() => setCompanyTaggedSlugs(new Set()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCompanyId]);

  const handleDurationPreset = (minutes: number) => {
    setActiveDuration(minutes);
    if (startAt) {
      const nextEnd = applyDurationToStart(startAt, minutes);
      if (nextEnd) setEndAt(nextEnd);
    }
    setError(null);
  };

  const handleStartChange = (value: string) => {
    setStartAt(value);
    if (activeDuration !== null) {
      const nextEnd = applyDurationToStart(value, activeDuration);
      if (nextEnd) setEndAt(nextEnd);
    }
  };

  const toggleProblem = (id: number) => {
    setSelectedProblemIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleFormatChange = (nextFormat: ContestFormat) => {
    setContestFormat(nextFormat);
    setError(null);
    if (nextFormat === "soft_skills") {
      setIsRated(false);
      if (selectedUploadBatch && selectedUploadBatch.contest_format !== "soft_skills") {
        setSelectedUploadBatch(null);
      }
    } else if (nextFormat === "coding") {
      setQuestionSource("aptrun_bank");
      setSelectedUploadBatch(null);
      setSelectedProblemIds((prev) =>
        prev.filter((id) => (catalog.find((p) => p.id === id)?.problem_type ?? "coding") === "coding")
      );
    } else if (nextFormat === "sql") {
      if (selectedUploadBatch && selectedUploadBatch.contest_format !== "sql") {
        setSelectedUploadBatch(null);
      }
      setSelectedProblemIds((prev) =>
        prev.filter((id) => catalog.find((p) => p.id === id)?.problem_type === "sql")
      );
    } else if (selectedUploadBatch && selectedUploadBatch.contest_format !== "sql") {
      setSelectedUploadBatch(null);
    }
  };

  const handleTrackPreset = (track: QuestionSetCategoryFilter) => {
    setContestFormat("soft_skills");
    setIsRated(false);
    setSoftSkillTrack(track);
    setError(null);
    if (selectedUploadBatch && selectedUploadBatch.contest_format !== "soft_skills") {
      setSelectedUploadBatch(null);
    }
    setSoftSkillState((prev) => ({
      ...prev,
      selectedSet: null,
      composition: presetCompositionForTrack(track),
    }));
  };

  const availableCatalog = useMemo(() => {
    const base =
      contestType !== "company"
        ? catalog
        : !selectedCompanyId || !companyTaggedSlugs
          ? []
          : catalog.filter((p) => companyTaggedSlugs.has(p.slug));
    if (contestFormat === "coding") return base.filter((p) => (p.problem_type ?? "coding") === "coding");
    if (contestFormat === "sql") return base.filter((p) => p.problem_type === "sql");
    return base;
  }, [catalog, contestType, contestFormat, selectedCompanyId, companyTaggedSlugs]);

  const useCustomUpload = contestFormat !== "coding" && questionSource === "custom_upload";
  const softSkillSelectedCount = useCustomUpload
    ? (selectedUploadBatch?.saved_count ?? 0)
    : countSoftSkillSelections(softSkillState);
  const selectedCount = isSoftSkills
    ? softSkillSelectedCount
    : (useCustomUpload ? (selectedUploadBatch?.saved_count ?? 0) : 0) + selectedProblemIds.length;

  const windowMs = startAt && endAt ? new Date(endAt).getTime() - new Date(startAt).getTime() : NaN;
  const saving = savingMode !== null;

  const submitContest = async (publishNow: boolean) => {
    if (!title.trim()) {
      setError("Please enter a contest title.");
      return;
    }
    const rangeError = validateScheduleRange(startAt, endAt);
    if (rangeError) {
      setError(rangeError);
      return;
    }
    if (contestType === "general" && audienceScope === "college" && selectedCollegeIds.length === 0) {
      setError("Select at least one college, or switch Target Audience to All Students.");
      return;
    }
    if (contestType === "company" && !selectedDriveId) {
      setError("Please select a company and placement drive.");
      return;
    }
    if (contestType === "tpo_mock" && !owningCollegeId) {
      setError("Please select the college for this mock contest.");
      return;
    }
    if (publishNow && selectedCount === 0) {
      setError(
        useCustomUpload
          ? "Select a saved upload batch (or upload questions first) before publishing."
          : isSoftSkills
            ? "Select a question set, auto-fill categories, or pick MCQs before publishing."
            : "Select at least 1 question before publishing."
      );
      return;
    }

    setSavingMode(publishNow ? "publish" : "draft");
    setError(null);
    try {
      const pts = Math.max(1, Number(pointsPerQuestion) || 100);
      const basePayload: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim() || undefined,
        start_at: localDatetimeInputToUtcIso(startAt),
        end_at: localDatetimeInputToUtcIso(endAt),
        is_rated: contestType === "tpo_mock" || isSoftSkills ? false : isRated,
        contest_type: contestType,
        contest_format: contestFormat,
        question_source: useCustomUpload ? (selectedProblemIds.length > 0 && !isSoftSkills ? "mixed" : "custom_upload") : "aptrun_bank",
        upload_batch_id: useCustomUpload && selectedUploadBatch ? selectedUploadBatch.id : undefined,
        points_per_problem: pts,
        audience_scope: contestType === "general" ? audienceScope : undefined,
        placement_drive_id: contestType === "company" ? Number(selectedDriveId) : undefined,
        owning_college_id: contestType === "tpo_mock" ? Number(owningCollegeId) : undefined,
        college_ids:
          contestType === "company" || (contestType === "general" && audienceScope === "college")
            ? selectedCollegeIds
            : undefined,
        branch_audience: audienceForRequest(audience),
      };

      if (isSoftSkills) {
        basePayload.duration_minutes = softSkillState.durationMinutes;
        basePayload.pass_percentage = softSkillState.passPercentage;
        basePayload.max_attempts = softSkillState.maxAttempts.trim() === "" ? null : Number(softSkillState.maxAttempts);
        basePayload.publish = publishNow;
        if (!useCustomUpload) {
          if (softSkillState.mode === "set" && softSkillState.selectedSet) {
            basePayload.question_set_id = softSkillState.selectedSet.id;
          } else if (softSkillState.mode === "auto_fill" && softSkillSelectedCount > 0) {
            basePayload.auto_fill_composition = softSkillState.composition;
            if (softSkillState.autoFillDifficulty && softSkillState.autoFillDifficulty !== "all") {
              basePayload.auto_fill_difficulty = softSkillState.autoFillDifficulty;
            }
          } else if (softSkillState.mode === "manual" && softSkillState.selectedQuestionIds.length > 0) {
            basePayload.soft_skill_question_ids = softSkillState.selectedQuestionIds;
          }
        }

        const res = await api.post<{ contest?: AdminContest }>("/admin/contests", basePayload);
        const created = res?.contest;
        const addedCount = created?.soft_skill_assessment?.assessment_questions_count ?? softSkillSelectedCount;
        onCreated(created, { addedCount, published: Boolean(created && publishNow) });
        return;
      }

      const res = await api.post<{ contest?: AdminContest }>("/admin/contests", basePayload);

      const created = res?.contest;
      let addedCount = useCustomUpload && selectedUploadBatch ? selectedUploadBatch.saved_count : 0;
      if (created && selectedProblemIds.length > 0) {
        await Promise.all(
          selectedProblemIds.map((problemId, index) =>
            api.post(`/admin/contests/${created.slug}/problems`, {
              problem_id: problemId,
              points: pts,
              display_order: addedCount + index,
            })
          )
        );
        addedCount += selectedProblemIds.length;
      }

      if (created && publishNow) {
        await api.post(`/admin/contests/${created.slug}`, { status: "published" });
      }

      onCreated(created, { addedCount, published: Boolean(created && publishNow) });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create contest.");
    } finally {
      setSavingMode(null);
    }
  };

  const handleChooseEntrySource = (nextSource: ContestQuestionSource) => {
    setQuestionSource(nextSource);
    setError(null);
    if (nextSource === "custom_upload") {
      if (contestFormat === "coding") {
        setContestFormat("soft_skills");
        setIsRated(false);
        setSelectedProblemIds([]);
      }
    } else {
      setSelectedUploadBatch(null);
    }
    setModalStep("configure");
  };

  return (
    <Modal
      onClose={onClose}
      closeOnBackdrop={false}
      title="New Contest"
      icon={isSoftSkills ? Brain : contestFormat === "sql" ? Database : Swords}
      iconClassName="bg-accent-primary/10 text-accent-primary"
      size="3xl"
      footer={
        modalStep === "source_choice" ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-2xs text-text-muted">
              Step 1 of 2 — Select a question source above to continue
            </span>
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-control border border-border-subtle text-text-muted hover:text-primary transition-colors">
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-2xs text-text-muted">
              {selectedCount > 0 ? `${selectedCount} question(s) selected` : "Select questions above or add later"}
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-control border border-border-subtle text-text-muted hover:text-primary transition-colors">
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitContest(false)}
                className={cn(
                  "px-4 py-2 rounded-control font-bold transition-colors disabled:opacity-60",
                  selectedCount > 0
                    ? "border border-border-subtle bg-elevated text-primary hover:bg-surface-hover"
                    : "bg-accent-primary hover:bg-accent-primary-hover text-white"
                )}
              >
                {savingMode === "draft" ? "Saving..." : selectedCount > 0 ? "Save Draft" : "Create Draft"}
              </button>
              {selectedCount > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void submitContest(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white font-bold transition-colors disabled:opacity-60"
                >
                  {savingMode === "publish" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
                  {savingMode === "publish" ? "Publishing..." : "Create & Publish"}
                </button>
              )}
            </div>
          </div>
        )
      }
    >
      {modalStep === "source_choice" ? (
        <ContestSourceEntryGate
          uploadPageHref="/admin/contests/upload-questions"
          onChooseSource={handleChooseEntrySource}
        />
      ) : (
      <motion.form
        key="admin-contest-step-2"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        id="create-contest-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submitContest(false);
        }}
        className="space-y-3.5"
      >
        <ContestSourceStepBanner
          source={questionSource}
          onChangeStep={() => {
            setError(null);
            setModalStep("source_choice");
          }}
        />

        <div>
          <label className="block font-semibold text-text-secondary mb-1">Contest Format *</label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(
              [
                { id: "coding", title: "Coding (DSA)", desc: "Algorithms & DSA", icon: Code2 },
                { id: "sql", title: "SQL", desc: "Database queries", icon: Database },
                { id: "coding_sql", title: "Coding + SQL", desc: "Mixed technical", icon: Swords },
                { id: "soft_skills", title: "Soft Skills", desc: "Aptitude & Verbal", icon: Brain },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = contestFormat === opt.id;
              const lockedByUpload = opt.id === "coding" && questionSource === "custom_upload";
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={lockedByUpload}
                  title={lockedByUpload ? "Coding (DSA) requires AptRun Question Bank — click Change Source to use AptRun Bank" : undefined}
                  onClick={() => !lockedByUpload && handleFormatChange(opt.id)}
                  className={cn(
                    "group flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-all duration-200",
                    lockedByUpload
                      ? "cursor-not-allowed border-border-subtle bg-elevated/30 opacity-50"
                      : active
                        ? "border-indigo-500 bg-indigo-500/10 shadow-[0_8px_20px_-10px_rgba(79,70,229,0.4)] ring-1 ring-indigo-500/35 active:scale-[0.97]"
                        : "border-border-subtle bg-elevated/40 hover:-translate-y-0.5 hover:border-indigo-500/35 hover:bg-surface hover:shadow-subtle active:scale-[0.97]"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-200",
                      active
                        ? "border-transparent bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm"
                        : "border-border-subtle bg-surface text-text-secondary group-hover:text-indigo-500"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-2xs font-bold text-primary">{opt.title}</span>
                    <span className="block text-3xs text-text-muted">
                      {lockedByUpload ? "AptRun Bank only" : opt.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-3xs font-semibold text-text-muted">Non-technical tracks:</span>
            {(
              [
                { id: "combined", label: "Combined Paper" },
                { id: "aptitude", label: "Aptitude Only" },
                { id: "reasoning", label: "Logical Reasoning" },
                { id: "english", label: "Verbal / English" },
                { id: "situational", label: "Situational Judgment" },
              ] as const
            ).map((preset) => {
              const active = isSoftSkills && softSkillTrack === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleTrackPreset(preset.id)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-3xs font-bold transition-all duration-200 active:scale-[0.95]",
                    active
                      ? "border-indigo-500 bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
                      : "border-border-subtle bg-elevated/60 text-text-secondary hover:border-indigo-500/35 hover:text-primary"
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block font-semibold text-text-secondary mb-1">Type *</label>
          <div className="flex flex-wrap gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle w-fit">
            {(
              isSuperAdmin
                ? (["general", "company", "tpo_mock"] as const)
                : (["general", "company"] as const)
            ).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setContestType(t);
                  if (t === "tpo_mock") setIsRated(false);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-control text-2xs font-bold transition-all",
                  contestType === t ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
                )}
              >
                {t === "general" ? "General" : t === "company" ? "Company / Drive" : "Mock Contest (TPO)"}
              </button>
            ))}
          </div>
        </div>

        {contestType === "tpo_mock" && (
          <div>
            <label className="block font-semibold text-text-secondary mb-1">Target College *</label>
            <select
              required
              value={owningCollegeId}
              onChange={(e) => setOwningCollegeId(e.target.value)}
              className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
            >
              <option value="">Select college...</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{c.short_code ? ` (${c.short_code})` : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        {contestType === "company" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-secondary mb-1">Company *</label>
              <select
                required
                value={selectedCompanyId}
                onChange={(e) => {
                  setSelectedCompanyId(e.target.value);
                  setSelectedDriveId("");
                  setSelectedCollegeIds([]);
                }}
                className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
              >
                <option value="">Select company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-text-secondary mb-1">Drive *</label>
              <select
                required
                value={selectedDriveId}
                onChange={(e) => {
                  setSelectedDriveId(e.target.value);
                  setSelectedCollegeIds([]);
                }}
                disabled={!selectedCompanyId || drivesLoading}
                className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary disabled:opacity-50"
              >
                <option value="">{drivesLoading ? "Loading..." : "Select drive..."}</option>
                {drives.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {contestType === "company" && selectedDriveId && (
          <DriveVisibilityPanel
            key={selectedDriveId}
            driveId={Number(selectedDriveId)}
            onToast={onToast}
            targeting={{ selectedIds: selectedCollegeIds, onChange: setSelectedCollegeIds }}
            onLiveCollegeIdsLoaded={setSelectedCollegeIds}
          />
        )}

        <div>
          <label className="block font-semibold text-text-secondary mb-1">Title *</label>
          <input
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Weekly Contest 12"
            className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
          />
        </div>
        <div>
          <label className="block font-semibold text-text-secondary mb-1">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional instructions..."
            className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
          />
        </div>

        <div className="space-y-2 rounded-control border border-border-subtle bg-elevated/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-2xs font-bold text-primary">Schedule</span>
            <div className="flex items-center gap-1">
              {DURATION_PRESETS.map((d) => (
                <button
                  key={d.minutes}
                  type="button"
                  onClick={() => handleDurationPreset(d.minutes)}
                  className={cn(
                    "rounded-control border px-2 py-0.5 text-3xs font-bold transition-colors",
                    activeDuration === d.minutes
                      ? "border-accent-primary bg-accent-primary text-white"
                      : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-text-secondary mb-1">Start *</label>
              <input
                required
                type="datetime-local"
                value={startAt}
                onChange={(e) => handleStartChange(e.target.value)}
                className="w-full px-3 py-2 rounded-control bg-surface border border-border-subtle text-primary outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-secondary mb-1">End *</label>
              <input
                required
                type="datetime-local"
                value={endAt}
                onChange={(e) => {
                  setEndAt(e.target.value);
                  setActiveDuration(null);
                }}
                className="w-full px-3 py-2 rounded-control bg-surface border border-border-subtle text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>
          {Number.isFinite(windowMs) && windowMs > 0 && (
            <div className="flex items-center gap-1.5 text-3xs text-text-muted">
              <Timer className="h-3 w-3 text-sky-400" />
              <span>{formatContestWindow(windowMs)} window</span>
            </div>
          )}
        </div>

        {contestType !== "tpo_mock" && !isSoftSkills && (
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isRated} onChange={(e) => setIsRated(e.target.checked)} className="rounded border-border-subtle" />
            <span className="text-text-secondary">Rated — affects participants&apos; ratings when finalized</span>
          </label>
        )}

        {contestType === "general" && (
          <div className="space-y-2.5">
            <div>
              <label className="block font-semibold text-text-secondary mb-1">Who Can See This Contest? *</label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: "All Students" },
                    { id: "college", label: "Specific Colleges Only" },
                    { id: "direct", label: "Direct Learners Only" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAudienceScope(opt.id);
                      if (opt.id !== "college") setSelectedCollegeIds([]);
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-control border text-2xs font-bold transition-colors",
                      audienceScope === opt.id
                        ? "border-accent-primary bg-accent-primary text-white"
                        : "border-border-subtle bg-elevated text-text-secondary hover:text-primary"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            {audienceScope === "college" && (
              <GeneralCollegePicker selectedIds={selectedCollegeIds} onChange={setSelectedCollegeIds} />
            )}
          </div>
        )}

        <BranchAudienceField value={audience} onChange={setAudience} />

        <ContestQuestionSourceToggle
          apiBasePath="/admin/contests"
          uploadPageHref="/admin/contests/upload-questions"
          contestFormat={contestFormat}
          softSkillTrack={softSkillTrack}
          source={questionSource}
          onSourceChange={(next) => {
            setQuestionSource(next);
            if (next === "aptrun_bank") setSelectedUploadBatch(null);
          }}
          selectedBatch={selectedUploadBatch}
          onSelectBatch={setSelectedUploadBatch}
          initialBatchId={initialPreset?.batchId ?? null}
        />

        {isSoftSkills ? (
          useCustomUpload ? (
            <div className="grid grid-cols-1 gap-3 rounded-control border border-border-subtle bg-elevated/40 p-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Duration (minutes)</label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={softSkillState.durationMinutes}
                  onChange={(e) =>
                    setSoftSkillState({
                      ...softSkillState,
                      durationMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 45)),
                    })
                  }
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Pass Percentage (%)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={softSkillState.passPercentage}
                  onChange={(e) =>
                    setSoftSkillState({
                      ...softSkillState,
                      passPercentage: Math.max(1, Math.min(100, Number(e.target.value) || 60)),
                    })
                  }
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Max Attempts (blank = unlimited)</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  placeholder="Unlimited"
                  value={softSkillState.maxAttempts}
                  onChange={(e) => setSoftSkillState({ ...softSkillState, maxAttempts: e.target.value })}
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>
          ) : (
            <ContestSoftSkillBuilder
              setsPath="/admin/contests/soft-skill-question-sets"
              bankPath="/admin/contests/soft-skill-question-bank"
              presetTrack={softSkillTrack}
              value={softSkillState}
              onChange={setSoftSkillState}
            />
          )
        ) : (!useCustomUpload || contestFormat === "coding_sql") ? (
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-primary">
                  Select {contestFormat === "sql" ? "SQL" : contestFormat === "coding" ? "Coding (DSA)" : contestFormat === "coding_sql" && useCustomUpload ? "Coding (DSA) from AptRun Bank" : "Coding or SQL"} Questions
                </p>
                <p className="text-3xs text-text-muted">
                  {contestType === "company"
                    ? "Select a company above to pick from its recommended problems, or add/create after saving."
                    : "Check the questions you want in this contest (filtered by selected format)."}
                </p>
              </div>
              <label className="flex items-center gap-1.5 text-3xs text-text-secondary">
                <span>Points each</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={pointsPerQuestion}
                  onChange={(e) => setPointsPerQuestion(e.target.value)}
                  className="w-16 px-2 py-1 rounded-control bg-elevated border border-border-subtle text-primary text-xs outline-none focus:border-accent-primary"
                />
              </label>
            </div>

            <SimpleQuestionBankPicker
              problems={contestFormat === "coding_sql" && useCustomUpload ? availableCatalog.filter((p) => (p.problem_type ?? "coding") === "coding") : availableCatalog}
              selectedIds={selectedProblemIds}
              onToggle={toggleProblem}
              onClearSelection={() => setSelectedProblemIds([])}
              loading={catalogLoading}
              error={catalogError}
              onRetry={loadCatalog}
              emptyHint={
                contestType === "company" && !selectedCompanyId
                  ? "Select a company first to see its tagged questions."
                  : "No questions available."
              }
            />
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-control border border-border-subtle bg-elevated/40 p-3">
            <span className="text-2xs text-text-secondary">Points assigned per uploaded SQL question</span>
            <input
              type="number"
              min={1}
              max={1000}
              value={pointsPerQuestion}
              onChange={(e) => setPointsPerQuestion(e.target.value)}
              className="w-20 px-2 py-1 rounded-control bg-surface border border-border-subtle text-primary text-xs outline-none focus:border-accent-primary"
            />
          </div>
        )}

        {error && <p className="text-2xs text-status-danger">{error}</p>}
      </motion.form>
      )}
    </Modal>
  );
}

function ManageProblemsModal({
  contest,
  onClose,
  onPublished,
  onToast,
}: {
  contest: AdminContest;
  onClose: () => void;
  onPublished: () => void;
  onToast: ToastTrigger;
}) {
  const [problems, setProblems] = useState<AdminContestProblem[]>([]);
  const [catalog, setCatalog] = useState<ProblemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [pointsInput, setPointsInput] = useState("100");
  const [addingSelected, setAddingSelected] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [creatorType, setCreatorType] = useState<"sql" | "coding" | null>(null);

  const isCompanyContest = contest.contest_type === "company" && Boolean(contest.company);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [problemsRes, catalogRes] = await Promise.allSettled([
      api.get<{ problems: AdminContestProblem[] }>(`/admin/contests/${contest.slug}/problems`),
      api.get<{ problems: ProblemSummary[] }>("/problems"),
    ]);

    if (problemsRes.status === "fulfilled") {
      setProblems(problemsRes.value?.problems ?? []);
    }

    if (catalogRes.status === "fulfilled") {
      const list = catalogRes.value?.problems ?? [];
      if (isCompanyContest) {
        try {
          const tagged = await api.get<{ recommended_problems: { problem_slug: string }[] }>(
            `/admin/companies/${contest.company!.id}/recommended-problems`
          );
          const taggedSlugs = new Set(tagged.recommended_problems.map((p) => p.problem_slug));
          setCatalog(list.filter((p) => taggedSlugs.has(p.slug)));
        } catch (err) {
          const msg = err instanceof ApiError ? err.message : "Failed to load company recommended problems.";
          setLoadError(msg);
          onToast(msg, "error");
        }
      } else {
        setCatalog(list);
      }
    }

    const firstFailure = [problemsRes, catalogRes].find((r): r is PromiseRejectedResult => r.status === "rejected");
    if (firstFailure) {
      const msg = firstFailure.reason instanceof ApiError ? firstFailure.reason.message : "Failed to load problems.";
      setLoadError(msg);
      onToast(msg, "error");
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contest.slug]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAddSelected = async () => {
    if (selectedIds.length === 0) return;
    setAddingSelected(true);
    const pts = Math.max(1, Number(pointsInput) || 100);
    const baseOrder = problems.length;
    try {
      const responses = await Promise.all(
        selectedIds.map((problemId, index) =>
          api.post<{ contest_problem: AdminContestProblem }>(`/admin/contests/${contest.slug}/problems`, {
            problem_id: problemId,
            points: pts,
            display_order: baseOrder + index,
          })
        )
      );
      const added = responses.map((r) => r.contest_problem).filter(Boolean);
      setProblems((prev) => [...prev, ...added]);
      setSelectedIds([]);
      onToast(`Added ${added.length} question(s) to contest.`);
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : "Failed to add selected questions.", "error");
      void load();
    } finally {
      setAddingSelected(false);
    }
  };

  const handleRemove = async (contestProblemId: number) => {
    const previous = problems;
    setProblems((prev) => prev.filter((cp) => cp.id !== contestProblemId));
    try {
      await api.delete(`/admin/contests/${contest.slug}/problems/${contestProblemId}`);
    } catch (err) {
      setProblems(previous);
      onToast(err instanceof ApiError ? err.message : "Failed to remove problem.", "error");
    }
  };

  const handlePublishFromModal = async () => {
    setPublishing(true);
    try {
      await api.post(`/admin/contests/${contest.slug}`, { status: "published" });
      onToast(`"${contest.title}" is now published!`);
      onPublished();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : "Failed to publish contest.", "error");
    } finally {
      setPublishing(false);
    }
  };

  const notAddedCatalog = useMemo(
    () => catalog.filter((p) => !problems.some((cp) => cp.problem?.id === p.id)),
    [catalog, problems]
  );

  const totalPts = problems.reduce((s, cp) => s + cp.points, 0);

  return (
    <Modal
      onClose={onClose}
      title={`Questions — ${contest.title}`}
      size="2xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-2xs text-text-muted">
            <strong className="text-primary">{problems.length}</strong> question{problems.length === 1 ? "" : "s"} · {totalPts} pts
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={publishing}
              className="px-4 py-2 rounded-control border border-border-subtle text-text-muted hover:text-primary transition-colors"
            >
              Done
            </button>
            {contest.status === "draft" && (
              <button
                type="button"
                onClick={handlePublishFromModal}
                disabled={publishing || problems.length === 0 || loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white font-bold transition-colors disabled:opacity-50"
              >
                {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
                {publishing ? "Publishing..." : "Publish"}
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading...
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-primary">Selected in this contest ({problems.length})</h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCreatorType("sql")}
                    className="inline-flex items-center gap-1 rounded-control bg-sky-600 hover:bg-sky-500 px-2.5 py-1 text-3xs font-bold text-white transition-colors"
                  >
                    <Database className="h-3 w-3" />
                    New SQL Question
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatorType("coding")}
                    className="inline-flex items-center gap-1 rounded-control bg-accent-primary/15 hover:bg-accent-primary hover:text-white border border-accent-primary/30 px-2.5 py-1 text-3xs font-bold text-accent-primary transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                    New Coding Question
                  </button>
                </div>
              </div>

              {problems.length === 0 ? (
                <p className="text-xs text-text-muted text-center py-4 rounded-control border border-dashed border-border-subtle">
                  No questions added yet — check questions from the bank below and click Add Selected.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {problems.map((cp) => (
                    <div key={cp.id} className="flex items-center justify-between gap-3 p-2.5 rounded-control bg-elevated/60 border border-border-subtle text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 text-3xs font-bold rounded capitalize shrink-0",
                            cp.problem?.difficulty === "easy" ? "bg-status-success/15 text-status-success" : cp.problem?.difficulty === "medium" ? "bg-status-warning/15 text-status-warning" : "bg-status-danger/15 text-status-danger"
                          )}
                        >
                          {cp.problem?.difficulty ?? "unknown"}
                        </span>
                        {cp.problem?.problem_type === "sql" && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-3xs font-bold rounded bg-sky-500/15 text-sky-400 border border-sky-500/30 shrink-0">
                            <Database className="w-2.5 h-2.5" />
                            SQL
                          </span>
                        )}
                        <span className="font-semibold text-primary truncate">{cp.problem?.title ?? `Problem #${cp.id}`}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono font-bold text-accent-primary">{cp.points} pts</span>
                        <button onClick={() => handleRemove(cp.id)} className="text-text-muted hover:text-status-danger transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-border-subtle space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-primary">
                  Add from Question Bank {isCompanyContest && `(${contest.company!.name} tagged)`}
                </h4>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-3xs text-text-secondary">
                    <span>Points</span>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={pointsInput}
                      onChange={(e) => setPointsInput(e.target.value)}
                      className="w-16 px-2 py-1 rounded-control bg-elevated border border-border-subtle text-primary text-xs outline-none focus:border-accent-primary"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={selectedIds.length === 0 || addingSelected}
                    onClick={handleAddSelected}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-3xs font-bold transition-colors disabled:opacity-50"
                  >
                    {addingSelected ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    Add Selected ({selectedIds.length})
                  </button>
                </div>
              </div>

              <SimpleQuestionBankPicker
                problems={notAddedCatalog}
                selectedIds={selectedIds}
                onToggle={toggleSelect}
                onClearSelection={() => setSelectedIds([])}
                error={loadError}
                onRetry={load}
                emptyHint="All available questions are already in this contest."
              />
            </div>
          </>
        )}
      </div>

      {creatorType && (
        <ContestProblemCreatorModal
          apiPrefix="/admin"
          contestSlug={contest.slug}
          contestTitle={contest.title}
          initialType={creatorType}
          onClose={() => setCreatorType(null)}
          onCreated={() => {
            setCreatorType(null);
            load();
          }}
          onToast={onToast}
        />
      )}
    </Modal>
  );
}

function EditAdminContestModal({
  contest,
  isSuperAdmin,
  onClose,
  onSaved,
  onToast,
}: {
  contest: AdminContest;
  isSuperAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
  onToast: ToastTrigger;
}) {
  const isSoftSkills = contest.contest_format === "soft_skills";
  const [title, setTitle] = useState(contest.title);
  const [description, setDescription] = useState(contest.description ?? "");
  const [startAt, setStartAt] = useState(utcIsoToLocalDatetimeInput(contest.start_at));
  const [endAt, setEndAt] = useState(utcIsoToLocalDatetimeInput(contest.end_at));
  const [status, setStatus] = useState<"draft" | "published" | "cancelled">(contest.status);
  const [isRated, setIsRated] = useState(contest.is_rated);
  const [durationMinutes, setDurationMinutes] = useState(contest.soft_skill_assessment?.duration_minutes ?? 45);
  const [passPercentage, setPassPercentage] = useState(contest.soft_skill_assessment?.pass_percentage ?? 60);
  const [maxAttempts, setMaxAttempts] = useState(
    contest.soft_skill_assessment?.max_attempts !== null && contest.soft_skill_assessment?.max_attempts !== undefined
      ? String(contest.soft_skill_assessment.max_attempts)
      : ""
  );
  const [audience, setAudience] = useState<BranchAudience>({
    disciplines: contest.branch_audience?.disciplines ?? [],
    branches: contest.branch_audience?.branches ?? [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    const rangeErr = validateScheduleRange(startAt, endAt);
    if (rangeErr) {
      setError(rangeErr);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await api.post(`/admin/contests/${contest.slug}`, {
        title: title.trim(),
        description: description.trim() || null,
        start_at: localDatetimeInputToUtcIso(startAt),
        end_at: localDatetimeInputToUtcIso(endAt),
        status,
        ...(contest.contest_type !== "tpo_mock" && !isSoftSkills && isSuperAdmin ? { is_rated: isRated } : {}),
        ...(isSoftSkills
          ? {
              duration_minutes: durationMinutes,
              pass_percentage: passPercentage,
              max_attempts: maxAttempts.trim() === "" ? null : Number(maxAttempts),
            }
          : {}),
        branch_audience: audienceForRequest(audience),
      });
      onToast(`"${title.trim()}" updated.`);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update contest.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={`Edit Contest — ${contest.title}`}
      icon={Pencil}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-control border border-border-subtle text-text-muted hover:text-primary"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-admin-contest-form"
            disabled={saving}
            className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white font-bold disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </>
      }
    >
      <form id="edit-admin-contest-form" onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block font-semibold text-text-secondary mb-1">Title *</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
          />
        </div>
        <div>
          <label className="block font-semibold text-text-secondary mb-1">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-semibold text-text-secondary mb-1">Start *</label>
            <input
              required
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
            />
          </div>
          <div>
            <label className="block font-semibold text-text-secondary mb-1">End *</label>
            <input
              required
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
            />
          </div>
        </div>
        <div>
          <label className="block font-semibold text-text-secondary mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as "draft" | "published" | "cancelled")}
            className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        {contest.contest_type !== "tpo_mock" && !isSoftSkills && isSuperAdmin && (
          <label className="flex items-center gap-2 cursor-pointer text-xs text-text-secondary">
            <input type="checkbox" checked={isRated} onChange={(e) => setIsRated(e.target.checked)} />
            Rated contest
          </label>
        )}
        {isSoftSkills && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-semibold text-text-secondary mb-1">Duration (min)</label>
              <input
                type="number"
                min={5}
                max={240}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-secondary mb-1">Pass %</label>
              <input
                type="number"
                min={1}
                max={100}
                value={passPercentage}
                onChange={(e) => setPassPercentage(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-secondary mb-1">Max Attempts</label>
              <input
                type="number"
                min={1}
                max={20}
                placeholder="Unlimited"
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(e.target.value)}
                className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>
        )}
        <BranchAudienceField value={audience} onChange={setAudience} />
        {error && <p className="text-2xs text-status-danger">{error}</p>}
      </form>
    </Modal>
  );
}
