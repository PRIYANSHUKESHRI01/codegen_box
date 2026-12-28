"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Container } from "@/components/layout/Container";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { api } from "@/lib/api";
import {
  campusMonogram,
  INITIAL_MOU_PARTNERS,
  resolvePartnerLogoSrc,
  type CampusPartnerItem,
  type CampusPartnersResponse,
} from "@/data/campusPartners";
import { cn } from "@/lib/utils";

function PartnerLogoCell({ partner }: { partner: CampusPartnerItem }) {
  const logoSrc = resolvePartnerLogoSrc(partner.logo_src);

  const card = (
    <div className="group flex h-full w-full items-center justify-center bg-[#F3F4F6] p-3 transition-colors duration-200 hover:bg-[#EAECEF] dark:bg-[#141822] dark:hover:bg-[#191F2D] sm:p-4">
      <div
        className={cn(
          "flex h-[88px] w-full items-center justify-center rounded-[6px] bg-white px-5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.04] transition-all duration-200 sm:h-[100px]",
          "group-hover:-translate-y-0.5 group-hover:shadow-[0_10px_24px_-8px_rgba(79,70,229,0.22)] group-hover:ring-indigo-500/35"
        )}
      >
        {logoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoSrc}
            alt={partner.name}
            loading="lazy"
            className="max-h-[66px] w-auto max-w-full object-contain sm:max-h-[74px]"
          />
        ) : (
          <div className="flex max-w-full items-center gap-2.5 px-1">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 font-mono text-xs font-black text-indigo-700 ring-1 ring-indigo-500/15">
              {campusMonogram(partner.name, partner.short_code)}
            </span>
            <span className="line-clamp-2 text-left text-xs font-extrabold leading-tight text-slate-800">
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
        className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-primary"
      >
        {card}
      </a>
    );
  }

  return (
    <div title={partner.name} aria-label={partner.name} className="h-full w-full">
      {card}
    </div>
  );
}

export default function PartnersPage() {
  const [partners, setPartners] = useState<CampusPartnerItem[]>(INITIAL_MOU_PARTNERS);

  useEffect(() => {
    let cancelled = false;
    api
      .get<CampusPartnersResponse>("/public/partners")
      .then((res) => {
        if (!cancelled && Array.isArray(res?.partners)) {
          setPartners(res.partners);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Pad trailing cells on desktop 5-col grid so border lines form a complete rectangle
  const trailingDesktopCells = partners.length > 0 ? (5 - (partners.length % 5)) % 5 : 0;

  return (
    <div className="flex min-h-screen flex-col bg-background text-primary">
      <AnnouncementBar />
      <Navbar />

      <main className="flex-1">
        <section className="py-10 sm:py-14">
          <Container size="xl" className="space-y-8 sm:space-y-10">
            <div className="mx-auto max-w-2xl text-center space-y-2.5">
              <h1 className="text-balance text-2xl font-extrabold tracking-[-0.03em] text-primary sm:text-4xl">
                Our Associate{" "}
                <span className="bg-gradient-to-r from-accent-primary to-accent-secondary bg-clip-text text-transparent">
                  Colleges &amp; Campus Partners
                </span>
              </h1>
              <p className="text-sm font-medium text-text-secondary sm:text-base">
                Partner universities and institutions collaborating with AptRun.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-slate-200/90 shadow-subtle dark:border-border-subtle dark:bg-border-subtle">
              <ul className="grid grid-cols-2 gap-px sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {partners.map((partner) => (
                  <li key={partner.slug} className="min-w-0">
                    <PartnerLogoCell partner={partner} />
                  </li>
                ))}
                {Array.from({ length: trailingDesktopCells }).map((_, idx) => (
                  <li
                    key={`spacer-${idx}`}
                    aria-hidden="true"
                    className="hidden bg-[#F3F4F6] dark:bg-[#141822] lg:block"
                  />
                ))}
              </ul>
            </div>

            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-subtle sm:flex-row sm:items-center sm:p-7">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-primary">
                  Partner your college or placement cell with AptRun
                </h2>
                <p className="mt-1 text-xs sm:text-sm font-medium text-text-secondary">
                  Onboard your cohort for proctored assessments, skill labs, and Mellow Vault drives.
                </p>
              </div>
              <Link
                href="/colleges"
                className="inline-flex shrink-0 items-center gap-2 rounded-btn bg-accent-primary px-5 py-2.5 text-xs font-bold text-white shadow-subtle transition-all hover:-translate-y-0.5 hover:bg-accent-primary-hover"
              >
                <span>For Colleges &amp; TPOs</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </Container>
        </section>
      </main>

      <Footer />
    </div>
  );
}
