"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CheckCircle2 } from "lucide-react";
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

function MarqueeCampusPill({ partner }: { partner: CampusPartnerItem }) {
  const inner = (
    <div
      className={cn(
        "group relative flex items-center gap-3.5 rounded-2xl border border-border-subtle/80 bg-surface/95 px-4 py-2.5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] backdrop-blur-sm transition-all duration-300",
        "hover:-translate-y-0.5 hover:border-accent-primary/45 hover:bg-surface hover:shadow-[0_12px_28px_-10px_rgba(79,70,229,0.22)]"
      )}
    >
      {/* Compact crisp logo medallion */}
      <div
        className={cn(
          "flex h-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-2xs ring-1 ring-slate-900/10 transition-transform duration-300 group-hover:scale-105",
          partner.logo_src ? (partner.logo_wide ? "w-20" : "w-10") : "w-10 bg-gradient-to-br from-indigo-50 to-blue-50"
        )}
      >
        {resolvePartnerLogoSrc(partner.logo_src) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolvePartnerLogoSrc(partner.logo_src)!}
            alt={`${partner.name} logo`}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="font-mono text-[11px] font-extrabold tracking-tight text-indigo-700">
            {campusMonogram(partner.name, partner.short_code)}
          </span>
        )}
      </div>

      {/* Text stack */}
      <div className="min-w-0 pr-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate max-w-[230px] text-[13.5px] font-bold tracking-[-0.01em] text-primary transition-colors group-hover:text-accent-primary">
            {partner.name}
          </span>
          {partner.website && (
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 text-text-muted opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-primary group-hover:opacity-100"
              aria-hidden="true"
            />
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span className="truncate max-w-[160px]">
            {[partner.city, partner.state].filter(Boolean).join(", ") || "India"}
          </span>
          {partner.is_mou ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
              Partner
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-accent-primary">
              Active
            </span>
          )}
        </div>
      </div>
    </div>
  );

  if (partner.website) {
    return (
      <a
        href={partner.website}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Visit ${partner.name} official website`}
        className="block shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
      >
        {inner}
      </a>
    );
  }

  return (
    <Link
      href="/partners"
      className="block shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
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

  // Filter to partners enabled for the landing marquee, then populate smoothly for seamless R -> L motion.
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
              Partner institutions and active AptRun campuses running verified assessments, internships, and placements.
            </p>
          </div>

          <Link
            href="/partners"
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 py-2 text-xs font-bold text-primary shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-primary/40 hover:text-accent-primary"
          >
            <span>Explore partner campuses</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </Reveal>
      </Container>

      {/* Edge-faded continuous right-to-left logo strip (matches natural LTR reading flow) */}
      <div className="lp-marquee mx-auto max-w-[1440px] overflow-hidden py-2">
        <div className="lp-marquee-track gap-4 px-2">
          {halfTrack.map((partner, idx) => (
            <div key={`a-${partner.slug}-${idx}`} className="shrink-0">
              <MarqueeCampusPill partner={partner} />
            </div>
          ))}
          {halfTrack.map((partner, idx) => (
            <div key={`b-${partner.slug}-${idx}`} className="lp-marquee-dup shrink-0" aria-hidden="true">
              <MarqueeCampusPill partner={partner} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
