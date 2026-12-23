"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Ban,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api, API_URL, ApiError } from "@/lib/api";
import { downloadApiFile } from "@/lib/download";
import { formatPushTimestamp } from "@/lib/formatPushTime";
import { cn } from "@/lib/utils";
import type { ToastTrigger } from "@/lib/toast";
import type {
  AdminCertificate,
  AdminCertificatesResponse,
  CertificateCategoryOption,
} from "@/types/certificates";
import type { ApiPage, ApiPlatformUser } from "./types";
import { CertificatePreviewCard } from "./CertificatePreviewCard";
import { QuickIssueCertificateStudio } from "./QuickIssueCertificateStudio";

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function CertificatesPanel({ triggerToast }: { triggerToast: ToastTrigger }) {
  const [data, setData] = useState<AdminCertificatesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showStudio, setShowStudio] = useState(true);
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [inspectCert, setInspectCert] = useState<AdminCertificate | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(targetPage) });
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (category) params.set("category", category);
    if (statusFilter) params.set("status", statusFilter);

    try {
      const res = await api.get<AdminCertificatesResponse>(`/superadmin/certificates?${params.toString()}`);
      setData(res);
      setSelectedIds(new Set());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't load certificates.");
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, category, statusFilter]);

  useEffect(() => {
    void load(page);
  }, [load, page]);

  const copyVerifyUrl = async (code: string) => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/verify?id=${encodeURIComponent(code)}` : `/verify?id=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedCode(code);
      triggerToast(`Copied verification link for ${code}`);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      triggerToast("Couldn't copy link.", "error");
    }
  };

  const handleRevoke = async (cert: AdminCertificate) => {
    const reason = window.prompt(`Reason for revoking ${cert.certificate_code} (${cert.recipient_name}):`, "Issued in error");
    if (!reason || reason.trim().length < 3) return;
    setActingId(cert.id);
    try {
      await api.post(`/superadmin/certificates/${cert.id}/revoke`, { reason: reason.trim() });
      triggerToast(`Revoked ${cert.certificate_code}.`);
      await load(page);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to revoke certificate.", "error");
    } finally {
      setActingId(null);
    }
  };

  const handleReinstate = async (cert: AdminCertificate) => {
    setActingId(cert.id);
    try {
      await api.post(`/superadmin/certificates/${cert.id}/reinstate`);
      triggerToast(`Reinstated ${cert.certificate_code}.`);
      await load(page);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to reinstate certificate.", "error");
    } finally {
      setActingId(null);
    }
  };

  const handleDelete = async (cert: AdminCertificate) => {
    if (!window.confirm(`Permanently delete certificate ${cert.certificate_code} for ${cert.recipient_name}? This cannot be undone.`)) {
      return;
    }
    setActingId(cert.id);
    try {
      await api.delete(`/superadmin/certificates/${cert.id}`);
      triggerToast(`Deleted ${cert.certificate_code}.`);
      if (inspectCert?.id === cert.id) setInspectCert(null);
      await load(page);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to delete certificate.", "error");
    } finally {
      setActingId(null);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0 || bulkDeleting) return;
    if (!window.confirm(`Permanently delete ${selectedIds.size} selected certificate(s)? This cannot be undone.`)) {
      return;
    }
    setBulkDeleting(true);
    try {
      const res = await api.post<{ deleted_count: number }>("/superadmin/certificates/bulk-delete", {
        ids: Array.from(selectedIds),
      });
      triggerToast(`Deleted ${res.deleted_count} certificate(s).`);
      await load(page);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Bulk delete failed.", "error");
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleResend = async (cert: AdminCertificate) => {
    setActingId(cert.id);
    try {
      const res = await api.post<{ emailed: boolean; certificate: AdminCertificate }>(`/superadmin/certificates/${cert.id}/resend`);
      triggerToast(res.emailed ? `Resent email & notification for ${cert.certificate_code}.` : `Dashboard notification queued for ${cert.certificate_code}.`);
      if (inspectCert?.id === cert.id) setInspectCert(res.certificate);
      await load(page);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to resend certificate.", "error");
    } finally {
      setActingId(null);
    }
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (category) params.set("category", category);
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    try {
      await downloadApiFile(
        `/superadmin/certificates/export${qs ? `?${qs}` : ""}`,
        `aptrun-certificates-${new Date().toISOString().slice(0, 10)}.csv`
      );
      triggerToast("Exported certificates CSV.");
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : "Could not export CSV.", "error");
    } finally {
      setExportingCsv(false);
    }
  };

  const toggleSelectAll = (rowsToToggle: AdminCertificate[]) => {
    if (rowsToToggle.length === 0) return;
    const allSelected = rowsToToggle.every((r) => selectedIds.has(r.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(rowsToToggle.map((r) => r.id)));
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const rows = data?.certificates.data ?? [];
  const categories = data?.categories ?? [];
  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-primary">
            <Award className="h-5 w-5 text-accent-primary" /> Certificates &amp; Verification Registry
          </h2>
          <p className="text-xs text-text-muted">
            Issue official AptRun certificates (<span className="font-mono">APTCERT...</span>) for Hackathons, Launchpad, Vault Readiness, Courses, or Contests. Employers verify any ID at{" "}
            <a href="/verify" target="_blank" rel="noreferrer" className="font-semibold text-accent-primary hover:underline">
              /verify
            </a>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowStudio((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-btn border px-3.5 py-2 text-xs font-bold transition",
              showStudio
                ? "border-accent-primary/40 bg-accent-primary/10 text-accent-primary"
                : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{showStudio ? "Hide Quick Issue Studio" : "Quick Issue by Achievement"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowIssueModal(true)}
            className="inline-flex items-center gap-1.5 rounded-btn bg-accent-primary px-4 py-2 text-xs font-bold text-white shadow-subtle hover:bg-accent-primary-hover"
          >
            <Plus className="h-4 w-4" />
            <span>Custom Certificate</span>
          </button>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-panel border border-border-subtle bg-surface p-3.5">
            <div className="text-3xs font-bold uppercase tracking-wider text-text-muted">Total Issued</div>
            <div className="mt-1 font-mono text-xl font-black text-primary">{summary.total.toLocaleString()}</div>
          </div>
          <div className="rounded-panel border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5">
            <div className="text-3xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">Active Verified</div>
            <div className="mt-1 font-mono text-xl font-black text-emerald-600 dark:text-emerald-300">{summary.active.toLocaleString()}</div>
          </div>
          <div className="rounded-panel border border-border-subtle bg-surface p-3.5">
            <div className="text-3xs font-bold uppercase tracking-wider text-text-muted">Revoked</div>
            <div className="mt-1 font-mono text-xl font-black text-status-danger">{summary.revoked.toLocaleString()}</div>
          </div>
        </div>
      )}

      {showStudio && (
        <QuickIssueCertificateStudio
          triggerToast={triggerToast}
          onIssued={() => {
            setPage(1);
            void load(1);
          }}
        />
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            aria-label="Search certificates"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search Certificate ID (APTCERT...), AptRun ID (APTUSR...), name, title…"
            className="w-full rounded-control border border-border-subtle bg-surface py-1.5 pl-8 pr-3 text-xs text-primary placeholder:text-text-muted outline-none focus:border-accent-primary"
          />
        </div>
        <select
          aria-label="Filter by certificate category"
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by certificate status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="revoked">Revoked</option>
        </select>
        <button
          type="button"
          onClick={() => void load(page)}
          className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:text-primary"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
        </button>
        <button
          type="button"
          disabled={exportingCsv}
          onClick={() => void handleExportCsv()}
          className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-text-secondary hover:text-primary disabled:opacity-50"
        >
          {exportingCsv ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          <span>Export CSV</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-panel border border-status-danger/30 bg-status-danger/10 p-3 text-xs text-status-danger">
          {error}
        </div>
      )}

      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-status-danger/30 bg-status-danger/10 px-4 py-2.5 text-xs">
          <span className="font-bold text-primary">
            {selectedIds.size} certificate{selectedIds.size === 1 ? "" : "s"} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-control border border-border-subtle bg-surface px-2.5 py-1 text-2xs font-bold text-text-secondary hover:text-primary"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={bulkDeleting}
              onClick={() => void handleBulkDelete()}
              className="inline-flex items-center gap-1 rounded-control bg-status-danger px-3 py-1 text-2xs font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {bulkDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              <span>Delete Selected</span>
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-panel border border-border-subtle bg-surface shadow-subtle">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-subtle bg-elevated/70 text-3xs font-bold uppercase tracking-wider text-text-muted">
              <tr>
                <th className="w-8 px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all certificates on page"
                    checked={rows.length > 0 && rows.every((r) => selectedIds.has(r.id))}
                    onChange={() => toggleSelectAll(rows)}
                    className="rounded border-border-subtle text-accent-primary focus:ring-accent-primary cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3">Certificate ID</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Category &amp; Title</th>
                <th className="px-4 py-3">Issued</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-text-muted">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-accent-primary" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-text-muted">
                    No certificates issued yet. Click &ldquo;Issue Certificate&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                rows.map((cert) => (
                  <tr
                    key={cert.id}
                    onClick={() => setInspectCert(cert)}
                    className={cn(
                      "cursor-pointer hover:bg-surface-hover/50",
                      selectedIds.has(cert.id) && "bg-accent-primary/5"
                    )}
                  >
                    <td className="w-8 px-3 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${cert.certificate_code}`}
                        checked={selectedIds.has(cert.id)}
                        onChange={() => toggleSelect(cert.id)}
                        className="rounded border-border-subtle text-accent-primary focus:ring-accent-primary cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-primary">{cert.certificate_code}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-primary">{cert.recipient_name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-3xs text-text-muted">
                        {cert.recipient_aptrun_id && <span className="font-mono font-semibold text-accent-primary">{cert.recipient_aptrun_id}</span>}
                        {cert.college_name && <span>· {cert.college_name}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-primary">{cert.title}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-3xs text-text-muted">
                        <span>{cert.category_label}</span>
                        {cert.tech_stack && (
                          <span className="rounded bg-elevated px-1.5 py-0.2 font-semibold text-accent-primary border border-border-subtle">
                            {cert.tech_stack}
                          </span>
                        )}
                        {cert.program_name && <span>· {cert.program_name}</span>}
                        {cert.grade_or_score && <span>· {cert.grade_or_score}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-text-secondary">{formatDate(cert.issued_at)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-bold capitalize",
                          cert.status === "verified"
                            ? "bg-status-success/15 text-status-success"
                            : cert.status === "revoked"
                              ? "bg-status-danger/15 text-status-danger"
                              : "bg-status-warning/15 text-status-warning"
                        )}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {cert.status}
                      </span>
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectCert(cert)}
                          title="Inspect, edit, or resend email"
                          className="rounded-control border border-border-subtle bg-elevated px-2 py-1 text-3xs font-bold text-primary hover:bg-surface-hover"
                        >
                          <Eye className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyVerifyUrl(cert.certificate_code)}
                          title="Copy public verification URL"
                          className="rounded-control border border-border-subtle bg-elevated px-2 py-1 text-3xs font-bold text-primary hover:bg-surface-hover"
                        >
                          {copiedCode === cert.certificate_code ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                        </button>
                        <a
                          href={`/verify?id=${encodeURIComponent(cert.certificate_code)}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Open verification page"
                          className="rounded-control border border-border-subtle bg-elevated px-2 py-1 text-3xs font-bold text-primary hover:bg-surface-hover"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        {cert.status === "verified" && (
                          <a
                            href={`${API_URL}/public/certificates/${encodeURIComponent(cert.certificate_code)}/download`}
                            download={`${cert.certificate_code}.pdf`}
                            title="Download Official Certificate PDF"
                            className="rounded-control border border-border-subtle bg-elevated px-2 py-1 text-3xs font-bold text-primary hover:bg-surface-hover"
                          >
                            <Download className="h-3 w-3" />
                          </a>
                        )}
                        {cert.status === "revoked" ? (
                          <button
                            type="button"
                            disabled={actingId === cert.id}
                            onClick={() => void handleReinstate(cert)}
                            title="Reinstate certificate"
                            className="inline-flex items-center gap-1 rounded-control border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-3xs font-bold text-emerald-600 hover:bg-emerald-500/20 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3 w-3" /> Reinstate
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={actingId === cert.id}
                            onClick={() => void handleRevoke(cert)}
                            title="Revoke certificate"
                            className="inline-flex items-center gap-1 rounded-control border border-status-danger/30 bg-status-danger/10 px-2 py-1 text-3xs font-bold text-status-danger hover:bg-status-danger/20 disabled:opacity-50"
                          >
                            <Ban className="h-3 w-3" /> Revoke
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={actingId === cert.id}
                          onClick={() => void handleDelete(cert)}
                          title="Delete certificate permanently"
                          aria-label={`Delete ${cert.certificate_code}`}
                          className="rounded-control border border-status-danger/30 bg-status-danger/10 px-2 py-1 text-3xs font-bold text-status-danger hover:bg-status-danger/20 disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data && data.certificates.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-border-subtle px-4 py-2.5 text-2xs text-text-muted">
            <span>
              Page {data.certificates.current_page} of {data.certificates.last_page} ({data.certificates.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-control border border-border-subtle bg-elevated px-2.5 py-1 font-bold text-primary disabled:opacity-50"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= data.certificates.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-control border border-border-subtle bg-elevated px-2.5 py-1 font-bold text-primary disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {inspectCert && (
        <CertificateInspectModal
          certificate={inspectCert}
          categories={categories}
          acting={actingId === inspectCert.id}
          onClose={() => setInspectCert(null)}
          onResend={() => void handleResend(inspectCert)}
          onRevoke={() => void handleRevoke(inspectCert)}
          onReinstate={() => void handleReinstate(inspectCert)}
          onDelete={() => void handleDelete(inspectCert)}
          onUpdated={(updated) => {
            setInspectCert(updated);
            triggerToast(`Updated ${updated.certificate_code}.`);
            void load(page);
          }}
        />
      )}

      {showIssueModal && (
        <IssueCertificateModal
          categories={categories}
          onClose={() => setShowIssueModal(false)}
          onIssued={(message) => {
            setShowIssueModal(false);
            triggerToast(message);
            setPage(1);
            void load(1);
          }}
        />
      )}
    </div>
  );
}

function IssueCertificateModal({
  categories,
  onClose,
  onIssued,
}: {
  categories: CertificateCategoryOption[];
  onClose: () => void;
  onIssued: (message: string) => void;
}) {
  const [mode, setMode] = useState<"user" | "external">("user");
  const [userSearch, setUserSearch] = useState("");
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [userHits, setUserHits] = useState<ApiPlatformUser[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<ApiPlatformUser[]>([]);

  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [collegeName, setCollegeName] = useState("");

  const [category, setCategory] = useState(categories[0]?.code ?? "hackathon");
  const [title, setTitle] = useState("");
  const [programName, setProgramName] = useState("");
  const [gradeOrScore, setGradeOrScore] = useState("");
  const [description, setDescription] = useState("");
  const [issuedAt, setIssuedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "user") return;
    const q = userSearch.trim();
    if (q.length < 2) {
      setUserHits([]);
      return;
    }

    const t = setTimeout(() => {
      setSearchingUsers(true);
      api
        .get<ApiPage<ApiPlatformUser>>(`/superadmin/users?search=${encodeURIComponent(q)}`)
        .then((res) => setUserHits(res.data.slice(0, 8)))
        .catch(() => setUserHits([]))
        .finally(() => setSearchingUsers(false));
    }, 250);

    return () => clearTimeout(t);
  }, [userSearch, mode]);

  const toggleUser = (u: ApiPlatformUser) => {
    setSelectedUsers((prev) => (prev.some((x) => x.id === u.id) ? prev.filter((x) => x.id !== u.id) : [...prev, u]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "user" && selectedUsers.length === 0) {
      setError("Select at least one AptRun user / student.");
      return;
    }
    if (mode === "external" && !recipientName.trim()) {
      setError("Enter the recipient's full name.");
      return;
    }
    if (!title.trim()) {
      setError("Enter a certificate title.");
      return;
    }

    setSaving(true);
    try {
      const base: Record<string, unknown> = {
        category,
        title: title.trim(),
        program_name: programName.trim() || null,
        grade_or_score: gradeOrScore.trim() || null,
        description: description.trim() || null,
        issued_at: issuedAt || null,
        expires_at: expiresAt || null,
      };

      if (mode === "user") {
        if (selectedUsers.length === 1) {
          const res = await api.post<{ certificate: AdminCertificate }>("/superadmin/certificates", {
            ...base,
            user_id: selectedUsers[0].id,
          });
          onIssued(`Issued ${res.certificate.certificate_code} to ${res.certificate.recipient_name}.`);
        } else {
          const res = await api.post<{ issued_count: number }>("/superadmin/certificates", {
            ...base,
            user_ids: selectedUsers.map((u) => u.id),
          });
          onIssued(`Issued ${res.issued_count} certificates.`);
        }
      } else {
        const res = await api.post<{ certificate: AdminCertificate }>("/superadmin/certificates", {
          ...base,
          recipient_name: recipientName.trim(),
          recipient_email: recipientEmail.trim() || null,
          college_name: collegeName.trim() || null,
        });
        onIssued(`Issued ${res.certificate.certificate_code} to ${res.certificate.recipient_name}.`);
      }
    } catch (err) {
      setError(err instanceof ApiError ? Object.values(err.errors ?? {})[0]?.[0] ?? err.message : "Failed to issue certificate.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={() => !saving && onClose()} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Issue Certificate"
        className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-panel border border-border-strong bg-surface p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-primary">Issue Verifiable Certificate</h3>
            <p className="text-2xs text-text-muted">Generates a unique <span className="font-mono">APTCERT...</span> ID verifiable publicly by employers.</p>
          </div>
          <button type="button" onClick={() => !saving && onClose()} aria-label="Close" className="rounded-control p-1 text-text-muted hover:text-primary">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="inline-flex rounded-control border border-border-subtle bg-elevated p-0.5 text-2xs font-bold">
          <button
            type="button"
            onClick={() => setMode("user")}
            className={cn("inline-flex items-center gap-1.5 rounded px-3 py-1.5", mode === "user" ? "bg-accent-primary text-white" : "text-text-secondary")}
          >
            <Users className="h-3.5 w-3.5" /> AptRun User(s)
          </button>
          <button
            type="button"
            onClick={() => setMode("external")}
            className={cn("inline-flex items-center gap-1.5 rounded px-3 py-1.5", mode === "external" ? "bg-accent-primary text-white" : "text-text-secondary")}
          >
            <UserPlus className="h-3.5 w-3.5" /> Custom / External
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {mode === "user" ? (
            <div className="space-y-2">
              <label className="block font-semibold text-text-secondary">Find Student / User (by name, email, or APTUSR ID)</label>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Type at least 2 characters…"
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
              {searchingUsers && <p className="text-3xs text-text-muted">Searching…</p>}
              {userHits.length > 0 && (
                <div className="max-h-36 overflow-y-auto divide-y divide-border-subtle rounded-control border border-border-subtle bg-elevated/40">
                  {userHits.map((u) => {
                    const checked = selectedUsers.some((x) => x.id === u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => toggleUser(u)}
                        className={cn("flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-surface-hover", checked && "bg-accent-primary/10")}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-primary truncate">
                            {u.name} {u.aptrun_id && <span className="font-mono text-3xs text-accent-primary">({u.aptrun_id})</span>}
                          </div>
                          <div className="text-3xs text-text-muted truncate">
                            {u.email} {u.college?.name ? `· ${u.college.name}` : ""}
                          </div>
                        </div>
                        <span className={cn("text-3xs font-bold", checked ? "text-accent-primary" : "text-text-muted")}>
                          {checked ? "Selected" : "Select"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedUsers.map((u) => (
                    <span
                      key={u.id}
                      className="inline-flex items-center gap-1 rounded-full border border-accent-primary/30 bg-accent-primary/10 px-2.5 py-0.5 text-3xs font-bold text-accent-primary"
                    >
                      {u.name}
                      <button type="button" onClick={() => toggleUser(u)} aria-label={`Remove ${u.name}`}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-text-secondary">Recipient Name *</label>
                <input
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-text-secondary">Recipient Email (optional)</label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-text-secondary">College / Organization (optional)</label>
                <input
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cert-category" className="mb-1 block font-semibold text-text-secondary">
                Category *
              </label>
              <select
                id="cert-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
              >
                {(categories.length > 0
                  ? categories
                  : [
                      { code: "hackathon", label: "Hackathon" },
                      { code: "launchpad", label: "Launchpad Program" },
                      { code: "vault", label: "Mellow Vault Readiness" },
                      { code: "course", label: "Course & Skill Track" },
                      { code: "project", label: "Project Lab" },
                      { code: "contest", label: "Coding Contest" },
                      { code: "achievement", label: "Special Recognition" },
                    ]
                ).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cert-grade" className="mb-1 block font-semibold text-text-secondary">
                Achievement / Score (optional)
              </label>
              <input
                id="cert-grade"
                value={gradeOrScore}
                onChange={(e) => setGradeOrScore(e.target.value)}
                placeholder="e.g. 1st Place, 92%, Distinction"
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cert-title" className="mb-1 block font-semibold text-text-secondary">
              Certificate Title *
            </label>
            <input
              id="cert-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Full Stack Placement Readiness Certification"
              className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
            />
          </div>

          <div>
            <label htmlFor="cert-program" className="mb-1 block font-semibold text-text-secondary">
              Program / Event Name (optional)
            </label>
            <input
              id="cert-program"
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              placeholder="e.g. Smart Campus Hackathon 2026"
              className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
            />
          </div>

          <div>
            <label htmlFor="cert-desc" className="mb-1 block font-semibold text-text-secondary">
              Description (optional)
            </label>
            <textarea
              id="cert-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short citation shown on the public verification page…"
              className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cert-issued" className="mb-1 block font-semibold text-text-secondary">
                Issue Date
              </label>
              <input
                id="cert-issued"
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label htmlFor="cert-expires" className="mb-1 block font-semibold text-text-secondary">
                Expiry Date (optional)
              </label>
              <input
                id="cert-expires"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-control border border-status-danger/30 bg-status-danger/10 p-2.5 text-2xs font-semibold text-status-danger">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-btn border border-border-subtle bg-elevated px-4 py-2 text-xs font-bold text-text-secondary hover:text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-btn bg-accent-primary px-4 py-2 text-xs font-bold text-white hover:bg-accent-primary-hover disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{mode === "user" && selectedUsers.length > 1 ? `Issue ${selectedUsers.length} Certificates` : "Issue Certificate"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CertificateInspectModal({
  certificate,
  categories,
  acting,
  onClose,
  onResend,
  onRevoke,
  onReinstate,
  onDelete,
  onUpdated,
}: {
  certificate: AdminCertificate;
  categories: CertificateCategoryOption[];
  acting: boolean;
  onClose: () => void;
  onResend: () => void;
  onRevoke: () => void;
  onReinstate: () => void;
  onDelete: () => void;
  onUpdated: (updated: AdminCertificate) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [category, setCategory] = useState(certificate.category);
  const [title, setTitle] = useState(certificate.title);
  const [programName, setProgramName] = useState(certificate.program_name ?? "");
  const [gradeOrScore, setGradeOrScore] = useState(certificate.grade_or_score ?? "");
  const [description, setDescription] = useState(certificate.description ?? "");
  const [expiresAt, setExpiresAt] = useState(certificate.expires_at ?? "");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setEditError(null);
    try {
      const res = await api.put<{ certificate: AdminCertificate }>(`/superadmin/certificates/${certificate.id}`, {
        category,
        title: title.trim(),
        program_name: programName.trim() || null,
        grade_or_score: gradeOrScore.trim() || null,
        description: description.trim() || null,
        expires_at: expiresAt || null,
      });
      setEditing(false);
      onUpdated(res.certificate);
    } catch (err) {
      setEditError(err instanceof ApiError ? err.message : "Could not update certificate.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Manage Certificate ${certificate.certificate_code}`}
        className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-panel border border-border-strong bg-surface p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-black text-primary">{certificate.certificate_code}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-3xs font-bold uppercase",
                  certificate.status === "verified"
                    ? "bg-status-success/15 text-status-success"
                    : certificate.status === "revoked"
                      ? "bg-status-danger/15 text-status-danger"
                      : "bg-status-warning/15 text-status-warning"
                )}
              >
                {certificate.status}
              </span>
            </div>
            <p className="mt-1 text-xs font-bold text-primary">{certificate.recipient_name}</p>
            <p className="text-3xs text-text-muted">
              {[certificate.recipient_aptrun_id, certificate.recipient_email, certificate.college_name].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close certificate details" className="rounded p-1 text-text-muted hover:text-primary">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {certificate.status === "verified" && (
            <>
              <button
                type="button"
                disabled={acting}
                onClick={onResend}
                className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary px-3 py-1.5 text-2xs font-bold text-white hover:bg-accent-primary-hover disabled:opacity-50"
              >
                <Mail className="h-3.5 w-3.5" /> Resend Email &amp; Bell
              </button>
              <span className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-elevated px-2.5 py-1 text-3xs font-semibold text-text-secondary">
                {certificate.emailed_at
                  ? `Last emailed: ${formatPushTimestamp(certificate.emailed_at)?.combined ?? formatDate(certificate.emailed_at)}`
                  : "Not emailed yet"}
              </span>
              <a
                href={`${API_URL}/public/certificates/${encodeURIComponent(certificate.certificate_code)}/download`}
                download={`${certificate.certificate_code}.pdf`}
                className="inline-flex items-center gap-1.5 rounded-control border border-border-strong bg-elevated px-3 py-1.5 text-2xs font-bold text-primary hover:bg-surface-hover"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </a>
            </>
          )}
          <a
            href={`/verify?id=${encodeURIComponent(certificate.certificate_code)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-elevated px-3 py-1.5 text-2xs font-bold text-primary hover:bg-surface-hover"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Verify Page
          </a>
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-elevated px-3 py-1.5 text-2xs font-bold text-primary hover:bg-surface-hover"
          >
            <Eye className="h-3.5 w-3.5" /> {showPreview ? "Hide Preview" : "Visual Preview"}
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-elevated px-3 py-1.5 text-2xs font-bold text-primary hover:bg-surface-hover"
          >
            <Edit3 className="h-3.5 w-3.5" /> {editing ? "Cancel Edit" : "Edit Details"}
          </button>
          {certificate.status === "revoked" ? (
            <button
              type="button"
              disabled={acting}
              onClick={onReinstate}
              className="inline-flex items-center gap-1.5 rounded-control border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-2xs font-bold text-emerald-600 hover:bg-emerald-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reinstate
            </button>
          ) : (
            <button
              type="button"
              disabled={acting}
              onClick={onRevoke}
              className="inline-flex items-center gap-1.5 rounded-control border border-status-danger/35 bg-status-danger/10 px-3 py-1.5 text-2xs font-bold text-status-danger hover:bg-status-danger/20"
            >
              <Ban className="h-3.5 w-3.5" /> Revoke
            </button>
          )}
          <button
            type="button"
            disabled={acting}
            onClick={onDelete}
            className="ml-auto inline-flex items-center gap-1.5 rounded-control bg-status-danger px-3 py-1.5 text-2xs font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>

        {showPreview && (
          <CertificatePreviewCard
            recipientName={certificate.recipient_name}
            recipientAptrunId={certificate.recipient_aptrun_id}
            collegeName={certificate.college_name}
            categoryLabel={certificate.category_label}
            title={certificate.title}
            programName={certificate.program_name}
            techStack={certificate.tech_stack}
            description={certificate.description}
            gradeOrScore={certificate.grade_or_score}
            issuedAt={certificate.issued_at}
            certificateCode={certificate.certificate_code}
          />
        )}

        {editing ? (
          <form onSubmit={handleSave} className="space-y-3 rounded-panel border border-border-subtle bg-elevated/40 p-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-text-secondary">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-primary outline-none focus:border-accent-primary"
                >
                  {categories.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-text-secondary">Grade / Score / Place</label>
                <input
                  value={gradeOrScore}
                  onChange={(e) => setGradeOrScore(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-text-secondary">Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-text-secondary">Program / Cohort</label>
                <input
                  value={programName}
                  onChange={(e) => setProgramName(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-text-secondary">Expiry Date</label>
                <input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-text-secondary">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-control border border-border-subtle bg-surface px-3 py-2 text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>
            {editError && <p role="alert" className="text-2xs font-semibold text-status-danger">{editError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="rounded-control border border-border-subtle px-3 py-1.5 text-2xs font-bold text-text-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1 rounded-control bg-accent-primary px-3.5 py-1.5 text-2xs font-bold text-white disabled:opacity-50">
                {saving && <Loader2 className="h-3 w-3 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        ) : (
          <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            {[
              ["Title", certificate.title],
              ["Category", certificate.category_label],
              ["Program", certificate.program_name || "—"],
              ["Grade / Score", certificate.grade_or_score || "—"],
              ["Issued On", formatDate(certificate.issued_at)],
              ["Expires On", certificate.expires_at ? formatDate(certificate.expires_at) : "Lifetime Valid"],
              ["Issued By", certificate.issued_by_name || "Automated Milestone"],
              ["Milestone Key", certificate.milestone_key || "Manual Issue"],
              ["Dashboard Notified", certificate.notified_at ? (formatPushTimestamp(certificate.notified_at)?.combined ?? formatDate(certificate.notified_at)) : "Not yet"],
              ["Email Sent", certificate.emailed_at ? (formatPushTimestamp(certificate.emailed_at)?.combined ?? formatDate(certificate.emailed_at)) : "Not yet"],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-control border border-border-subtle bg-elevated/40 p-2.5">
                <dt className="text-3xs font-bold uppercase tracking-wider text-text-muted">{label}</dt>
                <dd className="mt-0.5 font-semibold text-primary break-words">{val}</dd>
              </div>
            ))}
            {certificate.description && (
              <div className="rounded-control border border-border-subtle bg-elevated/40 p-2.5 sm:col-span-2">
                <dt className="text-3xs font-bold uppercase tracking-wider text-text-muted">Description</dt>
                <dd className="mt-0.5 text-text-secondary">{certificate.description}</dd>
              </div>
            )}
            {certificate.revoked_reason && (
              <div className="rounded-control border border-status-danger/30 bg-status-danger/10 p-2.5 sm:col-span-2">
                <dt className="text-3xs font-bold uppercase tracking-wider text-status-danger">Revocation Reason</dt>
                <dd className="mt-0.5 font-semibold text-status-danger">{certificate.revoked_reason}</dd>
              </div>
            )}
          </dl>
        )}
      </div>
    </div>
  );
}
