"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Check,
  Code2,
  Download,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Loader2,
  Mail,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api, API_URL, ApiError } from "@/lib/api";
import { formatPushTimestamp } from "@/lib/formatPushTime";
import { cn } from "@/lib/utils";
import type { ToastTrigger } from "@/lib/toast";
import type {
  AdminCertificate,
  AdminCertificatesResponse,
  CertificateCategoryOption,
  CertificateTemplate,
  CertificateTemplatesResponse,
} from "@/types/certificates";
import type { ApiPage, ApiPlatformUser } from "./types";
import { CertificatePreviewCard } from "./CertificatePreviewCard";

export interface QuickIssueUser {
  id: number;
  name: string;
  email?: string | null;
  aptrun_id?: string | null;
  college?: { name: string } | null;
}

interface DeliveryInfo {
  notified: boolean;
  email_dispatched: boolean;
  recipient_email: string | null;
}

const TEMPLATE_ICONS: Record<string, typeof Award> = {
  ShieldCheck,
  Award,
  Rocket,
  GraduationCap,
  Trophy,
  Code2,
  Terminal,
  FolderGit2,
  BookOpen,
  Briefcase,
  Sparkles,
};

const BADGE_STYLES: Record<string, string> = {
  indigo: "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
  sky: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  violet: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300",
  rose: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300",
};

function renderTemplateText(tpl: string | null | undefined, stack: string): string {
  if (!tpl) return "";
  const trimmed = stack.trim();
  if (trimmed) {
    return tpl.replaceAll("{stack}", trimmed);
  }
  return tpl
    .replace(/\s*[—\-–:]\s*\{stack\}/g, "")
    .replaceAll("{stack}", "General")
    .trim();
}

