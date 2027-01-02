"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Swords,
  Plus,
  Trash2,
  CheckCircle2,
  Trophy,
  CalendarClock,
  Timer,
  Users,
  Radio,
  ListChecks,
  Rocket,
  Flag,
  PenLine,
  Ban,
  SearchX,
  Code2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Pencil,
  Copy,
  BellRing,
  Database,
  Brain,
  Target,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { ContestProblemCreatorModal } from "@/components/admin/problems/ContestProblemCreatorModal";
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
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ContestParticipantsModal } from "@/components/dashboard/ContestParticipantsModal";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { localDatetimeInputToUtcIso, utcIsoToLocalDatetimeInput } from "@/lib/datetime";
import {
  DURATION_PRESETS,
  applyDurationToStart,
  defaultContestSchedule,
  formatContestWindow,
  validateScheduleRange,
} from "@/lib/contestBuilder";
import { confirmDialog } from "@/lib/dialogs";
import type { ProblemSummary } from "@/types/problem";
import type { ContestFormat } from "@/types/liveContest";
import type { ContestQuestionSource, QuestionUploadBatch } from "@/types/questionUpload";
import type { AppliedQuestionSet, QuestionSetCategoryFilter } from "@/types/softSkill";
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
  HpSkeletonCards,
  HpStagger,
  HpStatCard,
  HpTabs,
  hpBtn,
  hpInput,
  hpLabel,
  type HpTone,
} from "@/components/portal/kit";
import { HpFormError } from "@/components/portal/pipeline-kit";
import {
  ScDateTile,
  ScIconButton,
  ScInlineEmpty,
  ScMeta,
  ScNotice,
  ScReveal,
  ScSkeletonList,
  formatRelative,
  formatSpan,
} from "@/components/portal/screeningKit";
import { AudienceChip, audienceForRequest, BranchAudienceField, EVERYONE, type BranchAudience } from "@/components/branches/BranchAudienceField";
import { useToast, type ToastTrigger } from "@/lib/toast";

interface TpoContestSoftSkillAssessment {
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

interface TpoContest {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  start_at: string;
  end_at: string;
  status: "draft" | "published" | "cancelled";
  contest_format?: ContestFormat;
  contest_problems_count?: number;
  soft_skill_assessment_id?: number | null;
  soft_skill_assessment?: TpoContestSoftSkillAssessment | null;
  finalized_at: string | null;
  participants_count: number;
  branch_audience?: Partial<BranchAudience> | null;
}

type FormatFilterId = "all" | ContestFormat;

const FORMAT_META: Record<ContestFormat, { label: string; shortLabel: string; tone: HpTone; icon: LucideIcon }> = {
  coding: { label: "Coding (DSA)", shortLabel: "Coding", tone: "indigo", icon: Code2 },
  sql: { label: "SQL Queries", shortLabel: "SQL", tone: "sky", icon: Database },
  coding_sql: { label: "Coding + SQL", shortLabel: "Coding + SQL", tone: "teal", icon: Swords },
  soft_skills: { label: "Soft Skills", shortLabel: "Soft Skills", tone: "violet", icon: Brain },
};

interface TpoContestProblem {
  id: number;
  points: number;
  display_order: number;
  problem: {
    id: number;
    slug: string;
    title: string;
    difficulty: string;
    problem_type?: "coding" | "sql";
    created_by_college_id?: number | null;
  };
}

interface TpoCatalogProblem extends ProblemSummary {
  is_custom?: boolean;
  is_public?: boolean;
}

/* ── Presentation-only derivations (no data is invented here) ───────────── */

/** Where a mock contest sits on its timeline, derived purely from status + start/end/finalized_at. */
type Phase = "draft" | "cancelled" | "scheduled" | "live" | "ended" | "finalized";

function phaseOf(contest: TpoContest, now: Date): Phase {
  if (contest.status === "draft") return "draft";
  if (contest.status === "cancelled") return "cancelled";
  if (contest.finalized_at) return "finalized";
  if (now < new Date(contest.start_at)) return "scheduled";
  if (new Date(contest.end_at) < now) return "ended";
  return "live";
}

/** Live uses sky — the TPO portal's identity colour — so "happening now" reads as this portal's pulse. */
const PHASE_META: Record<Phase, { label: string; tone: HpTone; dot?: boolean; pulse?: boolean; icon?: LucideIcon }> = {
  draft: { label: "Draft", tone: "slate", icon: PenLine },
  cancelled: { label: "Cancelled", tone: "rose", icon: Ban },
  scheduled: { label: "Scheduled", tone: "indigo", dot: true },
  live: { label: "Live now", tone: "sky", dot: true, pulse: true },
  ended: { label: "Ended", tone: "amber", dot: true },
  finalized: { label: "Finalized", tone: "emerald", icon: CheckCircle2 },
};

type FilterId = "all" | "live" | "upcoming" | "draft" | "completed";

const FILTER_PHASES: Record<FilterId, Phase[] | null> = {
  all: null,
  live: ["live"],
  upcoming: ["scheduled"],
  draft: ["draft"],
  completed: ["ended", "finalized"],
};

/** Coding-difficulty tones: teal reads as "approachable" without spending emerald (reserved for outcomes). */
const DIFFICULTY_TONE: Record<string, HpTone> = { easy: "teal", medium: "amber", hard: "rose" };

const DATE_TIME: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" };
const TIME_ONLY: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };

/**
 * A college TPO's own private "mock" contests — practice rounds visible only
 * to their own students, entirely separate from Mellow's platform-run
 * contests (General/Company/Daily, managed at /admin/contests). Never rated
 * — see TpoContestController's docblock on the backend for why.
 */
