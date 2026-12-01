"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  X,
  Loader2,
  Send,
  Pause,
  Play,
  RotateCcw,
  FlaskConical,
  MailCheck,
  Eye,
  MousePointerClick,
  UserX,
  ExternalLink,
  Search,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";
import {
  AUDIENCE_LABELS,
  CAMPAIGN_STATUS_META,
  type CampaignDetailResponse,
} from "@/types/marketingCampaign";

interface CampaignDetailDrawerProps {
  campaignId: number;
  onClose: () => void;
  onUpdated: () => void;
}

type RecipientTab = "all" | "opened" | "clicked" | "sent" | "failed" | "unsubscribed";

function fmtDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CampaignDetailDrawer({ campaignId, onClose, onUpdated }: CampaignDetailDrawerProps) {
  const [data, setData] = useState<CampaignDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [recipientTab, setRecipientTab] = useState<RecipientTab>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [testEmail, setTestEmail] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page) });
      if (recipientTab !== "all") qs.set("recipient_status", recipientTab);
      if (search.trim()) qs.set("recipient_search", search.trim());
      const res = await api.get<CampaignDetailResponse>(`/marketing/campaigns/${campaignId}?${qs}`);
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load campaign telemetry.");
    } finally {
      setLoading(false);
    }
  }, [campaignId, page, recipientTab, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (key: string, endpoint: string, body?: unknown, successMsg?: string) => {
    setBusyAction(key);
    try {
      await api.post(endpoint, body);
      toast.success(successMsg ?? "Updated.");
      await load();
      onUpdated();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Action failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const c = data?.campaign;
  const maxTimelineVal = Math.max(
    1,
    ...(data?.timeline ?? []).map((t) => Math.max(t.opens, t.clicks, t.sent))
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 260 }}
        className="relative w-full max-w-4xl h-full bg-surface border-l border-border-strong shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between gap-4 bg-elevated/40">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-primary truncate">{c?.name ?? "Campaign Telemetry"}</h2>
              {c && (
                <span className={cn("px-2 py-0.5 rounded-full text-3xs font-bold border", CAMPAIGN_STATUS_META[c.status].badgeClass)}>
                  {CAMPAIGN_STATUS_META[c.status].label}
                </span>
              )}
            </div>
            {c && (
              <p className="text-2xs text-text-muted truncate mt-0.5">
                {c.subject} &bull; {AUDIENCE_LABELS[c.audience_type]}
              </p>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-control text-text-muted hover:text-primary shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading && !data ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-text-muted">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading live tracking report...
            </div>
          ) : !c ? null : (
            <>
              {/* Control Bar */}
              <div className="flex items-center justify-between gap-3 flex-wrap p-3.5 rounded-panel bg-elevated/40 border border-border-subtle">
                <div className="flex items-center gap-2 flex-wrap">
                  {(c.status === "draft" || c.status === "scheduled") && (
                    <button
                      onClick={() => void runAction("send", `/marketing/campaigns/${c.id}/send`, {}, "Campaign launched!")}
                      disabled={busyAction !== null}
                      className="px-3 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-2xs font-bold flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" /> Launch Now
                    </button>
                  )}
                  {(c.status === "sending" || c.status === "scheduled") && (
                    <button
                      onClick={() => void runAction("pause", `/marketing/campaigns/${c.id}/pause`, {}, "Campaign paused.")}
                      disabled={busyAction !== null}
                      className="px-3 py-1.5 rounded-control bg-amber-500/15 text-amber-400 border border-amber-500/30 text-2xs font-bold flex items-center gap-1.5"
                    >
                      <Pause className="w-3.5 h-3.5" /> Pause
                    </button>
                  )}
                  {c.status === "paused" && (
                    <button
                      onClick={() => void runAction("resume", `/marketing/campaigns/${c.id}/resume`, {}, "Campaign resumed.")}
                      disabled={busyAction !== null}
                      className="px-3 py-1.5 rounded-control bg-status-success/15 text-status-success border border-status-success/30 text-2xs font-bold flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" /> Resume Sending
                    </button>
                  )}
                  {c.failed_count > 0 && (
                    <button
                      onClick={() =>
                        void runAction("retry", `/marketing/campaigns/${c.id}/retry-failed`, {}, `Re-queued ${c.failed_count} failed email(s).`)
                      }
                      disabled={busyAction !== null}
                      className="px-3 py-1.5 rounded-control bg-status-danger/15 text-status-danger border border-status-danger/30 text-2xs font-bold flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Retry Failed ({c.failed_count})
                    </button>
                  )}
                </div>

                {/* Test Mail Sender */}
                <div className="flex items-center gap-2">
                  <input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="Test inbox (default: yours)"
                    className="px-2.5 py-1.5 rounded-control bg-background border border-border-subtle text-2xs text-primary w-48 outline-none focus:border-accent-primary"
                  />
                  <button
                    onClick={() =>
                      void runAction(
                        "test",
                        `/marketing/campaigns/${c.id}/test`,
                        testEmail.trim() ? { email: testEmail.trim() } : {},
                        "Test preview email sent!"
                      )
                    }
                    disabled={busyAction !== null}
                    className="px-3 py-1.5 rounded-control border border-border-subtle bg-surface hover:border-border-strong text-2xs font-bold text-primary flex items-center gap-1.5"
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-accent-primary" /> Send Test
                  </button>
                </div>
              </div>

              {/* Telemetry KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-panel bg-elevated/40 border border-border-subtle">
                  <div className="text-3xs font-bold uppercase tracking-wide text-text-muted flex items-center gap-1">
                    <MailCheck className="w-3.5 h-3.5 text-accent-primary" /> Delivered
                  </div>
                  <div className="text-xl font-black font-mono text-primary mt-1.5">
                    {c.sent_count}
                    <span className="text-2xs font-medium text-text-muted">/{c.total_recipients}</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-panel bg-elevated/40 border border-border-subtle">
                  <div className="text-3xs font-bold uppercase tracking-wide text-text-muted flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5 text-sky-400" /> Open Rate
                  </div>
                  <div className="text-xl font-black font-mono text-primary mt-1.5">{c.open_rate}%</div>
                  <div className="text-3xs text-text-muted">{c.unique_opens_count} unique &bull; {c.total_opens_count} total</div>
                </div>
                <div className="p-3.5 rounded-panel bg-elevated/40 border border-border-subtle">
                  <div className="text-3xs font-bold uppercase tracking-wide text-text-muted flex items-center gap-1">
                    <MousePointerClick className="w-3.5 h-3.5 text-status-success" /> Click Rate
                  </div>
                  <div className="text-xl font-black font-mono text-primary mt-1.5">{c.click_rate}%</div>
                  <div className="text-3xs text-text-muted">{c.unique_clicks_count} unique &bull; {c.total_clicks_count} clicks</div>
                </div>
                <div className="p-3.5 rounded-panel bg-elevated/40 border border-border-subtle">
                  <div className="text-3xs font-bold uppercase tracking-wide text-text-muted">Click-to-Open</div>
                  <div className="text-xl font-black font-mono text-primary mt-1.5">{c.click_to_open_rate}%</div>
                  <div className="text-3xs text-text-muted">CTOR efficiency</div>
                </div>
                <div className="p-3.5 rounded-panel bg-elevated/40 border border-border-subtle">
                  <div className="text-3xs font-bold uppercase tracking-wide text-text-muted flex items-center gap-1">
                    <UserX className="w-3.5 h-3.5 text-status-danger" /> Unsubscribes
                  </div>
                  <div className="text-xl font-black font-mono text-primary mt-1.5">{c.unsubscribe_count}</div>
                  <div className="text-3xs text-text-muted">{c.skipped_opt_out_count} pre-skipped</div>
                </div>
              </div>

              {/* Engagement Timeline Chart + Top Links */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-panel border border-border-subtle bg-elevated/30 space-y-3">
                  <div className="text-xs font-bold text-primary flex items-center justify-between">
                    <span>Engagement Activity by Day</span>
                    <span className="text-3xs text-text-muted font-normal">Opens vs Clicks</span>
                  </div>
                  {data.timeline.length === 0 ? (
                    <div className="py-8 text-center text-2xs text-text-muted">No tracking events recorded yet.</div>
                  ) : (
                    <div className="h-36 flex items-end gap-2 pt-2">
                      {data.timeline.map((pt) => (
                        <div key={pt.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                          <div className="w-full flex items-end justify-center gap-1 h-24">
                            <div
                              title={`Opens: ${pt.opens}`}
                              className="w-3 rounded-t bg-sky-500/80 transition-all"
                              style={{ height: `${Math.max(4, Math.round((pt.opens / maxTimelineVal) * 100))}%` }}
                            />
                            <div
                              title={`Clicks: ${pt.clicks}`}
                              className="w-3 rounded-t bg-status-success/85 transition-all"
                              style={{ height: `${Math.max(4, Math.round((pt.clicks / maxTimelineVal) * 100))}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-text-muted truncate w-full text-center">
                            {new Date(pt.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Click Attribution by Link */}
                <div className="p-4 rounded-panel border border-border-subtle bg-elevated/30 space-y-3">
                  <div className="text-xs font-bold text-primary">Link Click Attribution</div>
                  {data.links.length === 0 ? (
                    <div className="py-8 text-center text-2xs text-text-muted">No tracked links in this campaign.</div>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {data.links.map((link) => (
                        <div key={link.id} className="p-2.5 rounded-control bg-surface border border-border-subtle flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-2xs font-bold text-primary truncate">{link.label || "Tracked Link"}</div>
                            <a
                              href={link.original_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-3xs text-accent-primary hover:underline flex items-center gap-1 truncate"
                            >
                              <span className="truncate">{link.original_url}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            </a>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-black font-mono text-primary">{link.unique_clicks}</div>
                            <div className="text-3xs text-text-muted">{link.total_clicks} total</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Live Events */}
              {data.recent_events.length > 0 && (
                <div className="p-4 rounded-panel border border-border-subtle bg-elevated/20 space-y-2.5">
                  <div className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-accent-primary" /> Live Tracking Stream
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-border-subtle text-2xs">
                    {data.recent_events.map((ev) => (
                      <div key={ev.id} className="py-1.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 truncate">
                          <span className="font-bold uppercase text-3xs mr-2 px-1.5 py-0.5 rounded bg-surface border border-border-subtle">
                            {ev.event_type}
                          </span>
                          <span className="font-medium text-primary">{ev.recipient_name || ev.recipient_email || "Recipient"}</span>
                          {ev.link_url && <span className="text-text-muted ml-1.5 truncate">&rarr; {ev.link_url}</span>}
                        </div>
                        <span className="text-3xs text-text-muted shrink-0">{fmtDateTime(ev.occurred_at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Per-Recipient Tracking Ledger */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5 p-1 rounded-control bg-elevated border border-border-subtle overflow-x-auto">
                    {(["all", "opened", "clicked", "sent", "failed", "unsubscribed"] as RecipientTab[]).map((tab) => (
                      <button
                        key={tab}
                        onClick={() => {
                          setRecipientTab(tab);
                          setPage(1);
                        }}
                        className={cn(
                          "px-2.5 py-1 rounded-control text-3xs font-bold capitalize transition-colors",
                          recipientTab === tab ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
                        )}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-56">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Filter recipients..."
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-control bg-background border border-border-subtle text-2xs text-primary outline-none focus:border-accent-primary"
                    />
                  </div>
                </div>

                <div className="rounded-panel border border-border-subtle overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-2xs">
                      <thead className="bg-elevated/70 border-b border-border-subtle text-3xs font-bold uppercase text-text-muted">
                        <tr>
                          <th className="px-3 py-2.5">Recipient</th>
                          <th className="px-3 py-2.5">Delivery</th>
                          <th className="px-3 py-2.5">Opens</th>
                          <th className="px-3 py-2.5">Clicks</th>
                          <th className="px-3 py-2.5">Last Activity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {data.recipients.data.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-text-muted">
                              No recipients match this filter.
                            </td>
                          </tr>
                        ) : (
                          data.recipients.data.map((r) => (
                            <tr key={r.id} className="hover:bg-surface-hover/50">
                              <td className="px-3 py-2.5">
                                <div className="font-bold text-primary">{r.name || r.email}</div>
                                {r.name && <div className="text-3xs text-text-muted">{r.email}</div>}
                                {r.error_message && <div className="text-3xs text-status-danger mt-0.5">{r.error_message}</div>}
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={cn(
                                    "px-2 py-0.5 rounded-full text-3xs font-bold border",
                                    r.unsubscribed_at
                                      ? "bg-status-danger/10 text-status-danger border-status-danger/25"
                                      : r.status === "sent"
                                      ? "bg-status-success/10 text-status-success border-status-success/25"
                                      : r.status === "failed"
                                      ? "bg-status-danger/10 text-status-danger border-status-danger/25"
                                      : "bg-elevated text-text-secondary border-border-subtle"
                                  )}
                                >
                                  {r.unsubscribed_at ? "Unsubscribed" : r.status}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold text-primary">
                                {r.open_count > 0 ? `${r.open_count}x` : "—"}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold text-primary">
                                {r.click_count > 0 ? `${r.click_count}x` : "—"}
                              </td>
                              <td className="px-3 py-2.5 text-text-muted whitespace-nowrap">
                                {fmtDateTime(r.last_clicked_at || r.last_opened_at || r.sent_at || r.failed_at)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  {data.recipients.last_page > 1 && (
                    <div className="px-4 py-2.5 border-t border-border-subtle flex items-center justify-between text-2xs text-text-muted">
                      <span>
                        Page {data.recipients.current_page} of {data.recipients.last_page} ({data.recipients.total} recipients)
                      </span>
                      <div className="flex gap-2">
                        <button
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          className="px-2.5 py-1 rounded border border-border-subtle disabled:opacity-40"
                        >
                          Prev
                        </button>
                        <button
                          disabled={page >= data.recipients.last_page}
                          onClick={() => setPage((p) => p + 1)}
                          className="px-2.5 py-1 rounded border border-border-subtle disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
