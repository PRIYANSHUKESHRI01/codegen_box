"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Send,
  CalendarClock,
  Save,
  Eye,
  Users2,
  Loader2,
  X,
  Upload,
  CheckCircle2,
  Link2,
  BookmarkPlus,
  Mail,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus } from "@/types/lead";
import {
  AUDIENCE_LABELS,
  type AudiencePreviewResponse,
  type AudienceType,
  type CampaignSummary,
  type MarketingEmailTemplate,
} from "@/types/marketingCampaign";

interface ManualContact {
  email: string;
  name?: string;
}

interface CampaignComposerModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (campaign: CampaignSummary) => void;
  templates: MarketingEmailTemplate[];
  onTemplateSaved?: (template: MarketingEmailTemplate) => void;
  initialLeadIds?: number[];
  initialAudienceType?: AudienceType;
  initialCampaignName?: string;
}

function sanitizePreviewHtml(raw: string): string {
  return raw
    .replace(/<(script|style|iframe|object|embed|form)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data):[^"']*\2/gi, '$1=$2#$2');
}

function parseManualContacts(input: string): ManualContact[] {
  const seen = new Set<string>();
  const rows: ManualContact[] = [];
  const lines = input.split(/[\r\n;]+/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Support: "Name <email@domain.com>" OR "email@domain.com, Name" OR "email1, email2"
    const angleMatch = line.match(/^([^<]+)<([^>]+)>$/);
    if (angleMatch) {
      const email = angleMatch[2].trim().toLowerCase();
      const name = angleMatch[1].trim().replace(/^["']|["']$/g, "");
      if (email.includes("@") && !seen.has(email)) {
        seen.add(email);
        rows.push({ email, ...(name ? { name } : {}) });
      }
      continue;
    }

    const parts = line.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length === 2 && parts[0].includes("@") && !parts[1].includes("@")) {
      const email = parts[0].toLowerCase();
      if (!seen.has(email)) {
        seen.add(email);
        rows.push({ email, name: parts[1].replace(/^["']|["']$/g, "") });
      }
      continue;
    }

    if (parts.length === 2 && !parts[0].includes("@") && parts[1].includes("@")) {
      const email = parts[1].toLowerCase();
      if (!seen.has(email)) {
        seen.add(email);
        rows.push({ email, name: parts[0].replace(/^["']|["']$/g, "") });
      }
      continue;
    }

    for (const part of parts) {
      const email = part.toLowerCase();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !seen.has(email)) {
        seen.add(email);
        rows.push({ email });
      }
    }
  }

  return rows.slice(0, 5000);
}

export function CampaignComposerModal({
  open,
  onClose,
  onCreated,
  templates,
  onTemplateSaved,
  initialLeadIds,
  initialAudienceType,
  initialCampaignName,
}: CampaignComposerModalProps) {
  const [name, setName] = useState(initialCampaignName ?? "");
  const [templateId, setTemplateId] = useState<number | null>(null);
  const [subject, setSubject] = useState("{{first_name}}, your AptRun placement sprint awaits");
  const [previewText, setPreviewText] = useState("Timed coding + AI mock interviews built for placement season.");
  const [fromName, setFromName] = useState("AptRun Growth Team");
  const [replyTo, setReplyTo] = useState("");
  const [bodyHtml, setBodyHtml] = useState(
    "<p>Hi {{first_name}},</p><p>Your placement preparation track on <strong>AptRun</strong> is ready. Take 15 minutes today to benchmark your readiness across real interview rounds.</p><ul><li>Practice curated company coding sets</li><li>Complete a rubric-scored AI voice mock interview</li></ul>"
  );
  const [ctaLabel, setCtaLabel] = useState("Open AptRun Workspace");
  const [ctaUrl, setCtaUrl] = useState("https://aptrun.com/dashboard");

  const [audienceType, setAudienceType] = useState<AudienceType>(initialAudienceType ?? "direct_leads");
  const [leadStatuses, setLeadStatuses] = useState<LeadStatus[]>(["new", "contacted", "engaged"]);
  const [enquiryAudiences, setEnquiryAudiences] = useState<string[]>(["institution", "company", "academy"]);
  const [manualText, setManualText] = useState("");
  const [useSelectedLeadIds, setUseSelectedLeadIds] = useState<boolean>(Boolean(initialLeadIds && initialLeadIds.length > 0));

  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");

  const [previewResult, setPreviewResult] = useState<AudiencePreviewResponse | null>(null);
  const [loadingAudience, setLoadingAudience] = useState(false);
  const [submitting, setSubmitting] = useState<"draft" | "send" | "schedule" | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialLeadIds && initialLeadIds.length > 0) {
      setAudienceType("direct_leads");
      setUseSelectedLeadIds(true);
      setLeadStatuses([]);
    } else if (initialAudienceType) {
      setAudienceType(initialAudienceType);
      setUseSelectedLeadIds(false);
    }
    if (initialCampaignName) setName(initialCampaignName);
  }, [open, initialLeadIds, initialAudienceType, initialCampaignName]);

  const manualRecipients = useMemo(() => parseManualContacts(manualText), [manualText]);

  const audienceFilters = useMemo(() => {
    if (audienceType === "direct_leads") {
      return {
        ...(useSelectedLeadIds && initialLeadIds?.length ? { lead_ids: initialLeadIds } : {}),
        ...(leadStatuses.length > 0 ? { statuses: leadStatuses } : {}),
      };
    }
    if (audienceType === "enquiries") {
      return {
        ...(enquiryAudiences.length > 0 ? { audiences: enquiryAudiences } : {}),
        ...(leadStatuses.length > 0 ? { statuses: leadStatuses } : {}),
      };
    }
    return {};
  }, [audienceType, useSelectedLeadIds, initialLeadIds, leadStatuses, enquiryAudiences]);

  const checkAudienceReach = async () => {
    setLoadingAudience(true);
    try {
      const res = await api.post<AudiencePreviewResponse>("/marketing/audiences/preview", {
        audience_type: audienceType,
        audience_filters: audienceFilters,
        ...(audienceType === "manual_list" ? { manual_recipients: manualRecipients } : {}),
      });
      setPreviewResult(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not calculate audience size.");
    } finally {
      setLoadingAudience(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      void checkAudienceReach();
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, audienceType, JSON.stringify(audienceFilters), manualRecipients.length]);

  const applyTemplate = (tpl: MarketingEmailTemplate) => {
    setTemplateId(tpl.id);
    if (!name.trim()) setName(`${tpl.name} — ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`);
    setSubject(tpl.subject);
    setPreviewText(tpl.preview_text ?? "");
    setBodyHtml(tpl.body_html);
    setCtaLabel(tpl.cta_label ?? "");
    setCtaUrl(tpl.cta_url ?? "");
    toast.success(`Applied "${tpl.name}" template.`);
  };

  const handleSaveAsTemplate = async () => {
    const tplName = window.prompt("Template name:", name.trim() || "Custom AptRun Outreach");
    if (!tplName || !tplName.trim()) return;
    setSavingTemplate(true);
    try {
      const res = await api.post<{ template: MarketingEmailTemplate }>("/marketing/templates", {
        name: tplName.trim(),
        category: "custom",
        subject,
        preview_text: previewText || null,
        body_html: bodyHtml,
        cta_label: ctaLabel || null,
        cta_url: ctaUrl || null,
      });
      toast.success("Saved to template library.");
      onTemplateSaved?.(res.template);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save template.");
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleCsvUpload = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setManualText((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
    toast.success(`Imported contacts from ${file.name}.`);
  };

  const insertMergeTag = (tag: string) => {
    setBodyHtml((prev) => `${prev}${prev.endsWith(" ") || prev.endsWith(">") ? "" : " "}${tag}`);
  };

  const submitCampaign = async (action: "draft" | "send" | "schedule") => {
    if (!name.trim() || !subject.trim() || !bodyHtml.trim()) {
      toast.error("Campaign name, subject line, and body are required.");
      return;
    }
    if (action === "schedule" && !scheduledAt) {
      toast.error("Pick a date and time for scheduled sending.");
      return;
    }
    if (audienceType === "manual_list" && manualRecipients.length === 0) {
      toast.error("Add at least one valid email address to your custom list.");
      return;
    }

    setSubmitting(action);
    try {
      const res = await api.post<{ campaign: CampaignSummary }>("/marketing/campaigns", {
        name: name.trim(),
        template_id: templateId,
        subject: subject.trim(),
        preview_text: previewText.trim() || null,
        from_name: fromName.trim() || null,
        reply_to: replyTo.trim() || null,
        body_html: bodyHtml,
        cta_label: ctaLabel.trim() || null,
        cta_url: ctaUrl.trim() || null,
        audience_type: audienceType,
        audience_filters: audienceFilters,
        ...(audienceType === "manual_list" ? { manual_recipients: manualRecipients } : {}),
        action,
        ...(action === "schedule" ? { scheduled_at: new Date(scheduledAt).toISOString() } : {}),
      });

      toast.success(
        action === "draft"
          ? "Campaign saved as draft."
          : action === "schedule"
          ? "Campaign scheduled cleanly."
          : `Campaign queued for ${res.campaign.total_recipients} recipient(s)!`
      );
      onCreated(res.campaign);
      onClose();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save campaign.");
    } finally {
      setSubmitting(null);
    }
  };

  const renderedPreviewHtml = useMemo(() => {
    const personalized = bodyHtml
      .replace(/\{\{first_name\}\}/g, "Aarav")
      .replace(/\{\{name\}\}/g, "Aarav Sharma")
      .replace(/\{\{email\}\}/g, "aarav@example.edu")
      .replace(/\{\{cta_url\}\}/g, ctaUrl || "https://aptrun.com");
    return sanitizePreviewHtml(personalized);
  }, [bodyHtml, ctaUrl]);

  const renderedSubject = useMemo(
    () =>
      subject
        .replace(/\{\{first_name\}\}/g, "Aarav")
        .replace(/\{\{name\}\}/g, "Aarav Sharma")
        .replace(/\{\{email\}\}/g, "aarav@example.edu"),
    [subject]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-6xl max-h-[92vh] rounded-panel bg-surface border border-border-strong shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between gap-4 bg-elevated/40">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-control bg-accent-primary/15 text-accent-primary flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-primary">Create Tracked Bulk Email Campaign</h2>
              <p className="text-2xs text-text-muted">
                Automatic 1x1 open tracking, click attribution, suppression hygiene &amp; RFC-8058 unsubscribe headers.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-control text-text-muted hover:text-primary hover:bg-elevated transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-column body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle">
          {/* Composer Form */}
          <div className="lg:col-span-7 p-6 space-y-5 overflow-y-auto">
            {/* Templates */}
            {templates.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-2xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-accent-primary" /> Quick Start Template
                  </label>
                  <button
                    type="button"
                    onClick={handleSaveAsTemplate}
                    disabled={savingTemplate}
                    className="text-2xs font-semibold text-accent-primary hover:underline flex items-center gap-1"
                  >
                    <BookmarkPlus className="w-3 h-3" /> {savingTemplate ? "Saving..." : "Save current as template"}
                  </button>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className={cn(
                        "shrink-0 px-3 py-2 rounded-control border text-left transition-all max-w-[200px]",
                        templateId === tpl.id
                          ? "bg-accent-primary/10 border-accent-primary text-primary"
                          : "bg-elevated/50 border-border-subtle text-text-secondary hover:border-border-strong"
                      )}
                    >
                      <div className="text-xs font-bold truncate">{tpl.name}</div>
                      <div className="text-3xs text-text-muted uppercase tracking-wide mt-0.5">{tpl.category.replace("_", " ")}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Campaign Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Internal Campaign Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Dec Direct Leads Reactivation"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">From Display Name</label>
                <input
                  type="text"
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                  placeholder="AptRun Growth Team"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Email Subject Line *</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Supports {{first_name}}, {{name}}"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Reply-To Address (optional)</label>
                <input
                  type="email"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.target.value)}
                  placeholder="growth@aptrun.com"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-2xs font-semibold text-text-secondary mb-1">Inbox Preview Text (Preheader)</label>
              <input
                type="text"
                value={previewText}
                onChange={(e) => setPreviewText(e.target.value)}
                placeholder="Shown beside the subject in Gmail/Outlook..."
                className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            {/* Body HTML + Merge Tags */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-2xs font-semibold text-text-secondary">Email Body (HTML / Safe Formatting) *</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {["{{first_name}}", "{{name}}", "{{email}}"].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => insertMergeTag(tag)}
                      className="px-2 py-0.5 rounded bg-elevated border border-border-subtle text-3xs font-mono text-text-secondary hover:text-primary"
                    >
                      +{tag}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setBodyHtml((p) => `${p}\n<p>Check out <a href="https://aptrun.com">AptRun</a> today.</p>`)}
                    className="px-2 py-0.5 rounded bg-elevated border border-border-subtle text-3xs text-text-secondary hover:text-primary flex items-center gap-1"
                  >
                    <Link2 className="w-2.5 h-2.5" /> +Tracked Link
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                value={bodyHtml}
                onChange={(e) => setBodyHtml(e.target.value)}
                className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary leading-relaxed"
              />
            </div>

            {/* Tracked CTA */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-panel bg-elevated/40 border border-border-subtle">
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Primary CTA Button Label</label>
                <input
                  type="text"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="Start Practice Sprint"
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">CTA Destination URL (Click Tracked)</label>
                <input
                  type="url"
                  value={ctaUrl}
                  onChange={(e) => setCtaUrl(e.target.value)}
                  placeholder="https://aptrun.com/dashboard"
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>

            {/* Audience Targeting */}
            <div className="space-y-3 p-4 rounded-panel bg-elevated/40 border border-border-subtle">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-2xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Users2 className="w-3.5 h-3.5 text-accent-primary" /> Target Audience Segment
                </span>
                <div className="flex items-center gap-2 text-2xs">
                  {loadingAudience ? (
                    <span className="text-text-muted flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Calculating...</span>
                  ) : previewResult ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-status-success/10 text-status-success font-bold border border-status-success/25">
                      {previewResult.eligible_count} eligible
                      {previewResult.suppressed_count > 0 ? ` (${previewResult.suppressed_count} opted-out skipped)` : ""}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(AUDIENCE_LABELS) as AudienceType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setAudienceType(type)}
                    className={cn(
                      "px-3 py-2 rounded-control border text-2xs font-bold text-left transition-all",
                      audienceType === type
                        ? "bg-accent-primary text-white border-accent-primary shadow-subtle"
                        : "bg-surface border-border-subtle text-text-secondary hover:text-primary"
                    )}
                  >
                    {AUDIENCE_LABELS[type]}
                  </button>
                ))}
              </div>

              {audienceType === "direct_leads" && (
                <div className="space-y-2 pt-1">
                  {initialLeadIds && initialLeadIds.length > 0 && (
                    <label className="flex items-center gap-2 text-xs font-semibold text-primary">
                      <input
                        type="checkbox"
                        checked={useSelectedLeadIds}
                        onChange={(e) => setUseSelectedLeadIds(e.target.checked)}
                        className="rounded"
                      />
                      Target only the {initialLeadIds.length} lead(s) you selected
                    </label>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {LEAD_STATUSES.map((s) => {
                      const active = leadStatuses.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() =>
                            setLeadStatuses((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))
                          }
                          className={cn(
                            "px-2.5 py-1 rounded-full text-3xs font-bold border transition-colors",
                            active
                              ? "bg-accent-primary/15 text-accent-primary border-accent-primary/40"
                              : "bg-surface text-text-muted border-border-subtle"
                          )}
                        >
                          {LEAD_STATUS_LABELS[s]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {audienceType === "enquiries" && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    { id: "institution", label: "College / TPO" },
                    { id: "company", label: "Recruiters / Companies" },
                    { id: "academy", label: "AptRun Academy" },
                  ].map((item) => {
                    const active = enquiryAudiences.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setEnquiryAudiences((prev) =>
                            prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                          )
                        }
                        className={cn(
                          "px-2.5 py-1 rounded-full text-3xs font-bold border transition-colors",
                          active
                            ? "bg-accent-primary/15 text-accent-primary border-accent-primary/40"
                            : "bg-surface text-text-muted border-border-subtle"
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {audienceType === "manual_list" && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-2xs text-text-muted">Paste emails or `Name &lt;email&gt;` lines, or upload CSV:</span>
                    <label className="cursor-pointer px-2.5 py-1 rounded-control bg-surface border border-border-subtle text-2xs font-bold text-primary hover:border-accent-primary flex items-center gap-1">
                      <Upload className="w-3 h-3" /> Import CSV
                      <input
                        type="file"
                        accept=".csv,.txt"
                        className="hidden"
                        onChange={(e) => void handleCsvUpload(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder={"priya@college.edu, Priya Nair\nrahul@company.io"}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                  />
                  <div className="text-3xs text-text-muted">{manualRecipients.length} valid unique email(s) parsed</div>
                </div>
              )}
            </div>

            {/* Optional Schedule */}
            <div className="flex items-center gap-3 flex-wrap pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={scheduleEnabled}
                  onChange={(e) => setScheduleEnabled(e.target.checked)}
                  className="rounded"
                />
                Schedule for later
              </label>
              {scheduleEnabled && (
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              )}
            </div>
          </div>

          {/* Live Inbox Preview */}
          <div className="lg:col-span-5 p-6 bg-background/60 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-accent-primary" /> Live Inbox Preview
              </span>
              <span className="text-3xs text-text-muted">Merge sample: Aarav Sharma</span>
            </div>

            {/* Simulated Email Client Chrome */}
            <div className="rounded-panel border border-border-subtle bg-white text-slate-900 overflow-hidden shadow-lg">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-1">
                <div className="text-xs font-bold text-slate-900 truncate">{renderedSubject || "Subject line preview"}</div>
                <div className="text-[11px] text-slate-500 truncate">
                  From: {fromName || "AptRun"} &bull; {previewText || "Preheader text..."}
                </div>
              </div>
              <div className="h-1 bg-gradient-to-r from-indigo-600 to-sky-500" />
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-base font-extrabold tracking-tight text-indigo-950">AptRun</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 border border-slate-200 rounded-full px-2.5 py-0.5">
                    AptRun Updates
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 leading-snug">{renderedSubject}</h3>
                <div
                  className="text-sm leading-relaxed text-slate-700 space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-indigo-600 [&_a]:underline"
                  dangerouslySetInnerHTML={{ __html: renderedPreviewHtml }}
                />
                {ctaLabel.trim() && ctaUrl.trim() && (
                  <div className="pt-2">
                    <span className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow">
                      {ctaLabel}
                    </span>
                  </div>
                )}
                <div className="pt-4 border-t border-slate-200 text-[11px] text-slate-400">
                  Tracked with open beacon + click attribution &bull; One-click Unsubscribe included
                </div>
              </div>
            </div>

            {previewResult && previewResult.sample.length > 0 && (
              <div className="rounded-panel border border-border-subtle bg-surface p-3.5 space-y-2">
                <div className="text-2xs font-bold text-primary flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-status-success" />
                  First {previewResult.sample.length} matching recipients
                </div>
                <div className="max-h-36 overflow-y-auto divide-y divide-border-subtle text-2xs">
                  {previewResult.sample.map((r) => (
                    <div key={r.email} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-primary">{r.name ? `${r.name} <${r.email}>` : r.email}</span>
                      <span className="text-3xs text-text-muted uppercase shrink-0">{r.recipient_type}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border-subtle bg-elevated/40 flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-control border border-border-subtle text-xs font-semibold text-text-secondary hover:text-primary"
          >
            Cancel
          </button>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => void submitCampaign("draft")}
              disabled={submitting !== null}
              className="px-4 py-2 rounded-control border border-border-subtle bg-surface hover:border-border-strong text-xs font-bold text-primary flex items-center gap-1.5 disabled:opacity-50"
            >
              {submitting === "draft" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Draft
            </button>
            {scheduleEnabled && (
              <button
                type="button"
                onClick={() => void submitCampaign("schedule")}
                disabled={submitting !== null}
                className="px-4 py-2 rounded-control bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {submitting === "schedule" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarClock className="w-3.5 h-3.5" />}
                Schedule Campaign
              </button>
            )}
            <button
              type="button"
              onClick={() => void submitCampaign("send")}
              disabled={submitting !== null}
              className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-subtle disabled:opacity-50"
            >
              {submitting === "send" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Send Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