export function QuickIssueCertificateStudio({
  preselectedUser,
  triggerToast,
  onIssued,
  compact = false,
}: {
  preselectedUser?: QuickIssueUser | null;
  triggerToast: ToastTrigger;
  onIssued?: (issued: AdminCertificate | AdminCertificate[]) => void;
  compact?: boolean;
}) {
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [categories, setCategories] = useState<CertificateCategoryOption[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [templateCategory, setTemplateCategory] = useState<string>("");
  const [showNewTemplate, setShowNewTemplate] = useState(false);

  // Recipient state
  const [mode, setMode] = useState<"user" | "external">("user");
  const [userSearch, setUserSearch] = useState("");
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [userHits, setUserHits] = useState<ApiPlatformUser[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<QuickIssueUser[]>(() =>
    preselectedUser ? [preselectedUser] : []
  );

  // Selected single user's existing certificates (for duplicate awareness & quick management)
  const [userCerts, setUserCerts] = useState<AdminCertificate[]>([]);
  const [loadingUserCerts, setLoadingUserCerts] = useState(false);
  const [actingCertId, setActingCertId] = useState<number | null>(null);

  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [collegeName, setCollegeName] = useState("");

  // Selected achievement & tech stack state
  const [selectedTemplate, setSelectedTemplate] = useState<CertificateTemplate | null>(null);
  const [techStack, setTechStack] = useState("");
  const [stackFilter, setStackFilter] = useState("");
  const [gradeOverride, setGradeOverride] = useState("");
  const [programOverride, setProgramOverride] = useState("");
  const [issuedAt, setIssuedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [notifyUser, setNotifyUser] = useState(true);

  const [issuing, setIssuing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastIssued, setLastIssued] = useState<AdminCertificate | null>(null);
  const [lastDelivery, setLastDelivery] = useState<DeliveryInfo | null>(null);
  const [lastBatchCount, setLastBatchCount] = useState<number | null>(null);

  useEffect(() => {
    if (preselectedUser) {
      setSelectedUsers([preselectedUser]);
      setMode("user");
    }
  }, [preselectedUser]);

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const res = await api.get<CertificateTemplatesResponse>("/superadmin/certificates/templates");
      setTemplates(res.templates);
      setCategories(res.categories);
      if (res.templates.length > 0) {
        setSelectedTemplate((prev) =>
          prev && res.templates.some((t) => t.id === prev.id) ? prev : res.templates[0]
        );
      }
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not load achievement templates.", "error");
    } finally {
      setLoadingTemplates(false);
    }
  }, [triggerToast]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const activeSingleUserId = mode === "user" && selectedUsers.length === 1 ? selectedUsers[0].id : null;

  const loadUserCerts = useCallback(async (uid: number) => {
    setLoadingUserCerts(true);
    try {
      const res = await api.get<AdminCertificatesResponse>(
        `/superadmin/certificates?user_id=${uid}`
      );
      setUserCerts(res.certificates?.data ?? []);
    } catch {
      setUserCerts([]);
    } finally {
      setLoadingUserCerts(false);
    }
  }, []);

  useEffect(() => {
    if (!activeSingleUserId) {
      setUserCerts([]);
      return;
    }
    void loadUserCerts(activeSingleUserId);
  }, [activeSingleUserId, loadUserCerts]);

  useEffect(() => {
    if (preselectedUser || mode !== "user") return;
    const q = userSearch.trim();
    if (q.length < 2) {
      setUserHits([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearchingUsers(true);
      api
        .get<ApiPage<ApiPlatformUser>>(`/superadmin/users?search=${encodeURIComponent(q)}`)
        .then((res) => setUserHits(res.data.slice(0, 8)))
        .catch(() => setUserHits([]))
        .finally(() => setSearchingUsers(false));
    }, 250);

    return () => clearTimeout(timer);
  }, [userSearch, mode, preselectedUser]);

  const toggleUser = (u: ApiPlatformUser) => {
    setSelectedUsers((prev) =>
      prev.some((x) => x.id === u.id) ? prev.filter((x) => x.id !== u.id) : [...prev, u]
    );
    setLastIssued(null);
    setLastDelivery(null);
    setLastBatchCount(null);
  };

  const handleSelectTemplate = (tpl: CertificateTemplate) => {
    setSelectedTemplate(tpl);
    setTechStack("");
    setStackFilter("");
    setGradeOverride("");
    setProgramOverride("");
    setError(null);
    setLastIssued(null);
    setLastDelivery(null);
    setLastBatchCount(null);
  };

  const handleDeleteTemplate = async (tpl: CertificateTemplate, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Remove achievement template "${tpl.name}"? Already issued certificates will remain intact.`)) {
      return;
    }
    try {
      await api.delete(`/superadmin/certificates/templates/${tpl.id}`);
      triggerToast(`Removed template "${tpl.name}".`);
      setTemplates((prev) => {
        const next = prev.filter((t) => t.id !== tpl.id);
        if (selectedTemplate?.id === tpl.id) {
          setSelectedTemplate(next[0] ?? null);
        }
        return next;
      });
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not delete template.", "error");
    }
  };

  const handleDeleteIssuedCert = async (cert: AdminCertificate) => {
    if (!window.confirm(`Permanently delete certificate ${cert.certificate_code} for ${cert.recipient_name}?`)) {
      return;
    }
    setActingCertId(cert.id);
    try {
      await api.delete(`/superadmin/certificates/${cert.id}`);
      triggerToast(`Deleted ${cert.certificate_code}.`);
      if (lastIssued?.id === cert.id) {
        setLastIssued(null);
        setLastDelivery(null);
      }
      setUserCerts((prev) => prev.filter((c) => c.id !== cert.id));
      onIssued?.(cert);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to delete certificate.", "error");
    } finally {
      setActingCertId(null);
    }
  };

  const handleResendCert = async (cert: AdminCertificate) => {
    setActingCertId(cert.id);
    try {
      const res = await api.post<{ emailed: boolean; certificate: AdminCertificate }>(
        `/superadmin/certificates/${cert.id}/resend`
      );
      triggerToast(
        res.emailed
          ? `Resent email & notification for ${cert.certificate_code}.`
          : `Notification queued for ${cert.certificate_code}.`
      );
      setUserCerts((prev) => prev.map((c) => (c.id === cert.id ? res.certificate : c)));
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to resend certificate.", "error");
    } finally {
      setActingCertId(null);
    }
  };

  const filteredTemplates = useMemo(() => {
    if (!templateCategory) return templates;
    return templates.filter((t) => t.category === templateCategory);
  }, [templates, templateCategory]);

  const filteredTechStacks = useMemo(() => {
    if (!selectedTemplate) return [];
    const q = stackFilter.trim().toLowerCase();
    if (!q) return selectedTemplate.tech_stacks;
    return selectedTemplate.tech_stacks.filter(
      (s) => s.label.toLowerCase().includes(q) || (s.group ?? "").toLowerCase().includes(q)
    );
  }, [selectedTemplate, stackFilter]);

  const existingByTemplateId = useMemo(() => {
    const map = new Map<number, AdminCertificate[]>();
    for (const c of userCerts) {
      if (c.template_id && c.status !== "revoked") {
        const list = map.get(c.template_id) ?? [];
        list.push(c);
        map.set(c.template_id, list);
      }
    }
    return map;
  }, [userCerts]);

  const matchingExistingCert = useMemo(() => {
    if (!selectedTemplate) return null;
    const candidates = existingByTemplateId.get(selectedTemplate.id) ?? [];
    if (candidates.length === 0) return null;
    if (!selectedTemplate.requires_tech_stack) return candidates[0];
    const stackNorm = techStack.trim().toLowerCase();
    if (!stackNorm) return null;
    return (
      candidates.find((c) => (c.tech_stack ?? "").trim().toLowerCase() === stackNorm) ?? null
    );
  }, [selectedTemplate, existingByTemplateId, techStack]);

  const previewTitle = useMemo(() => {
    if (!selectedTemplate) return "Select an achievement";
    return renderTemplateText(selectedTemplate.title_template, techStack);
  }, [selectedTemplate, techStack]);

  const previewProgram = useMemo(() => {
    if (programOverride.trim()) return programOverride.trim();
    if (!selectedTemplate) return "";
    return renderTemplateText(selectedTemplate.program_template, techStack);
  }, [selectedTemplate, techStack, programOverride]);

  const previewDescription = useMemo(() => {
    if (!selectedTemplate) return "";
    return renderTemplateText(selectedTemplate.description_template, techStack);
  }, [selectedTemplate, techStack]);

  const previewGrade = useMemo(() => {
    if (gradeOverride.trim()) return gradeOverride.trim();
    return selectedTemplate?.default_grade_or_score ?? "";
  }, [selectedTemplate, gradeOverride]);

  const primaryRecipient = useMemo(() => {
    if (mode === "external") {
      return {
        name: recipientName.trim() || "Recipient Name",
        aptrunId: null,
        collegeName: collegeName.trim() || null,
      };
    }
    const first = selectedUsers[0];
    if (!first) {
      return { name: "Select a User", aptrunId: null, collegeName: null };
    }
    return {
      name: selectedUsers.length > 1 ? `${first.name} (+${selectedUsers.length - 1} more)` : first.name,
      aptrunId: first.aptrun_id ?? null,
      collegeName: first.college?.name ?? null,
    };
  }, [mode, recipientName, collegeName, selectedUsers]);

  const canIssue = useMemo(() => {
    if (!selectedTemplate || issuing) return false;
    if (mode === "user" && selectedUsers.length === 0) return false;
    if (mode === "external" && !recipientName.trim()) return false;
    if (selectedTemplate.requires_tech_stack && !techStack.trim()) return false;
    return true;
  }, [selectedTemplate, issuing, mode, selectedUsers, recipientName, techStack]);

  const handleIssue = async () => {
    if (!selectedTemplate) return;
    setError(null);
    setLastIssued(null);
    setLastDelivery(null);
    setLastBatchCount(null);

    if (mode === "user" && selectedUsers.length === 0) {
      setError("Select at least one AptRun user first.");
      return;
    }
    if (mode === "external" && !recipientName.trim()) {
      setError("Enter the recipient's full name.");
      return;
    }
    if (selectedTemplate.requires_tech_stack && !techStack.trim()) {
      setError(
        selectedTemplate.tech_stack_label
          ? `${selectedTemplate.tech_stack_label} is required.`
          : "Select or enter a tech stack."
      );
      return;
    }

    setIssuing(true);
    try {
      const base: Record<string, unknown> = {
        template_id: selectedTemplate.id,
        tech_stack: techStack.trim() || null,
        grade_or_score: gradeOverride.trim() || null,
        program_name: programOverride.trim() || null,
        issued_at: issuedAt || null,
        notify: notifyUser,
      };

      if (mode === "user") {
        if (selectedUsers.length === 1) {
          const res = await api.post<{ certificate: AdminCertificate; delivery?: DeliveryInfo }>(
            "/superadmin/certificates/quick-issue",
            { ...base, user_id: selectedUsers[0].id }
          );
          setLastIssued(res.certificate);
          setLastDelivery(res.delivery ?? null);
          setUserCerts((prev) => [res.certificate, ...prev]);
          triggerToast(`Issued ${res.certificate.certificate_code} to ${res.certificate.recipient_name}.`);
          onIssued?.(res.certificate);
        } else {
          const res = await api.post<{ issued_count: number; certificates: AdminCertificate[] }>(
            "/superadmin/certificates/quick-issue",
            { ...base, user_ids: selectedUsers.map((u) => u.id) }
          );
          setLastBatchCount(res.issued_count);
          setLastIssued(res.certificates[0] ?? null);
          setLastDelivery(null);
          triggerToast(`Issued ${res.issued_count} certificates.`);
          onIssued?.(res.certificates);
        }
      } else {
        const res = await api.post<{ certificate: AdminCertificate; delivery?: DeliveryInfo }>(
          "/superadmin/certificates/quick-issue",
          {
            ...base,
            recipient_name: recipientName.trim(),
            recipient_email: recipientEmail.trim() || null,
            college_name: collegeName.trim() || null,
          }
        );
        setLastIssued(res.certificate);
        setLastDelivery(res.delivery ?? null);
        triggerToast(`Issued ${res.certificate.certificate_code} to ${res.certificate.recipient_name}.`);
        onIssued?.(res.certificate);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? Object.values(err.errors ?? {})[0]?.[0] ?? err.message
          : "Failed to issue certificate.";
      setError(msg);
    } finally {
      setIssuing(false);
    }
  };

  return (
    <div
      className={cn(
        "rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle space-y-4",
        compact && "p-3.5"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-primary">
            <Sparkles className="h-4 w-4 text-accent-primary" />
            One-Click Achievement Certificate Studio
          </h3>
          <p className="text-2xs text-text-muted">
            Select a user, click any AptRun achievement, choose a tech stack if applicable, preview live, and issue in one click.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewTemplate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1.5 text-3xs font-bold text-primary hover:bg-surface-hover"
        >
          <Plus className="h-3.5 w-3.5 text-accent-primary" />
          <span>{showNewTemplate ? "Close New Achievement" : "Add Achievement"}</span>
        </button>
      </div>

      {showNewTemplate && (
        <NewTemplateForm
          categories={categories}
          onCancel={() => setShowNewTemplate(false)}
          onCreated={(created) => {
            setTemplates((prev) => [...prev, created]);
            setSelectedTemplate(created);
            setShowNewTemplate(false);
            triggerToast(`Added achievement "${created.name}".`);
          }}
        />
      )}

      <div className={cn("grid grid-cols-1 gap-5", compact ? "lg:grid-cols-1" : "xl:grid-cols-12")}>
        {/* Left column: Recipient + Achievement Actions + Tech Stack */}
        <div className={cn("space-y-4", !compact && "xl:col-span-7")}>
          {/* Step 1: Recipient */}
          {!preselectedUser && (
            <div className="space-y-2 rounded-control border border-border-subtle bg-elevated/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-2xs font-extrabold uppercase tracking-wider text-text-secondary">
                  1. Select Recipient
                </span>
                <div className="inline-flex rounded-control border border-border-subtle bg-surface p-0.5 text-3xs font-bold">
                  <button
                    type="button"
                    onClick={() => setMode("user")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded px-2.5 py-1",
                      mode === "user" ? "bg-accent-primary text-white" : "text-text-secondary"
                    )}
                  >
                    <Users className="h-3 w-3" /> AptRun User
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("external")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded px-2.5 py-1",
                      mode === "external" ? "bg-accent-primary text-white" : "text-text-secondary"
                    )}
                  >
                    <UserPlus className="h-3 w-3" /> External
                  </button>
                </div>
              </div>

              {mode === "user" ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                    <input
                      type="text"
                      aria-label="Search user for certificate"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search by name, email, or APTUSR ID…"
                      className="w-full rounded-control border border-border-subtle bg-surface py-1.5 pl-8 pr-3 text-xs text-primary outline-none focus:border-accent-primary"
                    />
                  </div>
                  {searchingUsers && <p className="text-3xs text-text-muted">Searching users…</p>}
                  {userHits.length > 0 && (
                    <div className="max-h-36 overflow-y-auto divide-y divide-border-subtle rounded-control border border-border-subtle bg-surface">
                      {userHits.map((u) => {
                        const checked = selectedUsers.some((x) => x.id === u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => toggleUser(u)}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs hover:bg-surface-hover",
                              checked && "bg-accent-primary/10"
                            )}
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-primary truncate">
                                {u.name}{" "}
                                {u.aptrun_id && (
                                  <span className="font-mono text-3xs text-accent-primary">({u.aptrun_id})</span>
                                )}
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
                          {u.name} {u.aptrun_id ? `(${u.aptrun_id})` : ""}
                          <button
                            type="button"
                            onClick={() => setSelectedUsers((prev) => prev.filter((x) => x.id !== u.id))}
                            aria-label={`Remove ${u.name}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Recipient Full Name *"
                    className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
                  />
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="Email (optional)"
                    className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
                  />
                  <input
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="College / Org (optional)"
                    className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
              )}
            </div>
          )}

          {/* Step 2: Achievement / Event Action Grid */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-2xs font-extrabold uppercase tracking-wider text-text-secondary">
                {preselectedUser ? "1." : "2."} Choose Achievement / Event
              </span>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setTemplateCategory("")}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-3xs font-bold transition",
                    templateCategory === ""
                      ? "bg-accent-primary text-white"
                      : "border border-border-subtle bg-elevated text-text-secondary hover:text-primary"
                  )}
                >
                  All
                </button>
                {categories.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setTemplateCategory(c.code)}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-3xs font-bold transition",
                      templateCategory === c.code
                        ? "bg-accent-primary text-white"
                        : "border border-border-subtle bg-elevated text-text-secondary hover:text-primary"
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingTemplates ? (
              <div className="flex items-center gap-2 py-6 text-xs text-text-muted">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading achievement certificates…
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {filteredTemplates.map((tpl) => {
                  const Icon = TEMPLATE_ICONS[tpl.icon] ?? Award;
                  const active = selectedTemplate?.id === tpl.id;
                  const badgeCls = BADGE_STYLES[tpl.badge_color] ?? BADGE_STYLES.indigo;
                  const issuedCount = existingByTemplateId.get(tpl.id)?.length ?? 0;

                  return (
                    <div
                      key={tpl.id}
                      className={cn(
                        "group relative flex items-start gap-2.5 rounded-control border p-2.5 text-left transition",
                        active
                          ? "border-accent-primary bg-accent-primary/10 ring-1 ring-accent-primary/40"
                          : "border-border-subtle bg-elevated/40 hover:border-border-strong hover:bg-surface-hover"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectTemplate(tpl)}
                        aria-pressed={active}
                        className="flex flex-1 items-start gap-2.5 text-left min-w-0"
                      >
                        <span className={cn("mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control border", badgeCls)}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-primary leading-snug">{tpl.name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-3xs text-text-muted">
                            <span>{tpl.category_label}</span>
                            {tpl.requires_tech_stack && (
                              <span className="rounded bg-surface px-1 text-[9px] font-semibold text-accent-primary border border-border-subtle">
                                + Stack
                              </span>
                            )}
                            {issuedCount > 0 && (
                              <span className="rounded bg-emerald-500/15 px-1 text-[9px] font-bold text-emerald-600 dark:text-emerald-300">
                                Issued ({issuedCount})
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => void handleDeleteTemplate(tpl, e)}
                        title={`Delete template "${tpl.name}"`}
                        aria-label={`Delete template ${tpl.name}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 rounded p-1 text-text-muted hover:text-status-danger transition"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 3: Tech Stack / Track Selection (when applicable) */}
          {selectedTemplate?.requires_tech_stack && (
            <div className="space-y-2.5 rounded-control border border-accent-primary/25 bg-accent-primary/[0.04] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-2xs font-extrabold uppercase tracking-wider text-primary">
                  {preselectedUser ? "2." : "3."} {selectedTemplate.tech_stack_label || "Select Tech Stack"} *
                </label>
                {techStack && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-primary px-2.5 py-0.5 text-3xs font-bold text-white">
                    <Check className="h-3 w-3" /> {techStack}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={stackFilter}
                  onChange={(e) => setStackFilter(e.target.value)}
                  placeholder="Filter stacks (e.g. React, Python, Java)…"
                  className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
                />
                <input
                  type="text"
                  aria-label="Custom tech stack"
                  value={techStack}
                  onChange={(e) => setTechStack(e.target.value)}
                  placeholder="Or type custom stack (e.g. ReactJS)…"
                  className="rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pt-1">
                {filteredTechStacks.map((st) => {
                  const selected = techStack.toLowerCase() === st.label.toLowerCase();
                  return (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setTechStack(st.label)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-3xs font-bold transition",
                        selected
                          ? "border-accent-primary bg-accent-primary text-white shadow-sm"
                          : "border-border-subtle bg-surface text-text-secondary hover:border-accent-primary/50 hover:text-primary"
                      )}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {matchingExistingCert && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-2xs">
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                Note: This user already holds{" "}
                <span className="font-mono font-bold">{matchingExistingCert.certificate_code}</span> for this achievement. Issuing again creates a new certificate.
              </span>
              <button
                type="button"
                disabled={actingCertId === matchingExistingCert.id}
                onClick={() => void handleDeleteIssuedCert(matchingExistingCert)}
                className="inline-flex items-center gap-1 rounded border border-status-danger/30 bg-surface px-2 py-0.5 text-3xs font-bold text-status-danger hover:bg-status-danger/10"
              >
                <Trash2 className="h-3 w-3" /> Delete Old
              </button>
            </div>
          )}

          {/* Optional Quick Overrides */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">
                Score / Grade (optional)
              </label>
              <input
                value={gradeOverride}
                onChange={(e) => setGradeOverride(e.target.value)}
                placeholder={selectedTemplate?.default_grade_or_score || "e.g. 94% Verified"}
                className="w-full rounded-control border border-border-subtle bg-elevated px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">
                Program / Event (optional)
              </label>
              <input
                value={programOverride}
                onChange={(e) => setProgramOverride(e.target.value)}
                placeholder={selectedTemplate?.program_template || "Event / Cohort"}
                className="w-full rounded-control border border-border-subtle bg-elevated px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">
                Issue Date
              </label>
              <input
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className="w-full rounded-control border border-border-subtle bg-elevated px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>
        </div>

        {/* Right column: Live Certificate Preview + Issue Button */}
        <div className={cn("flex flex-col justify-between space-y-3", !compact && "xl:col-span-5")}>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-extrabold uppercase tracking-wider text-text-secondary">
                Live Certificate Preview
              </span>
              {lastIssued && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-3xs font-bold text-emerald-600 dark:text-emerald-300">
                  Saved: {lastIssued.certificate_code}
                </span>
              )}
            </div>

            <CertificatePreviewCard
              recipientName={primaryRecipient.name}
              recipientAptrunId={primaryRecipient.aptrunId}
              collegeName={primaryRecipient.collegeName}
              categoryLabel={selectedTemplate?.category_label || "Achievement"}
              title={previewTitle}
              programName={previewProgram}
              techStack={techStack.trim() || null}
              description={previewDescription}
              gradeOrScore={previewGrade}
              issuedAt={issuedAt}
              certificateCode={lastIssued?.certificate_code}
            />
          </div>

          {error && (
            <div role="alert" className="rounded-control border border-status-danger/30 bg-status-danger/10 p-2.5 text-2xs font-semibold text-status-danger">
              {error}
            </div>
          )}

          {lastIssued && (
            <div className="space-y-2 rounded-control border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-300">
                    {lastBatchCount
                      ? `Issued ${lastBatchCount} certificates and saved to AptRun records!`
                      : `Certificate ${lastIssued.certificate_code} issued & saved!`}
                  </div>
                  <div className="text-3xs text-text-muted">
                    Recipient: {lastIssued.recipient_name} · /verify?id={lastIssued.certificate_code}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={`${API_URL}/public/certificates/${encodeURIComponent(lastIssued.certificate_code)}/download`}
                    download={`${lastIssued.certificate_code}.pdf`}
                    className="inline-flex items-center gap-1 rounded-control border border-emerald-500/40 bg-surface px-2.5 py-1 text-3xs font-bold text-primary hover:bg-surface-hover"
                  >
                    <Download className="h-3 w-3" /> PDF
                  </a>
                  <a
                    href={`/verify?id=${encodeURIComponent(lastIssued.certificate_code)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-control border border-emerald-500/40 bg-surface px-2.5 py-1 text-3xs font-bold text-primary hover:bg-surface-hover"
                  >
                    <ExternalLink className="h-3 w-3" /> Verify
                  </a>
                  <button
                    type="button"
                    disabled={actingCertId === lastIssued.id}
                    onClick={() => void handleDeleteIssuedCert(lastIssued)}
                    className="inline-flex items-center gap-1 rounded-control border border-status-danger/40 bg-surface px-2.5 py-1 text-3xs font-bold text-status-danger hover:bg-status-danger/10 disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>

              {lastDelivery && (
                <div className="flex flex-wrap gap-2 pt-0.5 text-3xs">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold",
                      lastDelivery.notified
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-surface text-text-muted"
                    )}
                  >
                    <Bell className="h-3 w-3" />
                    {lastDelivery.notified ? "Dashboard Notification Sent" : "No In-App Notification"}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold",
                      lastDelivery.email_dispatched
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-surface text-text-muted"
                    )}
                  >
                    <Mail className="h-3 w-3" />
                    {lastDelivery.email_dispatched
                      ? `PDF Email Dispatched (${lastDelivery.recipient_email})`
                      : "No Email Address"}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
              <input
                type="checkbox"
                checked={notifyUser}
                onChange={(e) => setNotifyUser(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-border-strong text-accent-primary focus:ring-accent-primary"
              />
              <span>Notify user &amp; send PDF email</span>
            </label>

            <button
              type="button"
              disabled={!canIssue}
              onClick={() => void handleIssue()}
              className="inline-flex items-center gap-2 rounded-btn bg-accent-primary px-5 py-2.5 text-xs font-extrabold text-white shadow-subtle transition hover:bg-accent-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {issuing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />}
              <span>
                {mode === "user" && selectedUsers.length > 1
                  ? `Issue ${selectedUsers.length} Certificates`
                  : "Issue Certificate"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Selected User's Existing Certificates Ledger (instant view, resend, download, delete anytime) */}
      {activeSingleUserId !== null && (userCerts.length > 0 || loadingUserCerts) && (
        <div className="space-y-2 border-t border-border-subtle pt-3">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-extrabold uppercase tracking-wider text-text-secondary">
              Issued Certificates for {selectedUsers[0]?.name} ({userCerts.length})
            </span>
          </div>

          {loadingUserCerts ? (
            <p className="text-3xs text-text-muted">Loading user certificates…</p>
          ) : (
            <div className="divide-y divide-border-subtle rounded-control border border-border-subtle bg-elevated/30">
              {userCerts.map((cert) => (
                <div key={cert.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-2xs font-black text-primary">{cert.certificate_code}</span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase",
                          cert.status === "verified"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                            : "bg-status-danger/15 text-status-danger"
                        )}
                      >
                        {cert.status}
                      </span>
                      {cert.tech_stack && (
                        <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-accent-primary border border-border-subtle">
                          {cert.tech_stack}
                        </span>
                      )}
                    </div>
                    <div className="truncate font-semibold text-primary">{cert.title}</div>
                    <div className="text-3xs text-text-muted">
                      {cert.category_label}
                      {cert.issued_at ? ` · ${cert.issued_at}` : ""}
                      {cert.notified_at ? " · Notified ✓" : ""}
                      {cert.emailed_at ? ` · Emailed ${formatPushTimestamp(cert.emailed_at)?.combined ?? "✓"}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {cert.status === "verified" && (
                      <>
                        <button
                          type="button"
                          disabled={actingCertId === cert.id}
                          onClick={() => void handleResendCert(cert)}
                          title="Resend Email & Notification"
                          className="rounded-control border border-border-subtle bg-surface px-2 py-1 text-3xs font-bold text-primary hover:bg-surface-hover disabled:opacity-50"
                        >
                          <Mail className="h-3 w-3" />
                        </button>
                        <a
                          href={`${API_URL}/public/certificates/${encodeURIComponent(cert.certificate_code)}/download`}
                          download={`${cert.certificate_code}.pdf`}
                          title="Download PDF"
                          className="rounded-control border border-border-subtle bg-surface px-2 py-1 text-3xs font-bold text-primary hover:bg-surface-hover"
                        >
                          <Download className="h-3 w-3" />
                        </a>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={actingCertId === cert.id}
                      onClick={() => void handleDeleteIssuedCert(cert)}
                      title="Delete certificate permanently"
                      aria-label={`Delete ${cert.certificate_code}`}
                      className="rounded-control border border-status-danger/30 bg-status-danger/10 px-2 py-1 text-3xs font-bold text-status-danger hover:bg-status-danger/20 disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function NewTemplateForm({
  categories,
  onCancel,
  onCreated,
}: {
  categories: CertificateCategoryOption[];
  onCancel: () => void;
  onCreated: (tpl: CertificateTemplate) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState(categories[0]?.code ?? "achievement");
  const [requiresStack, setRequiresStack] = useState(false);
  const [stackLabel, setStackLabel] = useState("Select Tech Stack / Track");
  const [stackOptionsRaw, setStackOptionsRaw] = useState("ReactJS, Node.js, Python, Java");
  const [titleTemplate, setTitleTemplate] = useState("");
  const [programTemplate, setProgramTemplate] = useState("");
  const [descriptionTemplate, setDescriptionTemplate] = useState("");
  const [defaultGrade, setDefaultGrade] = useState("Verified");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!name.trim() || !titleTemplate.trim()) {
      setErr("Achievement name and certificate title template are required.");
      return;
    }
    setSaving(true);
    try {
      const options = requiresStack
        ? stackOptionsRaw
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      const res = await api.post<{ template: CertificateTemplate }>(
        "/superadmin/certificates/templates",
        {
          name: name.trim(),
          category,
          requires_tech_stack: requiresStack,
          tech_stack_label: requiresStack ? stackLabel.trim() : null,
          tech_stack_options: options,
          title_template: titleTemplate.trim(),
          program_template: programTemplate.trim() || null,
          description_template: descriptionTemplate.trim() || null,
          default_grade_or_score: defaultGrade.trim() || null,
        }
      );
      onCreated(res.template);
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : "Could not save achievement template.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-control border border-accent-primary/30 bg-elevated/50 p-3.5 text-xs"
    >
      <div className="font-extrabold text-primary">Create Reusable Achievement Certificate</div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-3xs font-bold text-text-secondary">Achievement Name *</label>
          <input
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!titleTemplate) {
                setTitleTemplate(requiresStack ? `${e.target.value} — {stack}` : e.target.value);
              }
            }}
            placeholder="e.g. Summer Bootcamp Topper"
            className="w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-primary outline-none focus:border-accent-primary"
          />
        </div>
        <div>
          <label className="mb-1 block text-3xs font-bold text-text-secondary">Category *</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-primary outline-none focus:border-accent-primary"
          >
            {categories.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-3xs font-bold text-text-secondary">Default Score / Grade</label>
          <input
            value={defaultGrade}
            onChange={(e) => setDefaultGrade(e.target.value)}
            placeholder="e.g. Distinction"
            className="w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-primary outline-none focus:border-accent-primary"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-3xs font-bold text-text-secondary">
            Certificate Title Template * (use {"{stack}"} for tech stack)
          </label>
          <input
            required
            value={titleTemplate}
            onChange={(e) => setTitleTemplate(e.target.value)}
            placeholder="e.g. AptRun Bootcamp Graduate — {stack}"
            className="w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-primary outline-none focus:border-accent-primary"
          />
        </div>
        <div>
          <label className="mb-1 block text-3xs font-bold text-text-secondary">Program / Event</label>
          <input
            value={programTemplate}
            onChange={(e) => setProgramTemplate(e.target.value)}
            placeholder="e.g. AptRun Summer Bootcamp"
            className="w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-primary outline-none focus:border-accent-primary"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex items-center gap-2 font-semibold text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={requiresStack}
            onChange={(e) => setRequiresStack(e.target.checked)}
          />
          <span>Requires Tech Stack / Track selection</span>
        </label>
      </div>

      {requiresStack && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-3xs font-bold text-text-secondary">Selector Label</label>
            <input
              value={stackLabel}
              onChange={(e) => setStackLabel(e.target.value)}
              className="w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-primary outline-none focus:border-accent-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-3xs font-bold text-text-secondary">Options (comma-separated)</label>
            <input
              value={stackOptionsRaw}
              onChange={(e) => setStackOptionsRaw(e.target.value)}
              className="w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-primary outline-none focus:border-accent-primary"
            />
          </div>
        </div>
      )}

      <div>
        <label className="mb-1 block text-3xs font-bold text-text-secondary">Description Template</label>
        <input
          value={descriptionTemplate}
          onChange={(e) => setDescriptionTemplate(e.target.value)}
          placeholder="Awarded for completing {stack}…"
          className="w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-primary outline-none focus:border-accent-primary"
        />
      </div>

      {err && <p className="text-status-danger font-semibold">{err}</p>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-control border border-border-subtle bg-surface px-3 py-1.5 font-bold text-text-secondary"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1 rounded-control bg-accent-primary px-3.5 py-1.5 font-bold text-white disabled:opacity-50"
        >
          {saving && <Loader2 className="h-3 w-3 animate-spin" />} Save Achievement
        </button>
      </div>
    </form>
  );
}
