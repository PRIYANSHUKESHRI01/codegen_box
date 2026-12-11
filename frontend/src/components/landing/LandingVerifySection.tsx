"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Calendar,
  ExternalLink,
  GraduationCap,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Reveal } from "@/components/landing/Reveal";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { VerifyResponse } from "@/types/certificates";

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Public, no-login credential verification strip placed on the landing page right below TrustStrip.
 * Lets employers, HR teams, and placement partners verify APTCERT... or APTUSR... IDs directly on aptrun.com.
 */
export function LandingVerifySection() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setResult(null);
      setError("Enter a Certificate ID (e.g. APTCERT26...) or AptRun User ID (e.g. APTUSR260001).");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.get<VerifyResponse>(`/public/verify?q=${encodeURIComponent(trimmed)}`);
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not verify right now. Please try again.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="verify" aria-labelledby="verify-heading" className="scroll-mt-16 py-10 sm:py-14">
      <Container size="xl">
        <Reveal>
          <div className="relative overflow-hidden rounded-panel border border-border-strong bg-surface p-6 shadow-card sm:p-8 lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-accent-primary to-cyan-500"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-emerald-500/5 blur-3xl"
            />

            <div className="relative grid gap-6 lg:grid-cols-12 lg:items-center">
              {/* Left Copy */}
              <div className="space-y-3 lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-3xs font-extrabold uppercase tracking-[0.12em] text-emerald-600 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Public Registry · No Login Required
                </span>
                <h2
                  id="verify-heading"
                  className="text-balance text-xl font-extrabold tracking-tight text-primary sm:text-2xl"
                >
                  Verify an AptRun Certificate or User ID
                </h2>
                <p className="text-sm leading-relaxed text-text-secondary">
                  Recruiters and employers can enter any candidate&apos;s Certificate ID (
                  <span className="font-mono font-semibold text-primary">APTCERT...</span>) or AptRun ID (
                  <span className="font-mono font-semibold text-primary">APTUSR...</span>) to confirm verified credentials in seconds.
                </p>
                <div className="pt-1">
                  <Link
                    href="/verify"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-primary hover:underline"
                  >
                    Open dedicated verification portal
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Right Interactive Form + Live Result */}
              <div className="lg:col-span-7">
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                      <input
                        type="text"
                        aria-label="Verify Certificate or User ID"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Enter Certificate ID (APTCERT...) or AptRun ID (APTUSR...)"
                        className="w-full rounded-control border border-border-subtle bg-elevated py-3 pl-10 pr-3 font-mono text-sm text-primary placeholder:font-sans placeholder:text-text-muted outline-none focus:border-accent-primary"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-btn bg-accent-primary px-6 py-3 text-sm font-bold text-white shadow-subtle transition-all hover:bg-accent-primary-hover disabled:opacity-60"
                    >
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />}
                      <span>{loading ? "Verifying…" : "Verify"}</span>
                    </button>
                  </div>
                  <p className="text-3xs text-text-muted">
                    Instant lookup without an account · Only verified academic/program details are shown, never private phone or email.
                  </p>
                </form>

                {error && (
                  <div role="alert" className="mt-4 rounded-control border border-status-danger/30 bg-status-danger/10 p-3 text-xs font-semibold text-status-danger">
                    {error}
                  </div>
                )}

                {result && (
                  <div className="mt-4 rounded-panel border border-border-subtle bg-elevated/60 p-4">
                    {!result.found ? (
                      <div className="flex items-start gap-2.5 text-xs">
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-danger" aria-hidden="true" />
                        <div>
                          <div className="font-bold text-primary">No Matching Credential Found</div>
                          <p className="mt-0.5 text-text-secondary">{result.message}</p>
                        </div>
                      </div>
                    ) : result.kind === "certificate" ? (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-3xs font-extrabold uppercase tracking-wider",
                                result.certificate.status === "verified"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                                  : result.certificate.status === "revoked"
                                    ? "border-status-danger/30 bg-status-danger/10 text-status-danger"
                                    : "border-status-warning/30 bg-status-warning/10 text-status-warning"
                              )}
                            >
                              {result.certificate.status === "verified" ? (
                                <ShieldCheck className="h-3 w-3" />
                              ) : result.certificate.status === "revoked" ? (
                                <XCircle className="h-3 w-3" />
                              ) : (
                                <AlertTriangle className="h-3 w-3" />
                              )}
                              {result.certificate.status === "verified"
                                ? "Verified Authentic"
                                : result.certificate.status === "revoked"
                                  ? "Revoked"
                                  : "Expired"}
                            </span>
                            <span className="font-mono text-xs font-bold text-primary">{result.certificate.certificate_code}</span>
                            {result.certificate.grade_or_score && (
                              <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-3xs font-bold text-emerald-600 dark:text-emerald-300 border border-border-subtle">
                                {result.certificate.grade_or_score}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-extrabold text-primary">{result.certificate.title}</div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-text-secondary">
                            <span className="font-semibold text-primary">{result.certificate.recipient_name}</span>
                            {result.certificate.recipient_aptrun_id && (
                              <span className="font-mono text-accent-primary">{result.certificate.recipient_aptrun_id}</span>
                            )}
                            {result.certificate.college_name && (
                              <span className="inline-flex items-center gap-1">
                                <Building2 className="h-3 w-3" aria-hidden="true" />
                                {result.certificate.college_name}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" aria-hidden="true" />
                              Issued {formatDate(result.certificate.issued_at)}
                            </span>
                          </div>
                        </div>
                        <Link
                          href={`/verify?id=${encodeURIComponent(result.certificate.certificate_code)}`}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs font-bold text-primary hover:border-accent-primary/40 hover:text-accent-primary"
                        >
                          <span>Full Certificate</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <GraduationCap className="h-4 w-4 text-accent-primary" aria-hidden="true" />
                            <span className="text-sm font-extrabold text-primary">{result.holder.name}</span>
                            <span className="rounded bg-accent-primary/10 px-2 py-0.5 font-mono text-3xs font-bold text-accent-primary">
                              {result.holder.aptrun_id}
                            </span>
                          </div>
                          <p className="text-2xs text-text-secondary">
                            {result.holder.college_name ? `${result.holder.college_name} · ` : ""}
                            {result.certificates.length} verified credential{result.certificates.length === 1 ? "" : "s"} on record
                          </p>
                        </div>
                        <Link
                          href={`/verify?id=${encodeURIComponent(result.holder.aptrun_id)}`}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs font-bold text-primary hover:border-accent-primary/40 hover:text-accent-primary"
                        >
                          <span>View All Credentials</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
