export type SupportTicketStatus =
  | "open"
  | "in_review"
  | "replied"
  | "resolved"
  | "closed";

export type SupportTicketReplySender = "staff" | "student";

export interface SupportTicketReply {
  id: number;
  sender_type: SupportTicketReplySender;
  sender_name: string;
  sender_email: string;
  message: string;
  email_sent: boolean;
  email_sent_at: string | null;
  created_at: string;
}

export interface SupportTicketUserSummary {
  id: number;
  name: string;
  email: string;
}

export interface SupportTicket {
  id: number;
  ticket_number: string;
  user_id: number | null;
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  status_label: string;
  user_unread: boolean;
  reviewed_at: string | null;
  replied_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  last_activity_at: string | null;
  created_at: string;
  updated_at: string;
  replied_by: SupportTicketUserSummary | null;
  student:
    | (SupportTicketUserSummary & {
        roll_number?: string | null;
        graduation_year?: number | null;
        college_name?: string | null;
        college_short_code?: string | null;
      })
    | null;
  metadata?: Record<string, unknown> | null;
  replies_count: number;
  replies: SupportTicketReply[];
}

export interface SupportTicketCounts {
  all: number;
  open: number;
  in_review: number;
  replied: number;
  resolved: number;
  closed: number;
  unread?: number;
}
