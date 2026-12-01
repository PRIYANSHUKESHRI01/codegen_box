"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Mail,
  Plus,
  Search,
  Eye,
  MousePointerClick,
  Send,
  Sparkles,
  Trash2,
  Loader2,
  BarChart3,
  FileText,
  UserX,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { CampaignComposerModal } from "@/components/marketing/CampaignComposerModal";
import { CampaignDetailDrawer } from "@/components/marketing/CampaignDetailDrawer";
import { cn } from "@/lib/utils";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userHasPermission } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";
import {
  AUDIENCE_LABELS,
  CAMPAIGN_STATUS_META,
  type AudienceType,
  type CampaignStatus,
  type CampaignSummary,
  type CampaignsIndexResponse,
  type MarketingEmailTemplate,
} from "@/types/marketingCampaign";

function CampaignsPageContent() {
  const { status, user: me } = useAuthGuard(["admin_marketing", "superadmin"]);
  const searchParams = useSearchParams();
  const presetAudience = (searchParams?.get("audience") as AudienceType | null) ?? undefined;
  const shouldOpenComposer = searchParams?.get("compose") === "1";

  const [tab, setTab] = useState<"campaigns" | "templates">("campaigns");
  const [data, setData] = useState<CampaignsIndexResponse | null>(null);
  const [templates, setTemplates] = useState<MarketingEmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<CampaignStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [composerOpen, setComposerOpen] = useState(shouldOpenComposer);
  const [activeCampaignId, setActiveCampaignId] = useState<number | null>(null);

  const hasOutreachAccess = userHasPermission(me, "lead_outreach");
  const shellRole = me?.role === "superadmin" ? "superadmin" : "admin_marketing";

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page) });
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());

      const [campRes, tplRes] = await Promise.all([
        api.get<CampaignsIndexResponse>(`/marketing/campaigns?${qs}`),
        api.get<{ templates: MarketingEmailTemplate[] }>("/marketing/templates"),
      ]);
      setData(campRes);
      setTemplates(tplRes.templates);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load email campaigns.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    if (status === "ready" && hasOutreachAccess) {
      void loadAll();
    }
  }, [status, hasOutreachAccess, loadAll]);

  const handleDeleteCampaign = async (c: CampaignSummary) => {
    try {
      await api.delete(`/marketing/campaigns/${c.id}`);
      toast.success("Campaign deleted.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete campaign.");
    }
  };

  const handleDeleteTemplate = async (t: MarketingEmailTemplate) => {
    try {
      await api.delete(`/marketing/templates/${t.id}`);
      toast.success("Template deleted.");
      setTemplates((prev) => prev.filter((x) => x.id !== t.id));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete template.");
    }
  };

  if (status !== "ready") return <SessionLoader />;

  if (!hasOutreachAccess) {
    return (
      <DashboardShell role={shellRole} title="Campaign Studio">
        <AccessDeniedNotice section="Bulk Email Campaigns" />
      </DashboardShell>
    );
  }

  const kpis = data?.kpis;
  const rows = data?.campaigns.data ?? [];

  return (
    <DashboardShell
      role={shellRole}
      title="Email Campaign Studio"
      subtitle="Design, schedule, and send tracked bulk email campaigns with real-time open, click & unsubscribe analytics."
    >
      <div className="space-y-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
            <div className="text-2xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-accent-primary" /> Campaigns
            </div>
            <div className="text-2xl font-black font-mono text-primary mt-2">{kpis?.total_campaigns ?? "—"}</div>
          </div>
          <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
            <div className="text-2xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-indigo-400" /> Emails Sent
            </div>
            <div className="text-2xl font-black font-mono text-primary mt-2">{kpis?.total_sent ?? "—"}</div>
          </div>
          <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
            <div className="text-2xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-sky-400" /> Avg Open Rate
            </div>
            <div className="text-2xl font-black font-mono text-primary mt-2">
              {kpis ? `${kpis.avg_open_rate}%` : "—"}
            </div>
          </div>
          <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
            <div className="text-2xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <MousePointerClick className="w-3.5 h-3.5 text-status-success" /> Avg Click Rate
            </div>
            <div className="text-2xl font-black font-mono text-primary mt-2">
              {kpis ? `${kpis.avg_click_rate}%` : "—"}
            </div>
          </div>
          <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
            <div className="text-2xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <UserX className="w-3.5 h-3.5 text-status-danger" /> Unsubscribes
            </div>
            <div className="text-2xl font-black font-mono text-primary mt-2">{kpis?.total_unsubscribes ?? "—"}</div>
          </div>
        </div>

        {/* Sub-Nav + Launcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle w-fit">
            <button
              onClick={() => setTab("campaigns")}
              className={cn(
                "px-3 py-1.5 rounded-control text-xs font-bold flex items-center gap-1.5 transition-colors",
                tab === "campaigns" ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
              )}
            >
              <BarChart3 className="w-3.5 h-3.5" /> Campaigns ({kpis?.total_campaigns ?? 0})
            </button>
            <button
              onClick={() => setTab("templates")}
              className={cn(
                "px-3 py-1.5 rounded-control text-xs font-bold flex items-center gap-1.5 transition-colors",
                tab === "templates" ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
              )}
            >
              <FileText className="w-3.5 h-3.5" /> Templates ({templates.length})
            </button>
          </div>

          <button
            onClick={() => setComposerOpen(true)}
            className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-2 shadow-subtle w-fit"
          >
            <Plus className="w-4 h-4" /> New Email Campaign
          </button>
        </div>

        {tab === "campaigns" ? (
          <div className="space-y-4">
            {/* Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle overflow-x-auto">
                {(["all", "sending", "scheduled", "sent", "draft", "paused"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => {
                      setStatusFilter(st);
                      setPage(1);
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-control text-2xs font-bold capitalize whitespace-nowrap transition-colors",
                      statusFilter === st ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search campaigns..."
                  className="pl-8 pr-3 py-1.5 w-full rounded-control bg-surface border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>

            {/* Table */}
            <div className="rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden">
              {loading && !data ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-text-muted">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading campaigns...
                </div>
              ) : rows.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-elevated mx-auto flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-accent-primary" />
                  </div>
                  <div className="text-sm font-bold text-primary">No email campaigns yet</div>
                  <p className="text-xs text-text-muted max-w-sm mx-auto">
                    Launch your first bulk email campaign with pre-built AptRun templates and live open/click tracking.
                  </p>
                  <button
                    onClick={() => setComposerOpen(true)}
                    className="px-4 py-2 rounded-control bg-accent-primary text-white text-xs font-bold"
                  >
                    Create First Campaign
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-elevated/70 border-b border-border-subtle text-3xs font-bold uppercase tracking-wider text-text-muted">
                      <tr>
                        <th className="px-4 py-3">Campaign</th>
                        <th className="px-4 py-3">Audience</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Delivered</th>
                        <th className="px-4 py-3">Open Rate</th>
                        <th className="px-4 py-3">Click Rate</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {rows.map((c) => (
                        <tr
                          key={c.id}
                          onClick={() => setActiveCampaignId(c.id)}
                          className="hover:bg-surface-hover/60 cursor-pointer transition-colors"
                        >
                          <td className="px-4 py-3 max-w-xs">
                            <div className="font-bold text-primary truncate">{c.name}</div>
                            <div className="text-3xs text-text-muted truncate">{c.subject}</div>
                          </td>
                          <td className="px-4 py-3 text-text-secondary whitespace-nowrap">
                            {AUDIENCE_LABELS[c.audience_type]}
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn("px-2 py-0.5 rounded-full text-3xs font-bold border", CAMPAIGN_STATUS_META[c.status].badgeClass)}>
                              {CAMPAIGN_STATUS_META[c.status].label}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-primary">
                            {c.sent_count}/{c.total_recipients}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono font-bold text-sky-400">{c.open_rate}%</span>
                            <span className="text-3xs text-text-muted ml-1">({c.unique_opens_count})</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono font-bold text-status-success">{c.click_rate}%</span>
                            <span className="text-3xs text-text-muted ml-1">({c.unique_clicks_count})</span>
                          </td>
                          <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-2">
                              <button
                                onClick={() => setActiveCampaignId(c.id)}
                                className="px-2.5 py-1 rounded-control border border-border-subtle text-2xs font-bold text-primary hover:border-accent-primary"
                              >
                                Report
                              </button>
                              {c.status !== "sending" && (
                                <button
                                  onClick={() => void handleDeleteCampaign(c)}
                                  className="p-1.5 rounded-control text-text-muted hover:text-status-danger"
                                  title="Delete campaign"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-accent-primary/10 text-accent-primary text-3xs font-bold uppercase tracking-wide">
                      {tpl.category.replace("_", " ")}
                    </span>
                    {tpl.is_system ? (
                      <span className="text-3xs text-text-muted font-semibold">Built-in</span>
                    ) : (
                      <button
                        onClick={() => void handleDeleteTemplate(tpl)}
                        className="text-text-muted hover:text-status-danger"
                        title="Delete template"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-primary">{tpl.name}</h3>
                  <p className="text-2xs text-text-secondary line-clamp-2">{tpl.subject}</p>
                </div>
                <button
                  onClick={() => setComposerOpen(true)}
                  className="w-full py-2 rounded-control border border-border-subtle hover:border-accent-primary text-xs font-bold text-primary transition-colors"
                >
                  Use in Composer
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <CampaignComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onCreated={(created) => {
          void loadAll();
          setActiveCampaignId(created.id);
        }}
        templates={templates}
        onTemplateSaved={(tpl) => setTemplates((prev) => [tpl, ...prev])}
        initialAudienceType={presetAudience}
      />

      {activeCampaignId && (
        <CampaignDetailDrawer
          campaignId={activeCampaignId}
          onClose={() => setActiveCampaignId(null)}
          onUpdated={() => void loadAll()}
        />
      )}
    </DashboardShell>
  );
}

export default function MarketingCampaignsPage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <CampaignsPageContent />
    </Suspense>
  );
}
