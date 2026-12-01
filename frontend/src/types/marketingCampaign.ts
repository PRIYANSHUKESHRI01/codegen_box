export type CampaignStatus = "draft" | "scheduled" | "sending" | "sent" | "paused" | "failed";
export type AudienceType = "direct_leads" | "enquiries" | "newsletter" | "manual_list";
export type TemplateCategory =
  | "nurture"
  | "product_launch"
  | "campus_outreach"
  | "recruiter_pitch"
  | "newsletter"
  | "winback"
  | "custom";

export interface MarketingEmailTemplate {
  id: number;
  created_by: number | null;
  name: string;
  slug: string;
  category: TemplateCategory;
  subject: string;
  preview_text: string | null;
  body_html: string;
  cta_label: string | null;
  cta_url: string | null;
  is_system: boolean;
  created_at: string;
}

export interface CampaignSummary {
  id: number;
  public_uid: string;
  name: string;
  subject: string;
  audience_type: AudienceType;
  status: CampaignStatus;
  creator_name: string | null;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  skipped_opt_out_count: number;
  unique_opens_count: number;
  total_opens_count: number;
  unique_clicks_count: number;
  total_clicks_count: number;
  unsubscribe_count: number;
  open_rate: number;
  click_rate: number;
  click_to_open_rate: number;
  last_event_at: string | null;
  created_at: string;
}

export interface CampaignTrackedLink {
  id: number;
  campaign_id: number;
  link_token: string;
  original_url: string;
  label: string | null;
  total_clicks: number;
  unique_clicks: number;
}

export interface CampaignRecipientRow {
  id: number;
  campaign_id: number;
  recipient_type: string;
  recipient_id: number | null;
  email: string;
  name: string | null;
  status: "pending" | "queued" | "sent" | "failed" | "skipped_unsubscribed";
  sent_at: string | null;
  failed_at: string | null;
  error_message: string | null;
  open_count: number;
  first_opened_at: string | null;
  last_opened_at: string | null;
  click_count: number;
  first_clicked_at: string | null;
  last_clicked_at: string | null;
  unsubscribed_at: string | null;
  user_agent: string | null;
}

export interface CampaignTimelinePoint {
  date: string;
  sent: number;
  opens: number;
  clicks: number;
  unsubscribes?: number;
}

export interface CampaignEventRow {
  id: number;
  event_type: "sent" | "failed" | "open" | "click" | "unsubscribe";
  campaign_id?: number;
  campaign_name?: string;
  recipient_email: string | null;
  recipient_name: string | null;
  link_url: string | null;
  user_agent?: string | null;
  occurred_at: string;
}

export interface CampaignsIndexResponse {
  campaigns: {
    data: CampaignSummary[];
    current_page: number;
    last_page: number;
    total: number;
  };
  kpis: {
    total_campaigns: number;
    active_or_scheduled: number;
    total_sent: number;
    avg_open_rate: number;
    avg_click_rate: number;
    total_unsubscribes: number;
  };
}

export interface CampaignDetailResponse {
  campaign: CampaignSummary & {
    preview_text: string | null;
    from_name: string | null;
    reply_to: string | null;
    body_html: string;
    cta_label: string | null;
    cta_url: string | null;
    audience_filters: Record<string, unknown> | null;
  };
  links: CampaignTrackedLink[];
  timeline: CampaignTimelinePoint[];
  recent_events: CampaignEventRow[];
  recipients: {
    data: CampaignRecipientRow[];
    current_page: number;
    last_page: number;
    total: number;
  };
}

export interface AudiencePreviewResponse {
  eligible_count: number;
  total_matched: number;
  suppressed_count: number;
  sample: Array<{ email: string; name: string | null; recipient_type: string }>;
}

export interface MarketingAnalyticsResponse {
  leads: {
    total: number;
    converted: number;
    conversion_rate: number;
    new_this_week: number;
    by_status: Record<string, number>;
  };
  enquiries: {
    total: number;
    overdue: number;
    unassigned_queue: number;
    by_audience: Record<string, number>;
  };
  newsletter: {
    active_subscribers: number;
    suppressed_emails: number;
  };
  campaigns: {
    total_campaigns: number;
    sent_emails: number;
    unique_opens: number;
    unique_clicks: number;
    unsubscribes: number;
    open_rate: number;
    click_rate: number;
    click_to_open_rate: number;
    top_campaigns: CampaignSummary[];
  };
  timeline: CampaignTimelinePoint[];
  recent_events: CampaignEventRow[];
}

export interface MarketingSuppressionRow {
  id: number;
  email: string;
  reason: string;
  campaign_id: number | null;
  campaign?: { id: number; name: string } | null;
  created_at: string;
}

export const AUDIENCE_LABELS: Record<AudienceType, string> = {
  direct_leads: "AptRun Direct Leads",
  enquiries: "Talk-to-Team Inquiries",
  newsletter: "Newsletter Subscribers",
  manual_list: "Custom Email List / CSV",
};

export const CAMPAIGN_STATUS_META: Record<
  CampaignStatus,
  { label: string; badgeClass: string }
> = {
  draft: {
    label: "Draft",
    badgeClass: "bg-elevated text-text-secondary border-border-subtle",
  },
  scheduled: {
    label: "Scheduled",
    badgeClass: "bg-sky-500/10 text-sky-400 border-sky-500/25",
  },
  sending: {
    label: "Sending",
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  },
  sent: {
    label: "Sent",
    badgeClass: "bg-status-success/10 text-status-success border-status-success/25",
  },
  paused: {
    label: "Paused",
    badgeClass: "bg-orange-500/10 text-orange-400 border-orange-500/25",
  },
  failed: {
    label: "Failed",
    badgeClass: "bg-status-danger/10 text-status-danger border-status-danger/25",
  },
};
