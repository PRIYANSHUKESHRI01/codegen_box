"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock3,
  Code2,
  Copy,
  Eye,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Tag,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { MarkdownRenderer } from "@/components/dashboard/articles/MarkdownRenderer";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";
import type {
  BlogCategorySummary,
  BlogCtaType,
  BlogPostDetail,
  BlogPostStatus,
  BlogPostSummary,
} from "@/types/blog";

interface BlogEditorModalProps {
  open: boolean;
  onClose: () => void;
  editingSlug: string | null;
  categories: BlogCategorySummary[];
  canPublish: boolean;
  onSaved: (post: BlogPostSummary) => void;
}

function slugifyPreview(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "your-post-slug"
  );
}

export function BlogEditorModal({
  open,
  onClose,
  editingSlug,
  categories,
  canPublish,
  onSaved,
}: BlogEditorModalProps) {
  const [loadingPost, setLoadingPost] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<"cover" | "inline" | null>(null);
  const [editorMode, setEditorMode] = useState<"split" | "source" | "preview" | "media" | "seo">("split");
  const [promptCopied, setPromptCopied] = useState(false);
  const [uploadedMeta, setUploadedMeta] = useState<{
    width: number | null;
    height: number | null;
    aspectRatio: number | null;
    idealFit: boolean;
    sizeKb: number;
  } | null>(null);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const inlineInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [coverAlt, setCoverAlt] = useState("");
  const [ctaType, setCtaType] = useState<BlogCtaType>("practice");
  const [isFeatured, setIsFeatured] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [seoKeywords, setSeoKeywords] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [reviewNotes, setReviewNotes] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (!editingSlug) {
      setTitle("");
      setSlug("");
      setCategoryId(categories[0] ? String(categories[0].id) : "");
      setExcerpt("");
      setContent("## Introduction\n\nWrite an engaging, practical opening here...\n\n## Key Takeaways\n\n- Actionable point 1\n- Actionable point 2\n");
      setCoverImageUrl("");
      setCoverAlt("");
      setCtaType("practice");
      setIsFeatured(false);
      setTags([]);
      setTagDraft("");
      setSeoTitle("");
      setSeoDescription("");
      setSeoKeywords("");
      setCanonicalUrl("");
      setReviewNotes(null);
      return;
    }

    setLoadingPost(true);
    api
      .get<{ post: BlogPostDetail }>(`/editorial/blog/${encodeURIComponent(editingSlug)}`)
      .then(({ post }) => {
        setTitle(post.title);
        setSlug(post.slug);
        setCategoryId(String(post.category_id));
        setExcerpt(post.excerpt);
        setContent(post.content);
        setCoverImageUrl(post.cover_image_url ?? "");
        setCoverAlt(post.cover_alt ?? "");
        setCtaType(post.cta_type ?? "practice");
        setIsFeatured(Boolean(post.is_featured));
        setTags(Array.isArray(post.tags) ? post.tags : []);
        setSeoTitle(post.seo_title ?? "");
        setSeoDescription(post.seo_description ?? "");
        setSeoKeywords(post.seo_keywords ?? "");
        setCanonicalUrl(post.canonical_url ?? "");
        setReviewNotes(post.review_notes ?? null);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Failed to load post.");
      })
      .finally(() => setLoadingPost(false));
  }, [open, editingSlug, categories]);

  const wordCount = useMemo(() => content.trim().split(/\s+/).filter(Boolean).length, [content]);
  const readMins = useMemo(() => Math.max(1, Math.ceil(wordCount / 200)), [wordCount]);
  const effectiveSlug = useMemo(() => (slug.trim() ? slugifyPreview(slug) : slugifyPreview(title)), [slug, title]);
  const serpTitle = (seoTitle.trim() || title.trim() || "Your SEO Headline Appears Here").slice(0, 70);
  const serpDesc = (seoDescription.trim() || excerpt.trim() || "Meta description preview for Google search results...").slice(0, 165);

  const selectedCategoryName = useMemo(
    () => categories.find((c) => String(c.id) === categoryId)?.name ?? "Campus Placements & Coding",
    [categories, categoryId]
  );

  const aiImagePrompt = useMemo(() => {
    const topic = title.trim() || selectedCategoryName;
    return `Create a modern, crisp editorial blog cover poster for an engineering & campus placement platform on the topic: "${topic}". Exact dimensions: 1600x900 px (16:9 widescreen aspect ratio). Deep indigo-slate tech gradient backdrop with clean geometric UI elements, high contrast, zero tiny illegible text, and keep all focal elements inside the center 80% safe zone (at least 120px margin from edges).`;
  }, [title, selectedCategoryName]);

  const handleUploadImage = async (file: File | undefined, kind: "cover" | "inline") => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Image must be 4 MB or smaller.");
      return;
    }

    setUploadingKind(kind);
    const formData = new FormData();
    formData.append("image", file);
    formData.append("kind", kind);

    try {
      const res = await api.postFormData<{
        url: string;
        width: number | null;
        height: number | null;
        aspect_ratio: number | null;
        size_kb: number;
        ideal_cover_fit: boolean;
      }>("/editorial/blog/media", formData);

      if (kind === "cover") {
        setCoverImageUrl(res.url);
        if (!coverAlt.trim() && title.trim()) {
          setCoverAlt(`${title.trim()} cover poster`);
        }
        setUploadedMeta({
          width: res.width,
          height: res.height,
          aspectRatio: res.aspect_ratio,
          idealFit: res.ideal_cover_fit,
          sizeKb: res.size_kb,
        });
        toast.success(
          res.width && res.height
            ? `Cover uploaded (${res.width}×${res.height} px)`
            : "Cover poster uploaded!"
        );
      } else {
        const snippet = `\n\n![${title.trim() ? `${title.trim()} diagram` : "Blog visual diagram"}](${res.url})\n`;
        setContent((prev) => `${prev.trimEnd()}${snippet}`);
        toast.success("Image uploaded and inserted into Markdown body.");
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to upload image.");
    } finally {
      setUploadingKind(null);
      if (coverInputRef.current) coverInputRef.current.value = "";
      if (inlineInputRef.current) inlineInputRef.current.value = "";
    }
  };

  const handleCopyAiPrompt = async () => {
    try {
      await navigator.clipboard.writeText(aiImagePrompt);
      setPromptCopied(true);
      toast.success("AI poster prompt copied! Paste into ChatGPT / Gemini / Midjourney.");
      setTimeout(() => setPromptCopied(false), 1800);
    } catch {
      toast.error("Clipboard unavailable.");
    }
  };

  const addTag = () => {
    const clean = tagDraft.trim().replace(/^#/, "");
    if (!clean) return;
    if (!tags.includes(clean) && tags.length < 10) {
      setTags([...tags, clean]);
    }
    setTagDraft("");
  };

  const canSubmitForm =
    title.trim().length >= 5 &&
    categoryId !== "" &&
    excerpt.trim().length >= 20 &&
    content.trim().length >= 80;

  const savePost = async (targetStatus: BlogPostStatus) => {
    if (!canSubmitForm) {
      setError("Please fill Title (5+ chars), Category, Excerpt (20+ chars), and Markdown content (80+ chars).");
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      category_id: Number(categoryId),
      title: title.trim(),
      slug: slug.trim() || undefined,
      excerpt: excerpt.trim(),
      content,
      cover_image_url: coverImageUrl.trim() || null,
      cover_alt: coverAlt.trim() || null,
      status: targetStatus,
      is_featured: canPublish ? isFeatured : false,
      tags,
      seo_title: seoTitle.trim() || null,
      seo_description: seoDescription.trim() || null,
      seo_keywords: seoKeywords.trim() || null,
      canonical_url: canonicalUrl.trim() || null,
      cta_type: ctaType,
    };

    try {
      const res = editingSlug
        ? await api.put<{ post: BlogPostSummary }>(`/editorial/blog/${encodeURIComponent(editingSlug)}`, payload)
        : await api.post<{ post: BlogPostSummary }>("/editorial/blog", payload);

      toast.success(
        targetStatus === "published"
          ? "Blog post published live!"
          : targetStatus === "pending_review"
            ? "Submitted to editorial review queue."
            : "Blog draft saved."
      );
      onSaved(res.post);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save blog post.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <Modal
      onClose={onClose}
      title={editingSlug ? "Edit Public Blog Post" : "Create New SEO Blog Post"}
      size="5xl"
    >
      {loadingPost ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-accent-primary" />
        </div>
      ) : (
        <div className="space-y-4">
          {reviewNotes && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <strong className="font-bold text-amber-400">Editorial Feedback: </strong>
              {reviewNotes}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-400">
              {error}
            </div>
          )}

          {/* Meta Bar */}
          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-6">
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Post Headline *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 12-Week Campus Placement Roadmap for Final-Year Engineers"
                className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-sm font-bold text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Category *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-border-default bg-elevated px-3 py-2 text-xs font-semibold text-primary outline-none focus:border-accent-primary"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Post CTA Banner</label>
              <select
                value={ctaType}
                onChange={(e) => setCtaType(e.target.value as BlogCtaType)}
                className="w-full rounded-xl border border-border-default bg-elevated px-3 py-2 text-xs font-semibold text-primary outline-none focus:border-accent-primary"
              >
                <option value="practice">Practice Arena CTA (/signup)</option>
                <option value="colleges">For Colleges / TPO CTA (/colleges)</option>
                <option value="vault">Mellow Vault CTA (/vault)</option>
                <option value="pricing">Plans &amp; Pricing CTA (/pricing)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-6">
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">
                Summary / Excerpt * <span className="font-mono text-text-muted">({excerpt.length}/500)</span>
              </label>
              <input
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                maxLength={500}
                placeholder="Concise 1-2 sentence hook displayed on blog cards and feeds..."
                className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div className="md:col-span-4">
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">URL Slug (optional)</label>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={slugifyPreview(title)}
                className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 font-mono text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div className="md:col-span-2 flex items-end pb-1">
              {canPublish ? (
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border-subtle bg-elevated px-3 py-2 text-xs font-semibold text-primary w-full">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="rounded accent-indigo-500"
                  />
                  Featured Hero
                </label>
              ) : (
                <div className="rounded-xl border border-border-subtle bg-elevated/50 px-3 py-2 text-3xs text-text-muted w-full text-center">
                  Review workflow enabled
                </div>
              )}
            </div>
          </div>

          {/* Tags & Mode Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border-subtle py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 text-text-muted mr-1" />
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-3xs font-semibold text-indigo-400"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter((x) => x !== t))}
                    className="hover:text-rose-400"
                    aria-label={`Remove ${t}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <div className="inline-flex items-center gap-1">
                <input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="Add tag + Enter"
                  className="w-32 rounded-lg border border-border-subtle bg-elevated px-2 py-1 text-3xs text-primary outline-none"
                />
                <button
                  type="button"
                  onClick={addTag}
                  className="rounded-lg border border-border-subtle bg-elevated p-1 text-text-muted hover:text-primary"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border-subtle bg-elevated p-1">
              {(
                [
                  { id: "split", label: "Split", icon: Sparkles },
                  { id: "source", label: "Markdown", icon: Code2 },
                  { id: "preview", label: "Preview", icon: Eye },
                  { id: "media", label: coverImageUrl ? "Poster ✓" : "Poster & Size", icon: ImagePlus },
                  { id: "seo", label: "SEO", icon: Globe },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEditorMode(id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-2xs font-bold transition",
                    editorMode === id
                      ? "bg-accent-primary text-white"
                      : "text-text-secondary hover:text-primary"
                  )}
                >
                  <Icon className="h-3 w-3" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Poster & Inline Media Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border-subtle bg-elevated/60 px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2.5 text-2xs">
              <ImagePlus className="h-4 w-4 text-indigo-400 shrink-0" />
              <span className="font-bold text-primary">Poster Size:</span>
              <span className="rounded-md bg-indigo-500/10 border border-indigo-500/25 px-2 py-0.5 font-mono text-3xs font-bold text-indigo-400">
                1600 × 900 px (16:9)
              </span>
              <span className="hidden sm:inline text-text-muted">or 1200 × 630 px · JPG/PNG/WebP ≤ 4 MB</span>
              {uploadedMeta?.width && uploadedMeta?.height && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-3xs font-bold",
                    uploadedMeta.idealFit
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-400"
                  )}
                >
                  {uploadedMeta.idealFit ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                  {uploadedMeta.width}×{uploadedMeta.height}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={coverInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleUploadImage(e.target.files?.[0], "cover")}
              />
              <input
                ref={inlineInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleUploadImage(e.target.files?.[0], "inline")}
              />
              <button
                type="button"
                disabled={uploadingKind !== null}
                onClick={() => coverInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-2.5 py-1 text-3xs font-bold text-white hover:bg-accent-primary-hover disabled:opacity-50"
              >
                {uploadingKind === "cover" ? <Loader2 className="h-3 w-3 animate-spin" /> : <UploadCloud className="h-3 w-3" />}
                {coverImageUrl ? "Replace Cover Poster" : "Upload Cover Poster"}
              </button>
              <button
                type="button"
                disabled={uploadingKind !== null}
                onClick={() => inlineInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2.5 py-1 text-3xs font-bold text-primary hover:bg-elevated disabled:opacity-50"
              >
                {uploadingKind === "inline" ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImagePlus className="h-3 w-3" />}
                Insert Body Image
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("media")}
                className="rounded-lg border border-border-subtle px-2.5 py-1 text-3xs font-semibold text-indigo-400 hover:bg-indigo-500/10"
              >
                AI Prompt &amp; Fit Check
              </button>
            </div>
          </div>

          {/* Workspace */}
          {editorMode === "media" ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/[0.06] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-primary">AI Poster Generation Guide &amp; Exact Sizes</div>
                    <button
                      type="button"
                      onClick={handleCopyAiPrompt}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-3xs font-bold text-indigo-400 hover:bg-indigo-500/25"
                    >
                      {promptCopied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      {promptCopied ? "Prompt Copied" : "Copy AI Image Prompt"}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-3xs">
                    <div className="rounded-xl border border-border-subtle bg-surface p-2.5">
                      <div className="font-bold text-primary">Blog Cover / Hero (Best)</div>
                      <div className="mt-0.5 font-mono text-indigo-400 font-bold">1600 × 900 px (16:9)</div>
                      <div className="text-text-muted">Fits cards, hero banner &amp; mobile</div>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-surface p-2.5">
                      <div className="font-bold text-primary">OG / Canva / In-Post</div>
                      <div className="mt-0.5 font-mono text-cyan-400 font-bold">1200 × 630 px / 1200 × 675</div>
                      <div className="text-text-muted">Keep text in center 80% safe zone</div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface/80 p-2.5 text-3xs text-text-secondary leading-relaxed">
                    {aiImagePrompt}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-border-default bg-elevated/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-primary">Upload Cover Poster from Computer</span>
                    {coverImageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setCoverImageUrl("");
                          setUploadedMeta(null);
                        }}
                        className="inline-flex items-center gap-1 text-3xs font-semibold text-rose-400 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove Poster
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={uploadingKind !== null}
                    onClick={() => coverInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-indigo-500/40 bg-surface px-4 py-5 text-center hover:border-indigo-400 hover:bg-indigo-500/[0.04] transition"
                  >
                    <UploadCloud className="h-6 w-6 text-indigo-400" />
                    <span className="mt-1.5 text-xs font-bold text-primary">
                      {uploadingKind === "cover" ? "Uploading poster..." : "Click to upload JPG, PNG or WebP (max 4 MB)"}
                    </span>
                    <span className="mt-0.5 text-3xs text-text-muted">Recommended 1600×900 px (16:9) · auto-served via AptRun CDN API</span>
                  </button>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-3xs font-bold uppercase text-text-muted">Or Paste Image URL</label>
                      <input
                        value={coverImageUrl}
                        onChange={(e) => {
                          setCoverImageUrl(e.target.value);
                          setUploadedMeta(null);
                        }}
                        placeholder="https://.../cover.webp"
                        className="w-full rounded-xl border border-border-default bg-surface px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-3xs font-bold uppercase text-text-muted">Alt Text (Accessibility + SEO)</label>
                      <input
                        value={coverAlt}
                        onChange={(e) => setCoverAlt(e.target.value)}
                        placeholder="Describe the cover poster for screen readers"
                        className="w-full rounded-xl border border-border-default bg-surface px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-2xl border border-border-default bg-elevated/60 p-4 space-y-4">
                  <div className="text-xs font-extrabold text-primary">Live Exact-Fit Preview (16:9 Container)</div>
                  <div className="space-y-2">
                    <div className="text-3xs font-bold uppercase text-text-muted">1. Blog Grid Card Preview</div>
                    <div className="max-w-sm overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-subtle">
                      <div className="aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-indigo-500/20 via-indigo-500/5 to-transparent">
                        {coverImageUrl ? (
                          <img src={coverImageUrl} alt={coverAlt || title} className="h-full w-full object-cover object-center" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-2xs text-text-muted">Upload a 1600×900 poster to preview</div>
                        )}
                      </div>
                      <div className="p-3.5">
                        <div className="text-xs font-extrabold text-primary line-clamp-1">{title || "Your Blog Post Title"}</div>
                        <div className="mt-1 text-3xs text-text-muted line-clamp-1">{excerpt || "Your summary hook appears neatly underneath..."}</div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-3xs font-bold uppercase text-text-muted">2. Article Hero Banner Preview</div>
                    <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border-subtle bg-surface">
                      {coverImageUrl ? (
                        <img src={coverImageUrl} alt={coverAlt || title} className="h-full w-full object-cover object-center" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-2xs text-text-muted">Full-width 16:9 article hero frame</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : editorMode === "seo" ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-6">
                <div>
                  <label className="mb-1 block text-3xs font-bold uppercase text-text-muted">
                    SEO Title Tag <span className="font-mono">({seoTitle.length}/60 recommended)</span>
                  </label>
                  <input
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder={title || "Custom <title> for search engines"}
                    className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-3xs font-bold uppercase text-text-muted">
                    SEO Meta Description <span className="font-mono">({seoDescription.length}/160 recommended)</span>
                  </label>
                  <textarea
                    rows={3}
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder={excerpt || "Compelling Google SERP snippet..."}
                    className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-3xs font-bold uppercase text-text-muted">Focus Keywords (comma-separated)</label>
                  <input
                    value={seoKeywords}
                    onChange={(e) => setSeoKeywords(e.target.value)}
                    placeholder="campus placement roadmap, dsa interview prep, aptrun"
                    className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-3xs font-bold uppercase text-text-muted">Cover Image URL</label>
                    <input
                      value={coverImageUrl}
                      onChange={(e) => setCoverImageUrl(e.target.value)}
                      placeholder="https://.../cover.jpg"
                      className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-3xs font-bold uppercase text-text-muted">Cover Image Alt Text</label>
                    <input
                      value={coverAlt}
                      onChange={(e) => setCoverAlt(e.target.value)}
                      placeholder="Descriptive alt text for accessibility"
                      className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-3xs font-bold uppercase text-text-muted">Canonical URL (optional)</label>
                  <input
                    value={canonicalUrl}
                    onChange={(e) => setCanonicalUrl(e.target.value)}
                    placeholder={`https://aptrun.com/blog/post?slug=${effectiveSlug}`}
                    className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 font-mono text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-2xl border border-border-default bg-elevated p-5">
                  <div className="text-3xs font-bold uppercase tracking-wider text-emerald-400">
                    Live Google Search Snippet Preview
                  </div>
                  <div className="mt-3 rounded-xl border border-border-subtle bg-surface p-4 space-y-1">
                    <div className="truncate text-2xs text-emerald-500 font-mono">
                      https://aptrun.com/blog/post?slug={effectiveSlug}
                    </div>
                    <div className="text-base font-bold text-[#4f86f7] leading-snug line-clamp-2">
                      {serpTitle}
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed line-clamp-2">
                      {serpDesc}
                    </p>
                  </div>
                </div>

                {coverImageUrl && (
                  <div className="overflow-hidden rounded-2xl border border-border-subtle bg-elevated">
                    <img src={coverImageUrl} alt={coverAlt || title} className="max-h-48 w-full object-cover" />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className={cn("grid gap-4", editorMode === "split" ? "lg:grid-cols-2" : "grid-cols-1")}>
              {(editorMode === "split" || editorMode === "source") && (
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={16}
                  placeholder="Write rich Markdown content (# headings, code blocks, tables, bullet lists)..."
                  className="h-[380px] w-full resize-none rounded-2xl border border-border-default bg-elevated p-4 font-mono text-xs leading-relaxed text-primary outline-none focus:border-accent-primary"
                />
              )}
              {(editorMode === "split" || editorMode === "preview") && (
                <div className="h-[380px] overflow-y-auto rounded-2xl border border-border-subtle bg-background p-5">
                  <MarkdownRenderer content={content || "*Start writing to see live preview...*"} />
                </div>
              )}
            </div>
          )}

          {/* Footer Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-3">
            <div className="flex items-center gap-3 text-2xs text-text-muted">
              <span className="inline-flex items-center gap-1">
                <Clock3 className="h-3.5 w-3.5" />
                {readMins} min read
              </span>
              <span className="font-mono">{wordCount} words</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rounded-xl border border-border-subtle bg-elevated px-4 py-2 text-xs font-semibold text-text-secondary hover:text-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || !canSubmitForm}
                onClick={() => savePost("draft")}
                className="rounded-xl border border-border-default bg-surface px-4 py-2 text-xs font-bold text-primary hover:bg-elevated disabled:opacity-50"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving || !canSubmitForm}
                onClick={() => savePost("pending_review")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Submit for Review
              </button>
              {canPublish && (
                <button
                  type="button"
                  disabled={saving || !canSubmitForm}
                  onClick={() => savePost("published")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent-primary px-4 py-2 text-xs font-bold text-white shadow-glow hover:bg-accent-primary-hover disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  Publish Live
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
