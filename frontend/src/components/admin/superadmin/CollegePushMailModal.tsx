"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { CredentialDeliveryTracker } from "@/components/dashboard/tpo/CredentialDeliveryTracker";
import { api, ApiError } from "@/lib/api";
import { confirmDialog } from "@/lib/dialogs";
import { formatPushTimestamp } from "@/lib/formatPushTime";
import { useBranchCatalog } from "@/lib/branches";
import { type ToastTrigger } from "@/lib/toast";
import { cn } from "@/lib/utils";

type PushTargetMode = "pending_activation" | "not_received" | "sent_not_activated";

interface CollegeCredentialRow {
  college_id: number;
  college_name: string;
  short_code: string | null;
  city: string | null;
  state: string | null;
  total_students: number;
  activated: number;
  pending_activation: number;
  sent_pending: number;
  not_received: number;
  failed: number;
  import_count: number;
  latest_import_at: string | null;
  last_push_mail_at?: string | null;
  last_push_mail_mode?: string | null;
  last_push_mail_count?: number | null;
}

interface OverviewResponse {
  colleges: CollegeCredentialRow[];
  totals: {
    colleges: number;
    total_students: number;
    activated: number;
    pending_activation: number;
    sent_pending: number;
    not_received: number;
    failed: number;
  };
}

interface CollegePushMailModalProps {
  initialCollege?: { id: number; name: string } | null;
  initialDepartment?: string;
  onClose: () => void;
  triggerToast: ToastTrigger;
  onSent?: () => void;
}

const MODE_OPTIONS: { id: PushTargetMode; label: string; desc: string }[] = [
  {
    id: "pending_activation",
    label: "All Login Not Set (Recommended)",
    desc: "Sends to every unactivated student (missed + reminders) and strictly skips anyone who already set their password.",
  },
  {
    id: "not_received",
    label: "Only Not Received / Failed",
    desc: "Sends only to students whose initial login email was never sent or failed.",
  },
  {
    id: "sent_not_activated",
    label: "Only Reminder (Sent, Still Pending)",
    desc: "Re-pushes setup credentials only to students who received an earlier email but have not logged in yet.",
  },
];

