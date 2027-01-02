"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  Headphones,
  Loader2,
  Mail,
  MessageSquareText,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type {
  SupportTicket,
  SupportTicketCounts,
  SupportTicketStatus,
} from "@/types/supportTicket";
import {
  dispatchSupportTicketsUpdated,
  formatFullSupportDate,
  formatRelativeSupportTime,
  formatSupportCategory,
  getSupportStatusMeta,
  SUPPORT_STATUS_META,
} from "@/lib/supportTickets";

interface SuperAdminSupportIndexResponse {
  tickets: {
    data: SupportTicket[];
    current_page: number;
    last_page: number;
    total: number;
  };
  counts: Omit<SupportTicketCounts, "unread">;
  from_email: string;
  from_name: string;
}

interface PreviewEmailResponse {
  from: string;
  to: string;
  subject: string;
  html: string;
}

interface ReplyEmailResponse {
  success: boolean;
  email_sent: boolean;
  email_error?: string | null;
  from_email: string;
  ticket: SupportTicket;
}

const STATUS_FILTER_OPTIONS: {
  key: "all" | SupportTicketStatus;
  label: string;
}[] = [
  { key: "all", label: "All Queries" },
  { key: "open", label: "Sent" },
  { key: "in_review", label: "Under Review" },
  { key: "replied", label: "Replied" },
  { key: "resolved", label: "Resolved" },
  { key: "closed", label: "Closed" },
];

const QUICK_REPLY_TEMPLATES: { label: string; text: string }[] = [
  {
    label: "Acknowledge & Investigating",
    text: "Thank you for reaching out to AptRun Support! We have reviewed your query and our engineering team is checking the details right away. We will share an update with you shortly.",
  },
  {
    label: "Issue Fixed",
    text: "Good news — we looked into your report and resolved the issue on your account. Please refresh your AptRun dashboard and try again. Let us know right here if anything else comes up!",
  },
  {
    label: "Assessment / Compiler Tip",
    text: "Thanks for reporting this! Please make sure your browser has camera/microphone permissions enabled (single-camera check on Practice mode) and try clearing your cached code snippet before re-submitting. Our team is keeping an eye on your ticket.",
  },
];

const POLL_INTERVAL_MS = 12_000;

