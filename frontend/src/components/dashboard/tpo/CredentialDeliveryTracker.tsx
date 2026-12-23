"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Loader2, Mail, RefreshCw, Search, Send } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatPushTimestamp } from "@/lib/formatPushTime";
import { cn } from "@/lib/utils";

export type CredentialEmailStatus = "not_received" | "sent" | "failed" | "activated";

export interface CredentialSummary {
  total_students: number;
  email_sent: number;
  pending_activation?: number;
  sent_pending?: number;
  not_received: number;
  failed: number;
  activated: number;
  last_push_mail_at?: string | null;
  last_push_mail_mode?: string | null;
  last_push_mail_count?: number | null;
}

export interface CredentialStudentRow {
  id: number;
  name: string;
  email: string;
  roll_number: string | null;
  branch: string | null;
  study_year: number | null;
  last_import_id: number | null;
  email_status: CredentialEmailStatus;
  credentials_email_sent_at: string | null;
  credentials_email_error: string | null;
  must_change_password: boolean;
  is_blocked: boolean;
  last_seen_at: string | null;
  created_at: string | null;
}

interface CredentialImportOption {
  id: number;
  original_filename: string;
  successful_rows: number;
  created_at: string;
}

interface CredentialStatusResponse {
  college?: { id: number; name: string };
  summary?: CredentialSummary;
  imports?: CredentialImportOption[];
  students?: CredentialStudentRow[];
  meta?: { page: number; per_page: number; total: number; last_page: number };
}

interface CredentialDeliveryTrackerProps {
  collegeId?: number;
  collegeName: string;
  premium?: boolean;
  initialStatus?: "not_received" | "pending_activation" | "sent" | "activated" | "all";
  departmentFilter?: string;
  selectedImportId: number | null;
  onSelectImportId: (importId: number | null) => void;
  refreshKey?: number;
  onChanged?: () => void;
}

function basePath(collegeId?: number) {
  return collegeId ? `/admin/colleges/${collegeId}/students` : "/tpo/students";
}

function formatShortDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

const STATUS_TABS: { id: "not_received" | "pending_activation" | "sent" | "activated" | "all"; label: string }[] = [
  { id: "not_received", label: "Not Received" },
  { id: "pending_activation", label: "Login Not Set" },
  { id: "sent", label: "Email Sent" },
  { id: "activated", label: "Password Reset Done" },
  { id: "all", label: "All Students" },
];

