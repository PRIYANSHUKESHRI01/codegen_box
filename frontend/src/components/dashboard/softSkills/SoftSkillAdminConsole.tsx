"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Brain, Building2, Loader2, ListChecks, Plus, Trash2, Rocket, PenLine, Ban, Timer, Target, Users, SearchX, Library, type LucideIcon } from "lucide-react";
import {
  HpButton,
  HpCard,
  HpEmptyState,
  HpIconTile,
  HpItem,
  HpPill,
  HpSearch,
  HpSkeletonCards,
  HpStagger,
  HpStatCard,
  HpTabs,
  type HpTone,
} from "@/components/portal/kit";
import { ScIconButton, ScMetric, ScNotice, ScReveal } from "@/components/portal/screeningKit";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { ReadOnlyBanner } from "@/components/admin/ReadOnlyBanner";
import { CreateSoftSkillAssessmentModal, type SoftSkillCreatedResult } from "./CreateSoftSkillAssessmentModal";
import { ManageSoftSkillQuestionsModal } from "./ManageSoftSkillQuestionsModal";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userCanEdit, userHasPermission } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ASSESSMENT_TYPE_LABELS, SET_CATEGORY_LABELS, SET_CATEGORY_ORDER, SET_CATEGORY_SHORT_LABELS, type AdminSoftSkillAssessment, type QuestionSetCategory, type QuestionSetCategoryFilter } from "@/types/softSkill";
import { Modal } from "@/components/ui/Modal";
import type { DashboardRole } from "@/components/dashboard/DashboardSidebar";
import { AudienceChip } from "@/components/branches/BranchAudienceField";
import { audienceTouchesDepartment, useBranchCatalog } from "@/lib/branches";
import { useDepartmentScope } from "@/lib/departments";
import { useToast } from "@/lib/toast";
import { confirmDialog } from "@/lib/dialogs";

interface SoftSkillAdminConsoleProps {
  allowedRoles: DashboardRole[];
  shellRole: DashboardRole;
  currentTpoView?: "mellow" | "tpo";
  basePath: string;
  bankBasePath: string;
  title: string;
  subtitle: string;
  emptyMessage: string;
  /** "premium" is the hiring-portal look (kit cards, stats, filters, premium modals). Default leaves Ops/TPO markup exactly as before. */
  variant?: "default" | "premium";
  /**
   * Mellow Ops only: split the list into "Tests" (what people scheduled) and "Question sets" (AptRun's numbered library),
   * and let staff list a test they wrote as a set, or take an unused one out again.
   */
  libraryAdmin?: boolean;
}

/** "/tpo/soft-skills" → "/tpo/soft-skill-question-sets": each role's own library endpoint, which is what scopes its "already used" markers. */
export function questionSetsPathFor(basePath: string): string {
  return basePath.replace(/\/soft-skills$/, "/soft-skill-question-sets");
}

/** "Built from Set 7 · Set 9" — which library sets a test was assembled from. */
function BuiltFrom({ assessment }: { assessment: AdminSoftSkillAssessment }) {
  const sets = assessment.applied_sets ?? [];
  if (sets.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-3xs font-bold uppercase tracking-wide text-text-muted">Built from</span>
      {sets.map((s) => (
        <span key={s.id} title={s.set_title} className="rounded-full bg-accent-primary/10 px-1.5 py-px text-3xs font-bold text-accent-primary">
          {s.set_number !== null ? `Set ${s.set_number}` : s.set_title}
        </span>
      ))}
    </div>
  );
}

/** Why a test's questions can no longer change, or null while it is still open. */
function lockReason(assessment: AdminSoftSkillAssessment): string | null {
  if (assessment.status === "cancelled") return "This test is cancelled — questions can no longer be added to it.";
  if (assessment.sessions_count > 0) return "Candidates have already taken this test, so its questions can no longer change.";
  return null;
}

