"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck, BookOpen, Code2, Loader2, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { GlobalSearchResponse } from "@/types/certificates";

const QUICK_PAGES = [
  { label: "Verify a Certificate or AptRun ID", description: "Authenticate APTCERT... or APTUSR... credentials", href: "/verify" },
  { label: "Colleges & Campus Placements", description: "Onboard batches, run drives, track readiness", href: "/colleges" },
  { label: "Student Placement Arena", description: "Coding practice, Mock AI interviews & Core Prep", href: "/students" },
  { label: "Mellow Vault", description: "Direct employer hiring talent pool", href: "/vault" },
  { label: "Plans & Pricing", description: "Student & institution plans", href: "/pricing" },
  { label: "AptRun Blog", description: "Placement guides & engineering articles", href: "/blog" },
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
    return QUICK_PAGES.filter((p) => `${p.label} ${p.description}`.toLowerCase().includes(q));
  }, [query]);

  if (!open) return null;

  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global Search and Certificate Verification"
        className="relative z-10 w-full max-w-2xl overflow-hidden rounded-panel border border-border-strong bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-text-muted" />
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
            className="w-full bg-transparent text-sm text-primary placeholder:text-text-muted outline-none"
          />
          {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent-primary" />}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-control p-1 text-text-muted hover:bg-elevated hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          {looksLikeCredential && query.trim() && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigate(`/verify?id=${encodeURIComponent(query.trim())}`)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-left transition-colors hover:bg-emerald-500/15"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-primary">
                      Verify <span className="font-mono">{normalized}</span> on Credential Registry
                    </p>
                    <p className="text-2xs text-text-secondary">
                      {data?.verification?.found
                        ? data.verification.kind === "certificate"
                          ? `${data.verification.certificate.recipient_name} · ${data.verification.certificate.title}`
                          : `${data.verification.holder.name} · ${data.verification.certificates.length} certificate(s)`
                        : "Open official verification card"}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-emerald-500" />
              </button>
            </div>
          )}

          {data?.articles && data.articles.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 text-3xs font-bold uppercase tracking-wider text-text-muted">Blog Articles</p>
              <div className="space-y-1">
                {data.articles.map((article) => (
                  <button
                    key={article.slug}
                    type="button"
                    onClick={() => navigate(`/blog/${article.slug}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left hover:bg-elevated"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BookOpen className="h-4 w-4 shrink-0 text-accent-primary" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-primary">{article.title}</p>
                        {article.excerpt && <p className="truncate text-3xs text-text-muted">{article.excerpt}</p>}
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {data?.problems && data.problems.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 text-3xs font-bold uppercase tracking-wider text-text-muted">Practice Problems</p>
              <div className="space-y-1">
                {data.problems.map((prob) => (
                  <button
                    key={prob.slug}
                    type="button"
                    onClick={() => navigate(`/dashboard/practice/${prob.slug}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left hover:bg-elevated"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Code2 className="h-4 w-4 shrink-0 text-cyan-500" />
                      <span className="truncate text-xs font-semibold text-primary">{prob.title}</span>
                    </div>
                    <span className="rounded-full bg-elevated px-2 py-0.5 text-3xs font-bold capitalize text-text-muted">{prob.difficulty}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredPages.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 text-3xs font-bold uppercase tracking-wider text-text-muted">
                {query.trim() ? "Matching Pages" : "Quick Links & Verification"}
              </p>
              <div className="space-y-1">
                {filteredPages.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => navigate(item.href)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left transition-colors hover:bg-elevated",
                      item.href === "/verify" && !query.trim() && "border border-emerald-500/20 bg-emerald-500/[0.06]"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.href === "/verify" ? (
                        <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <Sparkles className="h-4 w-4 shrink-0 text-accent-primary" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-primary">{item.label}</p>
                        <p className="text-3xs text-text-muted">{item.description}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
