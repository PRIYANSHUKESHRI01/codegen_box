"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  Mail,
  MessageSquarePlus,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { AuthUser } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type {
  SupportTicket,
  SupportTicketCounts,
} from "@/types/supportTicket";
import {
  dispatchSupportTicketsUpdated,
  formatFullSupportDate,
  formatRelativeSupportTime,
  formatSupportCategory,
  getSupportStatusMeta,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_STEPS,
  SUPPORT_TICKETS_UPDATED_EVENT,
} from "@/lib/supportTickets";

interface MyTicketsResponse {
  tickets: SupportTicket[];
  counts: SupportTicketCounts;
}

const POLL_INTERVAL_MS = 12_000;

export function SupportQueriesSection({
  user,
  onToast,
}: {
  user: AuthUser;
  onToast: (msg: string, type?: "success" | "error") => void;
}) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [counts, setCounts] = useState<SupportTicketCounts>({
    all: 0,
    open: 0,
    in_review: 0,
    replied: 0,
    resolved: 0,
    closed: 0,
    unread: 0,
  });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // New query inline panel
  const [showNewForm, setShowNewForm] = useState(false);
  const [category, setCategory] = useState("general_inquiry");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submittingNew, setSubmittingNew] = useState(false);

  // Follow-up reply composer
  const [followUpText, setFollowUpText] = useState("");
  const [sendingFollowUp, setSendingFollowUp] = useState(false);

  const loadTickets = useCallback(async (silent = false) => {
    if (silent) setSyncing(true);
    else setLoading(true);

    try {
      const res = await api.get<MyTicketsResponse>("/aptbot/my-tickets");
      const list = res.tickets ?? [];
      setTickets(list);
      if (res.counts) setCounts(res.counts);

      setSelectedId((prev) => {
        if (typeof window !== "undefined") {
          const requestedTicket = new URLSearchParams(window.location.search).get("ticket");
          if (requestedTicket) {
            const numericId = Number(requestedTicket);
            const match = list.find(
              (t) =>
                t.ticket_number.toLowerCase() === requestedTicket.toLowerCase() ||
                (Number.isFinite(numericId) && t.id === numericId)
            );
            if (match) return match.id;
          }
        }
        if (prev && list.some((t) => t.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      if (!silent) {
        onToast(
          err instanceof ApiError ? err.message : "Failed to load your support queries.",
          "error"
        );
      }
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadTickets(false);
  }, [loadTickets]);

  // Real-time 12s background sync + focus sync + cross-component event sync (e.g. from AptBot widget)
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadTickets(true);
      }
    }, POLL_INTERVAL_MS);

    const onRefresh = () => loadTickets(true);
    window.addEventListener("focus", onRefresh);
    window.addEventListener(SUPPORT_TICKETS_UPDATED_EVENT, onRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onRefresh);
      window.removeEventListener(SUPPORT_TICKETS_UPDATED_EVENT, onRefresh);
    };
  }, [loadTickets]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedId) ?? null,
    [tickets, selectedId]
  );

  // Mark selected unread ticket as read automatically
  useEffect(() => {
    if (!selectedTicket || !selectedTicket.user_unread) return;
    api
      .post<{ ticket: SupportTicket }>(`/aptbot/my-tickets/${selectedTicket.id}/read`, {})
      .then((res) => {
        setTickets((prev) =>
          prev.map((t) => (t.id === res.ticket.id ? res.ticket : t))
        );
        setCounts((prev) => ({
          ...prev,
          unread: Math.max(0, (prev.unread ?? 1) - 1),
        }));
        dispatchSupportTicketsUpdated();
      })
      .catch(() => undefined);
  }, [selectedTicket]);

  const handleCreateQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      onToast("Please describe your query before submitting.", "error");
      return;
    }

    setSubmittingNew(true);
    try {
      const res = await api.post<{
        success: boolean;
        ticket_number: string;
        ticket?: SupportTicket;
      }>("/aptbot/support-ticket", {
        name: user.name,
        email: user.email,
        category,
        subject: subject.trim() || undefined,
        message: message.trim(),
        metadata: {
          platform: "Profile Settings · Help & Queries",
        },
      });

      setSubject("");
      setMessage("");
      setShowNewForm(false);
      if (res.ticket) {
        setTickets((prev) => [res.ticket!, ...prev]);
        setSelectedId(res.ticket.id);
      }
      await loadTickets(true);
      dispatchSupportTicketsUpdated();
      onToast(`Query #${res.ticket_number} submitted to AptRun Support!`);
    } catch (err) {
      onToast(
        err instanceof ApiError ? err.message : "Could not submit your query.",
        "error"
      );
    } finally {
      setSubmittingNew(false);
    }
  };

  const handleSendFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !followUpText.trim()) return;

    setSendingFollowUp(true);
    try {
      const res = await api.post<{ success: boolean; ticket: SupportTicket }>(
        `/aptbot/my-tickets/${selectedTicket.id}/reply`,
        { message: followUpText.trim() }
      );
      setTickets((prev) =>
        prev.map((t) => (t.id === res.ticket.id ? res.ticket : t))
      );
      setFollowUpText("");
      await loadTickets(true);
      dispatchSupportTicketsUpdated();
      onToast("Follow-up sent to AptRun Support.");
    } catch (err) {
      onToast(
        err instanceof ApiError ? err.message : "Could not send follow-up reply.",
        "error"
      );
    } finally {
      setSendingFollowUp(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <section className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-control bg-accent-primary/10 border border-accent-primary/25 flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5 text-accent-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-primary">
                My Support Queries &amp; AptBot Tickets
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-3xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Status
              </span>
              {(counts.unread ?? 0) > 0 && (
                <span className="px-2 py-0.5 rounded-pill text-3xs font-bold bg-accent-primary text-white">
                  {counts.unread} New {counts.unread === 1 ? "Reply" : "Replies"}
                </span>
              )}
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              Track every query sent via AptBot in real time, read official replies from{" "}
              <span className="font-mono text-primary">support@aptrun.com</span>, or send a new request.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadTickets(true)}
            disabled={syncing}
            className="h-9 px-3 rounded-btn border border-border-subtle bg-elevated hover:bg-surface-hover text-xs font-semibold text-primary flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", syncing && "animate-spin")} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="h-9 px-3.5 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold shadow-subtle flex items-center gap-1.5 transition-all"
          >
            {showNewForm ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </>
            ) : (
              <>
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>New Query</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Inline New Query Composer */}
      {showNewForm && (
        <form
          onSubmit={handleCreateQuery}
          className="p-5 rounded-panel bg-surface border border-accent-primary/30 shadow-subtle space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-primary">Send a Query to AptRun Support</h4>
              <p className="text-2xs text-text-muted mt-0.5">
                Your message goes straight to our support desk and you&apos;ll see every status update and email reply here.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-2xs font-bold text-text-secondary mb-1">
                Topic
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-3 rounded-control bg-elevated border border-border-subtle text-xs text-primary focus:outline-none focus:border-accent-primary"
              >
                {Object.entries(SUPPORT_CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-2xs font-bold text-text-secondary mb-1">
                Subject (optional)
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={200}
                placeholder="Brief summary of your question..."
                className="w-full h-9 px-3 rounded-control bg-elevated border border-border-subtle text-xs text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-2xs font-bold text-text-secondary mb-1">
              Message
            </label>
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Explain what happened or how our team can help..."
              className="w-full p-3 rounded-control bg-elevated border border-border-subtle text-xs text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary resize-y"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3.5 py-2 rounded-btn border border-border-subtle text-xs font-semibold text-text-secondary hover:text-primary"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submittingNew || !message.trim()}
              className="px-4 py-2 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              {submittingNew ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{submittingNew ? "Submitting..." : "Submit Query"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Split Queries History + Thread Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Ticket List */}
        <div className="lg:col-span-5 rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden">
          <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between bg-elevated/40">
            <span className="text-2xs font-bold uppercase tracking-wider text-text-muted">
              Query History ({counts.all})
            </span>
            {counts.resolved > 0 && (
              <span className="text-3xs font-semibold text-emerald-600 dark:text-emerald-400">
                {counts.resolved} Resolved
              </span>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-text-muted flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-accent-primary" />
              Loading your queries...
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Headphones className="w-8 h-8 text-text-muted mx-auto opacity-50" />
              <div className="text-xs font-bold text-primary">No support queries yet</div>
              <p className="text-2xs text-text-muted">
                Any question you raise via AptBot or the &ldquo;New Query&rdquo; button above will appear here with live status updates.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle max-h-[540px] overflow-y-auto">
              {tickets.map((ticket) => {
                const meta = getSupportStatusMeta(ticket.status);
                const isSelected = ticket.id === selectedId;
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => setSelectedId(ticket.id)}
                    className={cn(
                      "w-full text-left p-4 transition-colors hover:bg-elevated/60",
                      isSelected &&
                        "bg-accent-primary/[0.07] border-l-2 border-l-accent-primary"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {ticket.user_unread && (
                          <span
                            className="w-2 h-2 rounded-full bg-accent-primary shrink-0"
                            title="Unread official reply"
                          />
                        )}
                        <span className="text-3xs font-mono font-bold text-accent-primary truncate">
                          #{ticket.ticket_number}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-pill text-3xs font-bold border shrink-0",
                          meta.badgeClass
                        )}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="text-xs font-bold text-primary line-clamp-1">
                      {ticket.subject}
                    </div>
                    <p className="text-2xs text-text-muted line-clamp-1 mt-0.5">
                      {ticket.replies_count > 0 && ticket.replies[ticket.replies.length - 1]
                        ? `${ticket.replies[ticket.replies.length - 1].sender_type === "staff" ? "Support: " : "You: "}${ticket.replies[ticket.replies.length - 1].message}`
                        : ticket.message}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-2 text-3xs text-text-muted">
                      <span>{formatSupportCategory(ticket.category)}</span>
                      <span className="tabular-nums">
                        {formatRelativeSupportTime(ticket.last_activity_at || ticket.created_at)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Query Thread & Stepper */}
        <div className="lg:col-span-7 rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden">
          {!selectedTicket ? (
            <div className="p-10 text-center space-y-2">
              <Mail className="w-8 h-8 text-text-muted mx-auto opacity-50" />
              <div className="text-xs font-bold text-primary">Select a query to view updates</div>
              <p className="text-2xs text-text-muted">
                You&apos;ll see its live status pipeline and official replies from support@aptrun.com right here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle">
              {/* Top Meta & Status Stepper */}
              <div className="p-4 sm:p-5 space-y-3 bg-elevated/30">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-accent-primary/10 border border-accent-primary/25 text-3xs font-mono font-bold text-accent-primary">
                        #{selectedTicket.ticket_number}
                      </span>
                      <span className="text-3xs text-text-muted">
                        {formatSupportCategory(selectedTicket.category)} ·{" "}
                        {formatFullSupportDate(selectedTicket.created_at)}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-primary">
                      {selectedTicket.subject}
                    </h4>
                  </div>

                  <span
                    className={cn(
                      "px-2.5 py-1 rounded-pill text-2xs font-bold border",
                      getSupportStatusMeta(selectedTicket.status).badgeClass
                    )}
                  >
                    {getSupportStatusMeta(selectedTicket.status).label}
                  </span>
                </div>

                {/* Progress Stepper */}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {SUPPORT_STEPS.map((step, idx) => {
                    const currentStepIdx = getSupportStatusMeta(
                      selectedTicket.status
                    ).stepIndex;
                    const reached = currentStepIdx >= idx;
                    return (
                      <div key={step.key} className="space-y-1">
                        <div
                          className={cn(
                            "h-1.5 rounded-full transition-colors",
                            reached ? "bg-accent-primary" : "bg-border-subtle"
                          )}
                        />
                        <div
                          className={cn(
                            "text-3xs font-bold text-center",
                            reached ? "text-primary" : "text-text-muted"
                          )}
                        >
                          {step.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-2xs text-text-muted">
                  {getSupportStatusMeta(selectedTicket.status).description}
                </p>
              </div>

              {/* Conversation Thread */}
              <div className="p-4 sm:p-5 space-y-3 max-h-[340px] overflow-y-auto bg-background/40">
                <div className="p-3.5 rounded-control bg-surface border border-border-subtle space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-3xs">
                    <span className="font-bold text-primary">You (Initial Query)</span>
                    <span className="text-text-muted flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatFullSupportDate(selectedTicket.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary whitespace-pre-wrap leading-relaxed">
                    {selectedTicket.message}
                  </p>
                </div>

                {selectedTicket.replies?.map((reply) => {
                  const isStaff = reply.sender_type === "staff";
                  return (
                    <div
                      key={reply.id}
                      className={cn(
                        "p-3.5 rounded-control border space-y-1.5",
                        isStaff
                          ? "bg-accent-primary/[0.06] border-accent-primary/25"
                          : "bg-surface border-border-subtle"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap text-3xs">
                        <div className="flex items-center gap-1.5">
                          {isStaff ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-accent-primary" />
                              <span className="font-bold text-primary">
                                {reply.sender_name}
                              </span>
                              <span className="font-mono text-text-muted">
                                &lt;{reply.sender_email}&gt;
                              </span>
                            </>
                          ) : (
                            <span className="font-bold text-primary">You</span>
                          )}
                        </div>
                        <span className="text-text-muted">
                          {formatFullSupportDate(reply.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-primary whitespace-pre-wrap leading-relaxed">
                        {reply.message}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Follow-up Input */}
              {selectedTicket.status !== "closed" ? (
                <form
                  onSubmit={handleSendFollowUp}
                  className="p-4 sm:p-5 bg-surface space-y-2.5"
                >
                  <label className="block text-2xs font-bold text-text-secondary">
                    Send a Follow-up Message
                  </label>
                  <div className="flex gap-2 items-end">
                    <textarea
                      rows={2}
                      value={followUpText}
                      onChange={(e) => setFollowUpText(e.target.value)}
                      placeholder="Add extra context or reply to AptRun Support..."
                      className="flex-1 p-2.5 rounded-control bg-elevated border border-border-subtle text-xs text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary resize-none"
                    />
                    <button
                      type="submit"
                      disabled={sendingFollowUp || !followUpText.trim()}
                      className="h-9 px-3.5 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                    >
                      {sendingFollowUp ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Send</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-4 bg-elevated/40 text-center text-2xs text-text-muted">
                  This ticket is closed. Need more help? Click{" "}
                  <button
                    type="button"
                    onClick={() => setShowNewForm(true)}
                    className="font-bold text-accent-primary hover:underline"
                  >
                    New Query
                  </button>{" "}
                  above.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
