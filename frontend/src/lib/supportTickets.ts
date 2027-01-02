import type { SupportTicketStatus } from "@/types/supportTicket";

export const SUPPORT_TICKETS_UPDATED_EVENT = "aptrun:support-tickets-updated";

export interface SupportStatusMeta {
  value: SupportTicketStatus;
  label: string;
  description: string;
  badgeClass: string;
  dotClass: string;
  stepIndex: number;
}

export const SUPPORT_STATUS_META: Record<SupportTicketStatus, SupportStatusMeta> = {
  open: {
    value: "open",
    label: "Sent",
    description: "Received by AptRun Support and queued for review.",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    dotClass: "bg-amber-500",
    stepIndex: 0,
  },
  in_review: {
    value: "in_review",
    label: "Under Review",
    description: "Being investigated by the AptRun support team.",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    dotClass: "bg-sky-500",
    stepIndex: 1,
  },
  replied: {
    value: "replied",
    label: "Replied",
    description: "Official response sent from support@aptrun.com.",
    badgeClass:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
    dotClass: "bg-violet-500",
    stepIndex: 2,
  },
  resolved: {
    value: "resolved",
    label: "Resolved",
    description: "Marked resolved. You can still send a follow-up to reopen.",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    dotClass: "bg-emerald-500",
    stepIndex: 3,
  },
  closed: {
    value: "closed",
    label: "Closed",
    description: "Conversation archived and closed.",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/40 dark:text-slate-300 dark:border-slate-600/40",
    dotClass: "bg-slate-400",
    stepIndex: 4,
  },
};

export const SUPPORT_STEPS: { key: SupportTicketStatus; label: string }[] = [
  { key: "open", label: "Sent" },
  { key: "in_review", label: "Reviewed" },
  { key: "replied", label: "Replied" },
  { key: "resolved", label: "Resolved" },
];

export const SUPPORT_CATEGORY_LABELS: Record<string, string> = {
  general_inquiry: "General Inquiry",
  assessment_issue: "Assessment Issue",
  proctoring_help: "Proctoring Help",
  compiler_error: "Code & Compiler",
  technical_bug: "Technical Bug",
  feature_request: "Feature Request",
  billing_account: "Account & Billing",
};

export function getSupportStatusMeta(status?: string | null): SupportStatusMeta {
  if (status && status in SUPPORT_STATUS_META) {
    return SUPPORT_STATUS_META[status as SupportTicketStatus];
  }
  return SUPPORT_STATUS_META.open;
}

export function formatSupportCategory(category?: string | null): string {
  if (!category) return "General Inquiry";
  if (category in SUPPORT_CATEGORY_LABELS) {
    return SUPPORT_CATEGORY_LABELS[category];
  }
  return category
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatRelativeSupportTime(iso?: string | null): string {
  if (!iso) return "Just now";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatFullSupportDate(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function dispatchSupportTicketsUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SUPPORT_TICKETS_UPDATED_EVENT));
  }
}
