"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  Ban,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  Mail,
  Monitor,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ToastTrigger } from "@/lib/toast";

export interface VaultProctoringPhotoMeta {
  id: number;
  interview_session_id: number | null;
  camera_source: "front_webcam" | "back_phone";
  capture_trigger: "scheduled" | "suspicious";
  suspicious_reason: string | null;
  slot_index: number | null;
  width: number;
  height: number;
  size_bytes: number;
  meta: Record<string, unknown> | null;
  captured_at: string | null;
  expires_at: string | null;
  days_remaining: number;
  interview_title?: string | null;
  stack_key?: string | null;
  series_number?: number | null;
  set_number?: number | null;
}

interface SessionRow {
  interview_session_id: number;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  score_percent: number | null;
  student: {
    id: number;
    name: string;
    email: string;
    roll_number: string | null;
    college: string | null;
    vault_ai_disqualified_at?: string | null;
    vault_ai_disqualified_reason?: string | null;
    vault_ai_extra_stacks?: number;
    vault_certificate?: {
      certificate_code: string;
      status: string;
      issued_at: string | null;
    } | null;
  } | null;
  interview: {
    id: number | null;
    title: string | null;
    stack_key: string | null;
    series_number: number | null;
    set_number: number | null;
  };
  proctoring: {
    locked: boolean;
    violation_count: number;
    integrity_uuid: string | null;
    risk_level: "low" | "medium" | "high" | "critical";
    risk_score: number;
  };
  back_phone: {
    status: string;
    is_live: boolean;
    camera_label: string | null;
    connected_at: string | null;
    last_heartbeat_at: string | null;
  } | null;
  photos: {
    total: number;
    front_scheduled: number;
    front_suspicious: number;
    back_scheduled: number;
    back_suspicious: number;
    total_bytes: number;
  };
}

interface SessionsResponse {
  summary: {
    active_sessions: number;
    connected_phones: number;
    total_photos: number;
    suspicious_photos: number;
    total_storage_kb: number;
    retention_days: number;
  };
  data: SessionRow[];
  meta: { total: number; page: number; per_page: number; last_page: number };
}

interface SessionDetailResponse {
  session: {
    interview_session_id: number;
    status: string;
    started_at: string | null;
    completed_at: string | null;
    score_percent: number | null;
    locked: boolean;
    violation_count: number;
    student: SessionRow["student"];
    interview: SessionRow["interview"];
    back_phone: {
      status: string;
      camera_label: string | null;
      device_meta: Record<string, unknown> | null;
      connected_at: string | null;
      last_heartbeat_at: string | null;
    } | null;
  };
  photos: VaultProctoringPhotoMeta[];
  violations: {
    id: number;
    type: string;
    label: string;
    strike: boolean;
    meta: Record<string, unknown> | null;
    occurred_at: string | null;
  }[];
}

const fmtDateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
      })
    : "—";

const fmtKb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

const REASON_LABEL = (r: string | null) => (r ? r.replace(/_/g, " ") : "suspicious activity");

/**
 * Superadmin master tab for Vault AI Interview Dual-Camera Proctoring:
 * Lists every Vault AI interview session with front + back phone camera status, suspicious snapshot counts,
 * and an inspection drawer showing all compressed DB-stored photos (with 30-day auto-expiry tracking).
 */