export function CredentialDeliveryTracker({
  collegeId,
  collegeName,
  premium = false,
  initialStatus = "not_received",
  departmentFilter = "",
  selectedImportId,
  onSelectImportId,
  refreshKey = 0,
  onChanged,
}: CredentialDeliveryTrackerProps) {
  const [summary, setSummary] = useState<CredentialSummary | null>(null);
  const [importOptions, setImportOptions] = useState<CredentialImportOption[]>([]);
  const [students, setStudents] = useState<CredentialStudentRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<"not_received" | "pending_activation" | "sent" | "activated" | "all">(initialStatus);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [resendingAll, setResendingAll] = useState(false);
  const [pushingMode, setPushingMode] = useState<"not_received" | "pending_activation" | null>(null);
  const [resendingIds, setResendingIds] = useState<Record<number, boolean>>({});
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "warn" } | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("status", statusFilter);
      params.set("page", String(page));
      params.set("per_page", "20");
      if (selectedImportId) params.set("import_id", String(selectedImportId));
      if (departmentFilter) params.set("department", departmentFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await api.get<CredentialStatusResponse>(`${basePath(collegeId)}/credential-status?${params.toString()}`);
      if (!res || !res.summary) {
        setSummary(null);
        return;
      }
      setSummary(res.summary);
      setImportOptions(res.imports ?? []);
      setStudents(res.students ?? []);
      setLastPage(res.meta?.last_page ?? 1);
    } catch {
      // Fail soft if backend doesn't return summary yet or test mocks don't implement this endpoint.
    } finally {
      setLoading(false);
    }
  }, [collegeId, departmentFilter, page, search, selectedImportId, statusFilter]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus, refreshKey]);

  const handleBulkResend = async (mode: "not_received" | "pending_activation" = "not_received") => {
    setResendingAll(true);
    setPushingMode(mode);
    setNotice(null);
    try {
      const body: Record<string, unknown> = {};
      if (selectedImportId) body.import_id = selectedImportId;
      if (departmentFilter) body.department = departmentFilter;
      if (mode === "pending_activation") body.target_mode = "pending_activation";

      const res = await api.post<{ queued: number; summary?: CredentialSummary; message: string }>(
        `${basePath(collegeId)}/resend-credentials`,
        body
      );
      if (res.summary) setSummary(res.summary);
      setNotice({ text: res.message, tone: "ok" });
      onChanged?.();
      await fetchStatus();
    } catch (err) {
      setNotice({ text: err instanceof ApiError ? err.message : "Failed to re-send login emails.", tone: "warn" });
    } finally {
      setResendingAll(false);
      setPushingMode(null);
    }
  };

  const handleResendOne = async (student: CredentialStudentRow) => {
    setResendingIds((prev) => ({ ...prev, [student.id]: true }));
    setNotice(null);
    try {
      const res = await api.post<{
        emailed: boolean;
        student: CredentialStudentRow;
        summary?: CredentialSummary;
        message: string;
      }>(`${basePath(collegeId)}/${student.id}/resend-credentials`, {});
      if (res.summary) setSummary(res.summary);
      setNotice({ text: res.message, tone: res.emailed ? "ok" : "warn" });
      onChanged?.();
      await fetchStatus();
    } catch (err) {
      setNotice({ text: err instanceof ApiError ? err.message : `Could not re-send to ${student.email}.`, tone: "warn" });
    } finally {
      setResendingIds((prev) => ({ ...prev, [student.id]: false }));
    }
  };

  if (!summary) return null;

  const pendingActivationCount = summary.pending_activation ?? Math.max(0, summary.total_students - summary.activated);

  return (
    <div
      className={cn(
        "space-y-4 border border-border-subtle p-4",
        premium ? "rounded-2xl bg-elevated/30" : "rounded-panel bg-surface"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="flex items-center gap-2 text-xs font-bold text-primary">
            <Mail className="h-4 w-4 text-accent-primary" aria-hidden />
            <span>College Password-Setup &amp; Login Email Tracking — {collegeName}</span>
          </h4>
          <p className="mt-0.5 text-2xs text-text-muted">
            Track which students received their temporary login / password reset instructions and re-send to anyone missed.
          </p>
          {(() => {
            const pushTs = formatPushTimestamp(summary.last_push_mail_at);
            return (
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-violet-500/10 px-2.5 py-0.5 text-3xs font-semibold text-violet-700 dark:text-violet-300">
                <Clock className="h-3 w-3" />
                <span>
                  {pushTs
                    ? `Last Push Mail Sent: ${pushTs.combined}${summary.last_push_mail_count ? ` · ${summary.last_push_mail_count} student(s)` : ""}`
                    : "Last Push Mail Sent: Never pushed yet"}
                </span>
              </p>
            );
          })()}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchStatus()}
            disabled={loading}
            aria-label="Refresh email delivery status"
            className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1.5 text-2xs font-semibold text-text-secondary hover:text-primary disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
            <span>Refresh</span>
          </button>
          {summary.not_received > 0 && (
            <button
              type="button"
              onClick={() => void handleBulkResend("not_received")}
              disabled={resendingAll}
              className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary px-3 py-1.5 text-2xs font-bold text-white transition-colors hover:bg-accent-primary-hover disabled:opacity-50"
            >
              {pushingMode === "not_received" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span>Re-send to All Not Received ({summary.not_received})</span>
            </button>
          )}
          {pendingActivationCount > 0 && (
            <button
              type="button"
              onClick={() => void handleBulkResend("pending_activation")}
              disabled={resendingAll}
              title={`Send password setup push email to all ${pendingActivationCount} students who have not set their password yet (${summary.activated} already activated will be skipped).`}
              className="inline-flex items-center gap-1.5 rounded-control bg-indigo-600 px-3 py-1.5 text-2xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {pushingMode === "pending_activation" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
              <span>Push Mail to Not Activated ({pendingActivationCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* College-wise stats row */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-border-subtle bg-surface px-3 py-2">
          <p className="text-3xs font-semibold uppercase tracking-wide text-text-muted">Total Students</p>
          <p className="tabular mt-0.5 text-sm font-extrabold text-primary">{summary.total_students}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] px-3 py-2">
          <p className="text-3xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Email Sent</p>
          <p className="tabular mt-0.5 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">{summary.email_sent}</p>
        </div>
        <div
          className={cn(
            "rounded-xl border px-3 py-2",
            summary.not_received > 0
              ? "border-amber-500/30 bg-amber-500/[0.07]"
              : "border-border-subtle bg-surface"
          )}
        >
          <p className="text-3xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">Not Received</p>
          <p className="tabular mt-0.5 text-sm font-extrabold text-amber-700 dark:text-amber-300">{summary.not_received}</p>
        </div>
        <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/[0.05] px-3 py-2">
          <p className="text-3xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">Password Reset Done</p>
          <p className="tabular mt-0.5 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">{summary.activated}</p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={cn(
            "rounded-xl border px-3 py-2 text-2xs font-semibold",
            notice.tone === "ok"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300"
          )}
        >
          {notice.text}
        </div>
      )}

      {/* Filter toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-control border border-border-subtle bg-surface p-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setStatusFilter(t.id);
                setPage(1);
              }}
              className={cn(
                "rounded-control px-2.5 py-1 text-2xs font-bold transition-colors",
                statusFilter === t.id ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
              )}
            >
              {t.label}
              {t.id === "not_received" && summary.not_received > 0 ? ` (${summary.not_received})` : ""}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {importOptions.length > 0 && (
            <select
              value={selectedImportId ? String(selectedImportId) : ""}
              onChange={(e) => {
                onSelectImportId(e.target.value ? Number(e.target.value) : null);
                setPage(1);
              }}
              aria-label="Filter by CSV upload batch"
              className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-2xs text-primary focus:border-accent-primary focus:outline-none"
            >
              <option value="">All college uploads</option>
              {importOptions.map((imp) => (
                <option key={imp.id} value={imp.id}>
                  {imp.original_filename} ({formatShortDate(imp.created_at)})
                </option>
              ))}
            </select>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search student or email..."
              aria-label="Search students in email tracker"
              className="rounded-control border border-border-subtle bg-surface py-1.5 pl-7 pr-2.5 text-2xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Students list */}
      {students.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-subtle py-5 text-center text-2xs text-text-muted">
          {statusFilter === "not_received"
            ? "All imported students in this view have received their login credentials email."
            : "No students match this filter."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-subtle bg-surface">
          <table className="w-full min-w-[540px] text-left text-2xs">
            <thead className="border-b border-border-subtle bg-elevated/60 text-3xs uppercase tracking-wide text-text-muted">
              <tr>
                <th className="px-3 py-2">Student</th>
                <th className="px-3 py-2">Branch / Year</th>
                <th className="px-3 py-2">Email Delivery</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {students.map((s) => {
                const busy = !!resendingIds[s.id];
                return (
                  <tr key={s.id} className="hover:bg-elevated/30">
                    <td className="px-3 py-2">
                      <p className="font-semibold text-primary">{s.name}</p>
                      <p className="font-mono text-3xs text-text-muted">{s.email}</p>
                    </td>
                    <td className="px-3 py-2 text-text-secondary">
                      <span>{s.branch || "—"}</span>
                      {s.study_year ? <span className="ml-1.5 text-3xs text-text-muted">· Yr {s.study_year}</span> : null}
                    </td>
                    <td className="px-3 py-2">
                      {s.email_status === "activated" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold text-indigo-700 dark:text-indigo-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Reset Done
                        </span>
                      ) : s.email_status === "sent" ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Sent
                          </span>
                          {s.credentials_email_sent_at && (
                            <span className="ml-1.5 text-3xs text-text-muted">
                              {formatPushTimestamp(s.credentials_email_sent_at)?.combined ?? formatShortDate(s.credentials_email_sent_at)}
                            </span>
                          )}
                        </div>
                      ) : s.email_status === "failed" ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-3xs font-bold text-rose-700 dark:text-rose-300">
                            <AlertCircle className="h-3 w-3" />
                            Failed
                          </span>
                          {s.credentials_email_error && (
                            <p className="mt-0.5 max-w-[220px] truncate text-3xs text-rose-600 dark:text-rose-300" title={s.credentials_email_error}>
                              {s.credentials_email_error}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-3xs font-bold text-amber-800 dark:text-amber-300">
                          <Clock className="h-3 w-3" />
                          Not Received
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {!s.must_change_password ? (
                        <span className="text-3xs text-text-muted">Active</span>
                      ) : s.is_blocked ? (
                        <span className="text-3xs text-status-danger">Blocked</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleResendOne(s)}
                          disabled={busy || resendingAll}
                          className="inline-flex items-center gap-1 rounded-control border border-border-strong bg-elevated px-2.5 py-1 text-3xs font-bold text-primary transition-colors hover:border-accent-primary hover:text-accent-primary disabled:opacity-50"
                        >
                          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                          <span>Re-send</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {lastPage > 1 && (
        <div className="flex items-center justify-between text-3xs text-text-muted">
          <span>
            Page {page} of {lastPage}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="rounded-control border border-border-subtle bg-surface px-2.5 py-1 font-semibold text-primary disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              disabled={page >= lastPage}
              className="rounded-control border border-border-subtle bg-surface px-2.5 py-1 font-semibold text-primary disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
