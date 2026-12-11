"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  Code2,
  CreditCard,
  Loader2,
  Search,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { GlobalSearchResponse } from "@/types/certificates";

interface QuickPageItem {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  badge: string;
  iconStyle: string;
}

const QUICK_PAGES: QuickPageItem[] = [
  {
    label: "Colleges & Campus Placements",
    description: "Onboard batches, run drives, track readiness",
    href: "/colleges",
    icon: Building2,
    badge: "Institutions",
    iconStyle: "bg-indigo-500/12 text-indigo-600 border-indigo-500/20 dark:text-indigo-400",
  },
  {
    label: "Student Placement Arena",
    description: "Coding practice, Mock AI interviews & Core Prep",
    href: "/students",
    icon: Terminal,
    badge: "Practice",
    iconStyle: "bg-sky-500/12 text-sky-600 border-sky-500/20 dark:text-sky-400",
  },
  {
    label: "Mellow Vault",
    description: "Direct employer hiring talent pool",
    href: "/vault",
    icon: Briefcase,
    badge: "Hiring",
    iconStyle: "bg-violet-500/12 text-violet-600 border-violet-500/20 dark:text-violet-400",
  },
  {
    label: "Plans & Pricing",
    description: "Student & institution plans",
    href: "/pricing",
    icon: CreditCard,
    badge: "Plans",
    iconStyle: "bg-amber-500/12 text-amber-600 border-amber-500/20 dark:text-amber-400",
  },
  {
    label: "AptRun Blog",
    description: "Placement guides & engineering articles",
    href: "/blog",
    icon: BookOpen,
    badge: "Guides",
    iconStyle: "bg-rose-500/12 text-rose-600 border-rose-500/20 dark:text-rose-400",
  },
];

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<GlobalSearchResponse | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setData(null);
      setLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      setLoading(true);
      api
        .get<GlobalSearchResponse>(`/public/search?q=${encodeURIComponent(trimmed)}`)
        .then(setData)
        .catch(() => setData(null))
        .finally(() => setLoading(false));
    }, 220);

    return () => clearTimeout(timer);
  }, [query, open]);

  const normalized = query.trim().toUpperCase().replace(/[\s-]+/g, "");
  const looksLikeCredential = normalized.startsWith("APTCERT") || normalized.startsWith("APTUSR");

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_PAGES;
    return QUICK_PAGES.filter((p) => `${p.label} ${p.description} ${p.badge}`.toLowerCase().includes(q));
  }, [query]);

  if (!open) return null;

  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };

  const hasContentHits = (data?.articles?.length ?? 0) > 0 || (data?.problems?.length ?? 0) > 0;
  const showEmptyFallback = Boolean(query.trim()) && !loading && !looksLikeCredential && !hasContentHits && filteredPages.length === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-14 sm:pt-20">
      <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm transition-opacity" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global Search and Certificate Verification"
        className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-border-strong/90 bg-surface/98 shadow-2xl shadow-indigo-950/25 backdrop-blur-xl"
      >
        {/* Subtle top brand gradient bar */}
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-emerald-500 via-accent-primary to-sky-400"
        />

        {/* Frameless command search input header (no harsh boxy outline) */}
        <div className="flex items-center gap-3 border-b border-border-subtle bg-elevated/35 px-4 py-3.5 sm:px-5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-primary/10 text-accent-primary">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          </div>
          <input
            ref={inputRef}
            type="text"
            aria-label="Search AptRun or enter Certificate / User ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && looksLikeCredential && query.trim()) {
                navigate(`/verify?id=${encodeURIComponent(query.trim())}`);
              }
            }}
            placeholder="Search Certificate ID (APTCERT...), User ID (APTUSR...), topics, or pages…"
            className="w-full border-0 bg-transparent text-sm font-medium text-primary placeholder:text-text-muted focus:outline-none focus:ring-0 focus-visible:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="rounded-md px-2 py-1 text-3xs font-bold text-text-muted hover:bg-elevated hover:text-primary"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface text-text-muted transition-colors hover:bg-elevated hover:text-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[66vh] overflow-y-auto p-4 space-y-5 sm:p-5">
          {/* Spotlight Verification Card (default empty state or active credential lookup) */}
          {looksLikeCredential && query.trim() ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigate(`/verify?id=${encodeURIComponent(query.trim())}`)}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-emerald-500/12 via-emerald-500/[0.06] to-teal-500/10 p-4 text-left shadow-sm transition-all hover:border-emerald-500/60 hover:shadow-md"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-extrabold text-primary">
                        Verify <span className="font-mono text-emerald-600 dark:text-emerald-300">{normalized}</span>
                      </p>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
                        Credential Registry
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-2xs text-text-secondary">
                      {data?.verification?.found
                        ? data.verification.kind === "certificate"
                          ? `${data.verification.certificate.recipient_name} · ${data.verification.certificate.title}`
                          : `${data.verification.holder.name} · ${data.verification.certificates.length} certificate(s)`
                        : "Press Enter or click to open official verification record"}
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-2xs font-bold text-white transition-transform group-hover:translate-x-0.5">
                  Verify <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>
          ) : !query.trim() || "verify certificate aptrun id credential".includes(query.trim().toLowerCase()) ? (
            <div>
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="text-3xs font-extrabold uppercase tracking-[0.14em] text-text-muted">
                  Credential Registry
                </p>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Public · Instant Verify
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/verify")}
                className="group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.09] via-surface to-sky-500/[0.06] p-3.5 text-left transition-all hover:border-emerald-500/55 hover:shadow-md sm:p-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <BadgeCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-primary">Verify a Certificate or AptRun ID</p>
                    <p className="mt-0.5 text-2xs text-text-secondary">
                      Paste <span className="font-mono font-semibold text-primary">APTCERT...</span> or{" "}
                      <span className="font-mono font-semibold text-primary">APTUSR...</span> above, or open the verification portal
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-500/30 bg-surface px-3 py-1.5 text-2xs font-bold text-emerald-700 shadow-xs transition-all group-hover:bg-emerald-600 group-hover:text-white dark:text-emerald-300">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>
          ) : null}

          {/* Blog Articles */}
          {data?.articles && data.articles.length > 0 && (
            <div>
              <p className="mb-2 px-1 text-3xs font-extrabold uppercase tracking-[0.14em] text-text-muted">
                Blog Articles
              </p>
              <div className="space-y-1.5">
                {data.articles.map((article) => (
                  <button
                    key={article.slug}
                    type="button"
                    onClick={() => navigate(`/blog/post?slug=${encodeURIComponent(article.slug)}`)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition-all hover:border-border-subtle hover:bg-elevated/80"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                        <BookOpen className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-primary">{article.title}</p>
                        {article.excerpt && <p className="truncate text-3xs text-text-muted">{article.excerpt}</p>}
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Practice Problems */}
          {data?.problems && data.problems.length > 0 && (
            <div>
              <p className="mb-2 px-1 text-3xs font-extrabold uppercase tracking-[0.14em] text-text-muted">
                Practice Arena Problems
              </p>
              <div className="space-y-1.5">
                {data.problems.map((prob) => (
                  <button
                    key={prob.slug}
                    type="button"
                    onClick={() => navigate(`/dashboard/practice/view?slug=${encodeURIComponent(prob.slug)}`)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition-all hover:border-border-subtle hover:bg-elevated/80"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/20 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                        <Code2 className="h-4 w-4" />
                      </span>
                      <span className="truncate text-xs font-bold text-primary">{prob.title}</span>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold capitalize",
                        prob.difficulty === "easy"
                          ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300"
                          : prob.difficulty === "hard"
                            ? "bg-rose-500/12 text-rose-600 dark:text-rose-300"
                            : "bg-amber-500/12 text-amber-600 dark:text-amber-300"
                      )}
                    >
                      {prob.difficulty}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Jump Bento Grid */}
          {filteredPages.length > 0 && (
            <div>
              <p className="mb-2 px-1 text-3xs font-extrabold uppercase tracking-[0.14em] text-text-muted">
                {query.trim() ? "Matching Destinations" : "Explore AptRun"}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {filteredPages.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => navigate(item.href)}
                      className="group flex items-start justify-between gap-3 rounded-xl border border-border-subtle/70 bg-elevated/35 p-3 text-left transition-all hover:border-accent-primary/40 hover:bg-elevated/80 hover:shadow-xs"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border", item.iconStyle)}>
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-primary group-hover:text-accent-primary">
                            {item.label}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-text-muted">{item.description}</p>
                        </div>
                      </div>
                      <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-text-muted/70 transition-all group-hover:translate-x-0.5 group-hover:text-accent-primary" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {showEmptyFallback && (
            <div className="rounded-2xl border border-dashed border-border-subtle p-6 text-center space-y-2">
              <p className="text-xs font-semibold text-primary">
                No direct topic matches for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-2xs text-text-muted">
                Looking to authenticate a student credential or AptRun ID?
              </p>
              <button
                type="button"
                onClick={() => navigate(`/verify?id=${encodeURIComponent(query.trim())}`)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3.5 py-1.5 text-2xs font-bold text-white hover:bg-accent-primary-hover"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Check &ldquo;{query.trim()}&rdquo; in Credential Verify Portal
              </button>
            </div>
          )}
        </div>

        {/* Sleek Keyboard Hint Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-elevated/45 px-4 py-2.5 text-[11px] text-text-muted sm:px-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-border-strong bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                ↵
              </kbd>
              Verify credential
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-border-strong bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                ESC
              </kbd>
              Close
            </span>
          </div>
          <span className="font-semibold text-text-secondary">
            AptRun · Official Registry
          </span>
        </div>
      </div>
    </div>
  );
}