export default function MockContestsPage() {
  const { status } = useAuthGuard(["admin_tpo"]);
  const [contests, setContests] = useState<TpoContest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createPreset, setCreatePreset] = useState<{
    format?: ContestFormat;
    track?: QuestionSetCategoryFilter;
    source?: ContestQuestionSource;
    batchId?: number;
  } | null>(null);
  const [editingContest, setEditingContest] = useState<TpoContest | null>(null);
  const [managingContest, setManagingContest] = useState<TpoContest | null>(null);
  const [viewingParticipantsOf, setViewingParticipantsOf] = useState<TpoContest | null>(null);
  // View-only list controls (client-side filtering of the already-loaded list).
  const [filter, setFilter] = useState<FilterId>("all");
  const [formatFilter, setFormatFilter] = useState<FormatFilterId>("all");
  const [query, setQuery] = useState("");

  const triggerToast = useToast();

  const loadContests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ contests: TpoContest[] }>("/tpo/contests");
      setContests(res.contests);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load mock contests.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready") loadContests();
  }, [status, loadContests]);

  useEffect(() => {
    if (status !== "ready" || typeof window === "undefined") return;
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
  }, [status]);

  if (status !== "ready") {
    return (
      <SessionLoader />
    );
  }

  const handleFinalize = async (contest: TpoContest) => {
    try {
      const res = await api.post<{ finalized?: boolean; already_finalized?: boolean; participants_ranked?: number }>(
        `/tpo/contests/${contest.slug}/finalize`
      );
      triggerToast(res.already_finalized ? "Already finalized." : `Finalized — ${res.participants_ranked} participant(s) ranked.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to finalize.", "error");
    }
  };

  const handlePublish = async (contest: TpoContest) => {
    try {
      await api.post(`/tpo/contests/${contest.slug}`, { status: "published" });
      triggerToast(`"${contest.title}" is now published.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to publish.", "error");
    }
  };

  const handleCancel = async (contest: TpoContest) => {
    if (!(await confirmDialog({ title: `Cancel "${contest.title}"?`, message: "Students will no longer be able to take this contest.", tone: "danger", confirmLabel: "Cancel Contest" }))) return;
    try {
      await api.post(`/tpo/contests/${contest.slug}`, { status: "cancelled" });
      triggerToast(`"${contest.title}" cancelled.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to cancel contest.", "error");
    }
  };

  const handleDelete = async (contest: TpoContest) => {
    if (!(await confirmDialog({ title: `Delete "${contest.title}"?`, message: "This permanently removes the draft contest.", tone: "danger", confirmLabel: "Delete" }))) return;
    try {
      await api.delete(`/tpo/contests/${contest.slug}`);
      triggerToast(`"${contest.title}" deleted.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to delete contest.", "error");
    }
  };

  const handleDuplicate = async (contest: TpoContest) => {
    try {
      await api.post(`/tpo/contests/${contest.slug}/duplicate`, {});
      triggerToast(`Duplicated "${contest.title}" as a new draft.`);
      loadContests();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to duplicate contest.", "error");
    }
  };

  const handleAnnounce = async (contest: TpoContest) => {
    try {
      const res = await api.post<{ message: string }>(`/tpo/contests/${contest.slug}/announce`, {});
      triggerToast(res.message);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to announce contest.", "error");
    }
  };

  const now = new Date();
  const withPhase = contests.map((contest) => ({ contest, phase: phaseOf(contest, now) }));
  const countOf = (phases: Phase[] | null) => (phases ? withPhase.filter((c) => phases.includes(c.phase)).length : withPhase.length);
  const liveCount = countOf(["live"]);
  const upcomingCount = countOf(["scheduled"]);
  const draftCount = countOf(["draft"]);
  const needsFinalizeCount = countOf(["ended"]);
  const registeredTotal = contests.reduce((sum, c) => sum + c.participants_count, 0);

  const formatOf = (c: TpoContest): ContestFormat => c.contest_format ?? "coding";
  const formatCountOf = (fmt: ContestFormat) => contests.filter((c) => formatOf(c) === fmt).length;

  const q = query.trim().toLowerCase();
  const visible = withPhase.filter(({ contest, phase }) => {
    const phases = FILTER_PHASES[filter];
    if (phases && !phases.includes(phase)) return false;
    if (formatFilter !== "all" && formatOf(contest) !== formatFilter) return false;
    if (!q) return true;
    return contest.title.toLowerCase().includes(q) || (contest.description ?? "").toLowerCase().includes(q);
  });

  const hasAny = contests.length > 0;

  return (
    <DashboardShell
      role="admin_tpo"
      currentTpoView="tpo"
      title="Mock Contests"
      subtitle="Private Coding (DSA), SQL & Soft Skills practice tests for your own students only — never rated, never visible to any other college."
      actionButton={{ label: "New Mock Contest", icon: Plus, onClick: () => setShowCreate(true) }}
    >
      <HpStagger className="space-y-6">
        {(loading || hasAny) && (
          <HpItem>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <HpStatCard
                label="Mock contests"
                value={contests.length}
                icon={Swords}
                tone="indigo"
                loading={loading}
                hint={draftCount > 0 ? `${draftCount} in draft` : "All published"}
              />
              <HpStatCard label="Live now" value={liveCount} icon={Radio} tone="sky" loading={loading} hint={`${upcomingCount} upcoming`} />
              <HpStatCard label="Registered" value={registeredTotal} icon={Users} tone="violet" loading={loading} hint="Across all rounds" />
              <HpStatCard
                label="To finalize"
                value={needsFinalizeCount}
                icon={Flag}
                tone={needsFinalizeCount > 0 ? "amber" : "slate"}
                loading={loading}
                hint={needsFinalizeCount > 0 ? "Ended, not yet ranked" : "All caught up"}
              />
            </div>
          </HpItem>
        )}

        {hasAny && (
          <HpItem>
            <div className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <HpTabs<FilterId>
                  value={filter}
                  onChange={setFilter}
                  tabs={[
                    { id: "all", label: "All", count: contests.length },
                    { id: "live", label: "Live", count: liveCount },
                    { id: "upcoming", label: "Upcoming", count: upcomingCount },
                    { id: "draft", label: "Drafts", count: draftCount },
                    { id: "completed", label: "Completed", count: countOf(FILTER_PHASES.completed) },
                  ]}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Link href="/admin/mock-contests/upload-questions" className={hpBtn("secondary", "sm")}>
                    <Upload className="h-3.5 w-3.5" />
                    Upload Questions
                  </Link>
                  <Link href="/admin/mock-contests/results" className={hpBtn("secondary", "sm")}>
                    <Trophy className="h-3.5 w-3.5" />
                    All Contest Reports
                  </Link>
                  <HpSearch
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search mock contests"
                    aria-label="Search mock contests"
                    wrapperClassName="w-full sm:w-64"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "All Formats", count: contests.length },
                    { id: "coding", label: "Coding (DSA)", count: formatCountOf("coding") },
                    { id: "sql", label: "SQL", count: formatCountOf("sql") },
                    { id: "coding_sql", label: "Coding + SQL", count: formatCountOf("coding_sql") },
                    { id: "soft_skills", label: "Soft Skills", count: formatCountOf("soft_skills") },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormatFilter(item.id)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-2xs font-bold transition-colors",
                      formatFilter === item.id
                        ? "border-indigo-500 bg-indigo-500 text-white"
                        : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
                    )}
                  >
                    {item.label} ({item.count})
                  </button>
                ))}
              </div>
            </div>
          </HpItem>
        )}

        <HpItem>
          {loading ? (
            <HpSkeletonCards count={4} className="md:grid-cols-1 xl:grid-cols-2" />
          ) : !hasAny ? (
            <HpEmptyState
              icon={Swords}
              tone="sky"
              title="No mock contests yet"
              description="Create a private Coding (DSA), SQL, or Soft Skills practice test, add questions, then publish — only your own students will ever see it."
              action={
                <HpButton leftIcon={<Plus className="h-4 w-4" />} onClick={() => setShowCreate(true)}>
                  New Mock Contest
                </HpButton>
              }
            />
          ) : visible.length === 0 ? (
            <HpEmptyState
              icon={SearchX}
              tone="slate"
              title="Nothing matches"
              description="No mock contests fit this filter or search. Try another view, or clear the search."
              action={
                <HpButton
                  variant="secondary"
                  onClick={() => {
                    setFilter("all");
                    setFormatFilter("all");
                    setQuery("");
                  }}
                >
                  Clear filters
                </HpButton>
              }
            />
          ) : (
            <div className="relative grid grid-cols-1 gap-4 xl:grid-cols-2">
              <AnimatePresence mode="popLayout" initial={false}>
                {visible.map(({ contest, phase }, index) => (
                  <ScReveal key={contest.id} index={index} className="h-full">
                    <MockContestCard
                      contest={contest}
                      phase={phase}
                      now={now}
                      onParticipants={() => setViewingParticipantsOf(contest)}
                      onManage={() => setManagingContest(contest)}
                      onEdit={() => setEditingContest(contest)}
                      onPublish={() => handlePublish(contest)}
                      onFinalize={() => handleFinalize(contest)}
                      onCancel={() => void handleCancel(contest)}
                      onDelete={() => void handleDelete(contest)}
                      onDuplicate={() => void handleDuplicate(contest)}
                      onAnnounce={() => void handleAnnounce(contest)}
                    />
                  </ScReveal>
                ))}
              </AnimatePresence>
            </div>
          )}
        </HpItem>
      </HpStagger>

      {showCreate && (
        <CreateMockContestModal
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
              triggerToast(`Draft created with ${meta.addedCount} question(s).`, "success");
            } else {
              triggerToast("Mock contest draft created — select questions below.", "success");
              setManagingContest(created);
            }
          }}
        />
      )}

      {editingContest && (
        <EditMockContestModal
          contest={editingContest}
          onClose={() => setEditingContest(null)}
          onSaved={() => {
            setEditingContest(null);
            loadContests();
          }}
        />
      )}

      {managingContest &&
        (managingContest.contest_format === "soft_skills" && managingContest.soft_skill_assessment ? (
          <ManageSoftSkillQuestionsModal
            variant="premium"
            basePath="/tpo/soft-skills"
            bankBasePath="/tpo/contests/soft-skill-question-bank"
            setsPath="/tpo/contests/soft-skill-question-sets"
            assessmentUrl={`/tpo/contests/${managingContest.slug}/soft-skills`}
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
          <ManageMockProblemsModal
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
          basePath="/tpo/contests"
          contestSlug={viewingParticipantsOf.slug}
          contestTitle={viewingParticipantsOf.title}
          onClose={() => setViewingParticipantsOf(null)}
        />
      )}
    </DashboardShell>
  );
}

