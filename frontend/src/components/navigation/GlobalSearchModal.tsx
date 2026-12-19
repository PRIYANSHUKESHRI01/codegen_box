"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, usePathname } from "next/navigation";
import { safeReturnTo, withReturnTo } from "@/lib/backNav";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  Code2,
  CreditCard,
  Gift,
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
    label: "Weekly Rewards & Drops",
    description: "Daily contests & leaderboard vouchers",
    href: "/rewards",
    icon: Gift,
    badge: "Rewards",
    iconStyle: "bg-emerald-500/12 text-emerald-600 border-emerald-500/20 dark:text-emerald-400",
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
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<GlobalSearchResponse | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 20);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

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

  const modalContent = (
    <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-14 sm:pt-20">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-md animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global Search and Certificate Verification"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-2xl overflow-hidden rounded-[22px] border border-border-strong bg-surface shadow-[0_32px_80px_-20px_rgba(15,23,42,0.45),0_0_0_1px_rgba(99,102,241,0.08)] animate-modal-in"
      >
        {/* Subtle top accent hairline */}
        <div
          aria-hidden="true"
          className="h-0.5 w-full bg-gradient-to-r from-emerald-500 via-accent-primary to-sky-400"
        />

        {/* Command search input bar */}
        <div className="flex items-center gap-3 border-b border-border-subtle bg-elevated/60 px-4 py-3.5 sm:px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent-primary/20 bg-accent-primary/10 text-accent-primary">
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
              className="shrink-0 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-3xs font-semibold text-text-secondary transition-colors hover:border-border-strong hover:text-primary"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-text-muted transition-colors hover:border-border-strong hover:bg-elevated hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[66vh] overflow-y-auto bg-surface p-4 space-y-5 sm:p-5">
          {/* Spotlight Verification Card (default empty state or active credential lookup) */}
          {looksLikeCredential && query.trim() ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigate(`/verify?id=${encodeURIComponent(query.trim())}`)}
                className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-4 text-left transition-all duration-200 hover:border-emerald-500/55 hover:bg-emerald-500/[0.11] hover:shadow-subtle dark:bg-emerald-500/[0.09] dark:hover:bg-emerald-500/[0.14]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-surface text-status-success shadow-subtle">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-primary">
                        Verify <span className="font-mono text-status-success">{normalized}</span>
                      </p>
                      <span className="rounded-full border border-emerald-500/25 bg-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-status-success">
                        Credential Registry
                      </span>
                    </div>
                    <p className="mt-1 truncate text-2xs text-text-secondary">
                      {data?.verification?.found
                        ? data.verification.kind === "certificate"
                          ? `${data.verification.certificate.recipient_name} · ${data.verification.certificate.title}`
                          : `${data.verification.holder.name} · ${data.verification.certificates.length} certificate(s)`
                        : "Press Enter or click to open official verification record"}
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-2xs font-bold text-white shadow-subtle transition-all group-hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:group-hover:bg-emerald-400">
                  Verify <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            </div>
          ) : !query.trim() || "verify certificate aptrun id credential".includes(query.trim().toLowerCase()) ? (
            <div>
              <div className="mb-2.5 flex items-center justify-between px-1">
                <p className="text-3xs font-bold uppercase tracking-[0.12em] text-text-muted">
                  Credential Registry
                </p>
                <span className="inline-flex items-center gap-1.5 text-3xs font-semibold text-status-success">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  Public · Instant Verify
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/verify")}
                className="group relative flex w-full items-center justify-between gap-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 text-left transition-all duration-200 hover:border-emerald-500/50 hover:bg-emerald-500/[0.10] hover:shadow-subtle dark:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.13]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-surface text-status-success shadow-subtle">
                    <BadgeCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-primary">Verify a Certificate or AptRun ID</p>
                    <p className="mt-1 text-2xs text-text-secondary">
                      Paste{" "}
                      <code className="rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                        APTCERT...
                      </code>{" "}
                      or{" "}
                      <code className="rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                        APTUSR...
                      </code>{" "}
                      above, or open the verification portal
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-2xs font-bold text-white shadow-subtle transition-all group-hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:group-hover:bg-emerald-400">
                  Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            </div>
          ) : null}

          {/* Blog Articles */}
          {data?.articles && data.articles.length > 0 && (
            <div>
              <p className="mb-2 px-1 text-3xs font-bold uppercase tracking-[0.12em] text-text-muted">
                Blog Articles
              </p>
              <div className="space-y-1.5">
                {data.articles.map((article) => (
                  <button
                    key={article.slug}
                    type="button"
                    onClick={() => navigate(`/blog/post?slug=${encodeURIComponent(article.slug)}`)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/45 px-3.5 py-2.5 text-left transition-all hover:border-accent-primary/35 hover:bg-surface hover:shadow-subtle"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                        <BookOpen className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-primary group-hover:text-accent-primary">
                          {article.title}
                        </p>
                        {article.excerpt && <p className="truncate text-3xs text-text-muted">{article.excerpt}</p>}
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-primary" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Practice Problems */}
          {data?.problems && data.problems.length > 0 && (
            <div>
              <p className="mb-2 px-1 text-3xs font-bold uppercase tracking-[0.12em] text-text-muted">
                Practice Arena Problems
              </p>
              <div className="space-y-1.5">
                {data.problems.map((prob) => (
                  <button
                    key={prob.slug}
                    type="button"
                    onClick={() => {
                      const current = typeof window !== "undefined" ? `${pathname ?? ""}${window.location.search}` : pathname ?? "";
                      const returnTo = safeReturnTo(current) ? current : null;
                      navigate(withReturnTo(`/dashboard/practice/view?slug=${encodeURIComponent(prob.slug)}`, returnTo));
                    }}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/45 px-3.5 py-2.5 text-left transition-all hover:border-accent-primary/35 hover:bg-surface hover:shadow-subtle"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/20 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                        <Code2 className="h-4 w-4" />
                      </span>
                      <span className="truncate text-xs font-bold text-primary group-hover:text-accent-primary">
                        {prob.title}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold capitalize",
                        prob.difficulty === "easy"
                          ? "bg-emerald-500/12 text-status-success"
                          : prob.difficulty === "hard"
                            ? "bg-rose-500/12 text-status-danger"
                            : "bg-amber-500/12 text-status-warning"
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
              <p className="mb-2.5 px-1 text-3xs font-bold uppercase tracking-[0.12em] text-text-muted">
                {query.trim() ? "Matching Destinations" : "Explore AptRun"}
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {filteredPages.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => navigate(item.href)}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/55 p-3.5 text-left transition-all duration-200 hover:border-accent-primary/40 hover:bg-surface hover:shadow-card"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                            item.iconStyle
                          )}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-primary transition-colors group-hover:text-accent-primary">
                            {item.label}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-3xs text-text-muted">{item.description}</p>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted/70 transition-all group-hover:translate-x-0.5 group-hover:text-accent-primary" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {showEmptyFallback && (
            <div className="rounded-2xl border border-dashed border-border-strong bg-elevated/40 p-6 text-center space-y-2.5">
              <p className="text-xs font-bold text-primary">
                No direct topic matches for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-2xs text-text-secondary">
                Looking to authenticate a student credential or AptRun ID?
              </p>
              <button
                type="button"
                onClick={() => navigate(`/verify?id=${encodeURIComponent(query.trim())}`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent-primary px-4 py-2 text-2xs font-bold text-white shadow-subtle transition-colors hover:bg-accent-primary-hover"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Check &ldquo;{query.trim()}&rdquo; in Credential Verify Portal
              </button>
            </div>
          )}
        </div>

        {/* Sleek Keyboard Hint Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-elevated/70 px-4 py-2.5 text-3xs text-text-muted sm:px-5">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded-md border border-border-strong bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary shadow-subtle">
                ↵
              </kbd>
              Verify credential
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded-md border border-border-strong bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary shadow-subtle">
                ESC
              </kbd>
              Close
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-semibold text-text-secondary">
            <ShieldCheck className="h-3.5 w-3.5 text-status-success" aria-hidden="true" />
            AptRun · Official Registry
          </span>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(modalContent, document.body);
}
