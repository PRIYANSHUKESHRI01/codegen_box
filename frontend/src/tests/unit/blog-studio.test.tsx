import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BlogStudioPanel } from "@/components/blog/BlogStudioPanel";
import type { EditorialBlogIndexResponse } from "@/types/blog";

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/lib/api", () => ({
  ApiError: class extends Error {},
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/dialogs", () => ({
  confirmDialog: vi.fn().mockResolvedValue(true),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/dashboard/articles/MarkdownRenderer", () => ({
  MarkdownRenderer: ({ content }: { content: string }) => <div data-testid="md-preview">{content}</div>,
}));

function makeIndexPayload(canPublish: boolean): EditorialBlogIndexResponse {
  return {
    kpis: {
      total: 3,
      published: 1,
      pending_review: 1,
      drafts: 1,
      total_views: 420,
      total_shares: 18,
    },
    categories: [
      {
        id: 1,
        name: "Campus Placements",
        slug: "campus-placements",
        description: "Guides",
        color: "indigo",
        display_order: 1,
        posts_count: 2,
      },
    ],
    capabilities: {
      can_author: true,
      can_publish: canPublish,
    },
    posts: {
      current_page: 1,
      last_page: 1,
      total: 2,
      data: [
        {
          id: 11,
          category_id: 1,
          title: "Pending DSA Interview Guide",
          slug: "pending-dsa-interview-guide",
          excerpt: "Pending review excerpt summary text.",
          cover_image_url: null,
          cover_alt: null,
          status: "pending_review",
          is_featured: false,
          tags: ["DSA"],
          seo_title: null,
          seo_description: null,
          seo_keywords: null,
          canonical_url: null,
          cta_type: "practice",
          reading_time_minutes: 4,
          views_count: 0,
          shares_count: 0,
          review_notes: null,
          published_at: null,
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
          category: { id: 1, name: "Campus Placements", slug: "campus-placements", description: null, color: "indigo", display_order: 1 },
          author: { id: 2, name: "Meera Nair", role: "admin_marketing" },
          approver: null,
        },
      ],
    },
  };
}

describe("Editorial Blog Studio RBAC & Publishing Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({});
  });

  it("limits author-only staff to Draft and Submit for Review without Approve or Publish Live buttons", async () => {
    mockGet.mockResolvedValue(makeIndexPayload(false));

    render(<BlogStudioPanel />);

    expect(await screen.findByText("Pending DSA Interview Guide")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Categories/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Approve/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /New Blog Post/i }));
    expect(await screen.findByRole("button", { name: /Save Draft/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Submit for Review/i })).toBeTruthy();
    expect(screen.getByText(/1600 × 900 px \(16:9\)/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Upload Cover Poster/i })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Publish Live/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Poster & Size/i }));
    expect(await screen.findByRole("button", { name: /Copy AI Image Prompt/i })).toBeTruthy();
    expect(screen.getByText(/Live Exact-Fit Preview/i)).toBeTruthy();
  });

  it("shows Category manager, Approve action, and Publish Live button for Superadmin / blog_publish editors", async () => {
    mockGet.mockResolvedValue(makeIndexPayload(true));

    render(<BlogStudioPanel />);

    expect(await screen.findByText("Pending DSA Interview Guide")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Categories/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Approve/i }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith("/editorial/blog/pending-dsa-interview-guide/approve", {});
    });

    fireEvent.click(screen.getByRole("button", { name: /New Blog Post/i }));
    expect(await screen.findByRole("button", { name: /Publish Live/i })).toBeTruthy();
  });
});
