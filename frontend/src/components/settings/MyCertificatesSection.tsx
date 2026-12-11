"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Check, Copy, Download, ExternalLink, ShieldCheck } from "lucide-react";
import { api, API_URL } from "@/lib/api";
import type { VerifiedCertificate } from "@/types/certificates";

export function MyCertificatesSection({ aptrunId }: { aptrunId?: string | null }) {
  const [certs, setCerts] = useState<VerifiedCertificate[]>([]);
  const [resolvedId, setResolvedId] = useState<string | null>(aptrunId ?? null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ aptrun_id: string | null; certificates: VerifiedCertificate[] }>("/me/certificates")
      .then((res) => {
        if (res.aptrun_id) setResolvedId(res.aptrun_id);
        setCerts(res.certificates ?? []);
      })
      .catch(() => {});
  }, []);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="p-5 sm:p-6 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-primary flex items-center gap-2">
            <Award className="w-4 h-4 text-accent-primary" /> AptRun ID &amp; Verified Certificates
          </h3>
          <p className="text-xs text-text-muted mt-0.5">
            Share your unique AptRun User ID or certificate verification links with recruiters on your resume and LinkedIn.
          </p>
        </div>
        {resolvedId && (
          <button
            type="button"
            onClick={() => void copyText("aptrun_id", resolvedId)}
            className="inline-flex items-center gap-2 rounded-control border border-accent-primary/30 bg-accent-primary/10 px-3 py-1.5 font-mono text-xs font-bold text-accent-primary hover:bg-accent-primary/15"
          >
            <span>{resolvedId}</span>
            {copiedKey === "aptrun_id" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {certs.length === 0 ? (
        <div className="rounded-control border border-dashed border-border-subtle p-4 text-xs text-text-muted">
          No certificates issued yet. Certificates earned from Hackathons, Launchpad, Vault Readiness, or Contests appear here with an official verification ID.
        </div>
      ) : (
        <div className="space-y-2.5">
          {certs.map((c) => {
            const verifyUrl =
              typeof window !== "undefined"
                ? `${window.location.origin}/verify?id=${encodeURIComponent(c.certificate_code)}`
                : `/verify?id=${encodeURIComponent(c.certificate_code)}`;
            return (
              <div key={c.certificate_code} className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-subtle bg-elevated/50 p-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-primary">{c.certificate_code}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-3xs font-bold text-emerald-600 dark:text-emerald-300">
                      <ShieldCheck className="h-3 w-3" /> {c.category_label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-primary">{c.title}</p>
                  {c.program_name && <p className="text-3xs text-text-muted">{c.program_name}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {c.status === "verified" && (
                    <a
                      href={`${API_URL}/public/certificates/${encodeURIComponent(c.certificate_code)}/download`}
                      download={`${c.certificate_code}.pdf`}
                      className="inline-flex items-center gap-1 rounded-control border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-2xs font-bold text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-300"
                    >
                      <Download className="h-3 w-3" />
                      <span>PDF</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void copyText(c.certificate_code, verifyUrl)}
                    className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-2xs font-bold text-primary hover:bg-surface-hover"
                  >
                    {copiedKey === c.certificate_code ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey === c.certificate_code ? "Copied" : "Copy link"}</span>
                  </button>
                  <Link
                    href={`/verify?id=${encodeURIComponent(c.certificate_code)}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-control bg-accent-primary px-2.5 py-1.5 text-2xs font-bold text-white hover:bg-accent-primary-hover"
                  >
                    <span>View &amp; Verify</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