const PREMIUM_STATUS: Record<AdminSoftSkillAssessment["status"], { label: string; tone: HpTone; icon?: LucideIcon; dot?: boolean; pulse?: boolean }> = {
  published: { label: "Published", tone: "teal", dot: true, pulse: true },
  draft: { label: "Draft", tone: "slate", icon: PenLine },
  cancelled: { label: "Cancelled", tone: "rose", icon: Ban },
};

type PremiumFilter = "all" | "published" | "draft";

/**
 * The shared list+create+manage surface, used identically by Mellow Ops
 * (/admin/soft-skills), TPO (/admin/mock-soft-skills) and Company
 * (/admin/company/soft-skills) — only `basePath`/`bankBasePath` (which role-
 * scoped API this talks to) and copy differ, mirroring how the backend's
 * three controllers are near-identical modulo ownership scoping. Direct
 * structural mirror of app/admin/mock-interviews/page.tsx.
 */
export function SoftSkillAdminConsole({
  allowedRoles,
  shellRole,
  currentTpoView,
  basePath,
  bankBasePath,
  title,
  subtitle,
  emptyMessage,
  variant = "default",
  libraryAdmin = false,
}: SoftSkillAdminConsoleProps) {
  const { status, user } = useAuthGuard(allowedRoles);
  const hasAccess = shellRole !== "admin_internal" || userHasPermission(user, "soft_skills");
  const canEdit = shellRole !== "admin_internal" || userCanEdit(user, "soft_skills");
  const catalog = useBranchCatalog();
  const { scope: deptScope } = useDepartmentScope();
  const [assessments, setAssessments] = useState<AdminSoftSkillAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showCreateSet, setShowCreateSet] = useState(false);
  const [setCategoryFilter, setSetCategoryFilter] = useState<QuestionSetCategoryFilter>("all");
  const [managing, setManaging] = useState<AdminSoftSkillAssessment | null>(null);
  const [kind, setKind] = useState<"tests" | "sets">("tests");
  const setsPath = questionSetsPathFor(basePath);
  // View-only list controls for the premium presentation (client-side filtering of the loaded list).
  const [filter, setFilter] = useState<PremiumFilter>("all");
  const [query, setQuery] = useState("");

  const triggerToast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ assessments: AdminSoftSkillAssessment[] }>(libraryAdmin ? `${basePath}?kind=${kind}` : basePath);
      setAssessments(res.assessments);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load Soft Skills tests.", "error");
    } finally {
      setLoading(false);
    }
  }, [basePath, libraryAdmin, kind]);

  useEffect(() => {
    if (status === "ready" && hasAccess) load();
  }, [status, hasAccess, load]);

  if (status !== "ready") return <SessionLoader />;

  if (!hasAccess) {
    return (
      <DashboardShell role={shellRole} currentTpoView={currentTpoView} title={title}>
        <AccessDeniedNotice section="Soft Skills Assessments" />
      </DashboardShell>
    );
  }

  const handlePublish = async (assessment: AdminSoftSkillAssessment) => {
    try {
      await api.post(`${basePath}/${assessment.slug}`, { status: "published" });
      triggerToast(`"${assessment.title}" is now published.`);
      load();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to publish.", "error");
    }
  };

  const handleDelete = async (assessment: AdminSoftSkillAssessment) => {
    if (!(await confirmDialog({ title: `Delete "${assessment.title}"?`, message: "This can't be undone.", tone: "danger", confirmLabel: "Delete" }))) return;
    try {
      await api.delete(`${basePath}/${assessment.slug}`);
      triggerToast(`"${assessment.title}" deleted.`);
      load();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to delete.", "error");
    }
  };

  const handleLibraryToggle = async (assessment: AdminSoftSkillAssessment, listed: boolean) => {
    try {
      await api.post(`${basePath}/${assessment.slug}`, { is_question_set: listed });
      triggerToast(listed ? `"${assessment.title}" is now in the question-set library.` : `"${assessment.title}" left the question-set library.`);
      load();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not change the library listing.", "error");
    }
  };

  const handleCreated = (result: SoftSkillCreatedResult) => {
    setShowCreate(false);
    load();
    triggerToast(
      result.published
        ? `"${result.title}" is published with ${result.setLabel}.`
        : result.setLabel
        ? `Draft created with ${result.setLabel} — publish it when you're ready.`
        : "Draft created — now attach some questions."
    );
  };

  const modalProps = (assessment: AdminSoftSkillAssessment) => ({
    setsPath,
    appliedSets: assessment.applied_sets ?? [],
    lockedReason: lockReason(assessment),
  });

  if (variant === "premium") {
    const publishedCount = assessments.filter((a) => a.status === "published").length;
    const draftCount = assessments.filter((a) => a.status === "draft").length;
    const questionsTotal = assessments.reduce((sum, a) => sum + a.assessment_questions_count, 0);
    const attemptsTotal = assessments.reduce((sum, a) => sum + a.sessions_count, 0);
    const q = query.trim().toLowerCase();
    const visible = assessments.filter((a) => {
      if (!audienceTouchesDepartment(a.branch_audience, deptScope, catalog)) return false;
      if (filter !== "all" && a.status !== filter) return false;
      if (!q) return true;
      return a.title.toLowerCase().includes(q) || (a.description ?? "").toLowerCase().includes(q);
    });
    const hasAny = assessments.length > 0;

    return (
      <DashboardShell
        role={shellRole}
        currentTpoView={currentTpoView}
        title={title}
        subtitle={subtitle}
        actionButton={{ label: "New Soft Skills Test", icon: Plus, onClick: () => setShowCreate(true) }}
      >
        <HpStagger className="space-y-6">
          {(loading || hasAny) && (
            <HpItem>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <HpStatCard
                  label="Tests"
                  value={assessments.length}
                  icon={Brain}
                  tone="violet"
                  loading={loading}
                  hint={draftCount > 0 ? `${draftCount} in draft` : "All published"}
                />
                <HpStatCard label="Published" value={publishedCount} icon={Rocket} tone="teal" loading={loading} hint="Live for test-takers" />
                <HpStatCard label="Questions" value={questionsTotal} icon={ListChecks} tone="indigo" loading={loading} hint="Attached across tests" />
                <HpStatCard label="Attempts" value={attemptsTotal} icon={Users} tone="sky" loading={loading} hint="Sessions taken" />
              </div>
            </HpItem>
          )}

          {hasAny && (
            <HpItem>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <HpTabs<PremiumFilter>
                  value={filter}
                  onChange={setFilter}
                  tabs={[
                    { id: "all", label: "All", count: assessments.length },
                    { id: "published", label: "Published", count: publishedCount },
                    { id: "draft", label: "Drafts", count: draftCount },
                  ]}
                />
                <HpSearch
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search tests"
                  aria-label="Search Soft Skills tests"
                  wrapperClassName="w-full sm:w-72"
                />
              </div>
            </HpItem>
          )}

          <HpItem>
            {loading ? (
              <HpSkeletonCards count={4} className="md:grid-cols-1 xl:grid-cols-2" />
            ) : !hasAny ? (
              <HpEmptyState
                icon={Brain}
                tone="violet"
                title="Create your first Soft Skills test"
                description={emptyMessage}
                action={
                  <HpButton leftIcon={<Plus className="h-4 w-4" />} onClick={() => setShowCreate(true)}>
                    New Soft Skills Test
                  </HpButton>
                }
              />
            ) : visible.length === 0 ? (
              <HpEmptyState
                icon={SearchX}
                tone="slate"
                title="Nothing matches"
                description="No tests fit this filter or search. Try another view, or clear the search."
                action={
                  <HpButton
                    variant="secondary"
                    onClick={() => {
                      setFilter("all");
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
                  {visible.map((assessment, index) => {
                    const meta = PREMIUM_STATUS[assessment.status] ?? PREMIUM_STATUS.draft;
                    const needsQuestions = assessment.assessment_questions_count === 0;
                    return (
                      <ScReveal key={assessment.id} index={index} className="h-full">
                        <HpCard className="hp-card-hover group flex h-full flex-col p-5 sm:p-6">
                          <div className="flex-1">
                            <div className="flex items-start gap-3.5">
                              <HpIconTile
                                icon={Brain}
                                tone="violet"
                                size="lg"
                                className="transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                                  <h3 className="min-w-0 line-clamp-2 text-15 font-bold leading-snug tracking-tight text-primary">{assessment.title}</h3>
                                  <AudienceChip audience={assessment.branch_audience} className="shrink-0" />
                                  <HpPill tone={meta.tone} dot={meta.dot} pulse={meta.pulse} icon={meta.icon} className="shrink-0">
                                    {meta.label}
                                  </HpPill>
                                </div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <HpPill tone="indigo" size="sm">
                                    {ASSESSMENT_TYPE_LABELS[assessment.assessment_type]}
                                  </HpPill>
                                  {assessment.uploaded_by && (
                                    <HpPill tone="teal" icon={Building2} size="sm">
                                      {assessment.uploaded_by.label}
                                    </HpPill>
                                  )}
                                </div>
                              </div>
                            </div>

                            {assessment.description && (
                              <p className="mt-3.5 line-clamp-2 text-13 leading-relaxed text-text-secondary">{assessment.description}</p>
                            )}
                            <div className="mt-3">
                              <BuiltFrom assessment={assessment} />
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                              <ScMetric icon={ListChecks} label="Questions" value={assessment.assessment_questions_count} tone="indigo" />
                              <ScMetric icon={Timer} label="Duration" value={`${assessment.duration_minutes} min`} tone="sky" />
                              <ScMetric icon={Target} label="Pass at" value={`${assessment.pass_percentage}%`} tone="teal" />
                              <ScMetric icon={Users} label="Taken" value={assessment.sessions_count} tone="violet" />
                            </div>

                            {assessment.status === "draft" && needsQuestions && (
                              <ScNotice tone="amber" className="mt-3">
                                Attach at least one question first — then you can publish.
                              </ScNotice>
                            )}
                          </div>

                          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
                            <HpButton
                              variant={assessment.status === "draft" && needsQuestions ? "primary" : "secondary"}
                              size="sm"
                              leftIcon={<ListChecks className="h-3.5 w-3.5" />}
                              onClick={() => setManaging(assessment)}
                            >
                              Manage Questions
                            </HpButton>
                            <div className="ml-auto flex items-center gap-1.5">
                              {assessment.status === "draft" && (
                                <HpButton
                                  size="sm"
                                  onClick={() => handlePublish(assessment)}
                                  disabled={needsQuestions}
                                  title={needsQuestions ? "Attach at least one question first" : undefined}
                                  leftIcon={<Rocket className="h-3.5 w-3.5" />}
                                >
                                  Publish
                                </HpButton>
                              )}
                              <ScIconButton icon={Trash2} label="Delete" tone="danger" onClick={() => handleDelete(assessment)} />
                            </div>
                          </div>
                        </HpCard>
                      </ScReveal>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </HpItem>
        </HpStagger>

        {showCreate && (
          <CreateSoftSkillAssessmentModal variant="premium" allowAudience={shellRole !== "admin_company"} basePath={basePath} setsPath={setsPath} onClose={() => setShowCreate(false)} onCreated={handleCreated} />
        )}

        {managing && (
          <ManageSoftSkillQuestionsModal
            variant="premium"
            basePath={basePath}
            bankBasePath={bankBasePath}
            assessmentSlug={managing.slug}
            assessmentTitle={managing.title}
            {...modalProps(managing)}
            onClose={() => {
              setManaging(null);
              load();
            }}
            onToast={triggerToast}
          />
        )}
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      role={shellRole}
      currentTpoView={currentTpoView}
      title={title}
      subtitle={subtitle}
      actionButton={canEdit ? { label: "New Soft Skills Test", icon: Plus, onClick: () => setShowCreate(true) } : undefined}
    >
      {!canEdit && <ReadOnlyBanner section="Soft Skills" />}
      {libraryAdmin && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="What to list" className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated p-1">
            {(
              [
                ["tests", "Tests", Brain],
                ["sets", "Question sets", Library],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                role="tab"
                aria-selected={kind === id}
                type="button"
                onClick={() => setKind(id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold transition-colors",
                  kind === id ? "bg-surface text-primary shadow-subtle" : "text-text-muted hover:text-primary"
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {label}
              </button>
            ))}
          </div>

          {kind === "sets" && canEdit && (
            <button
              type="button"
              onClick={() => setShowCreateSet(true)}
              className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover px-3.5 py-2 text-xs font-bold text-white transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              New Question Set
            </button>
          )}
        </div>
      )}

      {libraryAdmin && kind === "sets" && (
        <div className="mb-3 space-y-2.5">
          <p className="text-2xs text-text-muted">
            AptRun&apos;s numbered question sets (Combined, Aptitude Only, Logical Reasoning, Verbal &amp; Situational). Students attempt them directly, and TPOs/SuperAdmin can schedule contests from them.
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", ...SET_CATEGORY_ORDER] as QuestionSetCategoryFilter[]).map((cat) => {
              const cnt =
                cat === "all"
                  ? assessments.length
                  : assessments.filter((a) => (a.set_category ?? "combined") === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSetCategoryFilter(cat)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-2xs font-bold transition-colors",
                    setCategoryFilter === cat
                      ? "border-accent-primary bg-accent-primary text-white"
                      : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
                  )}
                >
                  {cat === "all" ? "All Tracks" : SET_CATEGORY_LABELS[cat]} ({cnt})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-10 flex items-center justify-center gap-2 text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading…
        </div>
      ) : (kind === "sets" && setCategoryFilter !== "all"
          ? assessments.filter((a) => (a.set_category ?? "combined") === setCategoryFilter)
          : assessments
        ).length === 0 ? (
        <div className="p-10 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">{emptyMessage}</div>
      ) : (
        <div className="space-y-3">
          {(kind === "sets" && setCategoryFilter !== "all"
            ? assessments.filter((a) => (a.set_category ?? "combined") === setCategoryFilter)
            : assessments
          ).map((assessment) => (
            <div key={assessment.id} className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-control bg-accent-primary/10 border border-accent-primary/25 flex items-center justify-center text-accent-primary shrink-0">
                  <Brain className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-primary">{assessment.title}</span>
                    <AudienceChip audience={assessment.branch_audience} className="ml-2" />
                    <span
                      className={cn(
                        "px-1.5 py-0.5 text-3xs font-bold uppercase rounded",
                        assessment.status === "published"
                          ? "bg-status-success/15 text-status-success"
                          : assessment.status === "draft"
                          ? "bg-elevated text-text-muted"
                          : "bg-status-danger/15 text-status-danger"
                      )}
                    >
                      {assessment.status}
                    </span>
                    <span className="px-1.5 py-0.5 text-3xs font-bold uppercase rounded bg-accent-secondary/10 text-accent-secondary">
                      {ASSESSMENT_TYPE_LABELS[assessment.assessment_type]}
                    </span>
                    {assessment.is_question_set && (
                      <span className="px-1.5 py-0.5 text-3xs font-bold uppercase rounded bg-indigo-500/15 text-indigo-400">
                        {SET_CATEGORY_SHORT_LABELS[(assessment.set_category ?? "combined") as QuestionSetCategory] ?? "Combined"}
                      </span>
                    )}
                    {assessment.uploaded_by && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-3xs font-bold text-teal-700 dark:text-teal-300">
                        <Building2 className="h-3 w-3 shrink-0" />
                        {assessment.uploaded_by.label}
                      </span>
                    )}
                  </div>
                  <div className="text-2xs text-text-muted mt-0.5">
                    {assessment.assessment_questions_count} questions · {assessment.duration_minutes} min · pass at {assessment.pass_percentage}% · {assessment.sessions_count} taken
                    {assessment.is_question_set && ` · used in ${assessment.usages_count ?? 0} test${(assessment.usages_count ?? 0) === 1 ? "" : "s"}`}
                  </div>
                  <div className="mt-1">
                    <BuiltFrom assessment={assessment} />
                  </div>
                </div>
              </div>

              {canEdit && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setManaging(assessment)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors"
                  >
                    <ListChecks className="w-3.5 h-3.5" />
                    <span>Manage Questions</span>
                  </button>
                  {libraryAdmin &&
                    assessment.assessment_type === "general" &&
                    (assessment.is_question_set ? (
                      <button
                        onClick={() => handleLibraryToggle(assessment, false)}
                        disabled={(assessment.usages_count ?? 0) > 0}
                        title={(assessment.usages_count ?? 0) > 0 ? "Tests were built from this set, so it can't leave the library — cancel it instead" : "Take this set out of the library"}
                        className="px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-50"
                      >
                        Remove from library
                      </button>
                    ) : (
                      <button
                        onClick={() => handleLibraryToggle(assessment, true)}
                        disabled={assessment.assessment_questions_count === 0}
                        title={assessment.assessment_questions_count === 0 ? "Attach questions first" : "List this test as a numbered question set that TPOs, hiring partners and students can use"}
                        className="px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-50"
                      >
                        List as question set
                      </button>
                    ))}
                  {assessment.status === "draft" && (
                    <button
                      onClick={() => handlePublish(assessment)}
                      disabled={assessment.assessment_questions_count === 0}
                      title={assessment.assessment_questions_count === 0 ? "Attach at least one question first" : undefined}
                      className="px-3 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-2xs font-bold transition-colors disabled:opacity-50"
                    >
                      Publish
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(assessment)}
                    title="Delete"
                    className="p-1.5 rounded-control bg-elevated hover:bg-status-danger/10 border border-border-subtle hover:border-status-danger/30 text-text-muted hover:text-status-danger transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateSoftSkillAssessmentModal allowAudience={shellRole !== "admin_company"} basePath={basePath} setsPath={setsPath} onClose={() => setShowCreate(false)} onCreated={handleCreated} />
      )}

      {showCreateSet && (
        <CreateLibrarySetModal
          basePath={basePath}
          onClose={() => setShowCreateSet(false)}
          onCreated={(title) => {
            setShowCreateSet(false);
            setKind("sets");
            load();
            triggerToast(`Question set "${title}" created!`);
          }}
        />
      )}

      {managing && (
        <ManageSoftSkillQuestionsModal
          basePath={basePath}
          bankBasePath={bankBasePath}
          assessmentSlug={managing.slug}
          assessmentTitle={managing.title}
          {...modalProps(managing)}
          onClose={() => {
            setManaging(null);
            load();
          }}
          onToast={triggerToast}
        />
      )}
    </DashboardShell>
  );
}

function CreateLibrarySetModal({
  basePath,
  onClose,
  onCreated,
}: {
  basePath: string;
  onClose: () => void;
  onCreated: (title: string) => void;
}) {
  const [setCategory, setSetCategory] = useState<QuestionSetCategory>("aptitude");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passPercentage, setPassPercentage] = useState(60);
  const [questionCount, setQuestionCount] = useState(25);
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const buildAutoFillComposition = (): Record<string, number> => {
    if (setCategory === "combined") {
      const apt = Math.round(questionCount * 0.35);
      const rea = Math.round(questionCount * 0.3);
      const eng = Math.round(questionCount * 0.2);
      const sit = Math.max(0, questionCount - apt - rea - eng);
      return { aptitude: apt, reasoning: rea, english: eng, situational: sit };
    }
    return { [setCategory]: questionCount };
  };

  const submit = async (publishNow: boolean) => {
    if (!title.trim()) {
      setError("Please enter a question set title.");
      return;
    }
    setSaving(publishNow ? "publish" : "draft");
    setError(null);
    try {
      await api.post(basePath, {
        title: title.trim(),
        description: description.trim() || undefined,
        is_question_set: true,
        set_category: setCategory,
        duration_minutes: durationMinutes,
        pass_percentage: passPercentage,
        auto_fill_composition: questionCount > 0 ? buildAutoFillComposition() : undefined,
        publish: publishNow,
      });
      onCreated(title.trim());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create question set.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="New Library Question Set"
      subtitle="Create a topic-focused (Aptitude Only, Logical Reasoning, Verbal) or Combined practice set"
      icon={Library}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving !== null}
            className="px-4 py-2 rounded-control border border-border-subtle text-text-muted hover:text-primary"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => void submit(false)}
            className="px-4 py-2 rounded-control border border-border-subtle bg-elevated text-primary font-bold hover:bg-surface-hover disabled:opacity-60"
          >
            {saving === "draft" ? "Saving..." : "Save Draft Set"}
          </button>
          <button
            type="button"
            disabled={saving !== null || questionCount <= 0}
            onClick={() => void submit(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white font-bold disabled:opacity-60"
          >
            <Rocket className="h-3.5 w-3.5" />
            {saving === "publish" ? "Publishing..." : "Auto-Fill & Publish"}
          </button>
        </div>
      }
    >
      <div className="space-y-3.5 text-xs">
        <div>
          <label className="block font-semibold text-text-secondary mb-1">Track / Section *</label>
          <div className="flex flex-wrap gap-1.5">
            {SET_CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSetCategory(cat);
                  setDurationMinutes(cat === "combined" ? 45 : 30);
                }}
                className={cn(
                  "rounded-control border px-3 py-1.5 text-2xs font-bold transition-colors",
                  setCategory === cat
                    ? "border-accent-primary bg-accent-primary text-white"
                    : "border-border-subtle bg-elevated text-text-secondary hover:text-primary"
                )}
              >
                {SET_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block font-semibold text-text-secondary mb-1">Title *</label>
          <input
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              setCategory === "aptitude"
                ? "e.g. Quantitative Aptitude - Set 6"
                : setCategory === "reasoning"
                  ? "e.g. Logical Reasoning - Set 6"
                  : "e.g. Soft Skill Assessment - Set 71"
            }
            className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
          />
        </div>

        <div>
          <label className="block font-semibold text-text-secondary mb-1">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional summary of topics covered..."
            className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block font-semibold text-text-secondary mb-1">Questions (Auto-Fill)</label>
            <div className="flex items-center gap-1.5">
              {[25, 30].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQuestionCount(n)}
                  className={cn(
                    "rounded-control border px-2.5 py-1.5 text-2xs font-bold",
                    questionCount === n
                      ? "border-accent-primary bg-accent-primary/15 text-accent-primary"
                      : "border-border-subtle bg-elevated text-text-secondary"
                  )}
                >
                  {n} Qs
                </button>
              ))}
              <input
                type="number"
                min={0}
                max={100}
                value={questionCount}
                onChange={(e) => setQuestionCount(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                className="w-16 px-2 py-1.5 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-text-secondary mb-1">Duration (min)</label>
            <input
              type="number"
              min={5}
              max={240}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Math.max(5, Math.min(240, Number(e.target.value) || 30)))}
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
              onChange={(e) => setPassPercentage(Math.max(1, Math.min(100, Number(e.target.value) || 60)))}
              className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
            />
          </div>
        </div>

        {error && <p className="text-2xs text-status-danger">{error}</p>}
      </div>
    </Modal>
  );
}
