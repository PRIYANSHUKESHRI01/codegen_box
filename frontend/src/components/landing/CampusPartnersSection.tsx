"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Reveal } from "@/components/landing/Reveal";
import { api } from "@/lib/api";
import {
  campusMonogram,
  INITIAL_MOU_PARTNERS,
  resolvePartnerLogoSrc,
  type CampusPartnerItem,
  type CampusPartnersResponse,
} from "@/data/campusPartners";
import { cn } from "@/lib/utils";

function MarqueeCampusLogoTile({ partner }: { partner: CampusPartnerItem }) {
  const logoSrc = resolvePartnerLogoSrc(partner.logo_src);

  const inner = (
    <div
      className={cn(
        "group relative rounded-xl border border-slate-200/90 bg-[#F3F4F6] p-2 shadow-2xs transition-all duration-300 dark:border-border-subtle dark:bg-[#141822]",
        "hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-[0_12px_28px_-10px_rgba(79,70,229,0.22)]"
      )}
    >
      <div className="flex h-[74px] w-[176px] items-center justify-center rounded-[6px] bg-white px-4 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.04] sm:h-[82px] sm:w-[196px]">
        {logoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoSrc}
            alt={partner.name}
            loading="lazy"
            className="max-h-[58px] w-auto max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03] sm:max-h-[64px]"
          />
        ) : (
          <div className="flex max-w-full items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 font-mono text-[11px] font-black text-indigo-700 ring-1 ring-indigo-500/15">
              {campusMonogram(partner.name, partner.short_code)}
            </span>
            <span className="line-clamp-2 text-left text-2xs font-extrabold leading-tight text-slate-800">
              {partner.name}
            </span>
          </div>
        )}
      </div>
    </div>
  );

  if (partner.website) {
    return (
      <a
        href={partner.website}
        target="_blank"
        rel="noopener noreferrer"
        title={partner.name}
        aria-label={`Visit ${partner.name} official website`}
        className="block shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
      >
        {inner}
      </a>
    );
  }

  return (
    <Link
      href="/partners"
      title={partner.name}
      aria-label={partner.name}
      className="block shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
    >
      {inner}
    </Link>
  );
}

export function CampusPartnersSection() {
  const [partners, setPartners] = useState<CampusPartnerItem[]>(INITIAL_MOU_PARTNERS);

  useEffect(() => {
    let cancelled = false;
    api
      .get<CampusPartnersResponse>("/public/partners")
      .then((res) => {
        if (!cancelled && res?.partners?.length) {
          setPartners(res.partners);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const landingList = partners.filter((p) => p.show_on_landing !== false);
  const activeList = landingList.length > 0 ? landingList : partners;
  const repeatCount = Math.max(1, Math.ceil(6 / Math.max(1, activeList.length)));
  const halfTrack: CampusPartnerItem[] = [];
  for (let i = 0; i < repeatCount; i++) {
    halfTrack.push(...activeList);
  }

  return (
    <section id="campus-partners" aria-labelledby="campus-partners-heading" className="scroll-mt-16 py-12 sm:py-16">
      <Container size="xl">
        <Reveal className="mb-7 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2
              id="campus-partners-heading"
              className="text-balance text-2xl font-bold leading-tight tracking-[-0.025em] text-primary sm:text-3xl"
            >
              Our Associate{" "}
              <span className="bg-gradient-to-r from-accent-primary via-indigo-400 to-accent-secondary bg-clip-text text-transparent">
                Colleges &amp; Campus Partners
              </span>
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm font-medium text-text-secondary">
              Partner universities and colleges collaborating with AptRun.
            </p>
          </div>

          <Link
            href="/partners"
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 py-2 text-xs font-bold text-primary shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-primary/40 hover:text-accent-primary"
          >
            <span>Explore partner colleges</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </Reveal>
      </Container>

      {/* Edge-faded continuous right-to-left logo strip */}
      <div className="lp-marquee mx-auto max-w-[1440px] overflow-hidden py-2">
        <div className="lp-marquee-track gap-3.5 px-2">
          {halfTrack.map((partner, idx) => (
            <div key={`a-${partner.slug}-${idx}`} className="shrink-0">
              <MarqueeCampusLogoTile partner={partner} />
            </div>
          ))}
          {halfTrack.map((partner, idx) => (
            <div key={`b-${partner.slug}-${idx}`} className="lp-marquee-dup shrink-0" aria-hidden="true">
              <MarqueeCampusLogoTile partner={partner} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
