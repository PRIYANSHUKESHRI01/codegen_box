"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Users2,
  Mail,
  Eye,
  MousePointerClick,
  Download,
  Loader2,
  Inbox,
  Newspaper,
  Activity,
  ArrowRight,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { LeadPipelineBar } from "@/components/leads/LeadPipelineBar";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userHasPermission } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";
import { LEAD_STATUSES, type LeadStatus } from "@/types/lead";
import type { MarketingAnalyticsResponse } from "@/types/marketingCampaign";

export default function MarketingAnalyticsPage() {
  const { status, user: me } = useAuthGuard(["admin_marketing", "superadmin"]);
  const [data, setData] = useState<MarketingAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const hasAccess = userHasPermission(me, "leads");
  const shellRole = me?.role === "superadmin" ? "superadmin" : "admin_marketing";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<MarketingAnalyticsResponse>("/marketing/analytics");
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load growth analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready" && hasAccess) {
      void load();
    }
  }, [status, hasAccess, load]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ["Date", "Emails Sent", "Opens", "Clicks"],
      ...data.timeline.map((t) => [t.date, String(t.sent), String(t.opens), String(t.clicks)]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aptrun-marketing-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (status !== "ready") return <SessionLoader />;

  if (!hasAccess) {
    return (
      <DashboardShell role={shellRole} title="Growth Analytics">
        <AccessDeniedNotice section="Marketing Analytics" />
      </DashboardShell>
    );
  }

  const maxDayVal = Math.max(
    1,
    ...(data?.timeline ?? []).map((pt) => Math.max(pt.sent, pt.opens, pt.clicks))
  );

  const leadByStatus = LEAD_STATUSES.reduce<Record<LeadStatus, number>>((acc, s) => {
    acc[s] = data?.leads.by_status?.[s] ?? 0;
    return acc;
  }, {} as Record<LeadStatus, number>);

  return (
    <DashboardShell
      role={shellRole}
      title="Marketing Growth Analytics"
      subtitle="Full-funnel attribution across Direct Leads, Talk-to-Team Enquiries, Newsletter growth, and Bulk Email Campaigns."
    >
      {loading || !data ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-text-muted">
          <Loader2 className="w-4 h-4 animate-spin" /> Crunching funnel &amp; email telemetry...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Action header */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs text-text-muted">14-day outreach performance &amp; conversion snapshot</div>
            <div className="flex items-center gap-2">
              <button
                onClick={exportCsv}
                className="px-3 py-1.5 rounded-control border border-border-subtle bg-surface hover:border-border-strong text-xs font-bold text-primary flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Export 14d CSV
              </button>
              <Link
                href="/marketing/campaigns"
                className="px-3 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5"
              >
                Open Campaign Studio <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
              <div className="text-3xs font-bold text-text-muted uppercase flex items-center gap-1">
                <Users2 className="w-3.5 h-3.5 text-accent-primary" /> Direct Leads
              </div>
              <div className="text-2xl font-black font-mono text-primary mt-2">{data.leads.total}</div>
              <div className="text-3xs text-text-muted">+{data.leads.new_this_week} this week</div>
            </div>
            <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
              <div className="text-3xs font-bold text-text-muted uppercase flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-status-success" /> Lead Conv.
              </div>
              <div className="text-2xl font-black font-mono text-primary mt-2">{data.leads.conversion_rate}%</div>
              <div className="text-3xs text-text-muted">{data.leads.converted} converted</div>
            </div>
            <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
              <div className="text-3xs font-bold text-text-muted uppercase flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-indigo-400" /> Emails Sent
              </div>
              <div className="text-2xl font-black font-mono text-primary mt-2">{data.campaigns.sent_emails}</div>
              <div className="text-3xs text-text-muted">{data.campaigns.total_campaigns} campaigns</div>
            </div>
            <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
              <div className="text-3xs font-bold text-text-muted uppercase flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-sky-400" /> Open Rate
              </div>
              <div className="text-2xl font-black font-mono text-primary mt-2">{data.campaigns.open_rate}%</div>
              <div className="text-3xs text-text-muted">{data.campaigns.unique_opens} unique opens</div>
            </div>
            <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
              <div className="text-3xs font-bold text-text-muted uppercase flex items-center gap-1">
                <MousePointerClick className="w-3.5 h-3.5 text-status-success" /> Click Rate
              </div>
              <div className="text-2xl font-black font-mono text-primary mt-2">{data.campaigns.click_rate}%</div>
              <div className="text-3xs text-text-muted">{data.campaigns.click_to_open_rate}% CTOR</div>
            </div>
            <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle">
              <div className="text-3xs font-bold text-text-muted uppercase flex items-center gap-1">
                <Newspaper className="w-3.5 h-3.5 text-amber-400" /> Newsletter
              </div>
              <div className="text-2xl font-black font-mono text-primary mt-2">{data.newsletter.active_subscribers}</div>
              <div className="text-3xs text-text-muted">{data.newsletter.suppressed_emails} suppressed</div>
            </div>
          </div>

          {/* Pipeline Bar */}
          <LeadPipelineBar byStatus={leadByStatus} total={data.leads.total} />

          {/* 14-day chart + Inquiry Mix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-bold text-primary">14-Day Email Engagement Velocity</h3>
                  <p className="text-2xs text-text-muted">Daily volume comparison across Sent, Unique Opens &amp; Clicks</p>
                </div>
                <div className="flex items-center gap-3 text-3xs font-bold">
                  <span className="flex items-center gap-1 text-indigo-400"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-500/75" /> Sent</span>
                  <span className="flex items-center gap-1 text-sky-400"><span className="w-2.5 h-2.5 rounded-sm bg-sky-500/80" /> Opens</span>
                  <span className="flex items-center gap-1 text-status-success"><span className="w-2.5 h-2.5 rounded-sm bg-status-success/85" /> Clicks</span>
                </div>
              </div>

              <div className="h-48 flex items-end gap-1.5 pt-4">
                {data.timeline.map((pt) => (
                  <div key={pt.date} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                    <div className="w-full h-36 flex items-end justify-center gap-0.5">
                      <div
                        title={`${pt.date}: ${pt.sent} sent`}
                        className="w-2 rounded-t bg-indigo-500/75"
                        style={{ height: `${Math.max(3, Math.round((pt.sent / maxDayVal) * 100))}%` }}
                      />
                      <div
                        title={`${pt.date}: ${pt.opens} opens`}
                        className="w-2 rounded-t bg-sky-500/80"
                        style={{ height: `${Math.max(3, Math.round((pt.opens / maxDayVal) * 100))}%` }}
                      />
                      <div
                        title={`${pt.date}: ${pt.clicks} clicks`}
                        className="w-2 rounded-t bg-status-success/85"
                        style={{ height: `${Math.max(3, Math.round((pt.clicks / maxDayVal) * 100))}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-text-muted truncate w-full text-center">
                      {new Date(pt.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Inquiry Mix & Top Campaigns */}
            <div className="lg:col-span-4 space-y-4">
              <div className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                    <Inbox className="w-4 h-4 text-accent-primary" /> Enquiry Desk Mix
                  </h3>
                  <Link href="/marketing/inquiries" className="text-2xs font-bold text-accent-primary hover:underline">
                    Open Desk
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-control bg-elevated/50 border border-border-subtle">
                    <div className="text-3xs text-text-muted">My Inquiries</div>
                    <div className="text-lg font-black font-mono text-primary mt-0.5">{data.enquiries.total}</div>
                  </div>
                  <div className="p-3 rounded-control bg-elevated/50 border border-border-subtle">
                    <div className="text-3xs text-text-muted">Overdue &gt;24h</div>
                    <div className="text-lg font-black font-mono text-status-danger mt-0.5">{data.enquiries.overdue}</div>
                  </div>
                </div>
                <div className="space-y-1.5 text-2xs pt-1">
                  {[
                    { key: "institution", label: "College / TPO" },
                    { key: "company", label: "Employers / Recruiters" },
                    { key: "academy", label: "AptRun Academy" },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between">
                      <span className="text-text-secondary">{item.label}</span>
                      <span className="font-mono font-bold text-primary">{data.enquiries.by_audience?.[item.key] ?? 0}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-3">
                <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-accent-primary" /> Recent Tracking Feed
                </h3>
                {data.recent_events.length === 0 ? (
                  <p className="text-2xs text-text-muted">No open or click events recorded yet.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto text-2xs">
                    {data.recent_events.slice(0, 6).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 pb-1.5 border-b border-border-subtle last:border-0">
                        <div className="min-w-0 truncate">
                          <span className="font-bold uppercase text-3xs text-accent-primary mr-1.5">{ev.event_type}</span>
                          <span className="text-primary font-medium truncate">{ev.recipient_email}</span>
                        </div>
                        <span className="text-3xs text-text-muted shrink-0">
                          {new Date(ev.occurred_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
