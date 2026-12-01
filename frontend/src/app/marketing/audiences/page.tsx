"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users2,
  Newspaper,
  Ban,
  Search,
  Plus,
  Trash2,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { cn } from "@/lib/utils";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userHasPermission } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";
import type { AudiencePreviewResponse, MarketingSuppressionRow } from "@/types/marketingCampaign";

interface NewsletterSubscriberRow {
  id: number;
  email: string;
  subscribed_at: string;
  unsubscribed_at: string | null;
}

export default function MarketingAudiencesPage() {
  const { status, user: me } = useAuthGuard(["admin_marketing", "superadmin"]);
  const [tab, setTab] = useState<"segments" | "newsletter" | "suppressions">("segments");

  const [leadPreview, setLeadPreview] = useState<AudiencePreviewResponse | null>(null);
  const [enquiryPreview, setEnquiryPreview] = useState<AudiencePreviewResponse | null>(null);
  const [newsletterPreview, setNewsletterPreview] = useState<AudiencePreviewResponse | null>(null);

  const [subscribers, setSubscribers] = useState<NewsletterSubscriberRow[]>([]);
  const [subCounts, setSubCounts] = useState<{ active: number; unsubscribed: number } | null>(null);
  const [subSearch, setSubSearch] = useState("");

  const [suppressions, setSuppressions] = useState<MarketingSuppressionRow[]>([]);
  const [suppEmail, setSuppEmail] = useState("");
  const [suppReason, setSuppReason] = useState("manual_opt_out");
  const [loading, setLoading] = useState(true);

  const hasOutreachAccess = userHasPermission(me, "lead_outreach");
  const shellRole = me?.role === "superadmin" ? "superadmin" : "admin_marketing";

  const loadSegments = useCallback(async () => {
    setLoading(true);
    try {
      const [leads, enquiries, news] = await Promise.all([
        api.post<AudiencePreviewResponse>("/marketing/audiences/preview", { audience_type: "direct_leads" }),
        api.post<AudiencePreviewResponse>("/marketing/audiences/preview", { audience_type: "enquiries" }),
        api.post<AudiencePreviewResponse>("/marketing/audiences/preview", { audience_type: "newsletter" }),
      ]);
      setLeadPreview(leads);
      setEnquiryPreview(enquiries);
      setNewsletterPreview(news);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load audience counts.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadNewsletter = useCallback(async () => {
    try {
      const qs = subSearch.trim() ? `?search=${encodeURIComponent(subSearch.trim())}` : "";
      const res = await api.get<{
        subscribers: { data: NewsletterSubscriberRow[] };
        counts: { active: number; unsubscribed: number };
      }>(`/marketing/audiences/newsletter${qs}`);
      setSubscribers(res.subscribers.data);
      setSubCounts(res.counts);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load newsletter list.");
    }
  }, [subSearch]);

  const loadSuppressions = useCallback(async () => {
    try {
      const res = await api.get<{ suppressions: { data: MarketingSuppressionRow[] } }>("/marketing/suppressions");
      setSuppressions(res.suppressions.data);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load suppression registry.");
    }
  }, []);

  useEffect(() => {
    if (status === "ready" && hasOutreachAccess) {
      void loadSegments();
      void loadNewsletter();
      void loadSuppressions();
    }
  }, [status, hasOutreachAccess, loadSegments, loadNewsletter, loadSuppressions]);

  const addSuppression = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suppEmail.trim()) return;
    try {
      await api.post("/marketing/suppressions", { email: suppEmail.trim(), reason: suppReason });
      toast.success("Email added to Do-Not-Email suppression registry.");
      setSuppEmail("");
      await loadSuppressions();
      await loadSegments();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not add email.");
    }
  };

  const removeSuppression = async (id: number) => {
    try {
      await api.delete(`/marketing/suppressions/${id}`);
      toast.success("Removed from suppression list.");
      setSuppressions((prev) => prev.filter((x) => x.id !== id));
      await loadSegments();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not remove suppression.");
    }
  };

  if (status !== "ready") return <SessionLoader />;

  if (!hasOutreachAccess) {
    return (
      <DashboardShell role={shellRole} title="Audiences & Lists">
        <AccessDeniedNotice section="Audiences & Lists" />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      role={shellRole}
      title="Audiences, Subscribers & Suppressions"
      subtitle="Inspect live reachable segments, newsletter subscribers, and protect deliverability with global opt-out hygiene."
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle">
            <button
              onClick={() => setTab("segments")}
              className={cn(
                "px-3 py-1.5 rounded-control text-xs font-bold flex items-center gap-1.5",
                tab === "segments" ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
              )}
            >
              <Users2 className="w-3.5 h-3.5" /> Audience Segments
            </button>
            <button
              onClick={() => setTab("newsletter")}
              className={cn(
                "px-3 py-1.5 rounded-control text-xs font-bold flex items-center gap-1.5",
                tab === "newsletter" ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
              )}
            >
              <Newspaper className="w-3.5 h-3.5" /> Newsletter ({subCounts?.active ?? 0})
            </button>
            <button
              onClick={() => setTab("suppressions")}
              className={cn(
                "px-3 py-1.5 rounded-control text-xs font-bold flex items-center gap-1.5",
                tab === "suppressions" ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
              )}
            >
              <Ban className="w-3.5 h-3.5" /> Suppressions ({suppressions.length})
            </button>
          </div>

          <Link
            href="/marketing/campaigns?compose=1"
            className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Launch Campaign
          </Link>
        </div>

        {tab === "segments" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                title: "AptRun Direct Leads",
                audience: "direct_leads",
                desc: "Individual self-registered leads assigned to your pipeline (filtered automatically by opt-out & status).",
                preview: leadPreview,
              },
              {
                title: "Talk-to-Team Inquiries",
                audience: "enquiries",
                desc: "Colleges, corporate recruiters, and academy inquiries assigned to your desk.",
                preview: enquiryPreview,
              },
              {
                title: "Newsletter Subscribers",
                audience: "newsletter",
                desc: "Opted-in public landing page newsletter contacts ready for product digests & arena announcements.",
                preview: newsletterPreview,
              },
            ].map((seg) => (
              <div key={seg.audience} className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-primary">{seg.title}</h3>
                    <Sparkles className="w-4 h-4 text-accent-primary" />
                  </div>
                  <p className="text-2xs text-text-secondary leading-relaxed">{seg.desc}</p>
                  {loading && !seg.preview ? (
                    <div className="py-3 flex items-center gap-1.5 text-2xs text-text-muted">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Calculating...
                    </div>
                  ) : seg.preview ? (
                    <div className="pt-2 flex items-baseline gap-2">
                      <span className="text-3xl font-black font-mono text-primary">{seg.preview.eligible_count}</span>
                      <span className="text-2xs text-text-muted">
                        reachable ({seg.preview.suppressed_count} suppressed)
                      </span>
                    </div>
                  ) : null}
                </div>
                <Link
                  href={`/marketing/campaigns?compose=1&audience=${seg.audience}`}
                  className="w-full py-2 rounded-control border border-border-subtle hover:border-accent-primary text-center text-xs font-bold text-primary transition-colors"
                >
                  Compose Campaign to Segment
                </Link>
              </div>
            ))}
          </div>
        )}

        {tab === "newsletter" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-xs text-text-secondary">
                Active: <strong className="text-primary">{subCounts?.active ?? 0}</strong> &bull; Unsubscribed:{" "}
                <strong className="text-primary">{subCounts?.unsubscribed ?? 0}</strong>
              </div>
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="Search subscriber email..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-control bg-surface border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>

            <div className="rounded-panel bg-surface border border-border-subtle overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-elevated/70 border-b border-border-subtle text-3xs font-bold uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-3">Subscriber Email</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Subscribed On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {subscribers.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-text-muted">
                        No newsletter subscribers found.
                      </td>
                    </tr>
                  ) : (
                    subscribers.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-medium text-primary">{s.email}</td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-3xs font-bold border",
                              s.unsubscribed_at
                                ? "bg-status-danger/10 text-status-danger border-status-danger/25"
                                : "bg-status-success/10 text-status-success border-status-success/25"
                            )}
                          >
                            {s.unsubscribed_at ? "Unsubscribed" : "Active"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-text-muted">
                          {new Date(s.subscribed_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "suppressions" && (
          <div className="space-y-4">
            <form onSubmit={addSuppression} className="p-4 rounded-panel bg-surface border border-border-subtle flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[220px]">
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Add Do-Not-Email Address</label>
                <input
                  type="email"
                  required
                  value={suppEmail}
                  onChange={(e) => setSuppEmail(e.target.value)}
                  placeholder="contact@example.com"
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div className="w-48">
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Reason</label>
                <select
                  value={suppReason}
                  onChange={(e) => setSuppReason(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                >
                  <option value="manual_opt_out">Manual Opt-Out</option>
                  <option value="hard_bounce">Hard Bounce</option>
                  <option value="spam_complaint">Complaint</option>
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Suppress Address
              </button>
            </form>

            <div className="rounded-panel bg-surface border border-border-subtle overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-elevated/70 border-b border-border-subtle text-3xs font-bold uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Source Campaign</th>
                    <th className="px-4 py-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {suppressions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-text-muted">
                        No suppressed addresses recorded yet.
                      </td>
                    </tr>
                  ) : (
                    suppressions.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-medium text-primary">{s.email}</td>
                        <td className="px-4 py-3 text-text-secondary capitalize">{s.reason.replace(/_/g, " ")}</td>
                        <td className="px-4 py-3 text-text-muted">{s.campaign?.name ?? "Manual"}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => void removeSuppression(s.id)}
                            className="p-1 text-text-muted hover:text-status-danger"
                            title="Re-enable email outreach"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
