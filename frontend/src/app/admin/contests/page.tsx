"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Swords, Plus, Trophy, Loader2, Trash2, CheckCircle2, AlertTriangle, ShieldCheck, Search, Database, Code2, Building2, Users } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { DriveVisibilityPanel } from "@/components/admin/contests/DriveVisibilityPanel";
import { ContestProblemCreatorModal } from "@/components/admin/problems/ContestProblemCreatorModal";
import { ContestParticipantsModal } from "@/components/dashboard/ContestParticipantsModal";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userHasPermission } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { localDatetimeInputToUtcIso } from "@/lib/datetime";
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
          onCreated={(created) => {
            setShowCreate(false);
            loadContests();
            if (created) {
              triggerToast("Contest draft created — now add Coding or SQL questions!", "success");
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
  onCreated: (contest?: AdminContest) => void;
  onToast: ToastTrigger;
}) {
  const [contestType, setContestType] = useState<"general" | "company">("general");
  const [audienceScope, setAudienceScope] = useState<"all" | "college" | "direct">("all");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [isRated, setIsRated] = useState(true);
  const [audience, setAudience] = useState<BranchAudience>(EVERYONE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [drives, setDrives] = useState<DriveOption[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedDriveId, setSelectedDriveId] = useState("");
  const [drivesLoading, setDrivesLoading] = useState(false);
  const [selectedCollegeIds, setSelectedCollegeIds] = useState<number[]>([]);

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
      return;
    }
    setDrivesLoading(true);
    api
      .get<{ drives: DriveOption[] }>(`/admin/placement-drives?company_id=${selectedCompanyId}&status=published`)
      .then((res) => setDrives(res.drives))
      .catch(() => setDrives([]))
      .finally(() => setDrivesLoading(false));
  }, [selectedCompanyId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (contestType === "general" && audienceScope === "college" && selectedCollegeIds.length === 0) {
      setError("Select at least one college, or switch Target Audience to All Platform Students.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await api.post<{ contest?: AdminContest }>("/admin/contests", {
        title,
        description: description || undefined,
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
      onCreated(res.contest);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create contest.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="New Contest"
      icon={Swords}
      iconClassName="bg-accent-primary/10 text-accent-primary"
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-control border border-border-subtle text-text-muted hover:text-primary transition-colors">
            Cancel
          </button>
          <button type="submit" form="create-contest-form" disabled={saving} className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white font-bold transition-colors disabled:opacity-60">
            {saving ? "Creating..." : "Create Draft"}
          </button>
        </>
      }
    >
      <p className="text-2xs text-text-muted mb-3">
        Starts as a draft — invisible to students until you add problems and click Publish. The daily
        Challenge contest is auto-generated and never created here.
      </p>

      <form id="create-contest-form" onSubmit={handleSubmit} className="space-y-3">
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
            {contestType === "company" && (
              <p className="text-3xs text-text-muted mt-1">
                Only visible to students at colleges where this drive is mapped &amp; approved. Problems must
                already be tagged to the company (Placement Drives → Recommended Problems).
              </p>
            )}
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
              className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
                <p className="text-3xs text-text-muted mt-1">
                  {audienceScope === "college"
                    ? "Appears ONLY on dashboards of students belonging to the colleges selected below."
                    : audienceScope === "direct"
                    ? "Appears ONLY to direct platform learners (students not attached to any college)."
                    : "Appears on every student's dashboard (subject to branch filters below)."}
                </p>
              </div>
              {audienceScope === "college" && (
                <GeneralCollegePicker selectedIds={selectedCollegeIds} onChange={setSelectedCollegeIds} />
              )}
            </div>
          )}

          <BranchAudienceField value={audience} onChange={setAudience} />

          <div className="rounded-control border border-sky-500/20 bg-sky-500/5 px-3 py-2 text-2xs text-text-secondary flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>
              Contests support <strong className="text-primary">SQL Queries</strong>, <strong className="text-primary">Coding (DSA)</strong>, or mixed rounds — problem selection opens automatically next.
            </span>
          </div>

          {error && <p className="text-2xs text-status-danger">{error}</p>}
      </form>
    </Modal>
  );
}

