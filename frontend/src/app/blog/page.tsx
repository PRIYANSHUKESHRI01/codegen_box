"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Mail,
  Search,
  Sparkles,
  Tag,
  TrendingUp,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { Container } from "@/components/layout/Container";
import { FestivalHeroAurora } from "@/components/festivals/FestivalHeroAurora";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  BLOG_CATEGORY_TONES,
  type BlogPostSummary,
  type PublicBlogIndexResponse,
} from "@/types/blog";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function postHref(slug: string): string {
  return `/blog/post?slug=${encodeURIComponent(slug)}`;
}

function BlogCard({ post }: { post: BlogPostSummary }) {
  const tone = BLOG_CATEGORY_TONES[post.category?.color ?? "indigo"] ?? BLOG_CATEGORY_TONES.indigo;

  return (
    <Link
      href={postHref(post.slug)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-primary/40 hover:shadow-elevated"
    >
      <div className={cn("relative aspect-[16/9] w-full overflow-hidden border-b border-border-subtle bg-gradient-to-br", tone.gradient)}>
        {post.cover_image_url ? (
          <img
            src={post.cover_image_url}
            alt={post.cover_alt || post.title}
            className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full flex-col justify-between p-5">
            <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wider", tone.pill)}>
              {post.category?.name ?? "Guide"}
            </span>
            <BookOpen className="h-8 w-8 text-primary/20" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-2xs text-text-muted">
          {post.category && (
            <span className={cn("rounded-full border px-2 py-0.5 font-semibold", tone.pill)}>
              {post.category.name}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3 w-3" />
            {post.reading_time_minutes} min read
          </span>
        </div>

        <h2 className="mt-3 text-base font-extrabold leading-snug text-primary transition-colors group-hover:text-accent-primary line-clamp-2">
          {post.title}
        </h2>
        <p className="mt-2 flex-1 text-xs leading-relaxed text-text-secondary line-clamp-3">
          {post.excerpt}
        </p>

        <div className="mt-5 flex items-center justify-between border-t border-border-subtle pt-3.5 text-2xs text-text-muted">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-primary">{post.author?.name ?? "AptRun Editorial"}</span>
            {post.published_at && (
              <>
                <span>·</span>
                <span>{formatDate(post.published_at)}</span>
              </>
            )}
          </div>
          <span className="inline-flex items-center gap-1 font-bold text-accent-primary">
            Read
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function PublicBlogPage() {
  const [data, setData] = useState<PublicBlogIndexResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterMsg, setNewsletterMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "9" });
      if (category) qs.set("category", category);
      if (tag) qs.set("tag", tag);
      if (searchQuery) qs.set("search", searchQuery);

      const res = await api.get<PublicBlogIndexResponse>(`/public/blog?${qs.toString()}`);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [category, tag, searchQuery, page]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterBusy(true);
    setNewsletterMsg(null);
    try {
      const res = await api.post<{ message: string }>("/newsletter/subscribe", {
        email: newsletterEmail.trim(),
      });
      setNewsletterMsg({ ok: true, text: res.message || "Subscribed to AptRun Placement Insights." });
      setNewsletterEmail("");
    } catch (err) {
      setNewsletterMsg({
        ok: false,
        text: err instanceof ApiError ? err.message : "Could not subscribe right now.",
      });
    } finally {
      setNewsletterBusy(false);
    }
  };

  const featured = data?.featured;
  const posts = (data?.posts.data ?? []).filter((p) => !featured || category || tag || searchQuery || page > 1 || p.id !== featured.id);

  return (
    <MarketingShell scrollMotion={false}>
      <section className="relative overflow-hidden border-b border-border-subtle bg-gradient-to-b from-indigo-500/[0.06] via-background to-background py-14 sm:py-20">
        <FestivalHeroAurora />
        <Container size="xl">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-3xs font-bold uppercase tracking-wider text-indigo-400">
              <Sparkles className="h-3 w-3" />
              AptRun Editorial &amp; Placement Research
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-primary sm:text-5xl">
              Playbooks for Campus Placements, Coding &amp; Hiring Readiness
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-text-secondary sm:text-base">
              Practical preparation roadmaps for engineers, core branch prep strategies, and TPO operational guides from the AptRun &amp; Mellow Vault team.
            </p>

            <div className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-border-default bg-surface p-1.5 shadow-subtle focus-within:border-accent-primary/60">
              <Search className="ml-3 h-4 w-4 shrink-0 text-text-muted" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search placement guides, DSA patterns, TPO playbooks..."
                className="w-full bg-transparent px-2 py-2 text-sm text-primary outline-none placeholder:text-text-muted"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="rounded-xl px-2.5 py-1.5 text-2xs font-semibold text-text-muted hover:bg-elevated hover:text-primary"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Category filter pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCategory("");
                setTag("");
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all",
                category === "" && tag === ""
                  ? "border-accent-primary bg-accent-primary text-white shadow-glow"
                  : "border-border-subtle bg-surface text-text-secondary hover:border-border-default hover:text-primary"
              )}
            >
              All Stories
            </button>
            {(data?.categories ?? []).map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => {
                  setCategory(cat.slug);
                  setTag("");
                  setPage(1);
                }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all",
                  category === cat.slug
                    ? "border-accent-primary bg-accent-primary text-white shadow-glow"
                    : "border-border-subtle bg-surface text-text-secondary hover:border-border-default hover:text-primary"
                )}
              >
                {cat.name}
                {typeof cat.published_count === "number" && (
                  <span className="ml-1.5 opacity-70 font-mono text-3xs">{cat.published_count}</span>
                )}
              </button>
            ))}
          </div>
        </Container>
      </section>

      <Container size="xl" className="py-12 space-y-12">
        {/* Featured Spotlight */}
        {featured && !category && !tag && !searchQuery && page === 1 && (
          <Link
            href={postHref(featured.slug)}
            className="group grid overflow-hidden rounded-3xl border border-border-default bg-surface shadow-elevated transition-all hover:border-accent-primary/40 lg:grid-cols-12"
          >
            <div
              className={cn(
                "relative flex aspect-[16/9] lg:aspect-auto lg:min-h-[280px] flex-col justify-between overflow-hidden bg-gradient-to-br p-7 lg:col-span-6",
                (BLOG_CATEGORY_TONES[featured.category?.color ?? "indigo"] ?? BLOG_CATEGORY_TONES.indigo).gradient
              )}
            >
              {featured.cover_image_url ? (
                <img
                  src={featured.cover_image_url}
                  alt={featured.cover_alt || featured.title}
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <>
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-indigo-400/30 bg-background/80 px-3 py-1 text-3xs font-bold uppercase tracking-wider text-indigo-400 backdrop-blur-sm">
                    <TrendingUp className="h-3 w-3" />
                    Featured Guide
                  </span>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-primary/70">{featured.category?.name ?? "Editorial"}</p>
                    <p className="text-2xs text-text-muted">{featured.reading_time_minutes} min read</p>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-text-muted">
                  <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-3xs font-bold uppercase text-indigo-400">
                    {featured.category?.name ?? "Featured"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDate(featured.published_at)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock3 className="h-3.5 w-3.5" />
                    {featured.reading_time_minutes} min read
                  </span>
                </div>

                <h2 className="mt-3 text-2xl font-black leading-tight text-primary transition-colors group-hover:text-accent-primary sm:text-3xl">
                  {featured.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-text-secondary">
                  {featured.excerpt}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-4">
                <span className="text-xs font-semibold text-primary">
                  By {featured.author?.name ?? "AptRun Editorial"}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-primary">
                  Read Full Guide
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          </Link>
        )}

        {/* Active Tag Notice */}
        {tag && (
          <div className="flex items-center justify-between rounded-xl border border-indigo-500/25 bg-indigo-500/5 px-4 py-2.5 text-xs">
            <span className="flex items-center gap-2 text-primary font-semibold">
              <Tag className="h-3.5 w-3.5 text-indigo-400" />
              Filtered by topic tag: <span className="font-mono text-indigo-400">#{tag}</span>
            </span>
            <button
              type="button"
              onClick={() => setTag("")}
              className="text-xs font-bold text-accent-primary hover:underline"
            >
              Reset filter
            </button>
          </div>
        )}

        {/* Posts Grid */}
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
            ))}
          </div>
        ) : posts.length === 0 && !featured ? (
          <div className="rounded-2xl border border-border-subtle bg-surface p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-text-muted/40" />
            <h3 className="mt-3 text-base font-bold text-primary">No matching posts yet</h3>
            <p className="mt-1 text-xs text-text-muted">Try clearing your search or switching category.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <BlogCard key={post.id} post={post} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {data && data.posts.last_page > 1 && (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-bold text-primary disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-3 text-xs font-mono text-text-muted">
              Page {data.posts.current_page} of {data.posts.last_page}
            </span>
            <button
              type="button"
              disabled={page >= data.posts.last_page}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-bold text-primary disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}

        {/* Popular Topics + Newsletter Capture */}
        <div className="grid gap-6 rounded-3xl border border-border-default bg-surface p-7 sm:p-9 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-3">
            <span className="text-3xs font-bold uppercase tracking-wider text-indigo-400">Explore Topics</span>
            <h3 className="text-xl font-black text-primary">Browse Popular Tags</h3>
            <div className="flex flex-wrap gap-2 pt-1">
              {(data?.popular_tags ?? []).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTag(t);
                    setCategory("");
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                    tag === t
                      ? "border-accent-primary bg-accent-primary/15 text-accent-primary"
                      : "border-border-subtle bg-elevated text-text-secondary hover:text-primary"
                  )}
                >
                  #{t}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center rounded-2xl border border-border-subtle bg-elevated/60 p-6">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <Mail className="h-4 w-4 text-accent-primary" />
              Get Weekly Placement &amp; Hiring Digest
            </div>
            <p className="mt-1 text-xs text-text-muted">
              New placement blueprints, coding sheets, and campus insights straight to your inbox. No spam.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@college.edu or email@domain.com"
                className="flex-1 rounded-xl border border-border-default bg-surface px-3.5 py-2.5 text-xs text-primary outline-none focus:border-accent-primary"
              />
              <button
                type="submit"
                disabled={newsletterBusy}
                className="rounded-xl bg-accent-primary px-5 py-2.5 text-xs font-bold text-white shadow-glow transition hover:bg-accent-primary-hover disabled:opacity-50"
              >
                {newsletterBusy ? "Subscribing..." : "Subscribe"}
              </button>
            </form>
            {newsletterMsg && (
              <p
                className={cn(
                  "mt-2.5 flex items-center gap-1.5 text-2xs font-semibold",
                  newsletterMsg.ok ? "text-emerald-500" : "text-rose-400"
                )}
              >
                {newsletterMsg.ok && <CheckCircle2 className="h-3.5 w-3.5" />}
                {newsletterMsg.text}
              </p>
            )}
          </div>
        </div>
      </Container>
    </MarketingShell>
  );
}
