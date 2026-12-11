"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  GraduationCap,
  Loader2,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import { api, API_URL, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { VerifiedCertificate, VerifyResponse } from "@/types/certificates";

function formatDisplayDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function CertificateCredentialCard({
  certificate,
  onSelectHolderId,
}: {
  certificate: VerifiedCertificate;
  onSelectHolderId?: (aptrunId: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const isVerified = certificate.status === "verified";
  const isRevoked = certificate.status === "revoked";

  const copyLink = async () => {
    const url = typeof window !== "undefined"
      ? `${window.location.origin}/verify?id=${encodeURIComponent(certificate.certificate_code)}`
      : `/verify?id=${encodeURIComponent(certificate.certificate_code)}`;
    try {
      await navigator.clipboard?.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  const pdfDownloadUrl = `${API_URL}/public/certificates/${encodeURIComponent(certificate.certificate_code)}/download`;
  const linkedInCertUrl = (() => {
    const issued = certificate.issued_at ? new Date(certificate.issued_at) : new Date();
    const issueYear = Number.isNaN(issued.getTime()) ? new Date().getFullYear() : issued.getFullYear();
    const issueMonth = Number.isNaN(issued.getTime()) ? new Date().getMonth() + 1 : issued.getMonth() + 1;
    const siteOrigin = typeof window !== "undefined" ? window.location.origin : "https://aptrun.com";
    const verifyUrl = `${siteOrigin}/verify?id=${encodeURIComponent(certificate.certificate_code)}`;
    const params = new URLSearchParams({
      startTask: "CERTIFICATION_NAME",
      name: certificate.title,
      organizationName: "AptRun · Mellow Vault",
      issueYear: String(issueYear),
      issueMonth: String(issueMonth),
      certUrl: verifyUrl,
      certId: certificate.certificate_code,
    });
    return `https://www.linkedin.com/profile/add?${params.toString()}`;
  })();

  const issuedYear = (() => {
    const d = certificate.issued_at ? new Date(certificate.issued_at) : null;
    return d && !Number.isNaN(d.getTime()) ? d.getFullYear() : 2026;
  })();

  return (
    <div className="space-y-4">
      {/* Top Action Bar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-subtle bg-surface px-4 py-3 shadow-subtle print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-3xs font-extrabold uppercase tracking-[0.12em]",
              isVerified
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                : isRevoked
                  ? "border-status-danger/35 bg-status-danger/10 text-status-danger"
                  : "border-status-warning/35 bg-status-warning/10 text-status-warning"
            )}
          >
            {isVerified ? <ShieldCheck className="h-3.5 w-3.5" /> : isRevoked ? <XCircle className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
            {isVerified ? "Verified Authentic" : isRevoked ? "Certificate Revoked" : "Credential Expired"}
          </span>
          <span className="font-mono text-xs font-bold text-text-muted">
            Certificate ID: <span className="text-primary">{certificate.certificate_code}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isVerified && (
            <>
              <a
                href={pdfDownloadUrl}
                download={`${certificate.certificate_code}.pdf`}
                className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary px-3.5 py-1.5 text-xs font-bold text-white shadow-subtle transition-colors hover:bg-accent-primary-hover"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </a>
              <a
                href={linkedInCertUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-control border border-border-strong bg-elevated px-3 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-surface-hover"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#0A66C2]" />
                <span>Add to LinkedIn</span>
              </a>
            </>
          )}
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-surface-hover"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5 text-accent-primary" />}
            <span>{copied ? "Copied link" : "Copy verify link"}</span>
          </button>
          <button
            type="button"
            onClick={() => typeof window !== "undefined" && window.print()}
            className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 py-1.5 text-xs font-bold text-text-secondary transition-colors hover:text-primary"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Print</span>
          </button>
        </div>
      </div>

      {isRevoked && (
        <div role="alert" className="flex items-start gap-2.5 rounded-control border border-status-danger/30 bg-status-danger/10 p-3.5 text-xs text-status-danger">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>This credential was revoked</strong>
            {certificate.revoked_reason ? `: ${certificate.revoked_reason}` : "."}
          </div>
        </div>
      )}

      {/* Archival Digital Certificate Sheet */}
      <article
        className={cn(
          "relative overflow-hidden rounded-panel border-4 bg-[#FFFDF8] p-2.5 text-slate-900 shadow-2xl dark:bg-[#0B1220] dark:text-slate-100 sm:p-4",
          isVerified
            ? "border-[#0B1D3A] dark:border-indigo-500/40"
            : isRevoked
              ? "border-status-danger/60"
              : "border-status-warning/60"
        )}
      >
        <div className="relative border-2 border-[#C89B3C]/65 bg-white/90 px-6 py-8 dark:border-[#C89B3C]/40 dark:bg-[#0F172A]/95 sm:px-12 sm:py-11">
          {/* Corner ornaments */}
          <span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 h-5 w-5 border-l-2 border-t-2 border-[#0B1D3A] dark:border-[#C89B3C]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute right-2 top-2 h-5 w-5 border-r-2 border-t-2 border-[#0B1D3A] dark:border-[#C89B3C]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 h-5 w-5 border-b-2 border-l-2 border-[#0B1D3A] dark:border-[#C89B3C]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 h-5 w-5 border-b-2 border-r-2 border-[#0B1D3A] dark:border-[#C89B3C]/70" />

          {/* Diagonal AptRun Security Watermark & Central Crest */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden select-none">
            <div className="absolute -inset-24 flex flex-wrap items-center justify-center gap-x-16 gap-y-14 -rotate-12 opacity-[0.045] dark:opacity-[0.06]">
              {Array.from({ length: 12 }).map((_, i) => (
                <span key={i} className="font-mono text-lg font-black tracking-[0.28em] text-[#0B1D3A] dark:text-amber-300">
                  #APTRUN · VERIFIED
                </span>
              ))}
            </div>
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] dark:opacity-[0.055]">
              <Award className="h-80 w-80 text-[#0B1D3A] dark:text-amber-300" />
            </div>
          </div>

          {/* Revoked Diagonal Watermark Stamp */}
          {isRevoked && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="-rotate-12 rounded-xl border-4 border-status-danger/40 px-8 py-2 font-mono text-4xl font-black uppercase tracking-[0.25em] text-status-danger/30">
                REVOKED
              </span>
            </div>
          )}

          {/* Header Crest */}
          <div className="relative flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-700/80">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B1D3A] text-[#F5D076] shadow-sm dark:bg-indigo-600/25 dark:border dark:border-[#C89B3C]/40">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <div className="text-sm font-black tracking-wide text-[#0B1D3A] dark:text-white">
                  APTRUN <span className="font-semibold text-indigo-600 dark:text-indigo-400">· MELLOW VAULT</span>
                </div>
                <div className="text-3xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                  Official Credential Registry
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isVerified && (
                <div className="inline-flex items-center gap-2.5 rounded-full border border-[#C89B3C]/80 bg-transparent px-3.5 py-1.5 text-left">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-600/70 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <div className="leading-tight">
                    <div className="text-[10px] font-black uppercase tracking-[0.11em] text-[#0B1D3A] dark:text-white">Verified &amp; Authentic</div>
                    <div className="text-[8.5px] font-bold tracking-wider text-[#9A7222] dark:text-[#E5B85B]">APTRUN OFFICIAL REGISTRY</div>
                  </div>
                </div>
              )}
              <span className="rounded-full border border-slate-300/70 bg-transparent px-3 py-1 text-3xs font-bold uppercase tracking-wider text-slate-700 dark:border-slate-700 dark:text-slate-300">
                {certificate.category_label}
              </span>
            </div>
          </div>

          {/* Centerpiece Certificate Body */}
          <div className="relative mx-auto mt-8 max-w-2xl text-center">
            <p className="text-3xs font-extrabold uppercase tracking-[0.26em] text-[#9A7222] dark:text-[#E5B85B]">
              Certificate of Achievement
            </p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
              This is proudly presented to
            </p>

            <h2 className="mt-2 inline-block border-b-2 border-[#C89B3C]/80 px-6 pb-2 font-serif text-3xl font-bold tracking-tight text-[#0B1D3A] dark:text-white sm:text-5xl">
              {certificate.recipient_name}
            </h2>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              {certificate.college_name && (
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  {certificate.college_name}
                </span>
              )}
              {certificate.college_name && certificate.recipient_aptrun_id && (
                <span className="text-slate-300 dark:text-slate-600">•</span>
              )}
              {certificate.recipient_aptrun_id && (
                <button
                  type="button"
                  onClick={() => onSelectHolderId?.(certificate.recipient_aptrun_id!)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-50 px-2.5 py-0.5 font-mono font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                  title="View all credentials held by this AptRun ID"
                >
                  <UserCheck className="h-3 w-3" />
                  {certificate.recipient_aptrun_id}
                </button>
              )}
            </div>

            <p className="mt-6 text-xs font-medium text-slate-500 dark:text-slate-400">
              in recognition of verified achievement and distinction for
            </p>

            <h3 className="mt-1.5 text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              {certificate.title}
            </h3>

            {certificate.program_name && (
              <p className="mt-1.5 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <Sparkles className="h-3.5 w-3.5" />
                {certificate.program_name}
              </p>
            )}

            {certificate.description && (
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {certificate.description}
              </p>
            )}

            {certificate.grade_or_score && (
              <div className="mt-4">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-4 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Verified Result: {certificate.grade_or_score}
                </span>
              </div>
            )}
          </div>

          {/* Authentic 3-Column Signatory, Gold Seal, and Metadata Footer */}
          <div className="relative mt-10 grid grid-cols-1 items-end gap-6 border-t border-slate-200 pt-6 dark:border-slate-700/80 sm:grid-cols-3">
            {/* Signatory */}
            <div className="text-center sm:text-left">
              <div className="font-serif text-lg italic tracking-wide text-[#0B1D3A] dark:text-slate-200">
                AptRun Authority
              </div>
              <div className="mt-1 border-t border-slate-400/70 pt-1.5 text-2xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Director of Assessments
              </div>
              <div className="text-3xs text-slate-500 dark:text-slate-400">
                {certificate.issuer} · Automated Verification
              </div>
            </div>

            {/* Official Embossed Gold & Navy Circular Seal Stamp with AptRun '#' Monogram */}
            <div className="flex justify-center">
              <div className="relative flex h-28 w-28 items-center justify-center">
                <svg viewBox="0 0 140 140" className="h-full w-full drop-shadow-md" aria-hidden="true">
                  <circle cx="70" cy="70" r="65" fill="#D4AF37" stroke="#9A7222" strokeWidth="1.5" />
                  <circle cx="70" cy="70" r="59" fill="#F3D37A" stroke="#9A7222" strokeWidth="0.9" />
                  <circle cx="70" cy="70" r="55" fill="#0B1D3A" stroke="#FFFFFF" strokeWidth="1.2" />
                  <circle cx="70" cy="70" r="48" fill="none" stroke="#D4AF37" strokeWidth="1" strokeDasharray="3 2.5" />
                  <circle cx="70" cy="70" r="34" fill="#10294E" stroke="#F3D37A" strokeWidth="1.1" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
                  <span className="text-[6.5px] font-extrabold uppercase tracking-[0.16em] text-[#F6DC8C]">
                    OFFICIAL SEAL
                  </span>
                  <svg viewBox="0 0 28 24" className="mt-1 h-4 w-5" aria-hidden="true">
                    <line x1="9" y1="2" x2="5" y2="22" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" />
                    <line x1="20" y1="2" x2="16" y2="22" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" />
                    <line x1="1" y1="9" x2="27" y2="9" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
                    <line x1="0" y1="16" x2="26" y2="16" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
                  </svg>
                  <span className="mt-0.5 text-[10px] font-black tracking-[0.16em] text-white">
                    APTRUN
                  </span>
                  <span className="text-[7px] font-extrabold tracking-[0.15em] text-emerald-300">
                    {isVerified ? "VERIFIED" : certificate.status.toUpperCase()}
                  </span>
                  <span className="mt-0.5 font-mono text-[6.5px] font-bold text-[#F6DC8C]">
                    {issuedYear}
                  </span>
                </div>
              </div>
            </div>

            {/* Verification Record (transparent on certificate sheet) */}
            <div className="text-left">
              <div className="border-b border-[#C89B3C] pb-1 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[#9A7222] dark:text-[#E5B85B]">
                Verification Record
              </div>
              <dl className="mt-1.5 space-y-1 text-2xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-semibold text-slate-500 dark:text-slate-400">Credential ID</dt>
                  <dd className="font-mono font-bold text-[#0B1D3A] dark:text-white">{certificate.certificate_code}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-semibold text-slate-500 dark:text-slate-400">Issued On</dt>
                  <dd className="font-mono font-semibold text-slate-800 dark:text-slate-200">{formatDisplayDate(certificate.issued_at)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-semibold text-slate-500 dark:text-slate-400">Validity</dt>
                  <dd className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {certificate.expires_at ? `Until ${formatDisplayDate(certificate.expires_at)}` : "Lifetime Valid"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export function VerifyPortal() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const searchParams = useSearchParams();
  const initialId = searchParams?.get("id") ?? searchParams?.get("q") ?? "";
  const autoDownload = searchParams?.get("download") === "1";
  const autoDownloadedRef = useRef<string | null>(null);

  const [query, setQuery] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runVerify = useCallback(async (raw: string, updateUrl = true) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setResult(null);
      setError("Enter a Certificate ID (e.g. APTCERT26...) or AptRun User ID (e.g. APTUSR260001).");
      return;
    }

    setLoading(true);
    setError(null);
    if (updateUrl) {
      routerRef.current.replace(`/verify?id=${encodeURIComponent(trimmed)}`, { scroll: false });
    }

    try {
      const res = await api.get<VerifyResponse>(`/public/verify?q=${encodeURIComponent(trimmed)}`);
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not verify right now. Please try again.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialId.trim()) {
      setQuery(initialId);
      void runVerify(initialId, false);
    }
  }, [initialId, runVerify]);

  useEffect(() => {
    if (!autoDownload || !result?.found || result.kind !== "certificate" || result.certificate.status !== "verified") {
      return;
    }
    const code = result.certificate.certificate_code;
    if (autoDownloadedRef.current === code || typeof document === "undefined") {
      return;
    }
    autoDownloadedRef.current = code;
    const anchor = document.createElement("a");
    anchor.href = `${API_URL}/public/certificates/${encodeURIComponent(code)}/download`;
    anchor.download = `${code}.pdf`;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }, [autoDownload, result]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runVerify(query, true);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="text-center space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-2xs font-bold uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" /> Official Credential Registry
        </span>
        <h1 className="text-3xl font-black tracking-tight text-primary sm:text-4xl">
          Verify an AptRun Certificate or User ID
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-text-secondary sm:text-base">
          Recruiters and employers can instantly authenticate any AptRun certificate (<span className="font-mono font-semibold text-primary">APTCERT...</span>)
          or look up a candidate&apos;s verified credentials by their unique AptRun User ID (<span className="font-mono font-semibold text-primary">APTUSR...</span>).
        </p>
      </div>

      {/* Verification Search Form */}
      <form onSubmit={handleSubmit} className="mt-8 rounded-panel border border-border-strong bg-surface p-3 shadow-card sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              aria-label="Certificate ID or AptRun User ID"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Certificate ID (e.g. APTCERT26K7M4P9) or AptRun ID (e.g. APTUSR260001)"
              className="w-full rounded-control border border-border-subtle bg-elevated py-3 pl-10 pr-3 font-mono text-sm text-primary placeholder:font-sans placeholder:text-text-muted outline-none focus:border-accent-primary"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-btn bg-accent-primary px-6 py-3 text-sm font-bold text-white shadow-subtle transition-all hover:bg-accent-primary-hover disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />}
            <span>{loading ? "Verifying…" : "Verify"}</span>
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-3xs text-text-muted">
          <span>Works with or without hyphens, case-insensitive.</span>
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-accent-primary" /> Powered by AptRun · Mellow Vault
          </span>
        </div>
      </form>

      {error && (
        <div role="alert" className="mt-6 rounded-panel border border-status-danger/30 bg-status-danger/10 p-4 text-sm font-semibold text-status-danger">
          {error}
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="mt-8 space-y-6">
          {!result.found ? (
            <div className="rounded-panel border border-border-strong bg-surface p-8 text-center shadow-subtle">
              <XCircle className="mx-auto h-10 w-10 text-status-danger" />
              <h2 className="mt-3 text-lg font-extrabold text-primary">No Matching Credential Found</h2>
              <p className="mt-1.5 text-sm text-text-secondary">{result.message}</p>
            </div>
          ) : result.kind === "certificate" ? (
            <CertificateCredentialCard
              certificate={result.certificate}
              onSelectHolderId={(holderId) => {
                setQuery(holderId);
                void runVerify(holderId, true);
              }}
            />
          ) : (
            <div className="space-y-5">
              <div className="rounded-panel border border-accent-primary/30 bg-surface p-6 shadow-subtle">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-primary/30 bg-accent-primary/10 text-accent-primary">
                      <GraduationCap className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-extrabold text-primary">{result.holder.name}</h2>
                        <span className="rounded-full border border-accent-primary/30 bg-accent-primary/10 px-2.5 py-0.5 font-mono text-xs font-bold text-accent-primary">
                          {result.holder.aptrun_id}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {result.holder.college_name ? `${result.holder.college_name} · ` : ""}
                        {result.holder.member_since_year ? `AptRun member since ${result.holder.member_since_year}` : "Verified AptRun Account"}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                    {result.certificates.length} Credential{result.certificates.length === 1 ? "" : "s"} on Record
                  </span>
                </div>
              </div>

              {result.certificates.length === 0 ? (
                <div className="rounded-panel border border-border-subtle bg-surface p-8 text-center text-sm text-text-muted">
                  This AptRun user ID is valid and active, and has no certificates issued yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {result.certificates.map((cert) => (
                    <CertificateCredentialCard key={cert.certificate_code} certificate={cert} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
