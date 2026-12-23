"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Eye,
  FolderPlus,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Star,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { BlogEditorModal } from "@/components/blog/BlogEditorModal";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { confirmDialog } from "@/lib/dialogs";
import {
  BLOG_CATEGORY_TONES,
  BLOG_STATUS_META,
  type BlogCategoryColor,
  type BlogPostStatus,
  type BlogPostSummary,
  type EditorialBlogIndexResponse,
} from "@/types/blog";

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function BlogStudioPanel({ readOnly = false }: { readOnly?: boolean } = {}) {
  const [data, setData] = useState<EditorialBlogIndexResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<BlogPostStatus | "">("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catColor, setCatColor] = useState<BlogCategoryColor>("indigo");
  const [savingCat, setSavingCat] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<BlogPostSummary | null>(null);
  const [rejectNotes, setRejectNotes] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 260);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadStudio = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page) });
      if (statusFilter) qs.set("status", statusFilter);
      if (categoryFilter) qs.set("category", categoryFilter);
      if (searchQuery) qs.set("search", searchQuery);

      const res = await api.get<EditorialBlogIndexResponse>(`/editorial/blog?${qs.toString()}`);
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load Blog Studio.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  const canPublish = !readOnly && Boolean(data?.capabilities.can_publish);
  const canAuthor = !readOnly && (Boolean(data?.capabilities.can_author) || canPublish);
  const kpis = data?.kpis;

  const handleApprove = async (post: BlogPostSummary) => {
    try {
      await api.post(`/editorial/blog/${encodeURIComponent(post.slug)}/approve`, {});
      toast.success(`Published "${post.title}"`);
      loadStudio();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to approve post.");
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || rejectNotes.trim().length < 3) return;
    try {
      await api.post(`/editorial/blog/${encodeURIComponent(rejectTarget.slug)}/reject`, {
        review_notes: rejectNotes.trim(),
      });
      toast.success("Returned post to author with feedback.");
      setRejectTarget(null);
      setRejectNotes("");
      loadStudio();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to return post.");
    }
  };

  const handleToggleFeatured = async (post: BlogPostSummary) => {
    try {
      await api.post(`/editorial/blog/${encodeURIComponent(post.slug)}/toggle-featured`, {});
      loadStudio();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to toggle featured.");
    }
  };

  const handleDelete = async (post: BlogPostSummary) => {
    const ok = await confirmDialog({
      title: `Delete "${post.title}"?`,
      message: "This permanently removes the blog post and cannot be undone.",
      confirmLabel: "Delete Post",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await api.delete(`/editorial/blog/${encodeURIComponent(post.slug)}`);
      toast.success("Blog post deleted.");
      loadStudio();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete post.");
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      await api.post("/editorial/blog-categories", {
        name: catName.trim(),
        description: catDesc.trim() || undefined,
        color: catColor,
      });
      toast.success("Category created.");
      setCatName("");
      setCatDesc("");
      loadStudio();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create category.");
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (slug: string, name: string) => {
    try {
      await api.delete(`/editorial/blog-categories/${encodeURIComponent(slug)}`);
      toast.success(`Removed "${name}"`);
      loadStudio();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete category.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl border border-border-default bg-gradient-to-br from-indigo-500/[0.08] via-surface to-surface p-6 shadow-subtle">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-3xs font-bold uppercase tracking-wider text-indigo-400">
              <BookOpen className="h-3.5 w-3.5" />
              Public SEO Blog Studio
            </div>
            <h2 className="text-xl font-black text-primary sm:text-2xl">
              Editorial Publishing &amp; Organic Growth Hub
            </h2>
            <p className="text-xs text-text-secondary">
              Write SEO-indexed guides, preview live Google Search snippets, manage approval workflows, and publish directly to{" "}
              <Link href="/blog" target="_blank" className="font-bold text-accent-primary hover:underline">
                /blog
              </Link>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/blog"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-default bg-surface px-3.5 py-2 text-xs font-bold text-primary hover:bg-elevated"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Live Blog
            </Link>
            {canPublish && (
              <button
                type="button"
                onClick={() => setCatModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border-default bg-surface px-3.5 py-2 text-xs font-bold text-primary hover:bg-elevated"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Categories ({data?.categories.length ?? 0})
              </button>
            )}
            {canAuthor && (
              <button
                type="button"
                onClick={() => {
                  setEditingSlug(null);
                  setEditorOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent-primary px-4 py-2 text-xs font-bold text-white shadow-glow hover:bg-accent-primary-hover"
              >
                <Plus className="h-4 w-4" />
                New Blog Post
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-subtle">
          <div className="text-2xs font-bold uppercase tracking-wider text-text-muted">Live Published</div>
          <div className="mt-1.5 text-2xl font-black font-mono text-emerald-500">{kpis?.published ?? "—"}</div>
          <div className="mt-0.5 text-3xs text-text-muted">{kpis?.total ?? 0} total posts</div>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-subtle">
          <div className="text-2xs font-bold uppercase tracking-wider text-text-muted">Review Queue</div>
          <div className="mt-1.5 text-2xl font-black font-mono text-amber-500">{kpis?.pending_review ?? "—"}</div>
          <div className="mt-0.5 text-3xs text-text-muted">{kpis?.drafts ?? 0} in draft</div>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-subtle">
          <div className="text-2xs font-bold uppercase tracking-wider text-text-muted">Public Views</div>
          <div className="mt-1.5 flex items-center gap-2 text-2xl font-black font-mono text-primary">
            <Eye className="h-5 w-5 text-indigo-400" />
            {kpis?.total_views?.toLocaleString() ?? "—"}
          </div>
          <div className="mt-0.5 text-3xs text-text-muted">Organic reader impressions</div>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-subtle">
          <div className="text-2xs font-bold uppercase tracking-wider text-text-muted">Link Shares</div>
          <div className="mt-1.5 flex items-center gap-2 text-2xl font-black font-mono text-primary">
            <Share2 className="h-5 w-5 text-cyan-400" />
            {kpis?.total_shares?.toLocaleString() ?? "—"}
          </div>
          <div className="mt-0.5 text-3xs text-text-muted">Copy &amp; social shares</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "", label: "All" },
              { id: "pending_review", label: `Pending Review${kpis?.pending_review ? ` (${kpis.pending_review})` : ""}` },
              { id: "published", label: "Published" },
              { id: "draft", label: "Drafts" },
              { id: "archived", label: "Archived" },
            ] as const
          ).map((item) => (
            <button
              key={item.id || "all"}
              type="button"
              onClick={() => {
                setStatusFilter(item.id);
                setPage(1);
              }}
              className={cn(
                "rounded-xl px-3 py-1.5 text-2xs font-bold transition",
                statusFilter === item.id
                  ? "bg-accent-primary text-white"
                  : "bg-elevated text-text-secondary hover:text-primary"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border-default bg-elevated px-3 py-1.5 text-xs font-semibold text-primary outline-none"
          >
            <option value="">All Categories</option>
            {(data?.categories ?? []).map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 rounded-xl border border-border-default bg-elevated px-3 py-1.5">
            <Search className="h-3.5 w-3.5 text-text-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search headline or slug..."
              className="w-48 bg-transparent text-xs text-primary outline-none placeholder:text-text-muted"
            />
          </div>
        </div>
      </div>

      {/* Posts Table */}
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-subtle">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-accent-primary" />
          </div>
        ) : (data?.posts.data.length ?? 0) === 0 ? (
          <div className="p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-text-muted/40" />
            <p className="mt-2 text-sm font-bold text-primary">No blog posts match this filter</p>
            <p className="mt-1 text-xs text-text-muted">Create your first SEO guide to start driving organic traffic.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-subtle bg-elevated/60 text-3xs font-bold uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="px-4 py-3">Post</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Author</th>
                  <th className="px-4 py-3 text-right">Engagement</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data?.posts.data.map((post) => {
                  const statusMeta = BLOG_STATUS_META[post.status];
                  const catTone = BLOG_CATEGORY_TONES[post.category?.color ?? "indigo"] ?? BLOG_CATEGORY_TONES.indigo;
                  return (
                    <tr key={post.id} className="hover:bg-elevated/30">
                      <td className="px-4 py-3.5 max-w-md">
                        <div className="flex items-start gap-2">
                          {post.is_featured && (
                            <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                          )}
                          <div>
                            <div className="font-bold text-primary line-clamp-1">{post.title}</div>
                            <div className="mt-0.5 font-mono text-3xs text-text-muted line-clamp-1">
                              /blog/post?slug={post.slug} · {post.reading_time_minutes} min
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {post.category && (
                          <span className={cn("rounded-full border px-2.5 py-0.5 text-3xs font-bold", catTone.pill)}>
                            {post.category.name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={cn("rounded-full border px-2.5 py-0.5 text-3xs font-bold", statusMeta.badgeClass)}>
                          {statusMeta.label}
                        </span>
                        <div className="mt-0.5 text-3xs text-text-muted">
                          {post.status === "published" ? formatDate(post.published_at) : formatDate(post.updated_at)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-text-secondary">
                        <div className="font-semibold text-primary">{post.author?.name ?? "System"}</div>
                        {post.approver && (
                          <div className="text-3xs text-text-muted">Approved: {post.approver.name}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-text-secondary">
                        <div>{post.views_count.toLocaleString()} views</div>
                        <div className="text-3xs text-text-muted">{post.shares_count} shares</div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {post.status === "published" && (
                            <Link
                              href={`/blog/post?slug=${encodeURIComponent(post.slug)}`}
                              target="_blank"
                              title="Open public post"
                              className="rounded-lg border border-border-subtle bg-elevated p-1.5 text-text-secondary hover:text-primary"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          )}

                          {canPublish && post.status === "pending_review" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprove(post)}
                                title="Approve & Publish"
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-3xs font-bold text-emerald-400 hover:bg-emerald-500/25"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTarget(post);
                                  setRejectNotes("");
                                }}
                                title="Request Changes"
                                className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-1.5 text-amber-400 hover:bg-amber-500/20"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}

                          {canPublish && post.status === "published" && (
                            <button
                              type="button"
                              onClick={() => handleToggleFeatured(post)}
                              title={post.is_featured ? "Unpin Featured" : "Pin as Featured"}
                              className={cn(
                                "rounded-lg border p-1.5",
                                post.is_featured
                                  ? "border-amber-500/40 bg-amber-500/15 text-amber-400"
                                  : "border-border-subtle bg-elevated text-text-muted hover:text-primary"
                              )}
                            >
                              <Star className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {canAuthor && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSlug(post.slug);
                                setEditorOpen(true);
                              }}
                              title="Edit post"
                              className="rounded-lg border border-border-subtle bg-elevated p-1.5 text-text-secondary hover:text-primary"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {canAuthor && (canPublish || post.status !== "published") && (
                            <button
                              type="button"
                              onClick={() => handleDelete(post)}
                              title="Delete post"
                              className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Blog Editor Modal */}
      <BlogEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        editingSlug={editingSlug}
        categories={data?.categories ?? []}
        canPublish={canPublish}
        onSaved={() => loadStudio()}
      />

      {/* Category Manager Modal (Publishers only) */}
      {catModalOpen && (
        <Modal onClose={() => setCatModalOpen(false)} title="Manage Blog Categories" size="md">
          <div className="space-y-5">
            <form onSubmit={handleCreateCategory} className="space-y-3 rounded-2xl border border-border-subtle bg-elevated/60 p-4">
              <div className="text-xs font-bold text-primary">Add New Category</div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                  placeholder="Category name"
                  className="rounded-xl border border-border-default bg-surface px-3 py-2 text-xs text-primary outline-none"
                />
                <select
                  value={catColor}
                  onChange={(e) => setCatColor(e.target.value as BlogCategoryColor)}
                  className="rounded-xl border border-border-default bg-surface px-3 py-2 text-xs text-primary outline-none"
                >
                  <option value="indigo">Indigo</option>
                  <option value="cyan">Cyan</option>
                  <option value="emerald">Emerald</option>
                  <option value="amber">Amber</option>
                  <option value="violet">Violet</option>
                  <option value="rose">Rose</option>
                </select>
              </div>
              <input
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short SEO category description (optional)"
                className="w-full rounded-xl border border-border-default bg-surface px-3 py-2 text-xs text-primary outline-none"
              />
              <button
                type="submit"
                disabled={savingCat}
                className="rounded-xl bg-accent-primary px-4 py-2 text-xs font-bold text-white"
              >
                {savingCat ? "Creating..." : "Create Category"}
              </button>
            </form>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {(data?.categories ?? []).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-primary">{c.name}</div>
                    <div className="text-3xs text-text-muted font-mono">
                      /{c.slug} · {c.posts_count ?? 0} posts
                    </div>
                  </div>
                  {(c.posts_count ?? 0) === 0 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c.slug, c.name)}
                      className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {/* Review Feedback Modal */}
      {rejectTarget !== null && (
        <Modal
          onClose={() => setRejectTarget(null)}
          title="Return Post with Review Notes"
          size="sm"
        >
          <div className="space-y-3">
            <p className="text-xs text-text-secondary">
              Returning <strong>{rejectTarget.title}</strong> back to Draft so the author can revise:
            </p>
            <textarea
              rows={4}
              value={rejectNotes}
              onChange={(e) => setRejectNotes(e.target.value)}
              placeholder="Explain what should be updated before publishing..."
              className="w-full rounded-xl border border-border-default bg-elevated p-3 text-xs text-primary outline-none focus:border-accent-primary"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-border-subtle px-3.5 py-2 text-xs font-semibold text-text-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rejectNotes.trim().length < 3}
                onClick={handleReject}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
              >
                <Clock3 className="h-3.5 w-3.5" />
                Return to Draft
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