/* ── Mock contest card ──────────────────────────────────────────────────── */

function MockContestCard({
  contest,
  phase,
  now,
  onParticipants,
  onManage,
  onEdit,
  onPublish,
  onFinalize,
  onCancel,
  onDelete,
  onDuplicate,
  onAnnounce,
}: {
  contest: TpoContest;
  phase: Phase;
  now: Date;
  onParticipants: () => void;
  onManage: () => void;
  onEdit: () => void;
  onPublish: () => void;
  onFinalize: () => void;
  onCancel: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onAnnounce: () => void;
}) {
  const format = contest.contest_format ?? "coding";
  const formatMeta = FORMAT_META[format] ?? FORMAT_META.coding;
  const isSoftSkills = format === "soft_skills";
  const ss = contest.soft_skill_assessment;
  const meta = PHASE_META[phase];
  const start = new Date(contest.start_at);
  const end = new Date(contest.end_at);
  const hasEnded = end < now;
  const sameDay = start.toDateString() === end.toDateString();
  const windowMs = end.getTime() - start.getTime();
  const elapsedPct = phase === "live" && windowMs > 0 ? ((now.getTime() - start.getTime()) / windowMs) * 100 : 0;

  const relative =
    phase === "scheduled"
      ? `Starts ${formatRelative(start, now)}`
      : phase === "live"
      ? `Ends ${formatRelative(end, now)}`
      : phase === "ended" || phase === "finalized"
      ? `Ended ${formatRelative(end, now)}`
      : phase === "draft"
      ? start > now
        ? `Starts ${formatRelative(start, now)} once published`
        : `Scheduled start was ${formatRelative(start, now)}`
      : "Cancelled";

  const canFinalize = contest.status === "published" && hasEnded && !contest.finalized_at;
  const noParticipants = contest.participants_count === 0 && (ss?.sessions_count ?? 0) === 0;
  const needsQuestions = isSoftSkills && (ss?.assessment_questions_count ?? 0) === 0;

  return (
    <HpCard className="hp-card-hover group flex h-full flex-col p-5 sm:p-6">
      <div className="flex-1">
        <div className="flex items-start gap-3.5">
          <HpIconTile
            icon={formatMeta.icon}
            tone={meta.tone === "slate" ? formatMeta.tone : meta.tone}
            size="lg"
            className="transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
              <h3 className="min-w-0 line-clamp-2 text-15 font-bold leading-snug tracking-tight text-primary">{contest.title}</h3>
              <AudienceChip audience={contest.branch_audience} className="shrink-0" />
              <HpPill tone={meta.tone} dot={meta.dot} pulse={meta.pulse} icon={meta.icon} className="shrink-0">
                {meta.label}
              </HpPill>
            </div>
            <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <HpPill tone={formatMeta.tone} icon={formatMeta.icon} size="sm">
                {formatMeta.label}
              </HpPill>
              <ScMeta icon={GraduationCap}>Your students only</ScMeta>
              <HpPill tone="slate" icon={ShieldCheck} size="sm">
                Unrated
              </HpPill>
              {contest.finalized_at && phase !== "finalized" && (
                <HpPill tone="emerald" icon={CheckCircle2} size="sm">
                  Finalized
                </HpPill>
              )}
            </div>
          </div>
        </div>

        {contest.description && <p className="mt-3.5 line-clamp-2 text-13 leading-relaxed text-text-secondary">{contest.description}</p>}

        {/* Schedule */}
        <div className="mt-4 rounded-2xl border border-border-subtle bg-elevated/40 p-3.5 transition-colors duration-300 group-hover:bg-elevated/60">
          <div className="flex items-center gap-3.5">
            <ScDateTile date={start} tone={meta.tone === "slate" ? "sky" : meta.tone} />
            <div className="min-w-0 flex-1">
              <p className="tabular text-13 font-semibold leading-snug text-primary">
                {start.toLocaleString("en-IN", DATE_TIME)}
                <span className="mx-1.5 text-text-muted" aria-hidden>
                  →
                </span>
                <span className="sr-only"> to </span>
                {end.toLocaleString("en-IN", sameDay ? TIME_ONLY : DATE_TIME)}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <ScMeta icon={Timer}>{formatSpan(windowMs)} window</ScMeta>
                <ScMeta icon={phase === "live" ? Radio : CalendarClock} className={cn(phase === "live" && "text-sky-700 dark:text-sky-300")}>
                  {relative}
                </ScMeta>
              </div>
            </div>
          </div>
          {phase === "live" && (
            <div className="mt-3.5">
              <HpProgress value={elapsedPct} tone="sky" />
              <div className="tabular mt-1.5 flex justify-between text-3xs font-semibold text-text-muted">
                <span>{Math.round(elapsedPct)}% elapsed</span>
                <span>{formatSpan(end.getTime() - now.getTime())} left</span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ScMeta icon={Users}>
            <span className="tabular font-bold text-primary">{contest.participants_count}</span> registered
          </ScMeta>
          {isSoftSkills && ss ? (
            <>
              <ScMeta icon={ListChecks}>
                <span className="tabular font-bold text-primary">{ss.assessment_questions_count}</span> MCQs
              </ScMeta>
              <ScMeta icon={Timer}>
                <span className="tabular font-bold text-primary">{ss.duration_minutes}</span> min test
              </ScMeta>
              <ScMeta icon={Target}>
                Pass <span className="tabular font-bold text-primary">{ss.pass_percentage}%</span>
              </ScMeta>
            </>
          ) : (
            typeof contest.contest_problems_count === "number" && (
              <ScMeta icon={ListChecks}>
                <span className="tabular font-bold text-primary">{contest.contest_problems_count}</span> problem{contest.contest_problems_count === 1 ? "" : "s"}
              </ScMeta>
            )
          )}
          {phase === "finalized" && contest.finalized_at && (
            <ScMeta icon={Trophy}>Ranked {formatRelative(new Date(contest.finalized_at), now)}</ScMeta>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
        <Link href={`/admin/mock-contests/results?slug=${encodeURIComponent(contest.slug)}`} className={hpBtn("secondary", "sm")}>
          <Trophy className="h-3.5 w-3.5" />
          Full Report
        </Link>
        {/* Who registered, how they ranked, and — drilling in — their
            actual per-problem code or soft-skill score. */}
        <HpButton
          variant="ghost"
          size="sm"
          leftIcon={<Users className="h-3.5 w-3.5" />}
          onClick={onParticipants}
          disabled={noParticipants}
          title={noParticipants ? "No one has registered yet" : undefined}
        >
          Participants
        </HpButton>
        <HpButton variant="ghost" size="sm" leftIcon={<ListChecks className="h-3.5 w-3.5" />} onClick={onManage}>
          {isSoftSkills ? "Questions" : "Problems"}
        </HpButton>
        <HpButton variant="ghost" size="sm" leftIcon={<Pencil className="h-3.5 w-3.5" />} onClick={onEdit}>
          Edit
        </HpButton>
        <HpButton variant="ghost" size="sm" leftIcon={<Copy className="h-3.5 w-3.5" />} onClick={onDuplicate} title="Duplicate as draft">
          Copy
        </HpButton>
        {contest.status === "published" && !hasEnded && (
          <HpButton variant="ghost" size="sm" leftIcon={<BellRing className="h-3.5 w-3.5" />} onClick={onAnnounce}>
            Notify
          </HpButton>
        )}
        <div className="ml-auto flex items-center gap-2">
          {contest.status === "draft" && (
            <>
              <HpButton variant="danger" size="sm" leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={onDelete}>
                Delete
              </HpButton>
              <HpButton
                size="sm"
                leftIcon={<Rocket className="h-3.5 w-3.5" />}
                onClick={onPublish}
                disabled={needsQuestions}
                title={needsQuestions ? "Attach at least one Soft Skills question first" : undefined}
              >
                Publish
              </HpButton>
            </>
          )}
          {contest.status === "published" && !hasEnded && (
            <HpButton variant="danger" size="sm" leftIcon={<Ban className="h-3.5 w-3.5" />} onClick={onCancel}>
              Cancel
            </HpButton>
          )}
          {canFinalize && (
            <HpButton variant="success" size="sm" leftIcon={<Flag className="h-3.5 w-3.5" />} onClick={onFinalize}>
              Finalize
            </HpButton>
          )}
        </div>
      </div>
    </HpCard>
  );
}

function EditMockContestModal({
  contest,
  onClose,
  onSaved,
}: {
  contest: TpoContest;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isSoftSkills = contest.contest_format === "soft_skills";
  const [title, setTitle] = useState(contest.title);
  const [description, setDescription] = useState(contest.description ?? "");
  const [startAt, setStartAt] = useState(utcIsoToLocalDatetimeInput(contest.start_at));
  const [endAt, setEndAt] = useState(utcIsoToLocalDatetimeInput(contest.end_at));
  const [durationMinutes, setDurationMinutes] = useState(contest.soft_skill_assessment?.duration_minutes ?? 45);
  const [passPercentage, setPassPercentage] = useState(contest.soft_skill_assessment?.pass_percentage ?? 60);
  const [maxAttempts, setMaxAttempts] = useState(
    contest.soft_skill_assessment?.max_attempts !== null && contest.soft_skill_assessment?.max_attempts !== undefined
      ? String(contest.soft_skill_assessment.max_attempts)
      : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post(`/tpo/contests/${contest.slug}`, {
        title: title.trim(),
        description: description.trim() || null,
        start_at: localDatetimeInputToUtcIso(startAt),
        end_at: localDatetimeInputToUtcIso(endAt),
        ...(isSoftSkills
          ? {
              duration_minutes: durationMinutes,
              pass_percentage: passPercentage,
              max_attempts: maxAttempts.trim() === "" ? null : Number(maxAttempts),
            }
          : {}),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update mock contest.");
      setSaving(false);
    }
  };

  return (
    <Modal
      variant="premium"
      onClose={onClose}
      title="Edit Mock Contest"
      subtitle={contest.title}
      icon={Pencil}
      size="lg"
      footer={
        <>
          <HpButton type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </HpButton>
          <HpButton type="submit" form="edit-mock-contest-form" isLoading={saving}>
            Save Changes
          </HpButton>
        </>
      }
    >
      <form id="edit-mock-contest-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="emc-title" className={hpLabel}>Title *</label>
          <input id="emc-title" required value={title} onChange={(e) => setTitle(e.target.value)} className={hpInput} />
        </div>
        <div>
          <label htmlFor="emc-desc" className={hpLabel}>Description</label>
          <textarea id="emc-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={hpInput} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="emc-start" className={hpLabel}>Start *</label>
            <input id="emc-start" type="datetime-local" required value={startAt} onChange={(e) => setStartAt(e.target.value)} className={hpInput} />
          </div>
          <div>
            <label htmlFor="emc-end" className={hpLabel}>End *</label>
            <input id="emc-end" type="datetime-local" required value={endAt} onChange={(e) => setEndAt(e.target.value)} className={hpInput} />
          </div>
        </div>
        {isSoftSkills && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="emc-dur" className={hpLabel}>Duration (min)</label>
              <input id="emc-dur" type="number" min={5} max={240} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className={cn(hpInput, "tabular")} />
            </div>
            <div>
              <label htmlFor="emc-pass" className={hpLabel}>Pass %</label>
              <input id="emc-pass" type="number" min={1} max={100} value={passPercentage} onChange={(e) => setPassPercentage(Number(e.target.value))} className={cn(hpInput, "tabular")} />
            </div>
            <div>
              <label htmlFor="emc-max" className={hpLabel}>Max Attempts</label>
              <input id="emc-max" type="number" min={1} max={20} placeholder="Unlimited" value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} className={cn(hpInput, "tabular")} />
            </div>
          </div>
        )}
        {error && <HpFormError>{error}</HpFormError>}
      </form>
    </Modal>
  );
}

/* ── Create modal ───────────────────────────────────────────────────────── */

function CreateMockContestModal({
  initialPreset = null,
  onClose,
  onCreated,
}: {
  initialPreset?: {
    format?: ContestFormat;
    track?: QuestionSetCategoryFilter;
    source?: ContestQuestionSource;
    batchId?: number;
  } | null;
  onClose: () => void;
  onCreated: (contest: TpoContest | undefined, meta: { addedCount: number; published: boolean }) => void;
}) {
  const initialSchedule = useMemo(() => defaultContestSchedule(90), []);
  const hasPreset = Boolean(initialPreset?.source || initialPreset?.batchId || initialPreset?.format);
  const initialFormat: ContestFormat = initialPreset?.format ?? "coding";
  const [modalStep, setModalStep] = useState<"source_choice" | "configure">(
    hasPreset ? "configure" : "source_choice"
  );
  const [contestFormat, setContestFormat] = useState<ContestFormat>(initialFormat);
  const [questionSource, setQuestionSource] = useState<ContestQuestionSource>(
    initialFormat === "coding" ? "aptrun_bank" : (initialPreset?.source ?? "aptrun_bank")
  );
  const [selectedUploadBatch, setSelectedUploadBatch] = useState<QuestionUploadBatch | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startAt, setStartAt] = useState(initialSchedule.startAt);
  const [endAt, setEndAt] = useState(initialSchedule.endAt);
  const [activeDuration, setActiveDuration] = useState<number | null>(90);
  const [audience, setAudience] = useState<BranchAudience>(EVERYONE);
  const [pointsPerQuestion, setPointsPerQuestion] = useState("100");
  const [catalog, setCatalog] = useState<TpoCatalogProblem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [selectedProblemIds, setSelectedProblemIds] = useState<number[]>([]);
  const [softSkillTrack, setSoftSkillTrack] = useState<QuestionSetCategoryFilter>(initialPreset?.track ?? "all");
  const [softSkillState, setSoftSkillState] = useState<SoftSkillBuilderState>(() =>
    createInitialSoftSkillBuilderState(45, "")
  );
  const [savingMode, setSavingMode] = useState<"draft" | "publish" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSoftSkills = contestFormat === "soft_skills";

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await api.get<{ problems: TpoCatalogProblem[] }>("/tpo/problems");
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

  const formatCatalog = useMemo(() => {
    if (contestFormat === "coding") return catalog.filter((p) => (p.problem_type ?? "coding") === "coding");
    if (contestFormat === "sql") return catalog.filter((p) => p.problem_type === "sql");
    return catalog;
  }, [catalog, contestFormat]);

  const handleFormatChange = (nextFormat: ContestFormat) => {
    setContestFormat(nextFormat);
    setError(null);
    if (nextFormat === "coding") {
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
    } else if (nextFormat === "soft_skills") {
      if (selectedUploadBatch && selectedUploadBatch.contest_format !== "soft_skills") {
        setSelectedUploadBatch(null);
      }
    } else if (selectedUploadBatch && selectedUploadBatch.contest_format !== "sql") {
      setSelectedUploadBatch(null);
    }
  };

  const handleTrackPreset = (track: QuestionSetCategoryFilter) => {
    setContestFormat("soft_skills");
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

  const useCustomUpload = contestFormat !== "coding" && questionSource === "custom_upload";
  const softSkillSelectedCount = useCustomUpload
    ? (selectedUploadBatch?.saved_count ?? 0)
    : countSoftSkillSelections(softSkillState);
  const selectedCount = isSoftSkills
    ? softSkillSelectedCount
    : (useCustomUpload ? (selectedUploadBatch?.saved_count ?? 0) : 0) + selectedProblemIds.length;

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
      if (isSoftSkills) {
        const ssPayload: Record<string, unknown> = {
          title: title.trim(),
          description: description.trim() || undefined,
          start_at: localDatetimeInputToUtcIso(startAt),
          end_at: localDatetimeInputToUtcIso(endAt),
          contest_format: "soft_skills",
          question_source: useCustomUpload ? "custom_upload" : "aptrun_bank",
          branch_audience: audienceForRequest(audience),
          duration_minutes: softSkillState.durationMinutes,
          pass_percentage: softSkillState.passPercentage,
          max_attempts: softSkillState.maxAttempts.trim() === "" ? null : Number(softSkillState.maxAttempts),
          publish: publishNow,
        };

        if (useCustomUpload && selectedUploadBatch) {
          ssPayload.upload_batch_id = selectedUploadBatch.id;
        } else if (softSkillState.mode === "set" && softSkillState.selectedSet) {
          ssPayload.question_set_id = softSkillState.selectedSet.id;
        } else if (softSkillState.mode === "auto_fill" && softSkillSelectedCount > 0) {
          ssPayload.auto_fill_composition = softSkillState.composition;
          if (softSkillState.autoFillDifficulty && softSkillState.autoFillDifficulty !== "all") {
            ssPayload.auto_fill_difficulty = softSkillState.autoFillDifficulty;
          }
        } else if (softSkillState.mode === "manual" && softSkillState.selectedQuestionIds.length > 0) {
          ssPayload.soft_skill_question_ids = softSkillState.selectedQuestionIds;
        }

        const res = await api.post<{ contest?: TpoContest }>("/tpo/contests", ssPayload);
        const created = res?.contest;
        const addedCount = created?.soft_skill_assessment?.assessment_questions_count ?? softSkillSelectedCount;
        onCreated(created, { addedCount, published: Boolean(created && publishNow) });
        return;
      }

      const pts = Math.max(1, Number(pointsPerQuestion) || 100);
      const res = await api.post<{ contest?: TpoContest }>("/tpo/contests", {
        title: title.trim(),
        description: description.trim() || undefined,
        start_at: localDatetimeInputToUtcIso(startAt),
        end_at: localDatetimeInputToUtcIso(endAt),
        contest_format: contestFormat,
        question_source: useCustomUpload ? (selectedProblemIds.length > 0 ? "mixed" : "custom_upload") : "aptrun_bank",
        upload_batch_id: useCustomUpload && selectedUploadBatch ? selectedUploadBatch.id : undefined,
        points_per_problem: pts,
        branch_audience: audienceForRequest(audience),
      });

      const created = res?.contest;
      let addedCount = useCustomUpload && selectedUploadBatch ? selectedUploadBatch.saved_count : 0;
      if (created && selectedProblemIds.length > 0) {
        await Promise.all(
          selectedProblemIds.map((problemId, index) =>
            api.post(`/tpo/contests/${created.slug}/problems`, {
              problem_id: problemId,
              points: pts,
              display_order: addedCount + index,
            })
          )
        );
        addedCount += selectedProblemIds.length;
      }

      if (created && publishNow) {
        await api.post(`/tpo/contests/${created.slug}`, { status: "published" });
      }

      onCreated(created, { addedCount, published: Boolean(created && publishNow) });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create mock contest.");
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
        setSelectedProblemIds([]);
      }
    } else {
      setSelectedUploadBatch(null);
    }
    setModalStep("configure");
  };

  const windowMs = startAt && endAt ? new Date(endAt).getTime() - new Date(startAt).getTime() : NaN;
  const saving = savingMode !== null;

  return (
    <Modal
      variant="premium"
      onClose={onClose}
      closeOnBackdrop={false}
      title="New Mock Contest"
      subtitle={
        modalStep === "source_choice"
          ? "Step 1 of 2 — Choose whether to use AptRun's Question Bank or upload your own questions"
          : "Step 2 of 2 — Create a Coding (DSA), SQL, or Soft Skills practice round for your students"
      }
      icon={FORMAT_META[contestFormat].icon}
      size="3xl"
      footer={
        modalStep === "source_choice" ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-2xs text-text-muted">
              Select a question source above to continue
            </span>
            <HpButton type="button" variant="secondary" onClick={onClose}>
              Cancel
            </HpButton>
          </div>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-2xs text-text-muted">
              {selectedCount > 0 ? `${selectedCount} question(s) selected` : "Select questions above or add later"}
            </span>
            <div className="flex items-center gap-2">
              <HpButton type="button" variant="secondary" onClick={onClose} disabled={saving}>
                Cancel
              </HpButton>
              <HpButton
                type="button"
                variant={selectedCount > 0 ? "secondary" : "primary"}
                isLoading={savingMode === "draft"}
                disabled={saving}
                onClick={() => void submitContest(false)}
              >
                {selectedCount > 0 ? "Save Draft" : "Create Draft"}
              </HpButton>
              {selectedCount > 0 && (
                <HpButton
                  type="button"
                  variant="primary"
                  isLoading={savingMode === "publish"}
                  disabled={saving}
                  leftIcon={<Rocket className="h-3.5 w-3.5" />}
                  onClick={() => void submitContest(true)}
                >
                  Create &amp; Publish
                </HpButton>
              )}
            </div>
          </div>
        )
      }
    >
      {modalStep === "source_choice" ? (
        <ContestSourceEntryGate
          uploadPageHref="/admin/mock-contests/upload-questions"
          onChooseSource={handleChooseEntrySource}
        />
      ) : (
      <motion.form
        key="mock-contest-step-2"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        id="create-mock-contest-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submitContest(false);
        }}
        className="space-y-4"
      >
        <ContestSourceStepBanner
          source={questionSource}
          onChangeStep={() => {
            setError(null);
            setModalStep("source_choice");
          }}
        />

        {/* Test Format Selector: Coding (DSA), SQL, Coding + SQL, Soft Skills */}
        <div>
          <span className={hpLabel}>Contest Format *</span>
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
                    "group flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-all duration-200",
                    lockedByUpload
                      ? "cursor-not-allowed border-border-subtle bg-elevated/30 opacity-50"
                      : active
                        ? "border-indigo-500 bg-indigo-500/10 shadow-[0_8px_20px_-10px_rgba(79,70,229,0.4)] ring-1 ring-indigo-500/35 active:scale-[0.97]"
                        : "border-border-subtle bg-elevated/40 hover:-translate-y-0.5 hover:border-indigo-500/35 hover:bg-surface hover:shadow-subtle active:scale-[0.97]"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-all duration-200",
                      active
                        ? "border-transparent bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm"
                        : "border-border-subtle bg-surface text-text-secondary group-hover:text-indigo-500"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-primary">{opt.title}</span>
                    <span className="block text-3xs text-text-muted">
                      {lockedByUpload ? "AptRun Bank only" : opt.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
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
          <label htmlFor="mc-title" className={hpLabel}>
            Title *
          </label>
          <input
            id="mc-title"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isSoftSkills ? "e.g. Placement Aptitude & Soft Skills Mock 1" : "e.g. Pre-Placement Mock Round 1"}
            className={hpInput}
          />
        </div>

        <div>
          <label htmlFor="mc-desc" className={hpLabel}>
            Description
          </label>
          <textarea
            id="mc-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional instructions..."
            className={cn(hpInput, "resize-y")}
          />
        </div>

        <div className="space-y-2 rounded-2xl border border-border-subtle bg-elevated/40 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-2xs font-bold text-primary">Schedule Window</span>
            <div className="flex items-center gap-1">
              {DURATION_PRESETS.map((d) => (
                <button
                  key={d.minutes}
                  type="button"
                  onClick={() => handleDurationPreset(d.minutes)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-3xs font-bold transition-colors",
                    activeDuration === d.minutes
                      ? "border-indigo-500 bg-indigo-500 text-white"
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
              <label htmlFor="mc-start" className={hpLabel}>
                Start *
              </label>
              <input id="mc-start" required type="datetime-local" value={startAt} onChange={(e) => handleStartChange(e.target.value)} className={hpInput} />
            </div>
            <div>
              <label htmlFor="mc-end" className={hpLabel}>
                End *
              </label>
              <input
                id="mc-end"
                required
                type="datetime-local"
                value={endAt}
                onChange={(e) => {
                  setEndAt(e.target.value);
                  setActiveDuration(null);
                }}
                className={hpInput}
              />
            </div>
          </div>

          {Number.isFinite(windowMs) && windowMs > 0 && (
            <div className="flex items-center gap-2 text-2xs text-text-muted">
              <HpPill tone="sky" icon={Timer} size="sm">
                {formatContestWindow(windowMs)} window
              </HpPill>
            </div>
          )}
        </div>

        <BranchAudienceField value={audience} onChange={setAudience} />

        <ContestQuestionSourceToggle
          apiBasePath="/tpo/contests"
          uploadPageHref="/admin/mock-contests/upload-questions"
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
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-elevated/40 p-3.5 sm:grid-cols-3">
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
                  className={cn(hpInput, "tabular")}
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
                  className={cn(hpInput, "tabular")}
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
                  className={cn(hpInput, "tabular")}
                />
              </div>
            </div>
          ) : (
            <ContestSoftSkillBuilder
              setsPath="/tpo/contests/soft-skill-question-sets"
              bankPath="/tpo/contests/soft-skill-question-bank"
              presetTrack={softSkillTrack}
              value={softSkillState}
              onChange={setSoftSkillState}
              variant="premium"
            />
          )
        ) : (!useCustomUpload || contestFormat === "coding_sql") ? (
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-13 font-bold text-primary">
                  Select {contestFormat === "sql" ? "SQL" : contestFormat === "coding" ? "Coding (DSA)" : contestFormat === "coding_sql" && useCustomUpload ? "Coding (DSA) from AptRun Bank" : "Coding or SQL"} Questions
                </p>
                <p className="text-2xs text-text-muted">
                  Check the questions you want in this mock contest (filtered by selected format).
                </p>
              </div>
              <label className="flex items-center gap-1.5 text-2xs text-text-secondary">
                <span>Points each</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={pointsPerQuestion}
                  onChange={(e) => setPointsPerQuestion(e.target.value)}
                  className={cn(hpInput, "tabular h-8 w-20 py-0 text-xs")}
                />
              </label>
            </div>

            <SimpleQuestionBankPicker
              problems={contestFormat === "coding_sql" && useCustomUpload ? formatCatalog.filter((p) => (p.problem_type ?? "coding") === "coding") : formatCatalog}
              selectedIds={selectedProblemIds}
              onToggle={toggleProblem}
              onClearSelection={() => setSelectedProblemIds([])}
              loading={catalogLoading}
              error={catalogError}
              onRetry={loadCatalog}
              showCustomFilter
            />
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-elevated/40 p-3.5">
            <span className="text-2xs text-text-secondary">Points assigned per uploaded SQL question</span>
            <input
              type="number"
              min={1}
              max={1000}
              value={pointsPerQuestion}
              onChange={(e) => setPointsPerQuestion(e.target.value)}
              className={cn(hpInput, "tabular h-8 w-24 py-0 text-xs")}
            />
          </div>
        )}

        {error && <ScNotice tone="rose">{error}</ScNotice>}
      </motion.form>
      )}
    </Modal>
  );
}