export function VaultProctoringPanel({ triggerToast }: { triggerToast?: ToastTrigger }) {
  const [data, setData] = useState<SessionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [onlySuspicious, setOnlySuspicious] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [confirmDeleteAllGlobal, setConfirmDeleteAllGlobal] = useState(false);
  const [deletingAllGlobal, setDeletingAllGlobal] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "20" });
      if (debounced) qs.set("search", debounced);
      if (statusFilter) qs.set("status", statusFilter);
      if (onlySuspicious) qs.set("only_suspicious", "1");
      setData(await api.get<SessionsResponse>(`/superadmin/vault-proctoring/sessions?${qs.toString()}`));
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Couldn't load Vault AI proctoring sessions.";
      setError(msg);
      triggerToast?.(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [page, debounced, statusFilter, onlySuspicious, triggerToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <div className="rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-primary flex items-center gap-2">
              <Camera className="h-4 w-4 text-accent-primary" /> Vault &amp; Mock AI Dual-Camera Proctoring
            </h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Compressed snapshots captured every 30s from both the candidate&apos;s laptop webcam &amp; QR-paired back phone camera, plus instant dual-camera captures on every suspicious event. Auto-purged from DB after {summary?.retention_days ?? 30} days.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {summary && summary.total_photos > 0 && (
              confirmDeleteAllGlobal ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-status-danger/40 bg-status-danger/10 px-2.5 py-1 text-3xs font-bold text-status-danger">
                  <span>Delete all {summary.total_photos} photos across all users?</span>
                  <button
                    type="button"
                    disabled={deletingAllGlobal}
                    onClick={async () => {
                      setDeletingAllGlobal(true);
                      try {
                        const res = await api.delete<{ deleted_count: number }>("/superadmin/vault-proctoring/photos");
                        triggerToast?.(`Deleted ${res.deleted_count} Vault proctoring photo(s).`, "success");
                        setConfirmDeleteAllGlobal(false);
                        void load();
                      } catch (err) {
                        triggerToast?.(err instanceof ApiError ? err.message : "Could not delete photos.", "error");
                      } finally {
                        setDeletingAllGlobal(false);
                      }
                    }}
                    className="rounded-full bg-status-danger px-2 py-0.5 text-white hover:opacity-90 disabled:opacity-60"
                  >
                    {deletingAllGlobal ? "Deleting…" : "Yes, Delete All"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAllGlobal(false)}
                    className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-text-muted hover:text-primary"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAllGlobal(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-status-danger/35 bg-status-danger/10 px-3 py-1 text-3xs font-bold text-status-danger hover:bg-status-danger/20"
                >
                  <Trash2 className="h-3 w-3" /> Delete All Photos
                </button>
              )
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-elevated px-3 py-1 text-3xs font-bold text-text-secondary">
              <Clock className="h-3 w-3 text-accent-primary" /> 30-Day Auto-Delete Active
            </span>
          </div>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            ["Active Vault Sessions", summary.active_sessions, "text-primary"],
            ["Back Phones Live", summary.connected_phones, "text-status-success"],
            ["Suspicious Photos", summary.suspicious_photos, "text-status-danger"],
            ["Total Photos Stored", summary.total_photos, "text-primary"],
            ["DB Photo Footprint", `${summary.total_storage_kb} KB`, "text-accent-primary"],
          ].map(([label, val, tone]) => (
            <div key={String(label)} className="rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle">
              <div className="text-3xs font-bold uppercase tracking-wider text-text-muted">{label}</div>
              <div className={cn("mt-1.5 font-mono text-2xl font-black", tone)}>{val}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, email, roll no."
              className="h-9 w-64 rounded-control border border-border-subtle bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter status"
            className="h-9 rounded-control border border-border-subtle bg-surface px-2.5 text-xs text-primary focus:border-accent-primary focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="locked">Proctoring Locked</option>
          </select>

          <label className="inline-flex h-9 items-center gap-2 rounded-control border border-border-subtle bg-surface px-3 text-xs font-semibold text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={onlySuspicious}
              onChange={(e) => {
                setOnlySuspicious(e.target.checked);
                setPage(1);
              }}
            />
            Suspicious only
          </label>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="h-9 rounded-control border border-border-strong bg-elevated px-3 text-2xs font-bold text-primary hover:bg-surface-hover"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-panel border border-status-danger/25 bg-status-danger/10 p-4 text-xs text-status-danger">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 rounded-panel border border-border-subtle bg-surface p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading Vault proctoring sessions…
        </div>
      ) : data && data.data.length === 0 ? (
        <div className="rounded-panel border border-dashed border-border-strong bg-surface p-10 text-center text-xs text-text-muted">
          No Vault AI proctoring sessions match your filters yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-panel border border-border-subtle bg-surface shadow-subtle">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border-subtle bg-elevated/50 text-left text-3xs font-bold uppercase tracking-wider text-text-muted">
                <th className="py-2.5 pl-4 pr-3">Student</th>
                <th className="py-2.5 pr-3">Interview / Set</th>
                <th className="py-2.5 pr-3">Back Phone</th>
                <th className="py-2.5 pr-3">Front Cam Photos</th>
                <th className="py-2.5 pr-3">Back Phone Photos</th>
                <th className="py-2.5 pr-3">Risk / Strikes</th>
                <th className="py-2.5 pr-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody>
              {data?.data.map((row) => {
                const suspiciousTotal = row.photos.front_suspicious + row.photos.back_suspicious;
                return (
                  <tr key={row.interview_session_id} className="border-b border-border-subtle last:border-0 hover:bg-surface-hover/30">
                    <td className="py-3 pl-4 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-primary">{row.student?.name ?? "Unknown"}</span>
                        {row.student?.vault_ai_disqualified_at && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-status-danger/15 px-2 py-0.5 text-[10px] font-extrabold text-status-danger">
                            <Ban className="h-2.5 w-2.5" /> Disqualified (Score 0%)
                          </span>
                        )}
                        {!row.student?.vault_ai_disqualified_at && row.student?.vault_certificate?.status === "verified" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-300">
                            <Award className="h-2.5 w-2.5" /> Cert · {row.student.vault_certificate.certificate_code}
                          </span>
                        )}
                      </div>
                      <div className="text-2xs text-text-muted">
                        {[row.student?.roll_number, row.student?.college, row.student?.email].filter(Boolean).join(" · ")}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-primary line-clamp-1">{row.interview.title ?? "AI Interview"}</div>
                      <div className="text-3xs text-text-muted">
                        {row.interview.series_number ? `Series ${row.interview.series_number} · Set ${row.interview.set_number}` : row.status} · {fmtDateTime(row.started_at)}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      {row.back_phone ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-bold",
                            row.back_phone.is_live
                              ? "bg-status-success/15 text-status-success"
                              : row.back_phone.status === "completed"
                                ? "bg-elevated text-text-secondary"
                                : "bg-status-warning/15 text-status-warning"
                          )}
                        >
                          <Smartphone className="h-3 w-3" />
                          {row.back_phone.is_live ? "Live" : row.back_phone.status}
                        </span>
                      ) : (
                        <span className="text-3xs text-text-muted">Not paired</span>
                      )}
                    </td>
                    <td className="py-3 pr-3 font-mono text-2xs">
                      <span className="text-primary font-bold">{row.photos.front_scheduled}</span> random
                      {row.photos.front_suspicious > 0 && (
                        <span className="ml-1.5 rounded bg-status-danger/15 px-1.5 py-0.5 text-3xs font-bold text-status-danger">
                          +{row.photos.front_suspicious} alert
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 font-mono text-2xs">
                      <span className="text-primary font-bold">{row.photos.back_scheduled}</span> random
                      {row.photos.back_suspicious > 0 && (
                        <span className="ml-1.5 rounded bg-status-danger/15 px-1.5 py-0.5 text-3xs font-bold text-status-danger">
                          +{row.photos.back_suspicious} alert
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-3xs font-bold uppercase",
                            row.proctoring.locked || suspiciousTotal > 0 || row.proctoring.violation_count > 0
                              ? "bg-status-danger/15 text-status-danger"
                              : "bg-status-success/15 text-status-success"
                          )}
                        >
                          {row.proctoring.locked ? "Locked" : `${row.proctoring.violation_count}/3 strikes`}
                        </span>
                        <span className="text-3xs text-text-muted font-mono">{fmtKb(row.photos.total_bytes)}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedSessionId(row.interview_session_id)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-control border px-2.5 py-1.5 text-2xs font-bold transition-colors",
                          suspiciousTotal > 0 && !row.student?.vault_ai_disqualified_at
                            ? "border-status-danger/40 bg-status-danger/10 text-status-danger hover:bg-status-danger/20"
                            : "border-border-strong bg-elevated text-primary hover:bg-surface-hover"
                        )}
                      >
                        <Eye className="h-3.5 w-3.5" /> Review Photos ({row.photos.total})
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && data.meta.last_page > 1 && (
        <div className="flex items-center justify-between text-2xs text-text-muted">
          <span>
            {data.meta.total} sessions · page {data.meta.page} of {data.meta.last_page}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-control border border-border-subtle px-3 py-1 font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= data.meta.last_page}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-control border border-border-subtle px-3 py-1 font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {selectedSessionId !== null && (
        <SessionInspectionDrawer
          sessionId={selectedSessionId}
          onClose={() => setSelectedSessionId(null)}
          onDisqualified={(msg) => {
            triggerToast?.(msg, "success");
            void load();
          }}
          onPhotosChanged={(msg) => {
            if (msg) triggerToast?.(msg, "success");
            void load();
          }}
        />
      )}
    </div>
  );
}

/**
 * Reusable photo gallery block used inside `UserManageDrawer` -> `Vault AI` tab
 * so Superadmin can also review a student's dual-camera photos straight from their profile drawer.
 */
export function StudentVaultProctoringPhotos({
  studentId,
  refreshKey,
  onDisqualified,
  onPhotosChanged,
}: {
  studentId: number;
  refreshKey?: unknown;
  onDisqualified?: () => void;
  onPhotosChanged?: () => void;
}) {
  const [photos, setPhotos] = useState<VaultProctoringPhotoMeta[] | null>(null);
  const [studentMeta, setStudentMeta] = useState<{
    id: number;
    name: string;
    email: string;
    vault_ai_score: number | null;
    vault_ai_disqualified_at: string | null;
    vault_ai_disqualified_reason: string | null;
  } | null>(null);
  const [retentionDays, setRetentionDays] = useState(30);
  const [filter, setFilter] = useState<"all" | "suspicious" | "front_webcam" | "back_phone">("all");
  const [showDisqualify, setShowDisqualify] = useState(false);
  const [reason, setReason] = useState("");
  const [customMessage, setCustomMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [deletingPhotoId, setDeletingPhotoId] = useState<number | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);

  const loadStudentPhotos = useCallback(() => {
    api
      .get<{
        student?: {
          id: number;
          name: string;
          email: string;
          vault_ai_score: number | null;
          vault_ai_disqualified_at: string | null;
          vault_ai_disqualified_reason: string | null;
        };
        photos: VaultProctoringPhotoMeta[];
        retention_days: number;
      }>(`/superadmin/vault-proctoring/students/${studentId}`)
      .then((res) => {
        setPhotos(Array.isArray(res?.photos) ? res.photos : []);
        if (res?.student) setStudentMeta(res.student);
        setRetentionDays(res?.retention_days || 30);
      })
      .catch(() => {
        setPhotos([]);
      });
  }, [studentId]);

  useEffect(() => {
    loadStudentPhotos();
  }, [loadStudentPhotos, refreshKey]);

  const handleDeletePhoto = async (photoId: number) => {
    setDeletingPhotoId(photoId);
    setErrMsg(null);
    try {
      await api.delete(`/superadmin/vault-proctoring/photos/${photoId}`);
      setPhotos((prev) => (prev ? prev.filter((p) => p.id !== photoId) : prev));
      onPhotosChanged?.();
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : "Could not delete photo.");
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const handleDeleteAllStudentPhotos = async () => {
    if (deletingAll) return;
    setDeletingAll(true);
    setErrMsg(null);
    try {
      await api.delete(`/superadmin/vault-proctoring/students/${studentId}/photos`);
      setPhotos([]);
      setConfirmDeleteAll(false);
      onPhotosChanged?.();
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : "Could not delete student photos.");
    } finally {
      setDeletingAll(false);
    }
  };

  const handleDisqualifyFromPhotos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5 || busy) return;
    setBusy(true);
    setErrMsg(null);
    try {
      await api.post(`/superadmin/vault-ai/students/${studentId}/disqualify`, {
        reason: reason.trim(),
        ...(customMessage.trim() ? { custom_message: customMessage.trim() } : {}),
      });
      setShowDisqualify(false);
      setReason("");
      setCustomMessage("");
      loadStudentPhotos();
      onDisqualified?.();
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : "Could not disqualify student.");
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    if (!photos) return [];
    if (filter === "suspicious") return photos.filter((p) => p.capture_trigger === "suspicious");
    if (filter === "front_webcam") return photos.filter((p) => p.camera_source === "front_webcam");
    if (filter === "back_phone") return photos.filter((p) => p.camera_source === "back_phone");
    return photos;
  }, [photos, filter]);

  if (photos === null) {
    return <div className="h-24 animate-pulse rounded-panel bg-elevated" />;
  }

  return (
    <section aria-label="Vault Dual-Camera Proctoring Photos" className="rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-primary flex items-center gap-1.5">
            <Camera className="h-4 w-4 text-accent-primary" /> Dual-Camera Proctoring Snapshots
          </h3>
          <p className="text-3xs text-text-muted">
            Front webcam + back phone camera compressed photos ({photos.length} stored · auto-deleted after {retentionDays} days).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!studentMeta?.vault_ai_disqualified_at ? (
            <button
              type="button"
              onClick={() => setShowDisqualify((v) => !v)}
              className="inline-flex items-center gap-1 rounded-control border border-status-danger/45 bg-status-danger/10 px-2.5 py-1 text-3xs font-extrabold text-status-danger hover:bg-status-danger/20"
            >
              <Ban className="h-3 w-3" /> Disqualify (Score → 0 &amp; Email)
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-status-danger/15 px-2.5 py-0.5 text-[10px] font-extrabold text-status-danger">
              <Ban className="h-3 w-3" /> Disqualified · Score 0%
            </span>
          )}

          {photos.length > 0 && (
            <>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["all", `All (${photos.length})`],
                    ["suspicious", `Alerts (${photos.filter((p) => p.capture_trigger === "suspicious").length})`],
                    ["front_webcam", "Front Cam"],
                    ["back_phone", "Back Phone"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={cn(
                      "rounded-control px-2.5 py-1 text-3xs font-bold transition-colors",
                      filter === key ? "bg-accent-primary text-white" : "bg-elevated text-text-secondary hover:text-primary"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {confirmDeleteAll ? (
                <div className="inline-flex items-center gap-1 rounded-control border border-status-danger/40 bg-status-danger/10 px-2 py-1 text-3xs font-bold text-status-danger">
                  <button
                    type="button"
                    disabled={deletingAll}
                    onClick={() => void handleDeleteAllStudentPhotos()}
                    className="rounded bg-status-danger px-2 py-0.5 text-white hover:opacity-90 disabled:opacity-60"
                  >
                    {deletingAll ? "Deleting…" : `Confirm Delete (${photos.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(false)}
                    className="px-1.5 text-text-muted hover:text-primary"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAll(true)}
                  className="inline-flex items-center gap-1 rounded-control border border-status-danger/35 bg-surface px-2.5 py-1 text-3xs font-bold text-status-danger hover:bg-status-danger/10"
                >
                  <Trash2 className="h-3 w-3" /> Delete All
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {errMsg && !showDisqualify && (
        <p role="alert" className="text-2xs font-semibold text-status-danger">{errMsg}</p>
      )}

      {showDisqualify && !studentMeta?.vault_ai_disqualified_at && (
        <form onSubmit={handleDisqualifyFromPhotos} className="rounded-control border border-status-danger/30 bg-status-danger/[0.04] p-3 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              "Mobile phone or cheating device visible in proctoring photos",
              "Another person helping candidate visible in front/back photos",
              "Candidate looking away continuously / suspicious environment",
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="rounded-full border border-border-subtle bg-elevated px-2.5 py-0.5 text-[10px] font-semibold text-text-secondary hover:border-accent-primary hover:text-primary"
              >
                {preset}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            required
            minLength={5}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for disqualification (sets Vault AI score to 0 and kept in audit log)…"
            className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-status-danger"
          />
          <div className="rounded-control border border-amber-500/35 bg-amber-500/[0.06] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`gallery-disqualify-msg-${studentId}`} className="text-[11px] font-bold text-primary">
                Exact Disqualification Message <span className="text-amber-600 dark:text-amber-300">(Highlighted in Email)</span>
              </label>
              <span className="text-[10px] font-mono text-text-muted">{customMessage.length}/2000</span>
            </div>
            <textarea
              id={`gallery-disqualify-msg-${studentId}`}
              rows={2}
              maxLength={2000}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder="Write the exact message you want highlighted in the student's disqualification email (optional)…"
              className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs text-primary outline-none focus:border-amber-500"
            />
          </div>
          {errMsg && <p role="alert" className="text-2xs font-semibold text-status-danger">{errMsg}</p>}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDisqualify(false)}
              className="rounded-control border border-border-subtle px-3 py-1 text-2xs font-semibold text-text-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || reason.trim().length < 5}
              className="inline-flex items-center gap-1 rounded-control bg-status-danger px-3 py-1.5 text-2xs font-bold text-white disabled:opacity-50"
            >
              {busy && <Loader2 className="h-3 w-3 animate-spin" />}
              Disqualify, Set Score 0 &amp; Email
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <p className="rounded-control border border-dashed border-border-subtle p-4 text-center text-2xs text-text-muted">
          No dual-camera proctoring photos recorded for this student in the last {retentionDays} days.
        </p>
      ) : (
        <PhotoGalleryGrid
          photos={filtered}
          onDeletePhoto={handleDeletePhoto}
          deletingPhotoId={deletingPhotoId}
        />
      )}
    </section>
  );
}

function SessionInspectionDrawer({
  sessionId,
  onClose,
  onDisqualified,
  onPhotosChanged,
}: {
  sessionId: number;
  onClose: () => void;
  onDisqualified?: (message: string) => void;
  onPhotosChanged?: (message?: string) => void;
}) {
  const [detail, setDetail] = useState<SessionDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "suspicious" | "front_webcam" | "back_phone">("all");
  const [showDisqualifyForm, setShowDisqualifyForm] = useState(false);
  const [disqualifyReason, setDisqualifyReason] = useState("");
  const [disqualifyCustomMessage, setDisqualifyCustomMessage] = useState("");
  const [disqualifying, setDisqualifying] = useState(false);
  const [disqualifyError, setDisqualifyError] = useState<string | null>(null);
  const [disqualifiedDone, setDisqualifiedDone] = useState<string | null>(null);
  const [sendingCert, setSendingCert] = useState(false);
  const [sentCertNotice, setSentCertNotice] = useState<string | null>(null);
  const [showExtraChanceForm, setShowExtraChanceForm] = useState(false);
  const [extraChanceNote, setExtraChanceNote] = useState("");
  const [grantingChance, setGrantingChance] = useState(false);
  const [extraChanceNotice, setExtraChanceNotice] = useState<string | null>(null);
  const [deletingPhotoId, setDeletingPhotoId] = useState<number | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);

  const handleDeleteSessionPhoto = async (photoId: number) => {
    setDeletingPhotoId(photoId);
    try {
      await api.delete(`/superadmin/vault-proctoring/photos/${photoId}`);
      setDetail((prev) => (prev ? { ...prev, photos: prev.photos.filter((p) => p.id !== photoId) } : prev));
      onPhotosChanged?.("Photo deleted from Vault proctoring database.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete photo.");
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const handleDeleteAllSessionPhotos = async () => {
    if (deletingAll) return;
    setDeletingAll(true);
    try {
      const res = await api.delete<{ deleted_count: number }>(`/superadmin/vault-proctoring/sessions/${sessionId}/photos`);
      setDetail((prev) => (prev ? { ...prev, photos: [] } : prev));
      setConfirmDeleteAll(false);
      onPhotosChanged?.(`Deleted all ${res.deleted_count} photo(s) from this session.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete session photos.");
    } finally {
      setDeletingAll(false);
    }
  };

  const handleSendCertificate = async () => {
    const student = detail?.session.student;
    if (!student || sendingCert) return;
    setSendingCert(true);
    setDisqualifyError(null);
    setSentCertNotice(null);
    try {
      const res = await api.post<{ message: string; certificate: { certificate_code: string; status: string; issued_at: string | null } }>(
        `/superadmin/vault-ai/students/${student.id}/send-certificate`,
        {
          interview_session_id: detail.session.interview_session_id,
          stack_key: detail.session.interview.stack_key ?? undefined,
          score_percent: detail.session.score_percent ?? undefined,
        }
      );
      setSentCertNotice(res.message);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              session: {
                ...prev.session,
                student: prev.session.student
                  ? { ...prev.session.student, vault_certificate: res.certificate }
                  : null,
              },
            }
          : prev
      );
      onPhotosChanged?.(res.message);
    } catch (err) {
      setDisqualifyError(err instanceof ApiError ? err.message : "Could not send certificate.");
    } finally {
      setSendingCert(false);
    }
  };

  const handleGrantExtraChance = async (e: React.FormEvent) => {
    e.preventDefault();
    const student = detail?.session.student;
    if (!student || grantingChance) return;
    setGrantingChance(true);
    setDisqualifyError(null);
    try {
      const res = await api.post<{ extra_chance_meta?: { email_sent: boolean; total_extra_stacks: number } }>(
        `/superadmin/vault-ai/students/${student.id}/grant-extra-chance`,
        {
          stack_key: detail.session.interview.stack_key ?? undefined,
          reason: "Approved re-access & +1 extra Vault AI Interview chance from proctoring review",
          ...(extraChanceNote.trim() ? { custom_note: extraChanceNote.trim() } : {}),
        }
      );
      setDisqualifiedDone(null);
      setShowExtraChanceForm(false);
      setExtraChanceNote("");
      const emailPart = res.extra_chance_meta?.email_sent ? " & motivational email sent" : "";
      const msg = `${student.name} reinstated with +1 extra Vault AI Interview chance${emailPart}!`;
      setExtraChanceNotice(msg);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              session: {
                ...prev.session,
                locked: false,
                student: prev.session.student
                  ? {
                      ...prev.session.student,
                      vault_ai_disqualified_at: null,
                      vault_ai_disqualified_reason: null,
                      vault_ai_extra_stacks: (prev.session.student.vault_ai_extra_stacks ?? 0) + 1,
                    }
                  : null,
              },
            }
          : prev
      );
      onPhotosChanged?.(msg);
    } catch (err) {
      setDisqualifyError(err instanceof ApiError ? err.message : "Could not grant extra chance.");
    } finally {
      setGrantingChance(false);
    }
  };

  const handleDisqualify = async (e: React.FormEvent) => {
    e.preventDefault();
    const student = detail?.session.student;
    if (!student || disqualifyReason.trim().length < 5 || disqualifying) return;
    setDisqualifying(true);
    setDisqualifyError(null);
    try {
      await api.post(`/superadmin/vault-ai/students/${student.id}/disqualify`, {
        reason: disqualifyReason.trim(),
        ...(disqualifyCustomMessage.trim() ? { custom_message: disqualifyCustomMessage.trim() } : {}),
        interview_session_id: detail.session.interview_session_id,
        stack_key: detail.session.interview.stack_key ?? undefined,
      });
      const reasonText = disqualifyReason.trim();
      setDisqualifiedDone(reasonText);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              session: {
                ...prev.session,
                locked: true,
                student: prev.session.student
                  ? {
                      ...prev.session.student,
                      vault_ai_disqualified_at: new Date().toISOString(),
                      vault_ai_disqualified_reason: reasonText,
                    }
                  : null,
              },
            }
          : prev
      );
      setShowDisqualifyForm(false);
      onDisqualified?.(`${student.name} disqualified & immediate email notification dispatched.`);
    } catch (err) {
      setDisqualifyError(err instanceof ApiError ? err.message : "Could not disqualify student.");
    } finally {
      setDisqualifying(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get<SessionDetailResponse>(`/superadmin/vault-proctoring/sessions/${sessionId}`)
      .then((d) => !cancelled && setDetail(d))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "Failed to load session photos."));
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const filteredPhotos = useMemo(() => {
    const list = detail?.photos ?? [];
    if (filter === "suspicious") return list.filter((p) => p.capture_trigger === "suspicious");
    if (filter === "front_webcam") return list.filter((p) => p.camera_source === "front_webcam");
    if (filter === "back_phone") return list.filter((p) => p.camera_source === "back_phone");
    return list;
  }, [detail?.photos, filter]);

  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-black/55" onClick={onClose} role="presentation">
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Vault Proctoring Photo Inspection"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-4xl flex-col overflow-hidden border-l border-border-strong bg-background shadow-card"
      >
        <header className="flex items-start justify-between gap-3 border-b border-border-subtle p-4">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-primary">
              {detail?.session.student?.name ?? "Vault Session"} — Dual-Camera Evidence
            </h3>
            <p className="truncate text-2xs text-text-muted">
              {detail?.session.interview.title ?? ""} {detail?.session.student?.email ? `· ${detail.session.student.email}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {detail?.session.student && !detail.session.student.vault_ai_disqualified_at && !disqualifiedDone && (
              <>
                <button
                  type="button"
                  disabled={sendingCert}
                  onClick={() => void handleSendCertificate()}
                  className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3 py-1.5 text-2xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {sendingCert ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {detail.session.student.vault_certificate?.status === "verified" ? "Resend Certificate" : "Send Certificate"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDisqualifyForm(true)}
                  className="inline-flex items-center gap-1.5 rounded-control border border-status-danger/45 bg-status-danger/10 px-3 py-1.5 text-2xs font-extrabold text-status-danger hover:bg-status-danger/20"
                >
                  <Ban className="h-3.5 w-3.5" /> Disqualify (Score → 0)
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-control p-1.5 text-text-muted hover:bg-elevated hover:text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {error && (
          <div role="alert" className="m-4 rounded-panel border border-status-danger/25 bg-status-danger/10 p-3 text-xs text-status-danger">
            {error}
          </div>
        )}

        {!detail && !error && (
          <div className="flex flex-1 items-center justify-center gap-2 text-xs text-text-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading dual-camera evidence…
          </div>
        )}

        {detail && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-control border border-border-subtle bg-surface p-3">
                <div className="text-3xs font-bold uppercase text-text-muted">Front Cam</div>
                <div className="mt-1 text-xs font-extrabold text-primary">
                  {detail.photos.filter((p) => p.camera_source === "front_webcam").length} photos
                </div>
              </div>
              <div className="rounded-control border border-border-subtle bg-surface p-3">
                <div className="text-3xs font-bold uppercase text-text-muted">Back Phone Cam</div>
                <div className="mt-1 text-xs font-extrabold text-primary">
                  {detail.photos.filter((p) => p.camera_source === "back_phone").length} photos
                </div>
              </div>
              <div className="rounded-control border border-border-subtle bg-surface p-3">
                <div className="text-3xs font-bold uppercase text-text-muted">Suspicious Captures</div>
                <div className="mt-1 text-xs font-extrabold text-status-danger">
                  {detail.photos.filter((p) => p.capture_trigger === "suspicious").length} alerts
                </div>
              </div>
              <div className="rounded-control border border-border-subtle bg-surface p-3">
                <div className="text-3xs font-bold uppercase text-text-muted">Back Phone Device</div>
                <div className="mt-1 truncate text-xs font-bold text-primary">
                  {detail.session.back_phone?.camera_label ?? detail.session.back_phone?.status ?? "Not paired"}
                </div>
              </div>
            </div>

            {detail.session.student && (
              <div className="rounded-panel border border-border-subtle bg-surface p-3.5 space-y-2.5">
                {sentCertNotice && (
                  <div className="flex items-center justify-between gap-2 rounded-control border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-2xs font-bold text-emerald-700 dark:text-emerald-300">
                    <span>{sentCertNotice}</span>
                    {detail.session.student.vault_certificate && (
                      <a
                        href={`/verify?id=${encodeURIComponent(detail.session.student.vault_certificate.certificate_code)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        View Certificate
                      </a>
                    )}
                  </div>
                )}

                {extraChanceNotice && (
                  <div className="rounded-control border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-2xs font-bold text-emerald-700 dark:text-emerald-300">
                    {extraChanceNotice}
                  </div>
                )}

                {detail.session.student.vault_ai_disqualified_at || disqualifiedDone ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs text-status-danger">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-extrabold">Student Disqualified · Vault AI Score Set to 0% (Email Dispatched)</p>
                          <p className="mt-0.5 text-text-secondary">
                            <strong>Reason:</strong> {disqualifiedDone ?? detail.session.student.vault_ai_disqualified_reason}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowExtraChanceForm((v) => !v)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-control bg-emerald-600 px-3.5 py-2 text-2xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Grant Re-Access &amp; +1 Extra Chance
                      </button>
                    </div>

                    {showExtraChanceForm && (
                      <form onSubmit={handleGrantExtraChance} className="space-y-2.5 rounded-control border border-emerald-500/35 bg-emerald-500/[0.06] p-3">
                        <p className="text-2xs font-bold text-primary flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                          Restore interview access, grant +1 bonus attempt slot, and send encouraging email to {detail.session.student.name}
                        </p>
                        <textarea
                          rows={2}
                          maxLength={1500}
                          value={extraChanceNote}
                          onChange={(e) => setExtraChanceNote(e.target.value)}
                          placeholder="Optional personal note to include in their extra-chance email (e.g. Verified room photo — please ensure your phone camera stays unobstructed next time)…"
                          className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs text-primary outline-none focus:border-emerald-500"
                        />
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowExtraChanceForm(false)}
                            className="rounded-control border border-border-subtle bg-surface px-3 py-1.5 text-2xs font-semibold text-text-muted hover:text-primary"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={grantingChance}
                            className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3.5 py-1.5 text-2xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {grantingChance ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />}
                            Confirm Re-Access (+1 Chance) &amp; Email
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-text-secondary">
                      {detail.session.student.vault_certificate?.status === "verified" ? (
                        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-300">
                          <Award className="h-4 w-4" /> Verified Certificate Issued:{" "}
                          <a
                            href={`/verify?id=${encodeURIComponent(detail.session.student.vault_certificate.certificate_code)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono underline"
                          >
                            {detail.session.student.vault_certificate.certificate_code}
                          </a>
                        </span>
                      ) : (
                        <span>Photos look clean? Issue their verified Vault AI certificate directly, or disqualify if misconduct is found.</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={sendingCert}
                        onClick={() => void handleSendCertificate()}
                        className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3 py-1.5 text-2xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {sendingCert ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Award className="h-3.5 w-3.5" />}
                        {detail.session.student.vault_certificate?.status === "verified" ? "Resend Certificate" : "Send Certificate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDisqualifyForm((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-control border border-status-danger/40 bg-status-danger/10 px-3 py-1.5 text-2xs font-bold text-status-danger hover:bg-status-danger/20"
                      >
                        <Ban className="h-3.5 w-3.5" /> Disqualify (Set Score 0 &amp; Email)
                      </button>
                    </div>
                  </div>
                )}

                {showDisqualifyForm && (
                  <form onSubmit={handleDisqualify} className="space-y-2.5 border-t border-border-subtle pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "Unauthorized mobile phone or secondary screen visible in back-camera photos",
                        "Another person or external coaching caught on camera during interview",
                        "Candidate identity mismatch / impersonation detected across captures",
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setDisqualifyReason(preset)}
                          className="rounded-full border border-border-subtle bg-elevated px-2.5 py-1 text-[10px] font-semibold text-text-secondary hover:border-accent-primary hover:text-primary"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      required
                      minLength={5}
                      maxLength={500}
                      value={disqualifyReason}
                      onChange={(e) => setDisqualifyReason(e.target.value)}
                      placeholder="Describe what suspicious activity was caught in the front/back photos (audit reason)…"
                      className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-status-danger"
                    />
                    <div className="rounded-control border border-amber-500/35 bg-amber-500/[0.06] p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor={`session-disqualify-msg-${sessionId}`} className="text-2xs font-bold text-primary">
                          Exact Disqualification Message <span className="text-amber-600 dark:text-amber-300">(Highlighted in Email)</span>
                        </label>
                        <span className="text-[10px] font-mono text-text-muted">{disqualifyCustomMessage.length}/2000</span>
                      </div>
                      <textarea
                        id={`session-disqualify-msg-${sessionId}`}
                        rows={3}
                        maxLength={2000}
                        value={disqualifyCustomMessage}
                        onChange={(e) => setDisqualifyCustomMessage(e.target.value)}
                        placeholder={`Write the exact message you want highlighted in the email to ${detail.session.student.name} (optional — e.g. specific timestamp, device visible, or violation note)…`}
                        className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs text-primary outline-none focus:border-amber-500"
                      />
                      <p className="text-[11px] text-text-muted">
                        This exact text is placed inside a highlighted callout box at the top of the disqualification email.
                      </p>
                    </div>
                    {disqualifyError && (
                      <p role="alert" className="text-2xs font-semibold text-status-danger">{disqualifyError}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
                        <Mail className="h-3 w-3" /> Sets Vault AI score to 0 &amp; emails {detail.session.student.email} immediately
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDisqualifyForm(false)}
                          className="rounded-control border border-border-subtle px-3 py-1.5 text-2xs font-semibold text-text-muted hover:text-primary"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={disqualifying || disqualifyReason.trim().length < 5}
                          className="inline-flex items-center gap-1.5 rounded-control bg-status-danger px-3.5 py-1.5 text-2xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          {disqualifying && <Loader2 className="h-3 w-3 animate-spin" />}
                          Confirm Disqualify, Score 0 &amp; Email
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            )}

            {detail.violations.length > 0 && (
              <div className="rounded-panel border border-status-warning/30 bg-status-warning/[0.06] p-3.5 space-y-2">
                <h4 className="text-3xs font-bold uppercase tracking-wider text-status-warning flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5" /> Proctoring Violations Logged ({detail.violations.length})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {detail.violations.map((v) => (
                    <span
                      key={v.id}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-control px-2 py-1 text-3xs font-semibold border",
                        v.strike
                          ? "border-status-danger/30 bg-status-danger/10 text-status-danger"
                          : "border-border-subtle bg-surface text-text-secondary"
                      )}
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {v.label} · {fmtDateTime(v.occurred_at)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", `All Photos (${detail.photos.length})`],
                    ["suspicious", `Suspicious Only (${detail.photos.filter((p) => p.capture_trigger === "suspicious").length})`],
                    ["front_webcam", `Front Webcam (${detail.photos.filter((p) => p.camera_source === "front_webcam").length})`],
                    ["back_phone", `Back Phone (${detail.photos.filter((p) => p.camera_source === "back_phone").length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={cn(
                      "rounded-control px-3 py-1.5 text-2xs font-bold transition-colors",
                      filter === key ? "bg-accent-primary text-white" : "bg-surface text-text-secondary hover:text-primary border border-border-subtle"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {detail.photos.length > 0 && (
                confirmDeleteAll ? (
                  <div className="inline-flex items-center gap-1.5 rounded-control border border-status-danger/40 bg-status-danger/10 px-2.5 py-1 text-2xs font-bold text-status-danger">
                    <span>Delete all {detail.photos.length}?</span>
                    <button
                      type="button"
                      disabled={deletingAll}
                      onClick={() => void handleDeleteAllSessionPhotos()}
                      className="rounded bg-status-danger px-2 py-0.5 text-white hover:opacity-90 disabled:opacity-60"
                    >
                      {deletingAll ? "Deleting…" : "Yes, Delete All"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAll(false)}
                      className="px-1.5 text-text-muted hover:text-primary"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(true)}
                    className="inline-flex items-center gap-1.5 rounded-control border border-status-danger/40 bg-status-danger/10 px-3 py-1.5 text-2xs font-bold text-status-danger hover:bg-status-danger/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete All Photos
                  </button>
                )
              )}
            </div>

            {filteredPhotos.length === 0 ? (
              <p className="py-10 text-center text-xs text-text-muted">No photos match this filter.</p>
            ) : (
              <PhotoGalleryGrid
                photos={filteredPhotos}
                onDeletePhoto={handleDeleteSessionPhoto}
                deletingPhotoId={deletingPhotoId}
              />
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function PhotoGalleryGrid({
  photos,
  onDeletePhoto,
  deletingPhotoId,
}: {
  photos: VaultProctoringPhotoMeta[];
  onDeletePhoto?: (photoId: number) => Promise<void> | void;
  deletingPhotoId?: number | null;
}) {
  const [urls, setUrls] = useState<Record<number, string | "gone">>({});
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const madeRef = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const item of photos) {
        if (cancelled) return;
        if (urls[item.id]) continue;
        try {
          const blob = await api.getFile(`/superadmin/vault-proctoring/photos/${item.id}`);
          const url = URL.createObjectURL(blob);
          madeRef.current.push(url);
          if (!cancelled) setUrls((prev) => ({ ...prev, [item.id]: url }));
        } catch {
          if (!cancelled) setUrls((prev) => ({ ...prev, [item.id]: "gone" }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos]);

  useEffect(() => {
    return () => {
      madeRef.current.forEach((u) => URL.revokeObjectURL(u));
      madeRef.current = [];
    };
  }, []);

  const currentBig = lightboxIdx !== null ? photos[lightboxIdx] : null;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p, idx) => {
          const url = urls[p.id];
          const isBack = p.camera_source === "back_phone";
          const isSuspicious = p.capture_trigger === "suspicious";
          const deletingThis = deletingPhotoId === p.id;
          return (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              onClick={() => url && url !== "gone" && setLightboxIdx(idx)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && url && url !== "gone") {
                  e.preventDefault();
                  setLightboxIdx(idx);
                }
              }}
              className={cn(
                "group relative cursor-pointer overflow-hidden rounded-panel border bg-surface text-left transition-all hover:shadow-card focus:outline-none focus:ring-2 focus:ring-accent-primary",
                isSuspicious ? "border-status-danger/60 ring-1 ring-status-danger/20" : "border-border-subtle"
              )}
            >
              <div className="relative flex aspect-[4/3] items-center justify-center bg-slate-950 text-text-muted overflow-hidden">
                {url && url !== "gone" ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={url} alt={`${p.camera_source} snapshot`} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                ) : url === "gone" ? (
                  <span className="text-3xs text-slate-400">Expired / unavailable</span>
                ) : (
                  <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                )}

                <span
                  className={cn(
                    "absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm",
                    isBack ? "bg-indigo-600/85" : "bg-slate-900/80"
                  )}
                >
                  {isBack ? <Smartphone className="h-2.5 w-2.5" /> : <Monitor className="h-2.5 w-2.5" />}
                  {isBack ? "Back Phone" : "Front Cam"}
                </span>

                {onDeletePhoto && (
                  <button
                    type="button"
                    aria-label="Delete photo"
                    title="Delete photo permanently"
                    disabled={deletingThis}
                    onClick={(e) => {
                      e.stopPropagation();
                      void onDeletePhoto(p.id);
                    }}
                    className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-rose-300 backdrop-blur-sm transition hover:bg-status-danger hover:text-white disabled:opacity-50"
                  >
                    {deletingThis ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  </button>
                )}

                <span className="absolute right-2 bottom-1.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                  {fmtKb(p.size_bytes)}
                </span>
              </div>

              <div className="p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-1 text-3xs">
                  <span className={cn("font-extrabold uppercase", isSuspicious ? "text-status-danger" : "text-accent-primary")}>
                    {isSuspicious ? `Alert: ${REASON_LABEL(p.suspicious_reason)}` : `Interval #${p.slot_index ?? "·"}`}
                  </span>
                  <span className="text-text-muted">{p.days_remaining}d left</span>
                </div>
                <p className="text-3xs text-text-muted font-mono truncate">{fmtDateTime(p.captured_at)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {currentBig && urls[currentBig.id] && urls[currentBig.id] !== "gone" && (
        <div
          className="fixed inset-0 z-[95] flex flex-col items-center justify-center gap-3 bg-black/90 p-6"
          onClick={() => setLightboxIdx(null)}
          role="presentation"
        >
          <div className="flex items-center gap-3 text-xs font-bold text-white" onClick={(e) => e.stopPropagation()}>
            <span className="rounded-full bg-white/15 px-3 py-1">
              {currentBig.camera_source === "back_phone" ? "Back-Side Phone Camera" : "Front Laptop Webcam"}
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1">
              {currentBig.capture_trigger === "suspicious"
                ? `Suspicious: ${REASON_LABEL(currentBig.suspicious_reason)}`
                : `Scheduled #${currentBig.slot_index ?? ""}`}
            </span>
            <span className="text-slate-300 font-mono">{fmtDateTime(currentBig.captured_at)} · {fmtKb(currentBig.size_bytes)}</span>
          </div>

          <div className="relative flex items-center justify-center gap-4 max-w-5xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              disabled={lightboxIdx === 0}
              onClick={() => setLightboxIdx((i) => (i !== null && i > 0 ? i - 1 : i))}
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 disabled:opacity-30"
              aria-label="Previous photo"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={urls[currentBig.id]}
              alt="Enlarged proctoring capture"
              className="max-h-[78vh] max-w-full rounded-xl border border-white/15 shadow-2xl"
            />
            <button
              type="button"
              disabled={lightboxIdx === photos.length - 1}
              onClick={() => setLightboxIdx((i) => (i !== null && i < photos.length - 1 ? i + 1 : i))}
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 disabled:opacity-30"
              aria-label="Next photo"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {onDeletePhoto && (
              <button
                type="button"
                disabled={deletingPhotoId === currentBig.id}
                onClick={async () => {
                  const id = currentBig.id;
                  setLightboxIdx(null);
                  await onDeletePhoto(id);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-status-danger px-4 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Photo
              </button>
            )}
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="rounded-full bg-white/15 px-4 py-1.5 text-xs font-bold text-white hover:bg-white/25"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
