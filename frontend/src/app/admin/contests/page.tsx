"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Swords, Plus, Trophy, Loader2, Trash2, CheckCircle2, AlertTriangle, ShieldCheck, Search, Database, Building2, Users, Timer, Rocket } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { DriveVisibilityPanel } from "@/components/admin/contests/DriveVisibilityPanel";
import { SimpleQuestionBankPicker } from "@/components/admin/contests/SimpleQuestionBankPicker";
import { ContestProblemCreatorModal } from "@/components/admin/problems/ContestProblemCreatorModal";
import { ContestParticipantsModal } from "@/components/dashboard/ContestParticipantsModal";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userHasPermission } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { localDatetimeInputToUtcIso } from "@/lib/datetime";
import {
  DURATION_PRESETS,
  applyDurationToStart,
  defaultContestSchedule,
  formatContestWindow,
  validateScheduleRange,
} from "@/lib/contestBuilder";
import type { ProblemSummary } from "@/types/problem";
import { Modal } from "@/components/ui/Modal";
import { AudienceChip, audienceForRequest, BranchAudienceField, EVERYONE, type BranchAudience } from "@/components/branches/BranchAudienceField";
import { useToast, type ToastTrigger } from "@/lib/toast";

type ContestType = "general" | "daily" | "company" | "tpo_mock";

interface AdminContest {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  start_at: string;
  end_at: string;
  is_rated: boolean;
  status: "draft" | "published" | "cancelled";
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
  const [contests, setContests] = useState<AdminContest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [managingContest, setManagingContest] = useState<AdminContest | null>(null);
  const [viewingParticipantsOf, setViewingParticipantsOf] = useState<AdminContest | null>(null);
  const [visibilityContest, setVisibilityContest] = useState<AdminContest | null>(null);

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