export function CollegePushMailModal({
  initialCollege = null,
  initialDepartment = "",
  onClose,
  triggerToast,
  onSent,
}: CollegePushMailModalProps) {
  const catalog = useBranchCatalog();
  const [selectedCollege, setSelectedCollege] = useState<{ id: number; name: string } | null>(initialCollege);
  const [selectedImportId, setSelectedImportId] = useState<number | null>(null);
  const [department, setDepartment] = useState(initialDepartment);
  const [search, setSearch] = useState("");
  const [onlyPending, setOnlyPending] = useState(true);
  const [targetMode, setTargetMode] = useState<PushTargetMode>("pending_activation");

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(!initialCollege);
  const [pushingCollegeId, setPushingCollegeId] = useState<number | null>(null);
  const [trackerRefreshKey, setTrackerRefreshKey] = useState(0);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (onlyPending) params.set("only_pending", "1");
      if (department) params.set("department", department);
      const res = await api.get<OverviewResponse>(`/superadmin/colleges/credential-overview?${params.toString()}`);
      setOverview(res);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load college credential overview.", "error");
    } finally {
      setLoading(false);
    }
  }, [department, onlyPending, search, triggerToast]);

  useEffect(() => {
    if (!selectedCollege) {
      void loadOverview();
    }
  }, [loadOverview, selectedCollege]);

  const countForMode = (row: CollegeCredentialRow): number => {
    if (targetMode === "not_received") return row.not_received;
    if (targetMode === "sent_not_activated") return row.sent_pending;
    return row.pending_activation;
  };

  const handleOneClickPush = async (row: CollegeCredentialRow) => {
    const targetCount = countForMode(row);
    if (targetCount <= 0 || pushingCollegeId !== null) return;

    const ok = await confirmDialog({
      title: `Push Password Setup Mail to ${row.college_name}?`,
      message: `This will send login & password setup emails to ${targetCount.toLocaleString()} student(s) who have not set their password yet. ${row.activated.toLocaleString()} already activated student(s) will be skipped automatically.`,
      confirmLabel: `Send to ${targetCount.toLocaleString()} Pending`,
      tone: "default",
    });
    if (!ok) return;

    setPushingCollegeId(row.college_id);
    try {
      const payload: Record<string, unknown> = { target_mode: targetMode };
      if (department) payload.department = department;

      const res = await api.post<{ queued: number; message: string }>(
        `/superadmin/colleges/${row.college_id}/students/resend-credentials`,
        payload
      );
      triggerToast(res.message);
      onSent?.();
      await loadOverview();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to push password setup emails.", "error");
    } finally {
      setPushingCollegeId(null);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={selectedCollege ? `Push Mail & Activation — ${selectedCollege.name}` : "College-Wise Student Push Mail"}
      subtitle={
        selectedCollege
          ? "Filter unactivated students and dispatch password setup emails cleanly without disturbing active logins"
          : "Send 1-click password setup & login reminder emails college-wise (students who already set their password are automatically excluded)"
      }
      icon={Mail}
      size="2xl"
      bodyClassName="px-4 py-4 sm:px-6 space-y-4"
    >
      {selectedCollege ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!initialCollege && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCollege(null);
                  setSelectedImportId(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-elevated px-3 py-1.5 text-xs font-bold text-primary hover:bg-surface-hover transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to All Colleges
              </button>
            )}

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <select
                aria-label="Filter push mail by department"
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setTrackerRefreshKey((k) => k + 1);
                }}
                className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary focus:border-accent-primary focus:outline-none"
              >
                <option value="">All Departments</option>
                {(catalog?.departments ?? []).map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <CredentialDeliveryTracker
            collegeId={selectedCollege.id}
            collegeName={selectedCollege.name}
            initialStatus="pending_activation"
            departmentFilter={department}
            selectedImportId={selectedImportId}
            onSelectImportId={setSelectedImportId}
            refreshKey={trackerRefreshKey}
            onChanged={onSent}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary strip */}
          {overview && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-border-subtle bg-elevated/50 px-3 py-2.5">
                <p className="text-3xs font-semibold uppercase tracking-wide text-text-muted">Colleges Shown</p>
                <p className="tabular mt-0.5 text-base font-extrabold text-primary">{overview.totals.colleges}</p>
              </div>
              <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] px-3 py-2.5">
                <p className="text-3xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                  Login Not Set (Will Send)
                </p>
                <p className="tabular mt-0.5 text-base font-extrabold text-indigo-700 dark:text-indigo-300">
                  {overview.totals.pending_activation.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-2.5">
                <p className="text-3xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  Activated (Skipped)
                </p>
                <p className="tabular mt-0.5 text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                  {overview.totals.activated.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2.5">
                <p className="text-3xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  Not Received / Failed
                </p>
                <p className="tabular mt-0.5 text-base font-extrabold text-amber-700 dark:text-amber-300">
                  {overview.totals.not_received.toLocaleString()}
                </p>
              </div>
            </div>
          )}

          {/* Audience mode + filter bar */}
          <div className="rounded-xl border border-border-subtle bg-elevated/40 p-3 space-y-3">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 min-w-0">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search college by name, code or city..."
                  className="w-full rounded-control border border-border-subtle bg-surface py-1.5 pl-8 pr-3 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter colleges by department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary focus:border-accent-primary focus:outline-none"
                >
                  <option value="">All Departments</option>
                  {(catalog?.departments ?? []).map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setOnlyPending((v) => !v)}
                  className={cn(
                    "rounded-control border px-2.5 py-1.5 text-xs font-bold transition-colors",
                    onlyPending
                      ? "border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                      : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
                  )}
                >
                  {onlyPending ? "Showing Pending Only" : "Showing All Colleges"}
                </button>

                <button
                  type="button"
                  onClick={() => void loadOverview()}
                  disabled={loading}
                  className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-surface-hover"
                >
                  <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
                  Refresh
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {MODE_OPTIONS.map((opt) => {
                const active = targetMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTargetMode(opt.id)}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-indigo-500/50 bg-indigo-500/10 shadow-xs"
                        : "border-border-subtle bg-surface hover:border-border-strong"
                    )}
                  >
                    <p className={cn("text-2xs font-extrabold", active ? "text-indigo-700 dark:text-indigo-300" : "text-primary")}>
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-snug text-text-muted">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* College list */}
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading college credential stats...
            </div>
          ) : !overview || overview.colleges.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-subtle py-10 text-center text-xs text-text-muted">
              No colleges match this filter. Try switching off &ldquo;Pending Only&rdquo; or clearing search.
            </div>
          ) : (
            <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface max-h-[420px] overflow-y-auto">
              {overview.colleges.map((col) => {
                const count = countForMode(col);
                const busy = pushingCollegeId === col.college_id;
                return (
                  <div
                    key={col.college_id}
                    className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-elevated/30 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary">
                          <Building2 className="h-3.5 w-3.5 text-accent-primary shrink-0" />
                          {col.college_name}
                        </span>
                        {col.short_code && (
                          <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-bold text-text-muted">
                            {col.short_code}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 text-text-secondary">
                          <Users className="h-3 w-3" /> {col.total_students} total
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> {col.activated} activated (skipped)
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold",
                            col.pending_activation > 0
                              ? "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300"
                              : "bg-elevated text-text-muted"
                          )}
                        >
                          <Clock className="h-3 w-3" /> {col.pending_activation} not set
                        </span>
                        {col.not_received > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">
                            {col.not_received} not received
                          </span>
                        )}
                        {(() => {
                          const pushTs = formatPushTimestamp(col.last_push_mail_at);
                          return (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold",
                                pushTs
                                  ? "bg-violet-500/10 text-violet-700 dark:text-violet-300"
                                  : "bg-elevated text-text-muted"
                              )}
                              title={pushTs ? `Exact: ${pushTs.exact}` : undefined}
                            >
                              <Mail className="h-3 w-3" />
                              {pushTs
                                ? `Last Push: ${pushTs.combined}${col.last_push_mail_count ? ` (${col.last_push_mail_count})` : ""}`
                                : "Never pushed"}
                            </span>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedCollege({ id: col.college_id, name: col.college_name })}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1.5 text-2xs font-bold text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-accent-primary" />
                        Inspect Roster
                      </button>

                      <button
                        type="button"
                        disabled={count === 0 || pushingCollegeId !== null}
                        onClick={() => void handleOneClickPush(col)}
                        className="inline-flex items-center gap-1.5 rounded-control bg-indigo-600 px-3 py-1.5 text-2xs font-bold text-white hover:bg-indigo-700 transition-colors disabled:opacity-45 cursor-pointer"
                      >
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                        <span>{count > 0 ? `Push Mail (${count})` : "All Activated"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
