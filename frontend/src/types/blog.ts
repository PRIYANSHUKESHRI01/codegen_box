export type BlogPostStatus = "draft" | "pending_review" | "published" | "archived";

export type BlogCtaType = "practice" | "colleges" | "vault" | "pricing";

export type BlogCategoryColor = "indigo" | "emerald" | "amber" | "cyan" | "rose" | "violet";

export interface BlogCategorySummary {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  color: BlogCategoryColor;
  display_order: number;
  is_active?: boolean;
  published_count?: number;
  posts_count?: number;
}

export interface BlogAuthorSummary {
  id: number;
  name: string;
  handle?: string | null;
  email?: string | null;
  role?: string | null;
}

export interface BlogPostSummary {
  id: number;
  category_id: number;
  title: string;
  slug: string;
  excerpt: string;
  cover_image_url: string | null;
  cover_alt: string | null;
  status: BlogPostStatus;
  is_featured: boolean;
  tags: string[];
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  canonical_url: string | null;
  cta_type: BlogCtaType;
  reading_time_minutes: number;
  views_count: number;
  shares_count: number;
  review_notes: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: BlogCategorySummary | null;
  author?: BlogAuthorSummary | null;
  approver?: { id: number; name: string } | null;
}

export interface BlogPostDetail extends BlogPostSummary {
  content: string;
}

export interface BlogAdjacentPost {
  id: number;
  title: string;
  slug: string;
  reading_time_minutes: number;
  published_at: string | null;
}

export interface PublicBlogIndexResponse {
  categories: BlogCategorySummary[];
  featured: BlogPostSummary | null;
  posts: {
    data: BlogPostSummary[];
    current_page: number;
    last_page: number;
    total: number;
  };
  popular_tags: string[];
}

export interface PublicBlogShowResponse {
  post: BlogPostDetail;
  related: BlogPostSummary[];
  previous: BlogAdjacentPost | null;
  next: BlogAdjacentPost | null;
}

export interface EditorialBlogIndexResponse {
  kpis: {
    total: number;
    published: number;
    pending_review: number;
    drafts: number;
    total_views: number;
    total_shares: number;
  };
  posts: {
    data: BlogPostSummary[];
    current_page: number;
    last_page: number;
    total: number;
  };
  categories: BlogCategorySummary[];
  capabilities: {
    can_author: boolean;
    can_publish: boolean;
  };
}

export const BLOG_STATUS_META: Record<BlogPostStatus, { label: string; badgeClass: string }> = {
  draft: {
    label: "Draft",
    badgeClass: "bg-slate-500/10 text-slate-400 border-slate-500/25",
  },
  pending_review: {
    label: "Pending Review",
    badgeClass: "bg-amber-500/10 text-amber-500 border-amber-500/30",
  },
  published: {
    label: "Published",
    badgeClass: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
  },
  archived: {
    label: "Archived",
    badgeClass: "bg-zinc-500/10 text-zinc-400 border-zinc-500/25",
  },
};

export const BLOG_CATEGORY_TONES: Record<BlogCategoryColor, { pill: string; gradient: string }> = {
  indigo: {
    pill: "bg-indigo-500/10 text-indigo-400 border-indigo-500/25",
    gradient: "from-indigo-600/25 via-indigo-500/10 to-transparent",
  },
  emerald: {
    pill: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
    gradient: "from-emerald-600/25 via-emerald-500/10 to-transparent",
  },
  amber: {
    pill: "bg-amber-500/10 text-amber-400 border-amber-500/25",
    gradient: "from-amber-600/25 via-amber-500/10 to-transparent",
  },
  cyan: {
    pill: "bg-cyan-500/10 text-cyan-400 border-cyan-500/25",
    gradient: "from-cyan-600/25 via-cyan-500/10 to-transparent",
  },
  rose: {
    pill: "bg-rose-500/10 text-rose-400 border-rose-500/25",
    gradient: "from-rose-600/25 via-rose-500/10 to-transparent",
  },
  violet: {
    pill: "bg-violet-500/10 text-violet-400 border-violet-500/25",
    gradient: "from-violet-600/25 via-violet-500/10 to-transparent",
  },
};

export const BLOG_CTA_CONFIG: Record<
  BlogCtaType,
  { eyebrow: string; title: string; description: string; buttonLabel: string; href: string }
> = {
  practice: {
    eyebrow: "Put it into practice",
    title: "Train on AptRun's Real-Judge Practice Arena",
    description:
      "Solve timed DSA & Core Engineering challenges with instant multi-language verdicts, Readiness Score tracking, and mock voice interviews.",
    buttonLabel: "Start Practicing Free",
    href: "/signup",
  },
  colleges: {
    eyebrow: "For Placement Cells & TPOs",
    title: "Run Zero-Cheating Campus Drives & Readiness Tracking",
    description:
      "Bind campus lab networks, track branch-wise placement readiness across departments, and deliver verified shortlists to recruiters.",
    buttonLabel: "Explore For Colleges",
    href: "/colleges",
  },
  vault: {
    eyebrow: "Verified Talent Pipeline",
    title: "Discover Pre-Verified Engineers via Mellow Vault",
    description:
      "Replace noisy resume PDFs with auditable coding consistency, AI voice screening scores, and reviewed Project Lab deliveries.",
    buttonLabel: "See Mellow Vault",
    href: "/vault",
  },
  pricing: {
    eyebrow: "Plans & Institutional Licensing",
    title: "Upgrade Your Campus or Personal Prep Track",
    description:
      "Transparent individual student plans and full-campus TPO cohorts built for serious Day-1 placement outcomes.",
    buttonLabel: "View Plans & Pricing",
    href: "/pricing",
  },
};
