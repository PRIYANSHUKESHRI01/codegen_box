"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  ListTree,
  Share2,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { Container } from "@/components/layout/Container";
import { MarkdownRenderer } from "@/components/dashboard/articles/MarkdownRenderer";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  BLOG_CATEGORY_TONES,
  BLOG_CTA_CONFIG,
  type PublicBlogShowResponse,
} from "@/types/blog";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function extractHeadings(markdown: string): { level: number; text: string }[] {
  const lines = markdown.split(/\r?\n/);
  const result: { level: number; text: string }[] = [];
  let inCode = false;
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const match = /^(#{2,3})\s+(.+)$/.exec(line.trim());
    if (match) {
      result.push({ level: match[1].length, text: match[2].replace(/[*_`#]/g, "").trim() });
    }
  }
  return result.slice(0, 12);
}

export default function PublicBlogPostPage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <PublicBlogPostContent />
    </Suspense>
  );
}

function PublicBlogPostContent() {
  const searchParams = useSearchParams();
  const slug = searchParams?.get("slug") ?? "";

  const [data, setData] = useState<PublicBlogShowResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [copied, setCopied] = useState(false);

  const trackedViewForRef = useRef<string | null>(null);

  const loadPost = useCallback(async () => {
    if (!slug) {
      setError("No blog post specified.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<PublicBlogShowResponse>(`/public/blog/${encodeURIComponent(slug)}`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load this blog post.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  useEffect(() => {
    const post = data?.post;
    if (!post) return;

    const seoTitle = post.seo_title || `${post.title} | AptRun Blog`;
    const seoDesc = post.seo_description || post.excerpt;
    document.title = seoTitle;

    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement("meta");
      metaDesc.setAttribute("name", "description");
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute("content", seoDesc);

    if (trackedViewForRef.current !== post.slug) {
      trackedViewForRef.current = post.slug;
      api.post(`/public/blog/${encodeURIComponent(post.slug)}/engagement`, { action: "view" }).catch(() => {});
    }
  }, [data]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      if (total <= 0) {
        setScrollPct(0);
        return;
      }
      setScrollPct(Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100))));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const headings = useMemo(() => (data?.post ? extractHeadings(data.post.content) : []), [data?.post]);

  const handleCopyShare = async () => {
    if (!data?.post) return;
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      api.post(`/public/blog/${encodeURIComponent(data.post.slug)}/engagement`, { action: "share" }).catch(() => {});
    } catch {
      // Clipboard blocked in non-HTTPS contexts.
    }
  };

  const trackExternalShare = () => {
    if (!data?.post) return;
    api.post(`/public/blog/${encodeURIComponent(data.post.slug)}/engagement`, { action: "share" }).catch(() => {});
  };

  const post = data?.post;
  const cta = BLOG_CTA_CONFIG[post?.cta_type ?? "practice"] ?? BLOG_CTA_CONFIG.practice;
  const tone = BLOG_CATEGORY_TONES[post?.category?.color ?? "indigo"] ?? BLOG_CATEGORY_TONES.indigo;

  const jsonLd = post
    ? {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: post.seo_title || post.title,
        description: post.seo_description || post.excerpt,
        datePublished: post.published_at || post.created_at,
        dateModified: post.updated_at,
        author: {
          "@type": "Person",
          name: post.author?.name || "AptRun Editorial",
        },
        publisher: {
          "@type": "Organization",
          name: "AptRun",
        },
      }
    : null;

  return (
    <MarketingShell scrollMotion={false}>
      {/* Sticky top reading progress */}
      <div className="fixed left-0 top-16 z-30 h-0.5 w-full bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-[width] duration-150"
          style={{ width: `${scrollPct}%` }}
        />
      </div>

      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}

      <Container size="xl" className="py-10 sm:py-14">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-text-muted">
          <Link href="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href="/blog" className="hover:text-primary">Blog</Link>
          {post?.category && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-semibold text-primary">{post.category.name}</span>
            </>
          )}
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-10 w-3/4 animate-pulse rounded-xl bg-surface" />
            <div className="h-64 animate-pulse rounded-2xl bg-surface" />
          </div>
        ) : error || !post ? (
          <div className="rounded-3xl border border-border-default bg-surface p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-text-muted/40" />
            <h1 className="mt-3 text-xl font-black text-primary">Post not found</h1>
            <p className="mt-1 text-xs text-text-muted">{error || "This blog post may have been moved or unpublished."}</p>
            <Link
              href="/blog"
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-accent-primary px-4 py-2.5 text-xs font-bold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Blog
            </Link>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-12">
            <article className="lg:col-span-8 space-y-8">
              <header className="space-y-4 border-b border-border-subtle pb-7">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  {post.category && (
                    <span className={cn("rounded-full border px-3 py-1 text-3xs font-bold uppercase tracking-wider", tone.pill)}>
                      {post.category.name}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-text-muted">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDate(post.published_at)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-text-muted">
                    <Clock3 className="h-3.5 w-3.5" />
                    {post.reading_time_minutes} min read
                  </span>
                </div>

                <h1 className="text-3xl font-black leading-tight tracking-tight text-primary sm:text-4xl">
                  {post.title}
                </h1>
                <p className="text-base leading-relaxed text-text-secondary">
                  {post.excerpt}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500/15 text-xs font-black text-indigo-400 border border-indigo-500/30">
                      {(post.author?.name ?? "A").slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-primary">{post.author?.name ?? "AptRun Editorial"}</div>
                      <div className="text-3xs text-text-muted">AptRun Placement Research</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyShare}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-2xs font-bold text-text-secondary hover:border-border-default hover:text-primary"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? "Copied link" : "Copy link"}
                    </button>
                    <a
                      href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={trackExternalShare}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-2xs font-bold text-text-secondary hover:border-[#0A66C2]/50 hover:text-[#0A66C2]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      LinkedIn
                    </a>
                  </div>
                </div>
              </header>

              {post.cover_image_url && (
                <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-subtle">
                  <img
                    src={post.cover_image_url}
                    alt={post.cover_alt || post.title}
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              )}

              <div className="rounded-3xl border border-border-subtle bg-surface p-6 sm:p-9 shadow-subtle">
                <MarkdownRenderer content={post.content} />
              </div>

              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {post.tags.map((t) => (
                    <Link
                      key={t}
                      href="/blog"
                      className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-2xs font-semibold text-text-secondary hover:text-primary"
                    >
                      #{t}
                    </Link>
                  ))}
                </div>
              )}

              {/* Contextual Growth CTA */}
              <div className="rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 via-surface to-surface p-7 sm:p-8">
                <span className="text-3xs font-bold uppercase tracking-wider text-indigo-400">{cta.eyebrow}</span>
                <h2 className="mt-2 text-xl font-black text-primary">{cta.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">{cta.description}</p>
                <Link
                  href={cta.href}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent-primary px-5 py-2.5 text-xs font-bold text-white shadow-glow transition hover:bg-accent-primary-hover"
                >
                  {cta.buttonLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {/* Prev / Next Navigation */}
              {(data?.previous || data?.next) && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {data.previous ? (
                    <Link
                      href={`/blog/post?slug=${encodeURIComponent(data.previous.slug)}`}
                      className="rounded-2xl border border-border-subtle bg-surface p-4 hover:border-accent-primary/40"
                    >
                      <span className="text-3xs font-bold uppercase text-text-muted">← Previous Post</span>
                      <p className="mt-1 text-sm font-bold text-primary line-clamp-2">{data.previous.title}</p>
                    </Link>
                  ) : (
                    <div />
                  )}
                  {data.next && (
                    <Link
                      href={`/blog/post?slug=${encodeURIComponent(data.next.slug)}`}
                      className="rounded-2xl border border-border-subtle bg-surface p-4 text-right hover:border-accent-primary/40"
                    >
                      <span className="text-3xs font-bold uppercase text-text-muted">Next Post →</span>
                      <p className="mt-1 text-sm font-bold text-primary line-clamp-2">{data.next.title}</p>
                    </Link>
                  )}
                </div>
              )}
            </article>

            {/* Right Sticky Sidebar: Outline + Related */}
            <aside className="lg:col-span-4 space-y-6">
              {headings.length > 0 && (
                <div className="sticky top-24 space-y-6">
                  <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
                      <ListTree className="h-4 w-4 text-accent-primary" />
                      In This Guide
                    </div>
                    <ul className="mt-3 space-y-2 border-l border-border-subtle pl-3">
                      {headings.map((h, idx) => (
                        <li
                          key={`${h.text}-${idx}`}
                          className={cn(
                            "text-xs text-text-secondary",
                            h.level === 3 && "pl-3 text-2xs text-text-muted"
                          )}
                        >
                          {h.text}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {data?.related && data.related.length > 0 && (
                    <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-primary">
                        Related Reading
                      </h3>
                      <div className="space-y-3">
                        {data.related.map((rel) => (
                          <Link
                            key={rel.id}
                            href={`/blog/post?slug=${encodeURIComponent(rel.slug)}`}
                            className="block rounded-xl border border-border-subtle bg-elevated/50 p-3 hover:border-accent-primary/40"
                          >
                            <p className="text-xs font-bold text-primary line-clamp-2">{rel.title}</p>
                            <p className="mt-1 text-3xs text-text-muted">{rel.reading_time_minutes} min read</p>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>
        )}
      </Container>
    </MarketingShell>
  );
}
