"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, CheckCircle2, GraduationCap, MapPin, Search, ShieldCheck, Sparkles } from "lucide-react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Container } from "@/components/layout/Container";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { api } from "@/lib/api";
import {
  campusMonogram,
  INITIAL_MOU_PARTNERS,
  resolvePartnerLogoSrc,
  type CampusPartnerItem,
  type CampusPartnersResponse,
} from "@/data/campusPartners";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "mou" | "active";

const NETWORK_PILLARS = [
  { icon: CheckCircle2, label: "Associate Partner Campuses" },
  { icon: ShieldCheck, label: "Dual-Camera Proctored Assessments" },
  { icon: Sparkles, label: "Direct Mellow Vault Talent Pipeline" },
];

export default function PartnersPage() {
  const [partners, setPartners] = useState<CampusPartnerItem[]>(INITIAL_MOU_PARTNERS);
  const [tab, setTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partners.filter((p) => {
      if (tab === "mou" && !p.is_mou) return false;
      if (tab === "active" && !p.is_active_campus) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.city ?? "").toLowerCase().includes(q) ||
        (p.state ?? "").toLowerCase().includes(q) ||
        (p.short_code ?? "").toLowerCase().includes(q)
      );
    });
  }, [partners, search, tab]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-primary">
      <AnnouncementBar />
      <Navbar />

      <main className="flex-1">
        {/* Hero Header — authoritative, crisp institutional positioning without awkward small counters */}
        <section className="relative overflow-hidden border-b border-border-subtle py-14 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-accent-primary/[0.09] via-indigo-500/[0.03] to-transparent"
          />
          <Container size="xl" className="relative">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="text-balance text-3xl font-extrabold tracking-[-0.03em] text-primary sm:text-5xl">
                Our Placement &amp;{" "}
                <span className="bg-gradient-to-r from-accent-primary via-indigo-400 to-accent-secondary bg-clip-text text-transparent">
                  Campus Partners
                </span>
              </h1>
              <p className="mt-4 text-balance text-base font-medium leading-relaxed text-text-secondary sm:text-lg">
                Institutions collaborating with AptRun &amp; Mellow Vault to deliver industry-grade coding evaluations, proctored drives, and verified hiring outcomes.
              </p>

              {/* Authority Pillars instead of low raw counts */}
              <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
                {NETWORK_PILLARS.map(({ icon: Icon, label }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/90 px-4 py-2 text-xs font-semibold text-primary shadow-2xs backdrop-blur-sm"
                  >
                    <Icon className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                ))}
              </div>
            </div>
          </Container>
        </section>

        {/* Directory Controls + Grid */}
        <section className="py-12 sm:py-16">
          <Container size="xl">
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border-subtle bg-surface p-1">
                {[
                  { id: "all" as const, label: "All Partner Campuses" },
                  { id: "mou" as const, label: "Associate Campuses" },
                  { id: "active" as const, label: "Active on AptRun" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "rounded-xl px-3.5 py-2 text-xs font-bold transition-all",
                      tab === item.id
                        ? "bg-accent-primary text-white shadow-sm"
                        : "text-text-secondary hover:bg-elevated hover:text-primary"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search college, city, or state..."
                  aria-label="Search partner colleges"
                  className="w-full rounded-xl border border-border-subtle bg-surface py-2.5 pl-9 pr-3 text-xs font-medium text-primary outline-none transition-colors placeholder:text-text-muted focus:border-accent-primary"
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-card border border-border-subtle bg-surface p-12 text-center">
                <GraduationCap className="mx-auto h-8 w-8 text-text-muted" aria-hidden="true" />
                <p className="mt-3 text-sm font-bold text-primary">No matching campuses found</p>
                <p className="mt-1 text-xs text-text-muted">Try clearing your search or selecting All Partner Campuses.</p>
              </div>
            ) : (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((partner) => {
                  const cardBody = (
                    <SpotlightCard
                      className={cn(
                        "group relative flex h-full flex-col overflow-hidden rounded-card border border-border-subtle/90 bg-surface/95 p-6 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.08)] transition-all duration-300",
                        partner.website
                          ? "hover:-translate-y-1.5 hover:border-accent-primary/45 hover:shadow-[0_20px_44px_-14px_rgba(79,70,229,0.22)]"
                          : "hover:-translate-y-1 hover:border-border-strong"
                      )}
                    >
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-accent-primary via-indigo-400 to-accent-secondary opacity-60 transition-opacity duration-300 group-hover:opacity-100"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-accent-primary/[0.04] to-transparent"
                      />

                      <div className="relative flex items-start justify-between gap-3">
                        <div
                          className={cn(
                            "flex h-12 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-[0_4px_12px_rgba(15,23,42,0.07)] ring-1 ring-slate-900/10 transition-transform duration-300 group-hover:scale-105",
                            partner.logo_src ? (partner.logo_wide ? "w-24" : "w-12") : "w-12 bg-gradient-to-br from-indigo-50 to-blue-50"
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
                            <span className="font-mono text-xs font-extrabold tracking-tight text-indigo-700">
                              {campusMonogram(partner.name, partner.short_code)}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap justify-end gap-1.5">
                          {partner.is_mou ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Campus Partner
                            </span>
                          ) : partner.is_active_campus ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-accent-primary/25 bg-accent-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-accent-primary">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              Active Campus
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="relative mt-5 flex-1">
                        {partner.short_code && (
                          <p className="text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-accent-primary">
                            {partner.short_code}
                          </p>
                        )}
                        <h2 className="mt-1 text-[1.0625rem] font-bold leading-snug tracking-[-0.01em] text-primary transition-colors group-hover:text-accent-primary">
                          {partner.name}
                        </h2>
                        <p className="mt-2.5 flex items-start gap-1.5 text-xs font-medium leading-relaxed text-text-secondary">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                          <span>{partner.address}</span>
                        </p>
                      </div>

                      <div className="relative mt-5 flex items-center justify-between border-t border-border-subtle/80 pt-3.5 text-xs">
                        <span className="font-mono text-[11px] font-semibold text-text-muted">
                          {partner.domain ?? "Verified Campus"}
                        </span>
                        {partner.website ? (
                          <span className="inline-flex items-center gap-1 font-bold text-accent-primary">
                            <span>Visit website</span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                              aria-hidden="true"
                            />
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-text-secondary">AptRun Partner</span>
                        )}
                      </div>
                    </SpotlightCard>
                  );

                  return (
                    <li key={partner.slug} className="h-full">
                      {partner.website ? (
                        <a
                          href={partner.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Visit ${partner.name} official website`}
                          className="block h-full rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                        >
                          {cardBody}
                        </a>
                      ) : (
                        cardBody
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Onboarding CTA */}
            <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-card border border-accent-primary/25 bg-gradient-to-r from-accent-primary/[0.08] via-indigo-500/[0.04] to-transparent p-6 sm:flex-row sm:items-center sm:p-8">
              <div>
                <h3 className="text-lg font-bold text-primary">Partner your university or placement cell with AptRun</h3>
                <p className="mt-1 text-sm font-medium text-text-secondary">
                  Onboard your cohort, run dual-camera proctored assessments, and unlock Mellow Vault hiring drives.
                </p>
              </div>
              <Link
                href="/colleges"
                className="inline-flex shrink-0 items-center gap-2 rounded-btn bg-accent-primary px-5 py-2.5 text-xs font-bold text-white shadow-subtle transition-all hover:bg-accent-primary-hover hover:shadow-glow"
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
