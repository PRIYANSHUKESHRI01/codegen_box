"use client";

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
    return new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const SEAL_TEETH_POINTS = (() => {
  const pts: string[] = [];
  const teeth = 30;
  const cx = 84;
  const cy = 84;
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? 78 : 71;
    const angle = (i * Math.PI) / teeth;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(" ");
})();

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
  const verifyDisplayUrl = `aptrun.com/verify?id=${displayCode}`;

  return (
    <div
      data-testid="certificate-live-preview"
      className="relative overflow-hidden rounded border border-slate-200 bg-[#FFFDF7] p-2 text-[#0F172A] shadow-lg select-none"
    >
      {/* Outer Oxford Navy Frame */}
      <div className="relative border-[3px] border-[#0B1D3A] p-[3px]">
        {/* Inner Warm Gold Frame */}
        <div className="relative overflow-hidden border-[1.5px] border-[#C89B3C] px-3.5 py-3 sm:px-5 sm:py-4">
          {/* Double Archival Corner L-Flourishes (Oxford Navy + Warm Gold) */}
          <span className="pointer-events-none absolute left-1.5 top-1.5 h-3.5 w-3.5 border-l-2 border-t-2 border-[#0B1D3A]/65" />
          <span className="pointer-events-none absolute right-1.5 top-1.5 h-3.5 w-3.5 border-r-2 border-t-2 border-[#0B1D3A]/65" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3.5 w-3.5 border-b-2 border-l-2 border-[#0B1D3A]/65" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#0B1D3A]/65" />

          <span className="pointer-events-none absolute left-2.5 top-2.5 h-2.5 w-2.5 border-l border-t border-[#C89B3C]/80" />
          <span className="pointer-events-none absolute right-2.5 top-2.5 h-2.5 w-2.5 border-r border-t border-[#C89B3C]/80" />
          <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 border-b border-l border-[#C89B3C]/80" />
          <span className="pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b border-r border-[#C89B3C]/80" />

          {/* Diagonal Repeating APTRUN · VERIFIED Security Watermark + Central Registry Crest */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.045]">
            <div className="absolute -inset-12 flex flex-col justify-around -rotate-[24deg] text-[11px] font-bold tracking-[0.28em] text-[#0B1D3A] whitespace-nowrap">
              <div>APTRUN · VERIFIED &nbsp;&nbsp;&nbsp;&nbsp; APTRUN · VERIFIED &nbsp;&nbsp;&nbsp;&nbsp; APTRUN · VERIFIED</div>
              <div className="pl-12">APTRUN · VERIFIED &nbsp;&nbsp;&nbsp;&nbsp; APTRUN · VERIFIED &nbsp;&nbsp;&nbsp;&nbsp; APTRUN · VERIFIED</div>
              <div>APTRUN · VERIFIED &nbsp;&nbsp;&nbsp;&nbsp; APTRUN · VERIFIED &nbsp;&nbsp;&nbsp;&nbsp; APTRUN · VERIFIED</div>
              <div className="pl-8">APTRUN · VERIFIED &nbsp;&nbsp;&nbsp;&nbsp; APTRUN · VERIFIED &nbsp;&nbsp;&nbsp;&nbsp; APTRUN · VERIFIED</div>
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-[4px] border-[#0B1D3A] p-2 text-center">
                <div className="flex h-full w-full flex-col items-center justify-center rounded-full border-2 border-dashed border-[#C89B3C]">
                  <span className="text-base font-black tracking-[0.26em] text-[#0B1D3A]">APTRUN</span>
                  <span className="mt-0.5 text-[6.5px] font-bold tracking-[0.22em] text-[#0B1D3A]">MELLOW VAULT REGISTRY</span>
                </div>
              </div>
            </div>
          </div>

          {/* Row 1: Top Header Crest + Verified Credential Pill */}
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <img
                src="/brand/aptrun-logo-email.png"
                alt="AptRun"
                className="h-5 w-auto object-contain object-left sm:h-6"
              />
              <p className="mt-0.5 text-[7px] text-[#64748B] leading-tight">
                A Product of Mellow Vault &middot; PRAYUKTI DEVELOPMENT PRIVATE LIMITED
              </p>
            </div>

            <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C89B3C] px-2.5 py-1">
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-[1.4px] border-[#059669]">
                <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="none" aria-hidden="true">
                  <path d="M3.5 8.2L6.5 11.2L12.5 5" stroke="#059669" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div className="leading-none">
                <div className="text-[7.5px] font-extrabold tracking-[0.08em] text-[#0B1D3A]">VERIFIED &amp; AUTHENTIC</div>
                <div className="mt-0.5 text-[6px] font-bold tracking-[0.06em] text-[#9A7222]">APTRUN OFFICIAL REGISTRY</div>
              </div>
            </div>
          </div>

          {/* Row 2: Centerpiece Content */}
          <div className="relative z-10 mt-3 text-center">
            <p className="text-[8px] font-extrabold uppercase tracking-[0.2em] text-[#0284C7]">
              {categoryLabel || "Achievement"}
            </p>
            <h4 className="mt-0.5 font-serif text-lg font-bold tracking-wide text-[#0B1D3A] sm:text-2xl">
              Certificate of Achievement
            </h4>
            <p className="text-[7.5px] font-bold uppercase tracking-[0.22em] text-[#9A7222]">
              Official Verified Credential Record
            </p>

            <p className="mt-2.5 text-[7.5px] uppercase tracking-[0.18em] text-[#64748B]">
              This is proudly presented to
            </p>
            <div className="mt-0.5 inline-block border-b-[1.5px] border-[#C89B3C] px-4 pb-1 font-serif text-lg font-bold text-[#0B1D3A] sm:text-2xl">
              {displayName}
            </div>

            {(collegeName || recipientAptrunId) && (
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-[9px] text-[#334155]">
                {collegeName && <span className="font-bold text-[#1E293B]">{collegeName}</span>}
                {collegeName && recipientAptrunId && <span>&middot;</span>}
                {recipientAptrunId && (
                  <span className="rounded-[3px] border border-[#C89B3C] px-1.5 py-0.5 font-mono text-[8px] font-bold text-[#0B1D3A]">
                    {recipientAptrunId}
                  </span>
                )}
              </div>
            )}

            <p className="mt-2.5 text-[8.5px] text-[#475569]">
              in recognition of verified distinction and milestone completion for
            </p>
            <h5 className="mt-0.5 text-xs font-extrabold text-[#0B1D3A] sm:text-sm">
              {title || "Certificate Title"}
            </h5>

            {(programName || techStack) && (
              <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5">
                {programName && (
                  <span className="text-[9.5px] font-bold text-[#0284C7]">{programName}</span>
                )}
                {techStack && (
                  <span className="rounded-full bg-[#0B1D3A]/10 px-2 py-0.5 text-[8px] font-bold text-[#0B1D3A]">
                    Stack: {techStack}
                  </span>
                )}
              </div>
            )}

            {description && (
              <p className="mx-auto mt-1.5 max-w-md text-[8px] leading-relaxed text-[#475569]">
                {description}
              </p>
            )}

            {gradeOrScore && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-[#C89B3C] px-3 py-0.5 text-[8.5px] font-bold text-[#0B1D3A]">
                <span>&#10003; Verified Result: {gradeOrScore}</span>
              </div>
            )}
          </div>

          {/* Row 3: 3-Column Signatory + Metallic Gold Official Seal + Verification Record Ledger */}
          <div className="relative z-10 mt-3.5 grid grid-cols-12 items-end gap-2 border-t border-[#E2E8F0] pt-2">
            {/* Left: Authorized Signature */}
            <div className="col-span-4 text-center">
              <img
                src="/brand/aptrun-signature.png"
                alt="AptRun Authority Signature"
                className="mx-auto mb-0.5 h-10 w-auto object-contain sm:h-11"
              />
              <div className="border-t border-[#0B1D3A] pt-1 text-[8px] font-bold text-[#0B1D3A]">
                AptRun Credential Authority
              </div>
              <div className="mt-0.5 text-[6.5px] leading-tight text-[#64748B]">
                Director of Assessments &amp; Mellow Vault Verification
              </div>
            </div>

            {/* Center: Official Metallic Gold & Navy AptRun Seal */}
            <div className="col-span-3 flex items-center justify-center pb-0.5">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 168 168"
                className="h-14 w-14 sm:h-16 sm:w-16"
                aria-label="Official AptRun Seal"
              >
                <polygon points={SEAL_TEETH_POINTS} fill="#D4AF37" stroke="#9A7222" strokeWidth="1.3" />
                <circle cx="84" cy="84" r="66" fill="#F3D37A" stroke="#9A7222" strokeWidth="1" />
                <circle cx="84" cy="84" r="61" fill="#0B1D3A" stroke="#FFFFFF" strokeWidth="1.2" />
                <circle cx="84" cy="84" r="54.5" fill="none" stroke="#D4AF37" strokeWidth="1.1" strokeDasharray="3 2.5" />
                <circle cx="84" cy="84" r="39" fill="#10294E" stroke="#F3D37A" strokeWidth="1.3" />
                <circle cx="42" cy="40" r="2.1" fill="#F3D37A" />
                <circle cx="126" cy="40" r="2.1" fill="#F3D37A" />
                <text x="84" y="40" textAnchor="middle" fill="#F6DC8C" fontSize="7.5" fontWeight="bold" letterSpacing="1.8">
                  OFFICIAL SEAL
                </text>
                <g transform="translate(69, 53)">
                  <line x1="9" y1="2" x2="5" y2="26" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="21" y1="2" x2="17" y2="26" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="1" y1="10" x2="27" y2="10" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="0" y1="18" x2="26" y2="18" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
                </g>
                <text x="84" y="95.5" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="bold" letterSpacing="2">
                  APTRUN
                </text>
                <text x="84" y="107.5" textAnchor="middle" fill="#34D399" fontSize="7.4" fontWeight="bold" letterSpacing="1.7">
                  VERIFIED
                </text>
                <text x="84" y="131.5" textAnchor="middle" fill="#F6DC8C" fontSize="7.4" fontWeight="bold" letterSpacing="0.9">
                  {displayDate}
                </text>
              </svg>
            </div>

            {/* Right: Two-Column Verification Record */}
            <div className="col-span-5 text-left">
              <div className="border-b border-[#C89B3C] pb-0.5 text-[6.5px] font-bold uppercase tracking-[0.16em] text-[#9A7222]">
                Verification Record
              </div>
              <div className="mt-1 space-y-0.5 text-[7px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#64748B] whitespace-nowrap">Certificate ID</span>
                  <span className="truncate font-mono font-bold text-[#0B1D3A]">{displayCode}</span>
                </div>
                {recipientAptrunId && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#64748B] whitespace-nowrap">AptRun User ID</span>
                    <span className="truncate font-mono font-bold text-[#0B1D3A]">{recipientAptrunId}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#64748B] whitespace-nowrap">Issued Date</span>
                  <span className="truncate font-mono font-bold text-[#0B1D3A]">{displayDate}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#64748B] whitespace-nowrap">Verify Link</span>
                  <span className="truncate font-mono font-bold text-[#0284C7]">{verifyDisplayUrl}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
