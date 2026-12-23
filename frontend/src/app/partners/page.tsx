"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Camera,
  CheckCircle2,
  GraduationCap,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Container } from "@/components/layout/Container";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { PartnerCardMedia, PartnerLightbox } from "@/components/partners/PartnerCardMedia";
import { api } from "@/lib/api";
import {
  campusMonogram,
  INITIAL_MOU_PARTNERS,
  resolvePartnerLogoSrc,
  type CampusPartnerItem,
  type CampusPartnerPhoto,
  type CampusPartnersResponse,
} from "@/data/campusPartners";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "mou" | "active" | "photos";

const NETWORK_PILLARS = [
  { icon: Award, label: "Associate MoU Campuses", tint: "text-emerald-500" },
  { icon: ShieldCheck, label: "Dual-Camera Proctored Assessments", tint: "text-indigo-500" },
  { icon: Sparkles, label: "Direct Mellow Vault Talent Pipeline", tint: "text-violet-500" },
  { icon: Camera, label: "On-Campus Visits & Drives", tint: "text-amber-500" },
];

export default function PartnersPage() {
  const [partners, setPartners] = useState<CampusPartnerItem[]>(INITIAL_MOU_PARTNERS);
  const [tab, setTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [lightbox, setLightbox] = useState<{
    partnerName: string;
    photos: CampusPartnerPhoto[];
    index: number;
  } | null>(null);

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

  const hasAnyPhotos = useMemo(
    () => partners.some((p) => (p.photos?.length ?? 0) > 0),
    [partners]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partners.filter((p) => {
      if (tab === "mou" && !p.is_mou) return false;
      if (tab === "active" && !p.is_active_campus) return false;
      if (tab === "photos" && (p.photos?.length ?? 0) === 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.city ?? "").toLowerCase().includes(q) ||
        (p.state ?? "").toLowerCase().includes(q) ||
        (p.short_code ?? "").toLowerCase().includes(q) ||
        (p.collaboration_summary ?? "").toLowerCase().includes(q)
      );
    });
  }, [partners, search, tab]);

  const tabOptions = [
    { id: "all" as const, label: "All Partner Campuses", count: partners.length },
    { id: "mou" as const, label: "Associate Campuses", count: partners.filter((p) => p.is_mou).length },
    { id: "active" as const, label: "Active on AptRun", count: partners.filter((p) => p.is_active_campus).length },
    ...(hasAnyPhotos
      ? [{ id: "photos" as const, label: "Team Gallery", count: partners.filter((p) => (p.photos?.length ?? 0) > 0).length }]
      : []),
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background text-primary">
      <AnnouncementBar />
      <Navbar />

      <main className="flex-1">
        {/* Hero Header */}
        <section className="relative overflow-hidden border-b border-border-subtle py-14 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_60%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 top-8 h-72 w-72 rounded-full bg-emerald-500/[0.07] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-violet-500/[0.09] blur-3xl"
          />

          <Container size="xl" className="relative">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 text-xs font-bold text-indigo-600 dark:text-indigo-300 shadow-2xs">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verified Academic &amp; Placement Alliance</span>
              </div>

              <h1 className="text-balance text-3xl font-extrabold tracking-[-0.03em] text-primary sm:text-5xl">
                Our Placement &amp;{" "}
                <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 bg-clip-text text-transparent">
                  Campus Partners
                </span>
              </h1>
              <p className="mt-4 text-balance text-base font-medium leading-relaxed text-text-secondary sm:text-lg">
                Institutions collaborating with AptRun &amp; Mellow Vault for dual-camera proctored coding evaluations, MoU workshops, and direct verified hiring outcomes.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
                {NETWORK_PILLARS.map(({ icon: Icon, label, tint }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-2 rounded-full border border-border-subtle/90 bg-surface/90 px-4 py-2 text-xs font-semibold text-primary shadow-subtle backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <Icon className={cn("h-3.5 w-3.5", tint)} aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                ))}
              </div>
            </div>
          </Container>
        </section>

        {/* Directory Controls + Cards Grid */}
        <section className="py-12 sm:py-16">
          <Container size="xl">
            <div className="mb-8 flex flex-col gap-3 rounded-2xl border border-border-subtle/80 bg-surface/80 p-3 shadow-subtle backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {tabOptions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-200",
                      tab === item.id
                        ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20"
                        : "text-text-secondary hover:bg-elevated hover:text-primary"
                    )}
                  >
                    <span>{item.label}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-extrabold",
                        tab === item.id
                          ? "bg-white/20 text-white"
                          : "bg-elevated text-text-muted"
                      )}
                    >
                      {item.count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search college, city, state, or details..."
                  aria-label="Search partner colleges"
                  className="w-full rounded-xl border border-border-subtle bg-elevated/60 py-2 pl-9 pr-8 text-xs font-medium text-primary outline-none transition-all placeholder:text-text-muted focus:border-accent-primary focus:bg-surface focus:ring-2 focus:ring-accent-primary/15"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-card border border-dashed border-border-subtle bg-surface p-14 text-center shadow-subtle">
                <GraduationCap className="mx-auto h-9 w-9 text-text-muted" aria-hidden="true" />
                <p className="mt-3 text-sm font-bold text-primary">No matching campuses found</p>
                <p className="mt-1 text-xs text-text-muted">Try clearing your search or selecting All Partner Campuses.</p>
              </div>
            ) : (
              <ul className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((partner, idx) => {
                  const logoSrc = resolvePartnerLogoSrc(partner.logo_src);
                  const photoCount = partner.photos?.length ?? 0;

                  return (
                    <li key={partner.slug} className="h-full">
                      <SpotlightCard
                        className={cn(
                          "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle/90 bg-surface shadow-[0_10px_30px_-14px_rgba(15,23,42,0.1)] transition-all duration-300 ease-out",
                          "hover:-translate-y-1.5 hover:border-indigo-500/45 hover:shadow-[0_24px_48px_-14px_rgba(79,70,229,0.24)]"
                        )}
                      >
                        {/* Top multi-color accent line */}
                        <div
                          aria-hidden="true"
                          className="h-[3px] w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 opacity-75 transition-opacity duration-300 group-hover:opacity-100"
                        />

                        {/* College-wise auto-sliding team & campus photo gallery */}
                        <PartnerCardMedia
                          partner={partner}
                          paletteIndex={idx}
                          onOpenLightbox={(photos, index, partnerName) =>
                            setLightbox({ photos, index, partnerName })
                          }
                        />

                        {/* Card content body with overlapping crisp college logo */}
                        <div className="relative flex flex-1 flex-col px-6 pb-5 pt-3">
                          <div className="flex items-end justify-between gap-3">
                            <div
                              className={cn(
                                "-mt-10 relative z-10 flex h-14 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow-[0_8px_20px_rgba(15,23,42,0.14)] ring-4 ring-surface transition-transform duration-300 group-hover:scale-105",
                                logoSrc
                                  ? partner.logo_wide
                                    ? "w-28"
                                    : "w-14"
                                  : "w-14 bg-gradient-to-br from-indigo-50 to-violet-50"
                              )}
                            >
                              {logoSrc ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={logoSrc}
                                  alt={`${partner.name} logo`}
                                  loading="lazy"
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <span className="font-mono text-sm font-black tracking-tight text-indigo-700">
                                  {campusMonogram(partner.name, partner.short_code)}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap justify-end gap-1.5 pb-1">
                              {partner.is_mou ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  Campus Partner
                                </span>
                              ) : partner.is_active_campus ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                                  Active Campus
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="mt-4 flex-1 space-y-2.5">
                            <div className="flex items-center gap-2">
                              {partner.short_code && (
                                <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                                  {partner.short_code}
                                </span>
                              )}
                              {partner.city && (
                                <span className="text-[11px] font-semibold text-text-muted">
                                  {[partner.city, partner.state].filter(Boolean).join(", ")}
                                </span>
                              )}
                            </div>

                            <h2 className="text-[1.075rem] font-bold leading-snug tracking-[-0.015em] text-primary transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                              {partner.name}
                            </h2>

                            <p className="flex items-start gap-1.5 text-xs font-medium leading-relaxed text-text-secondary">
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                              <span>{partner.address}</span>
                            </p>

                            {partner.collaboration_summary && (
                              <div className="rounded-xl border border-indigo-500/15 bg-gradient-to-br from-indigo-500/[0.06] to-violet-500/[0.04] px-3 py-2 text-[11.5px] font-medium leading-relaxed text-text-secondary">
                                {partner.collaboration_summary}
                              </div>
                            )}
                          </div>

                          {/* Footer Actions */}
                          <div className="mt-5 flex items-center justify-between gap-2 border-t border-border-subtle/80 pt-3.5 text-xs">
                            <span className="truncate font-mono text-[11px] font-semibold text-text-muted">
                              {partner.domain ?? "Verified Campus"}
                            </span>
                            <div className="flex shrink-0 items-center gap-2">
                              {photoCount > 0 && partner.photos && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightbox({
                                      partnerName: partner.name,
                                      photos: partner.photos!,
                                      index: 0,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2.5 py-1 text-[11px] font-bold text-primary transition-all hover:border-indigo-500/40 hover:text-indigo-600"
                                >
                                  <Camera className="h-3 w-3" aria-hidden="true" />
                                  <span>{photoCount}</span>
                                </button>
                              )}
                              {partner.website ? (
                                <a
                                  href={partner.website}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Visit ${partner.name} official website`}
                                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2.5 py-1 text-[11px] font-bold text-indigo-600 transition-all hover:bg-indigo-600 hover:text-white dark:text-indigo-300"
                                >
                                  <span>Visit site</span>
                                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              ) : (
                                <span className="text-[11px] font-semibold text-text-secondary">AptRun Partner</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </SpotlightCard>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Onboarding CTA */}
            <div className="relative mt-14 overflow-hidden rounded-2xl border border-indigo-500/25 bg-gradient-to-r from-indigo-500/[0.1] via-violet-500/[0.06] to-emerald-500/[0.08] p-6 shadow-subtle sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-8">
              <div>
                <h3 className="text-lg font-extrabold tracking-tight text-primary">
                  Partner your university or placement cell with AptRun
                </h3>
                <p className="mt-1 text-sm font-medium text-text-secondary">
                  Onboard your cohort, run dual-camera proctored assessments, and unlock Mellow Vault hiring drives.
                </p>
              </div>
              <Link
                href="/colleges"
                className="mt-4 inline-flex shrink-0 items-center gap-2 rounded-btn bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:shadow-lg sm:mt-0"
              >
                <span>For Colleges &amp; TPOs</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </Container>
        </section>
      </main>

      {lightbox && (
        <PartnerLightbox
          partnerName={lightbox.partnerName}
          photos={lightbox.photos}
          index={lightbox.index}
          onChangeIndex={(nextIndex) => setLightbox((prev) => (prev ? { ...prev, index: nextIndex } : null))}
          onClose={() => setLightbox(null)}
        />
      )}

      <Footer />
    </div>
  );
}
