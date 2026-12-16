"use client";

import { Award, ShieldCheck } from "lucide-react";

export interface CertificatePreviewProps {
  recipientName: string;
  recipientAptrunId?: string | null;
  collegeName?: string | null;
  categoryLabel: string;
  title: string;
  programName?: string | null;
  techStack?: string | null;
  description?: string | null;
  gradeOrScore?: string | null;
  issuedAt?: string | null;
  certificateCode?: string | null;
}

function formatPreviewDate(iso?: string | null): string {
  if (!iso) {
    return new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function CertificatePreviewCard({
  recipientName,
  recipientAptrunId,
  collegeName,
  categoryLabel,
  title,
  programName,
  techStack,
  description,
  gradeOrScore,
  issuedAt,
  certificateCode,
}: CertificatePreviewProps) {
  const displayName = recipientName.trim() || "Recipient Name";
  const displayCode = certificateCode || "APTCERT26······";
  const displayDate = formatPreviewDate(issuedAt);

  return (
    <div
      data-testid="certificate-live-preview"
      className="relative overflow-hidden rounded-lg border-[3px] border-[#0B1D3A] bg-[#FFFDF7] p-2 text-[#0F172A] shadow-lg select-none"
    >
      {/* Inner Gold Frame */}
      <div className="relative border-[1.5px] border-[#C89B3C] px-4 py-4 sm:px-6 sm:py-5">
        {/* Corner Flourishes */}
        <span className="pointer-events-none absolute left-1.5 top-1.5 h-3 w-3 border-l-2 border-t-2 border-[#0B1D3A]" />
        <span className="pointer-events-none absolute right-1.5 top-1.5 h-3 w-3 border-r-2 border-t-2 border-[#0B1D3A]" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 border-b-2 border-l-2 border-[#0B1D3A]" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 border-b-2 border-r-2 border-[#0B1D3A]" />

        {/* Subtle Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.04]"
        >
          <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-4 border-[#0B1D3A] text-center">
            <span className="text-lg font-black tracking-[0.25em] text-[#0B1D3A]">APTRUN</span>
            <span className="text-[7px] font-bold tracking-[0.2em] text-[#0B1D3A]">VERIFIED</span>
          </div>
        </div>

        {/* Header */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#0B1D3A] text-[10px] font-black text-[#C89B3C]">
                #
              </span>
              <span className="text-xs font-black tracking-wider text-[#0B1D3A]">APTRUN</span>
            </div>
            <p className="mt-0.5 text-[9px] text-[#64748B]">
              A Product of Mellow Vault &middot; Official Credential Registry
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C89B3C] px-2.5 py-1 text-[9px] font-bold text-[#0B1D3A]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
            <span>VERIFIED &amp; AUTHENTIC</span>
          </div>
        </div>

        {/* Centerpiece */}
        <div className="relative z-10 mt-4 text-center">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#0284C7]">
            {categoryLabel || "Achievement"}
          </p>
          <h4 className="mt-1 font-serif text-lg font-bold tracking-tight text-[#0B1D3A] sm:text-xl">
            Certificate of Achievement
          </h4>
          <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-[#9A7222]">
            Official Verified Credential Record
          </p>

          <p className="mt-3 text-[9px] uppercase tracking-[0.16em] text-[#64748B]">
            This is proudly presented to
          </p>
          <div className="mt-1 inline-block border-b-[1.5px] border-[#C89B3C] px-5 pb-1 font-serif text-xl font-bold text-[#0B1D3A] sm:text-2xl">
            {displayName}
          </div>

          {(collegeName || recipientAptrunId) && (
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-[10px] text-[#334155]">
              {collegeName && <span className="font-semibold text-[#1E293B]">{collegeName}</span>}
              {collegeName && recipientAptrunId && <span>&middot;</span>}
              {recipientAptrunId && (
                <span className="rounded border border-[#C89B3C] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0B1D3A]">
                  {recipientAptrunId}
                </span>
              )}
            </div>
          )}

          <p className="mt-3 text-[10px] text-[#475569]">
            in recognition of verified distinction and milestone completion for
          </p>
          <h5 className="mt-1 text-sm font-extrabold text-[#0B1D3A] sm:text-base">
            {title || "Certificate Title"}
          </h5>

          {(programName || techStack) && (
            <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
              {programName && (
                <span className="text-[11px] font-bold text-[#0284C7]">{programName}</span>
              )}
              {techStack && (
                <span className="rounded-full bg-[#0B1D3A]/10 px-2 py-0.5 text-[9px] font-bold text-[#0B1D3A]">
                  Stack: {techStack}
                </span>
              )}
            </div>
          )}

          {description && (
            <p className="mx-auto mt-2 max-w-md text-[10px] leading-relaxed text-[#475569]">
              {description}
            </p>
          )}

          {gradeOrScore && (
            <div className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-[#C89B3C] px-3 py-0.5 text-[10px] font-bold text-[#0B1D3A]">
              <Award className="h-3 w-3 text-[#C89B3C]" />
              <span>{gradeOrScore}</span>
            </div>
          )}
        </div>

        {/* Footer Signature & Registry Ledger */}
        <div className="relative z-10 mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-[#C89B3C]/40 pt-3 text-[9px]">
          <div className="w-44 text-center">
            <img
              src="/brand/aptrun-signature.png"
              alt="AptRun Authority Signature"
              className="mx-auto mb-0.5 h-12 w-auto object-contain"
            />
            <div className="border-t border-[#0B1D3A] pt-1 font-bold text-[#0B1D3A]">
              AptRun Credential Authority
            </div>
            <div className="text-[8px] text-[#64748B]">Mellow Vault &middot; Official Registry</div>
          </div>

          <div className="text-right font-mono text-[8.5px]">
            <div className="font-bold text-[#9A7222]">VERIFICATION LEDGER</div>
            <div className="text-[#0B1D3A]">
              ID: <span className="font-bold">{displayCode}</span>
            </div>
            <div className="text-[#64748B]">Issued: {displayDate}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