export function SupportTicketsPanel({
  triggerToast,
}: {
  triggerToast: (msg: string, type?: "success" | "error") => void;
}) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [counts, setCounts] = useState<Omit<SupportTicketCounts, "unread">>({
    all: 0,
    open: 0,
    in_review: 0,
    replied: 0,
    resolved: 0,
    closed: 0,
  });
  const [fromEmail, setFromEmail] = useState("support@aptrun.com");
  const [fromName, setFromName] = useState("AptRun Support");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<"all" | SupportTicketStatus>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // Reply & Email composer state
  const [replyMessage, setReplyMessage] = useState("");
  const [replySubject, setReplySubject] = useState("");
  const [replyNextStatus, setReplyNextStatus] = useState<"replied" | "resolved">("replied");
  const [sendEmail, setSendEmail] = useState(true);
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<SupportTicketStatus | null>(null);

  // Branded email template preview modal/drawer
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<PreviewEmailResponse | null>(null);

  const selectedIdRef = useRef<number | null>(null);
  selectedIdRef.current = selectedId;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 240);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchTickets = useCallback(
    async (silent = false) => {
      if (silent) {
        setSyncing(true);
      } else {
        setLoading(true);
      }
      try {
        const params = new URLSearchParams();
        if (statusFilter !== "all") params.set("status", statusFilter);
        if (debouncedSearch) params.set("search", debouncedSearch);
        params.set("per_page", "50");

        const res = await api.get<SuperAdminSupportIndexResponse>(
          `/superadmin/support-tickets?${params.toString()}`
        );
        const list = res.tickets?.data ?? [];
        setTickets(list);
        if (res.counts) setCounts(res.counts);
        if (res.from_email) setFromEmail(res.from_email);
        if (res.from_name) setFromName(res.from_name);

        setSelectedId((prev) => {
          if (prev && list.some((t) => t.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      } catch (err) {
        if (!silent) {
          triggerToast(
            err instanceof ApiError ? err.message : "Failed to load AptBot support queries.",
            "error"
          );
        }
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [statusFilter, debouncedSearch, triggerToast]
  );

  useEffect(() => {
    fetchTickets(false);
  }, [fetchTickets]);

  // Real-time background sync (12s interval + window focus)
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchTickets(true);
      }
    }, POLL_INTERVAL_MS);

    const onFocus = () => fetchTickets(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchTickets]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedId) ?? null,
    [tickets, selectedId]
  );

  useEffect(() => {
    if (!selectedTicket) {
      setReplySubject("");
      return;
    }
    setReplySubject(`Re: [AptBot Support #${selectedTicket.ticket_number}] ${selectedTicket.subject}`);
    setPreviewOpen(false);
    setPreviewData(null);
  }, [selectedTicket?.id, selectedTicket?.ticket_number, selectedTicket?.subject]);

  const patchLocalTicket = (updated: SupportTicket) => {
    setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    dispatchSupportTicketsUpdated();
  };

  const handleStatusChange = async (newStatus: SupportTicketStatus) => {
    if (!selectedTicket || selectedTicket.status === newStatus) return;
    setUpdatingStatus(newStatus);
    try {
      const res = await api.patch<{ ticket: SupportTicket }>(
        `/superadmin/support-tickets/${selectedTicket.id}/status`,
        { status: newStatus }
      );
      patchLocalTicket(res.ticket);
      fetchTickets(true);
      triggerToast(`Ticket moved to ${getSupportStatusMeta(newStatus).label}.`);
    } catch (err) {
      triggerToast(
        err instanceof ApiError ? err.message : "Could not update ticket status.",
        "error"
      );
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handlePreviewEmail = async () => {
    if (!selectedTicket) return;
    setPreviewLoading(true);
    setPreviewOpen(true);
    try {
      const res = await api.post<PreviewEmailResponse>(
        `/superadmin/support-tickets/${selectedTicket.id}/preview-email`,
        {
          message:
            replyMessage.trim() ||
            "Hi! Thanks for writing in — here is where your formatted middle reply will appear inside the official AptRun Support email.",
          subject: replySubject.trim() || undefined,
        }
      );
      setPreviewData(res);
    } catch (err) {
      setPreviewOpen(false);
      triggerToast(
        err instanceof ApiError ? err.message : "Failed to render email preview.",
        "error"
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    const trimmed = replyMessage.trim();
    if (!trimmed) {
      triggerToast("Write your middle reply message first.", "error");
      return;
    }

    setSendingReply(true);
    try {
      const res = await api.post<ReplyEmailResponse>(
        `/superadmin/support-tickets/${selectedTicket.id}/reply`,
        {
          message: trimmed,
          subject: replySubject.trim() || undefined,
          status: replyNextStatus,
          send_email: sendEmail,
        }
      );

      patchLocalTicket(res.ticket);
      setReplyMessage("");
      setPreviewOpen(false);
      setPreviewData(null);
      fetchTickets(true);

      if (sendEmail && !res.email_sent && res.email_error) {
        triggerToast(
          `Reply saved in student dashboard, but SMTP delivery reported: ${res.email_error}`,
          "error"
        );
      } else if (sendEmail && res.email_sent) {
        triggerToast(`Official reply sent from ${res.from_email} & synced to student!`);
      } else {
        triggerToast("Reply saved and synced live to student dashboard.");
      }
    } catch (err) {
      triggerToast(
        err instanceof ApiError ? err.message : "Failed to send reply.",
        "error"
      );
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top KPI & Live Sync Header */}
      <div className="p-4 sm:p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-control bg-accent-primary/10 border border-accent-primary/25 flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5 text-accent-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-bold text-primary">
                AptBot Support Queries Desk
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-pill text-3xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync · 12s
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-3xs font-semibold bg-elevated border border-border-subtle text-text-secondary">
                <Mail className="w-3 h-3 text-accent-primary" />
                Sending via {fromName} &lt;{fromEmail}&gt;
              </span>
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              Every AptBot query lands here in real time alongside your support inbox. Write just the middle message — AptRun wraps it in the branded{" "}
              <code className="text-2xs font-mono text-primary">{fromEmail}</code> template and updates the student&apos;s tracker immediately.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="px-3 py-1.5 rounded-control bg-elevated border border-border-subtle">
              <div className="text-xs font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {counts.open}
              </div>
              <div className="text-3xs text-text-muted font-semibold">New / Sent</div>
            </div>
            <div className="px-3 py-1.5 rounded-control bg-elevated border border-border-subtle">
              <div className="text-xs font-extrabold text-sky-600 dark:text-sky-400 tabular-nums">
                {counts.in_review}
              </div>
              <div className="text-3xs text-text-muted font-semibold">Reviewing</div>
            </div>
            <div className="px-3 py-1.5 rounded-control bg-elevated border border-border-subtle">
              <div className="text-xs font-extrabold text-violet-600 dark:text-violet-400 tabular-nums">
                {counts.replied}
              </div>
              <div className="text-3xs text-text-muted font-semibold">Replied</div>
            </div>
            <div className="px-3 py-1.5 rounded-control bg-elevated border border-border-subtle">
              <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {counts.resolved}
              </div>
              <div className="text-3xs text-text-muted font-semibold">Resolved</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchTickets(true)}
            disabled={syncing}
            className="h-9 px-3 rounded-control border border-border-subtle bg-elevated hover:bg-surface text-xs font-semibold text-primary flex items-center gap-1.5 transition-colors disabled:opacity-60"
            title="Refresh queries now"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", syncing && "animate-spin")} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_FILTER_OPTIONS.map((opt) => {
            const countVal =
              opt.key === "all" ? counts.all : counts[opt.key] ?? 0;
            const active = statusFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={cn(
                  "px-3 py-1.5 rounded-control text-2xs font-bold border transition-all flex items-center gap-1.5",
                  active
                    ? "bg-accent-primary text-white border-accent-primary shadow-subtle"
                    : "bg-surface text-text-secondary border-border-subtle hover:text-primary"
                )}
              >
                <span>{opt.label}</span>
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-pill text-3xs tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-elevated text-text-muted"
                  )}
                >
                  {countVal}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search ticket #, email, subject..."
            className="w-full h-9 pl-9 pr-3 rounded-control bg-surface border border-border-subtle text-xs text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
          />
        </div>
      </div>

      {/* Main Split Helpdesk Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Ticket Queue */}
        <div className="lg:col-span-5 rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden">
          <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between bg-elevated/40">
            <span className="text-2xs font-bold uppercase tracking-wider text-text-muted">
              Incoming Queries ({tickets.length})
            </span>
            {syncing && (
              <span className="text-3xs text-text-muted flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Syncing
              </span>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-text-muted flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-accent-primary" />
              Loading AptBot queries...
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <MessageSquareText className="w-8 h-8 text-text-muted mx-auto opacity-60" />
              <div className="text-xs font-bold text-primary">No matching queries</div>
              <p className="text-2xs text-text-muted">
                Queries submitted through AptBot or student Settings appear here immediately.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle max-h-[680px] overflow-y-auto">
              {tickets.map((ticket) => {
                const meta = getSupportStatusMeta(ticket.status);
                const selected = ticket.id === selectedId;
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => setSelectedId(ticket.id)}
                    className={cn(
                      "w-full text-left p-4 transition-colors hover:bg-elevated/60",
                      selected && "bg-accent-primary/[0.07] border-l-2 border-l-accent-primary"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-3xs font-mono font-bold text-accent-primary truncate">
                          #{ticket.ticket_number}
                        </span>
                        <span className="text-3xs px-1.5 py-0.5 rounded bg-elevated border border-border-subtle text-text-secondary truncate">
                          {formatSupportCategory(ticket.category)}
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
                    <p className="text-2xs text-text-muted line-clamp-2 mt-0.5">
                      {ticket.message}
                    </p>

                    <div className="flex items-center justify-between gap-2 mt-2 text-3xs text-text-muted">
                      <span className="truncate font-medium text-text-secondary">
                        {ticket.name} ({ticket.email})
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatRelativeSupportTime(ticket.last_activity_at || ticket.created_at)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail, Status Pipeline & Official Branded Reply Composer */}
        <div className="lg:col-span-7 rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden">
          {!selectedTicket ? (
            <div className="p-12 text-center space-y-2">
              <Mail className="w-9 h-9 text-text-muted mx-auto opacity-50" />
              <div className="text-sm font-bold text-primary">
                Select a query to inspect &amp; reply
              </div>
              <p className="text-xs text-text-muted max-w-md mx-auto">
                Pick any AptBot ticket from the left queue to update its status, read the full conversation, preview the branded HTML email, and reply directly from{" "}
                <span className="font-semibold text-primary">{fromEmail}</span>.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle">
              {/* Ticket Header + Status Controls */}
              <div className="p-4 sm:p-5 space-y-3 bg-elevated/30">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-accent-primary/10 border border-accent-primary/25 text-3xs font-mono font-bold text-accent-primary">
                        #{selectedTicket.ticket_number}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-elevated border border-border-subtle text-3xs font-semibold text-text-secondary">
                        {formatSupportCategory(selectedTicket.category)}
                      </span>
                      <span className="text-3xs text-text-muted">
                        Created {formatFullSupportDate(selectedTicket.created_at)}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-primary break-words">
                      {selectedTicket.subject}
                    </h3>
                    <div className="text-xs text-text-secondary flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-primary">
                        <UserCheck className="w-3.5 h-3.5 text-accent-primary" />
                        {selectedTicket.name}
                      </span>
                      <span className="font-mono text-2xs">{selectedTicket.email}</span>
                      {selectedTicket.student && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-3xs font-semibold">
                          {selectedTicket.student.college_short_code ||
                            selectedTicket.student.college_name ||
                            `User #${selectedTicket.student.id}`}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={cn(
                      "px-2.5 py-1 rounded-pill text-2xs font-bold border shrink-0 self-start",
                      getSupportStatusMeta(selectedTicket.status).badgeClass
                    )}
                  >
                    {getSupportStatusMeta(selectedTicket.status).label}
                  </span>
                </div>

                {/* One-click Status Switcher */}
                <div className="pt-2 border-t border-border-subtle/70 flex items-center gap-1.5 flex-wrap">
                  <span className="text-3xs font-bold uppercase tracking-wider text-text-muted mr-1">
                    Set Status:
                  </span>
                  {(
                    ["open", "in_review", "replied", "resolved", "closed"] as SupportTicketStatus[]
                  ).map((st) => {
                    const meta = SUPPORT_STATUS_META[st];
                    const isCurrent = selectedTicket.status === st;
                    const busy = updatingStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={isCurrent || updatingStatus !== null}
                        onClick={() => handleStatusChange(st)}
                        className={cn(
                          "px-2.5 py-1 rounded-control text-3xs font-bold border transition-all flex items-center gap-1 disabled:cursor-default",
                          isCurrent
                            ? meta.badgeClass
                            : "bg-surface border-border-subtle text-text-secondary hover:text-primary hover:border-border-strong"
                        )}
                      >
                        {busy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <span className={cn("w-1.5 h-1.5 rounded-full", meta.dotClass)} />
                        )}
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Conversation Thread */}
              <div className="p-4 sm:p-5 space-y-3 max-h-[340px] overflow-y-auto bg-background/40">
                {/* Original Student Query */}
                <div className="p-3.5 rounded-control bg-surface border border-border-subtle space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-3xs">
                    <span className="font-bold text-primary">
                      {selectedTicket.name} (Original Query)
                    </span>
                    <span className="text-text-muted flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatFullSupportDate(selectedTicket.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary whitespace-pre-wrap leading-relaxed">
                    {selectedTicket.message}
                  </p>
                </div>

                {/* Subsequent Staff & Student Replies */}
                {selectedTicket.replies?.map((reply) => {
                  const isStaff = reply.sender_type === "staff";
                  return (
                    <div
                      key={reply.id}
                      className={cn(
                        "p-3.5 rounded-control border space-y-1.5",
                        isStaff
                          ? "bg-accent-primary/[0.06] border-accent-primary/25 ml-4"
                          : "bg-surface border-border-subtle mr-4"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap text-3xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-primary">
                            {isStaff ? `${reply.sender_name}` : reply.sender_name}
                          </span>
                          <span className="text-text-muted font-mono">
                            &lt;{reply.sender_email}&gt;
                          </span>
                          {isStaff && reply.email_sent && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-semibold">
                              <Mail className="w-2.5 h-2.5" /> Emailed
                            </span>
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

              {/* Official Branded Reply Composer */}
              <form onSubmit={handleSendReply} className="p-4 sm:p-5 space-y-3 bg-surface">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-accent-primary" />
                    <span>Official Reply Envelope</span>
                    <span className="text-3xs font-normal text-text-muted">
                      (From <strong className="text-primary">{fromEmail}</strong> →{" "}
                      <span className="font-mono">{selectedTicket.email}</span>)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handlePreviewEmail}
                    className="px-2.5 py-1 rounded-control border border-border-subtle bg-elevated hover:bg-surface text-2xs font-bold text-primary flex items-center gap-1.5 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-accent-primary" />
                    <span>Preview Branded Email</span>
                  </button>
                </div>

                {/* Email Subject */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <label className="sm:col-span-2 text-2xs font-bold text-text-muted">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={replySubject}
                    onChange={(e) => setReplySubject(e.target.value)}
                    placeholder={`Re: [${selectedTicket.ticket_number}] ${selectedTicket.subject}`}
                    className="sm:col-span-10 h-8 px-3 rounded-control bg-elevated border border-border-subtle text-xs text-primary focus:outline-none focus:border-accent-primary"
                  />
                </div>

                {/* Canned Quick Replies */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-3xs font-bold text-text-muted flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-accent-primary" /> Quick insert:
                  </span>
                  {QUICK_REPLY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => setReplyMessage(tpl.text)}
                      className="px-2 py-0.5 rounded-pill bg-elevated hover:bg-accent-primary/10 border border-border-subtle hover:border-accent-primary/30 text-3xs font-semibold text-text-secondary hover:text-primary transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                {/* Middle Body Editor */}
                <div>
                  <textarea
                    rows={5}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Type ONLY your middle reply message here — AptRun automatically wraps it with the official AptRun Support header, ticket summary card, dashboard CTA button, and footer."
                    className="w-full p-3 rounded-control bg-elevated border border-border-subtle text-xs text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary resize-y"
                  />
                </div>

                {/* Live Branded Email HTML Preview */}
                {previewOpen && (
                  <div className="rounded-control border border-border-strong overflow-hidden bg-background">
                    <div className="px-3 py-2 bg-elevated border-b border-border-subtle flex items-center justify-between text-3xs">
                      <div className="space-y-0.5">
                        <div>
                          <strong className="text-primary">From:</strong>{" "}
                          <span className="text-text-secondary">{previewData?.from || `${fromName} <${fromEmail}>`}</span>
                        </div>
                        <div>
                          <strong className="text-primary">To:</strong>{" "}
                          <span className="text-text-secondary">{previewData?.to || selectedTicket.email}</span>
                        </div>
                        <div>
                          <strong className="text-primary">Subject:</strong>{" "}
                          <span className="text-text-secondary">{previewData?.subject || replySubject}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewOpen(false)}
                        className="p-1 text-text-muted hover:text-primary"
                        title="Close preview"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>
                    {previewLoading ? (
                      <div className="p-6 text-center text-2xs text-text-muted flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-accent-primary" />
                        Rendering branded email template...
                      </div>
                    ) : previewData ? (
                      <iframe
                        title="AptRun Branded Email Preview"
                        srcDoc={previewData.html}
                        sandbox=""
                        className="w-full h-80 bg-white border-0"
                      />
                    ) : null}
                  </div>
                )}

                {/* Controls Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3 flex-wrap text-2xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-text-secondary">
                      <input
                        type="checkbox"
                        checked={sendEmail}
                        onChange={(e) => setSendEmail(e.target.checked)}
                        className="rounded border-border-subtle text-accent-primary focus:ring-accent-primary"
                      />
                      <span>Send formatted email from {fromEmail}</span>
                    </label>

                    <div className="flex items-center gap-1">
                      <span className="text-text-muted">After reply:</span>
                      <select
                        value={replyNextStatus}
                        onChange={(e) =>
                          setReplyNextStatus(e.target.value as "replied" | "resolved")
                        }
                        className="h-7 px-2 rounded-control bg-elevated border border-border-subtle text-2xs font-semibold text-primary"
                      >
                        <option value="replied">Mark Replied</option>
                        <option value="resolved">Mark Resolved</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={sendingReply || !replyMessage.trim()}
                    className="px-4 py-2 rounded-btn bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold shadow-subtle transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {sendingReply ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : sendEmail ? (
                      <Send className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {sendingReply
                        ? "Sending..."
                        : sendEmail
                          ? `Send Reply via ${fromEmail}`
                          : "Save Reply in Dashboard"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