  return (
    <DashboardShell
      role="admin_internal"
      title="Contests"
      subtitle="Create and curate platform-run rated contests — students only ever see published ones."
      actionButton={{ label: "New Contest", icon: Plus, onClick: () => setShowCreate(true) }}
    >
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
        <div className="space-y-3">
          {contests.map((contest) => {
            const hasEnded = new Date(contest.end_at) < new Date();
            return (
              <div key={contest.id} className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-control bg-accent-primary/10 border border-accent-primary/25 flex items-center justify-center text-accent-primary shrink-0">
                    <Swords className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-primary">{contest.title}</span>
                      <AudienceChip audience={contest.branch_audience} />
                      <span className={cn("px-1.5 py-0.5 text-3xs font-bold uppercase rounded", CONTEST_TYPE_BADGE_COLOR[contest.contest_type])}>
                        {CONTEST_TYPE_LABEL[contest.contest_type]}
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
                      {contest.company && <> · {contest.company.name}</>}
                      {contest.owning_college && <> · {contest.owning_college.short_code} (TPO-owned)</>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Read-only oversight, deliberately outside the tpo_mock
                      branch below: viewing who participated and how they
                      scored is fine for any contest type (index() already
                      surfaces tpo_mock contests to Mellow staff for exactly
                      this kind of oversight); only mutating one stays
                      blocked. */}
                  <button
                    onClick={() => setViewingParticipantsOf(contest)}
                    disabled={contest.participants_count === 0}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors disabled:opacity-50 disabled:hover:bg-elevated disabled:hover:text-text-secondary"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    Participants
                  </button>
                  {contest.contest_type === "tpo_mock" ? (
                    <span className="text-3xs text-text-muted italic px-1">Managed by {contest.owning_college?.name ?? "the owning college"}'s TPO</span>
                  ) : (
                    <>
                      {((contest.contest_type === "company" && contest.placement_drive) ||
                        (contest.contest_type === "general" && contest.audience_scope === "college")) && (
                        <button
                          onClick={() => setVisibilityContest(contest)}
                          className="px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors"
                        >
                          Manage Visibility
                        </button>
                      )}
                      <button
                        onClick={() => setManagingContest(contest)}
                        className="px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors"
                      >
                        Manage Problems
                      </button>
                      {contest.status === "draft" && (
                        <button
                          onClick={() => handlePublish(contest)}
                          className="px-3 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-2xs font-bold transition-colors"
                        >
                          Publish
                        </button>
                      )}
                      {contest.status === "published" && hasEnded && !contest.finalized_at && (
                        <button
                          onClick={() => handleFinalize(contest)}
                          className="px-3 py-1.5 rounded-control bg-status-success/15 hover:bg-status-success/25 border border-status-success/30 text-2xs font-bold text-status-success transition-colors"
                        >
                          Finalize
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

      {showCreate && (
        <CreateContestModal
          onClose={() => setShowCreate(false)}
          onCreated={(created, meta) => {
            setShowCreate(false);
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

      {managingContest && (
        <ManageProblemsModal
          contest={managingContest}
          onClose={() => setManagingContest(null)}
          onPublished={() => {
            setManagingContest(null);
            loadContests();
          }}
          onToast={triggerToast}
        />
      )}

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
  onClose,
  onCreated,
  onToast,
}: {
  onClose: () => void;
  onCreated: (contest: AdminContest | undefined, meta: { addedCount: number; published: boolean }) => void;
  onToast: ToastTrigger;
}) {
  const initialSchedule = useMemo(() => defaultContestSchedule(90), []);
  const [contestType, setContestType] = useState<"general" | "company">("general");
  const [audienceScope, setAudienceScope] = useState<"all" | "college" | "direct">("all");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startAt, setStartAt] = useState(initialSchedule.startAt);
  const [endAt, setEndAt] = useState(initialSchedule.endAt);
  const [activeDuration, setActiveDuration] = useState<number | null>(90);
  const [isRated, setIsRated] = useState(true);
  const [audience, setAudience] = useState<BranchAudience>(EVERYONE);
  const [pointsPerQuestion, setPointsPerQuestion] = useState("100");
  const [catalog, setCatalog] = useState<ProblemSummary[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [companyTaggedSlugs, setCompanyTaggedSlugs] = useState<Set<string> | null>(null);
  const [selectedProblemIds, setSelectedProblemIds] = useState<number[]>([]);
  const [savingMode, setSavingMode] = useState<"draft" | "publish" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [drives, setDrives] = useState<DriveOption[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedDriveId, setSelectedDriveId] = useState("");
  const [drivesLoading, setDrivesLoading] = useState(false);
  const [selectedCollegeIds, setSelectedCollegeIds] = useState<number[]>([]);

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

  const availableCatalog = useMemo(() => {
    if (contestType !== "company") return catalog;
    if (!selectedCompanyId || !companyTaggedSlugs) return [];
    return catalog.filter((p) => companyTaggedSlugs.has(p.slug));
  }, [catalog, contestType, selectedCompanyId, companyTaggedSlugs]);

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
    if (publishNow && selectedProblemIds.length === 0) {
      setError("Select at least 1 question before publishing.");
      return;
    }

    setSavingMode(publishNow ? "publish" : "draft");
    setError(null);
    try {
      const res = await api.post<{ contest?: AdminContest }>("/admin/contests", {
        title: title.trim(),
        description: description.trim() || undefined,
        start_at: localDatetimeInputToUtcIso(startAt),
        end_at: localDatetimeInputToUtcIso(endAt),
        is_rated: isRated,
        contest_type: contestType,
        audience_scope: contestType === "general" ? audienceScope : undefined,
        placement_drive_id: contestType === "company" ? Number(selectedDriveId) : undefined,
        college_ids:
          contestType === "company" || (contestType === "general" && audienceScope === "college")
            ? selectedCollegeIds
            : undefined,
        branch_audience: audienceForRequest(audience),
      });

      const created = res?.contest;
      let addedCount = 0;
      if (created && selectedProblemIds.length > 0) {
        const pts = Math.max(1, Number(pointsPerQuestion) || 100);
        await Promise.all(
          selectedProblemIds.map((problemId, index) =>
            api.post(`/admin/contests/${created.slug}/problems`, {
              problem_id: problemId,
              points: pts,
              display_order: index,
            })
          )
        );
        addedCount = selectedProblemIds.length;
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

  return (
    <Modal
      onClose={onClose}
      closeOnBackdrop={false}
      title="New Contest"
      icon={Swords}
      iconClassName="bg-accent-primary/10 text-accent-primary"
      size="2xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-2xs text-text-muted">
            {selectedProblemIds.length > 0 ? `${selectedProblemIds.length} question(s) selected` : "Select questions above or add later"}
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
                selectedProblemIds.length > 0
                  ? "border border-border-subtle bg-elevated text-primary hover:bg-surface-hover"
                  : "bg-accent-primary hover:bg-accent-primary-hover text-white"
              )}
            >
              {savingMode === "draft" ? "Saving..." : selectedProblemIds.length > 0 ? "Save Draft" : "Create Draft"}
            </button>
            {selectedProblemIds.length > 0 && (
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
      }
    >
      <form
        id="create-contest-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submitContest(false);
        }}
        className="space-y-3.5"
      >
        <div>
          <label className="block font-semibold text-text-secondary mb-1">Type *</label>
          <div className="flex gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle w-fit">
            {(["general", "company"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setContestType(t)}
                className={cn(
                  "px-3 py-1.5 rounded-control text-2xs font-bold transition-all",
                  contestType === t ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
                )}
              >
                {t === "general" ? "General" : "Company / Drive"}
              </button>
            ))}
          </div>
        </div>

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

        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={isRated} onChange={(e) => setIsRated(e.target.checked)} className="rounded border-border-subtle" />
          <span className="text-text-secondary">Rated — affects participants&apos; ratings when finalized</span>
        </label>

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

        <div className="space-y-2 border-t border-border-subtle pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-primary">Select Questions from Question Bank</p>
              <p className="text-3xs text-text-muted">
                {contestType === "company"
                  ? "Select a company above to pick from its recommended problems, or add/create after saving."
                  : "Check the Coding or SQL questions you want in this contest."}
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
            problems={availableCatalog}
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

        {error && <p className="text-2xs text-status-danger">{error}</p>}
      </form>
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