function ManageProblemsModal({
  contest,
  onClose,
  onToast,
}: {
  contest: AdminContest;
  onClose: () => void;
  onToast: ToastTrigger;
}) {
  const [problems, setProblems] = useState<AdminContestProblem[]>([]);
  const [catalog, setCatalog] = useState<ProblemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState<"all" | "coding" | "sql">("all");
  const [pointsInput, setPointsInput] = useState("100");
  const [addingId, setAddingId] = useState<number | null>(null);
  const [creatorType, setCreatorType] = useState<"sql" | "coding" | null>(null);

  const isCompanyContest = contest.contest_type === "company" && contest.company !== null;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [problemsRes, catalogRes] = await Promise.all([
        api.get<{ problems: AdminContestProblem[] }>(`/admin/contests/${contest.slug}/problems`),
        api.get<{ problems: ProblemSummary[] }>("/problems"),
      ]);
      setProblems(problemsRes.problems);

      if (isCompanyContest) {
        // A company contest may only pick from problems already tagged to
        // that company — filter the full catalog down by slug rather than
        // letting the picker suggest anything, matching what the backend
        // will actually accept (see AdminContestController::storeProblem).
        const tagged = await api.get<{ recommended_problems: { problem_slug: string }[] }>(
          `/admin/companies/${contest.company!.id}/recommended-problems`
        );
        const taggedSlugs = new Set(tagged.recommended_problems.map((p) => p.problem_slug));
        setCatalog(catalogRes.problems.filter((p) => taggedSlugs.has(p.slug)));
      } else {
        setCatalog(catalogRes.problems);
      }
    } catch {
      onToast("Failed to load problems.", "error");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contest.slug]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (problemId: number) => {
    setAddingId(problemId);
    try {
      await api.post(`/admin/contests/${contest.slug}/problems`, {
        problem_id: problemId,
        points: Number(pointsInput) || 100,
      });
      load();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : "Failed to add problem.", "error");
    } finally {
      setAddingId(null);
    }
  };

  const handleRemove = async (contestProblemId: number) => {
    try {
      await api.delete(`/admin/contests/${contest.slug}/problems/${contestProblemId}`);
      load();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : "Failed to remove problem.", "error");
    }
  };

  const notAddedCatalog = useMemo(
    () => catalog.filter((p) => !problems.some((cp) => cp.problem.id === p.id)),
    [catalog, problems]
  );

  const trackCounts = useMemo(() => {
    const sql = notAddedCatalog.filter((p) => p.problem_type === "sql").length;
    return { all: notAddedCatalog.length, sql, coding: notAddedCatalog.length - sql };
  }, [notAddedCatalog]);

  const attachedCounts = useMemo(() => {
    const sql = problems.filter((cp) => cp.problem.problem_type === "sql").length;
    return { sql, coding: problems.length - sql, totalPts: problems.reduce((s, cp) => s + cp.points, 0) };
  }, [problems]);

  const availableProblems = useMemo(() => {
    const byTrack = notAddedCatalog.filter((p) => {
      if (trackFilter === "sql") return p.problem_type === "sql";
      if (trackFilter === "coding") return p.problem_type !== "sql";
      return true;
    });
    const query = search.trim().toLowerCase();
    if (!query) return byTrack;
    return byTrack.filter(
      (p) =>
        p.title.toLowerCase().includes(query) ||
        p.difficulty.toLowerCase().includes(query) ||
        p.tags?.some((t) => t.toLowerCase().includes(query))
    );
  }, [notAddedCatalog, trackFilter, search]);

  return (
    <Modal onClose={onClose} title={`Problems — ${contest.title}`} size="2xl">
      <div className="space-y-4">
        {/* Top Action Bar: Track summary + quick Create SQL / Coding question */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle bg-elevated/50 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-2xs">
            <span className="font-bold text-primary">
              {problems.length} Problem{problems.length === 1 ? "" : "s"}
            </span>
            <span className="text-text-muted">·</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-3xs font-bold text-indigo-400">
              <Code2 className="h-3 w-3" /> {attachedCounts.coding} Coding
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-3xs font-bold text-sky-400">
              <Database className="h-3 w-3" /> {attachedCounts.sql} SQL
            </span>
            <span className="font-mono text-3xs font-bold text-accent-primary">{attachedCounts.totalPts} pts</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCreatorType("sql")}
              className="inline-flex items-center gap-1 rounded-control bg-sky-600 hover:bg-sky-500 px-2.5 py-1.5 text-3xs font-bold text-white transition-colors"
            >
              <Database className="h-3 w-3" />
              + Create SQL Question
            </button>
            <button
              type="button"
              onClick={() => setCreatorType("coding")}
              className="inline-flex items-center gap-1 rounded-control bg-accent-primary/15 hover:bg-accent-primary hover:text-white border border-accent-primary/30 px-2.5 py-1.5 text-3xs font-bold text-accent-primary transition-colors"
            >
              <Plus className="h-3 w-3" />
              Create Coding Question
            </button>
          </div>
        </div>

        {isCompanyContest && !loading && (
          <p className="text-2xs text-text-muted">
            Showing catalog problems tagged to {contest.company!.name}. Creating a new SQL/Coding question above automatically tags it to {contest.company!.name} and attaches it to this contest.
          </p>
        )}

        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading...
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {problems.length === 0 ? (
                <p className="text-xs text-text-muted text-center py-4">
                  No problems added yet — pick from Coding or SQL catalog below, or create a new SQL question above.
                </p>
              ) : (
                problems.map((cp) => (
                  <div key={cp.id} className="flex items-center justify-between gap-3 p-3 rounded-control bg-elevated/60 border border-border-subtle text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "px-1.5 py-0.5 text-3xs font-bold rounded capitalize shrink-0",
                          cp.problem.difficulty === "easy" ? "bg-status-success/15 text-status-success" : cp.problem.difficulty === "medium" ? "bg-status-warning/15 text-status-warning" : "bg-status-danger/15 text-status-danger"
                        )}
                      >
                        {cp.problem.difficulty}
                      </span>
                      {cp.problem.problem_type === "sql" && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-3xs font-bold rounded bg-sky-500/15 text-sky-400 border border-sky-500/30 shrink-0">
                          <Database className="w-2.5 h-2.5" />
                          SQL
                        </span>
                      )}
                      <span className="font-semibold text-primary truncate">{cp.problem.title}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-bold text-accent-primary">{cp.points} pts</span>
                      <button onClick={() => handleRemove(cp.id)} className="text-text-muted hover:text-status-danger transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-border-subtle space-y-2.5">
              {/* Track Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: `All (${trackCounts.all})` },
                    { id: "sql", label: `SQL Queries (${trackCounts.sql})` },
                    { id: "coding", label: `DSA & Coding (${trackCounts.coding})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTrackFilter(t.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-control text-3xs font-bold border transition-colors",
                      trackFilter === t.id
                        ? t.id === "sql"
                          ? "bg-sky-500 text-white border-sky-500"
                          : "bg-accent-primary text-white border-accent-primary"
                        : "bg-elevated text-text-secondary border-border-subtle hover:text-primary"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      trackFilter === "sql"
                        ? "Search SQL problems (e.g. Joins, Rank, Salary)..."
                        : "Search problems by name, difficulty, or tag..."
                    }
                    className="w-full pl-8 pr-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary text-xs outline-none focus:border-accent-primary"
                  />
                </div>
                <input
                  type="number"
                  value={pointsInput}
                  onChange={(e) => setPointsInput(e.target.value)}
                  className="w-20 px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary text-xs outline-none focus:border-accent-primary"
                  placeholder="Points"
                />
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {availableProblems.length === 0 ? (
                  <p className="text-3xs text-text-muted text-center py-4">
                    {search ? "No problems match your search." : "No more problems available in this filter."}
                  </p>
                ) : (
                  availableProblems.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 p-2.5 rounded-control bg-elevated/60 border border-border-subtle text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 text-3xs font-bold rounded capitalize shrink-0",
                            p.difficulty === "easy" ? "bg-status-success/15 text-status-success" : p.difficulty === "medium" ? "bg-status-warning/15 text-status-warning" : "bg-status-danger/15 text-status-danger"
                          )}
                        >
                          {p.difficulty}
                        </span>
                        {p.problem_type === "sql" && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-3xs font-bold rounded bg-sky-500/15 text-sky-400 border border-sky-500/30 shrink-0">
                            <Database className="w-2.5 h-2.5" />
                            SQL
                          </span>
                        )}
                        <span className="text-primary truncate">{p.title}</span>
                      </div>
                      <button
                        onClick={() => handleAdd(p.id)}
                        disabled={addingId === p.id}
                        className="px-2.5 py-1 rounded-control bg-accent-primary/10 text-accent-primary hover:bg-accent-primary hover:text-white text-3xs font-bold transition-colors disabled:opacity-50 shrink-0"
                      >
                        {addingId === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Add"}
                      </button>
                    </div>
                  ))
                )}
              </div>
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