/* ── Manage problems modal ──────────────────────────────────────────────── */

function ManageMockProblemsModal({
  contest,
  onClose,
  onPublished,
  onToast,
}: {
  contest: TpoContest;
  onClose: () => void;
  onPublished: () => void;
  onToast: ToastTrigger;
}) {
  const [problems, setProblems] = useState<TpoContestProblem[]>([]);
  const [catalog, setCatalog] = useState<TpoCatalogProblem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [pointsInput, setPointsInput] = useState("100");
  const [addingSelected, setAddingSelected] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [creatorType, setCreatorType] = useState<"sql" | "coding" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [problemsRes, catalogRes] = await Promise.allSettled([
      api.get<{ problems: TpoContestProblem[] }>(`/tpo/contests/${contest.slug}/problems`),
      api.get<{ problems: TpoCatalogProblem[] }>("/tpo/problems"),
    ]);

    if (problemsRes.status === "fulfilled") {
      setProblems(problemsRes.value?.problems ?? []);
    }
    if (catalogRes.status === "fulfilled") {
      setCatalog(catalogRes.value?.problems ?? []);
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
          api.post<{ contest_problem: TpoContestProblem }>(`/tpo/contests/${contest.slug}/problems`, {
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
      await api.delete(`/tpo/contests/${contest.slug}/problems/${contestProblemId}`);
    } catch (err) {
      setProblems(previous);
      onToast(err instanceof ApiError ? err.message : "Failed to remove problem.", "error");
    }
  };

  const handlePublishFromModal = async () => {
    setPublishing(true);
    try {
      await api.post(`/tpo/contests/${contest.slug}`, { status: "published" });
      onToast(`"${contest.title}" is now published!`);
      onPublished();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : "Failed to publish mock contest.", "error");
    } finally {
      setPublishing(false);
    }
  };

  const notAddedCatalog = useMemo(
    () => catalog.filter((p) => !problems.some((cp) => cp.problem?.id === p.id)),
    [catalog, problems]
  );

  const totalPoints = problems.reduce((sum, cp) => sum + cp.points, 0);

  return (
    <Modal
      variant="premium"
      onClose={onClose}
      title="Contest Questions"
      subtitle={contest.title}
      icon={ListChecks}
      size="2xl"
      bodyClassName="px-6 py-5 text-xs space-y-5"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-2xs text-text-muted tabular">
            <strong className="text-primary">{problems.length}</strong> question{problems.length === 1 ? "" : "s"} · {totalPoints} pts
          </span>
          <div className="flex items-center gap-2">
            <HpButton type="button" variant="secondary" onClick={onClose} disabled={publishing}>
              Done
            </HpButton>
            {contest.status === "draft" && (
              <HpButton
                type="button"
                variant="primary"
                onClick={handlePublishFromModal}
                isLoading={publishing}
                disabled={problems.length === 0 || loading}
                leftIcon={<Rocket className="h-3.5 w-3.5" />}
              >
                {publishing ? "Publishing..." : "Publish"}
              </HpButton>
            )}
          </div>
        </div>
      }
    >
      {loading ? (
        <ScSkeletonList rows={4} />
      ) : (
        <>
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-13 font-bold text-primary">Selected in this contest ({problems.length})</h4>
              <div className="flex items-center gap-1.5">
                <HpButton variant="soft" size="sm" leftIcon={<Database className="h-3.5 w-3.5" />} onClick={() => setCreatorType("sql")}>
                  New SQL Question
                </HpButton>
                <HpButton variant="soft" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setCreatorType("coding")}>
                  New Coding Question
                </HpButton>
              </div>
            </div>

            {problems.length === 0 ? (
              <ScInlineEmpty
                icon={Database}
                tone="sky"
                title="No questions added yet"
                description="Check questions from the bank below and click Add Selected."
              />
            ) : (
              <div className="space-y-1.5">
                <AnimatePresence mode="popLayout" initial={false}>
                  {problems.map((cp, i) => (
                    <ScReveal key={cp.id} index={i}>
                      <div className="flex items-center gap-3 rounded-xl border border-border-subtle bg-[rgb(var(--bg-surface-rgb))] px-3 py-2">
                        <span className="tabular hidden h-6 w-6 shrink-0 items-center justify-center rounded-md bg-elevated text-2xs font-bold text-text-muted sm:flex">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-13 font-semibold text-primary">{cp.problem?.title ?? `Problem #${cp.id}`}</p>
                        </div>
                        <HpPill tone={DIFFICULTY_TONE[cp.problem?.difficulty ?? ""] ?? "slate"} size="sm" className="capitalize">
                          {cp.problem?.difficulty ?? "unknown"}
                        </HpPill>
                        {cp.problem?.problem_type === "sql" && (
                          <HpPill tone="sky" size="sm" icon={Database}>
                            SQL
                          </HpPill>
                        )}
                        <span className="tabular shrink-0 text-xs font-bold text-indigo-600 dark:text-indigo-300">{cp.points} pts</span>
                        <ScIconButton icon={Trash2} label={`Remove ${cp.problem?.title ?? "problem"}`} tone="danger" onClick={() => handleRemove(cp.id)} />
                      </div>
                    </ScReveal>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </section>

          <section className="space-y-2.5 border-t border-border-subtle pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-13 font-bold text-primary">Add from Question Bank</h4>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-2xs text-text-secondary">
                  <span>Points</span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={pointsInput}
                    onChange={(e) => setPointsInput(e.target.value)}
                    className={cn(hpInput, "tabular h-8 w-20 py-0 text-xs")}
                  />
                </label>
                <HpButton
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={selectedIds.length === 0 || addingSelected}
                  isLoading={addingSelected}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={handleAddSelected}
                >
                  Add Selected ({selectedIds.length})
                </HpButton>
              </div>
            </div>

            <SimpleQuestionBankPicker
              problems={notAddedCatalog}
              selectedIds={selectedIds}
              onToggle={toggleSelect}
              onClearSelection={() => setSelectedIds([])}
              error={loadError}
              onRetry={load}
              showCustomFilter
              emptyHint="All available questions are already in this contest."
            />
          </section>
        </>
      )}

      {creatorType && (
        <ContestProblemCreatorModal
          apiPrefix="/tpo"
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
