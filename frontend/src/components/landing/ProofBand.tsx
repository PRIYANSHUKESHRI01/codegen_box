"use client";

import type { MouseEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AudioLines,
  BriefcaseBusiness,
  Layers,
  Sparkles,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { Reveal } from "@/components/landing/Reveal";
import { Container } from "@/components/layout/Container";
import { cn } from "@/lib/utils";
import { useLandingData } from "@/lib/useLandingData";
import type { LandingAdoption, LandingCompany, LandingDepth } from "@/types/landing";

type MetricKind = "coding" | "voice" | "core" | "packs";

interface ThemeStyle {
  card: string;
  iconBox: string;
  tag: string;
  topBar: string;
  spotlight: string;
}

const CARD_THEMES: Record<MetricKind, ThemeStyle> = {
  coding: {
    card: "bg-gradient-to-b from-indigo-50/75 via-white to-white border-indigo-200/70 hover:border-indigo-300 hover:shadow-[0_20px_44px_-22px_rgba(79,70,229,0.32)] dark:from-indigo-950/35 dark:via-[#121218] dark:to-[#121218] dark:border-white/[0.08] dark:hover:border-indigo-400/40",
    iconBox:
      "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_10px_20px_-6px_rgba(79,70,229,0.55)] ring-1 ring-inset ring-white/30",
    tag: "border-indigo-200/80 bg-indigo-50/90 text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/10 dark:text-indigo-300",
    topBar: "via-indigo-500/60",
    spotlight: "rgba(79,70,229,0.09)",
  },
  voice: {
    card: "bg-gradient-to-b from-violet-50/75 via-white to-white border-violet-200/70 hover:border-violet-300 hover:shadow-[0_20px_44px_-22px_rgba(147,51,234,0.3)] dark:from-violet-950/35 dark:via-[#121218] dark:to-[#121218] dark:border-white/[0.08] dark:hover:border-violet-400/40",
    iconBox:
      "bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-[0_10px_20px_-6px_rgba(147,51,234,0.55)] ring-1 ring-inset ring-white/30",
    tag: "border-violet-200/80 bg-violet-50/90 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/10 dark:text-violet-300",
    topBar: "via-fuchsia-500/60",
    spotlight: "rgba(147,51,234,0.09)",
  },
  core: {
    card: "bg-gradient-to-b from-sky-50/75 via-white to-white border-sky-200/70 hover:border-sky-300 hover:shadow-[0_20px_44px_-22px_rgba(2,132,199,0.3)] dark:from-sky-950/35 dark:via-[#121218] dark:to-[#121218] dark:border-white/[0.08] dark:hover:border-sky-400/40",
    iconBox:
      "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-[0_10px_20px_-6px_rgba(2,132,199,0.55)] ring-1 ring-inset ring-white/30",
    tag: "border-sky-200/80 bg-sky-50/90 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/10 dark:text-sky-300",
    topBar: "via-sky-500/60",
    spotlight: "rgba(2,132,199,0.09)",
  },
  packs: {
    card: "bg-gradient-to-b from-emerald-50/75 via-white to-white border-emerald-200/70 hover:border-emerald-300 hover:shadow-[0_20px_44px_-22px_rgba(5,150,105,0.3)] dark:from-emerald-950/35 dark:via-[#121218] dark:to-[#121218] dark:border-white/[0.08] dark:hover:border-emerald-400/40",
    iconBox:
      "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_10px_20px_-6px_rgba(5,150,105,0.55)] ring-1 ring-inset ring-white/30",
    tag: "border-emerald-200/80 bg-emerald-50/90 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300",
    topBar: "via-emerald-500/60",
    spotlight: "rgba(5,150,105,0.09)",
  },
};

interface Tile {
  kind: MetricKind;
  icon: LucideIcon;
  value: number;
  label: string;
  note: string;
  tag: string;
}

/** Updates CSS radial spotlight coordinates without triggering React re-renders. */
function handleTileSpotlight(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

/** The four numbers that say how much there is to practise on. All depth: always returned, always true. */
function depthTiles(d: LandingDepth): Tile[] {
  const tiles: Tile[] = [
    {
      kind: "coding",
      icon: Terminal,
      value: d.problems,
      label: "Coding problems",
      note: `${d.languages} languages, judged on ${d.test_cases.toLocaleString("en-IN")} test cases`,
      tag: "Arena",
    },
    {
      kind: "voice",
      icon: AudioLines,
      value: d.interview_questions,
      label: "AI interview questions",
      note: `${d.interview_domains} domains · ${d.interview_stacks} tech stacks`,
      tag: "Voice AI",
    },
    {
      kind: "core",
      icon: Layers,
      value: d.assessment_questions,
      label: "Soft-skill and core questions",
      note: `Across ${d.departments} departments, ${d.branches} branches`,
      tag: "Core & Soft",
    },
    {
      kind: "packs",
      icon: BriefcaseBusiness,
      value: d.company_questions,
      label: "Company prep questions",
      note: `${d.company_packs} company packs, asked in real rounds`,
      tag: "Recruiters",
    },
  ];

  // A tile whose number is zero is a feature that is not stocked yet: leave it out, never print "0 questions".
  return tiles.filter((t) => t.value > 0);
}

/** How many use it: only the figures the server judged worth printing. */
function adoptionFacts(a: LandingAdoption): { label: string; value: number }[] {
  return [
    { label: "students", value: a.students },
    { label: "colleges", value: a.colleges },
    { label: "contests held", value: a.contests_held },
    { label: "solutions judged", value: a.solutions_judged },
    { label: "vouchers sent", value: a.vouchers_sent },
  ].filter((f): f is { label: string; value: number } => f.value !== null && f.value > 0);
}

function CompanyStrip({ companies }: { companies: LandingCompany[] }) {
  if (companies.length === 0) return null;

  return (
    <div className="lp-marquee overflow-hidden py-1.5" aria-label="Companies with prep packs on AptRun">
      <div className="lp-marquee-track gap-3.5 pr-3.5">
        {[0, 1].map((copy) => (
          <ul
            key={copy}
            aria-hidden={copy === 1}
            className={copy === 1 ? "lp-marquee-dup flex shrink-0 gap-3.5" : "flex shrink-0 gap-3.5"}
          >
            {companies.map((c) => (
              <li key={c.slug} className="transition-transform duration-300 hover:-translate-y-0.5">
                <CompanyLogo
                  name={c.name}
                  slug={c.slug}
                  size="md"
                  className="rounded-xl border border-slate-200/90 bg-white !shadow-[0_6px_18px_-10px_rgba(15,23,42,0.14)] ring-0 transition-all hover:border-slate-300 dark:border-white/15"
                />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

/** Animated micro-visualization matched to each metric card's domain & accent color. */
function MetricVisual({ kind, reduce }: { kind: MetricKind; reduce: boolean | null }) {
  if (kind === "coding") {
    return (
      <div
        aria-hidden="true"
        className="mt-4 flex items-center gap-1.5 border-t border-indigo-100 pt-3 font-mono text-[10px] dark:border-white/[0.07]"
      >
        {["C++", "Py", "Java", "JS"].map((lang, idx) => (
          <span
            key={lang}
            className={cn(
              "rounded-md border px-1.5 py-0.5 font-semibold transition-all duration-200",
              idx === 0
                ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                : "border-slate-200/80 bg-white text-slate-600 group-hover:border-indigo-200 group-hover:text-indigo-700 dark:border-white/[0.08] dark:bg-[#1a1a22] dark:text-zinc-300"
            )}
          >
            {lang}
          </span>
        ))}
        <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 lp-pulse" />
          Judged
        </span>
      </div>
    );
  }

  if (kind === "voice") {
    const heights = [38, 76, 52, 100, 68, 92, 46, 78, 42];
    return (
      <div
        aria-hidden="true"
        className="mt-4 flex items-center justify-between gap-2 border-t border-violet-100 pt-3 dark:border-white/[0.07]"
      >
        <div className="flex h-6 items-end gap-[3px]">
          {heights.map((h, i) => (
            <motion.span
              key={i}
              animate={
                reduce
                  ? undefined
                  : { height: [`${h}%`, `${Math.max(25, 112 - h)}%`, `${h}%`] }
              }
              transition={
                reduce
                  ? undefined
                  : { duration: 1.5 + i * 0.14, repeat: Infinity, ease: "easeInOut" }
              }
              style={{ height: `${h}%` }}
              className="w-1 rounded-full bg-gradient-to-t from-violet-400 to-fuchsia-500"
            />
          ))}
        </div>
        <span className="rounded-md bg-violet-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
          Scored + feedback
        </span>
      </div>
    );
  }

  if (kind === "core") {
    const bars = [
      { label: "Eng", w: "100%", color: "bg-sky-500" },
      { label: "Mgmt", w: "100%", color: "bg-indigo-500" },
      { label: "Com", w: "100%", color: "bg-emerald-500" },
      { label: "Arts", w: "100%", color: "bg-amber-500" },
    ];
    return (
      <div aria-hidden="true" className="mt-4 border-t border-sky-100 pt-3 dark:border-white/[0.07]">
        <div className="grid grid-cols-4 gap-1.5">
          {bars.map((b, i) => (
            <div key={b.label} className="space-y-1">
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                <motion.span
                  initial={{ width: 0 }}
                  whileInView={{ width: b.w }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: 0.12 + i * 0.08, ease: "easeOut" }}
                  className={cn("block h-full rounded-full", b.color)}
                />
              </div>
              <span className="block font-mono text-[9px] font-semibold text-slate-500 dark:text-zinc-400">{b.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="mt-4 flex items-center gap-1.5 border-t border-emerald-100 pt-3 font-mono text-[10px] font-semibold text-slate-600 dark:border-white/[0.07] dark:text-zinc-300"
    >
      <span className="rounded-md border border-slate-200/90 bg-white px-2 py-0.5 shadow-subtle dark:border-white/[0.08] dark:bg-[#1a1a22]">
        OA
      </span>
      <span className="text-emerald-500">→</span>
      <span className="rounded-md border border-slate-200/90 bg-white px-2 py-0.5 shadow-subtle dark:border-white/[0.08] dark:bg-[#1a1a22]">
        Tech
      </span>
      <span className="text-emerald-500">→</span>
      <span className="rounded-md border border-emerald-300/80 bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
        HR
      </span>
      <span className="ml-auto text-[10px] font-medium text-slate-400">Packs</span>
    </div>
  );
}

/**
 * Interactive Light-Theme Proof Band below the hero: clean company prep strip + elevated pastel-accent bento cards
 * featuring jewel icon badges, radial pointer spotlights, and live animated micro-visualizations.
 */
export function ProofBand() {
  const reduce = useReducedMotion();
  const { data, status } = useLandingData();

  if (status === "error" || (status === "ready" && !data?.stats && (data?.companies.length ?? 0) === 0)) return null;

  const depth = data?.stats?.depth;
  const tiles = depth ? depthTiles(depth) : [];
  const adoption = data?.stats ? adoptionFacts(data.stats.adoption) : [];

  return (
    <section
      aria-label="The platform in numbers"
      className="relative border-t border-border-subtle bg-surface/40 pt-10 pb-10 sm:pt-14 sm:pb-12"
    >
      <Container size="xl">
        {(data?.companies.length ?? 0) > 0 && (
          <Reveal>
            <div className="mb-5 flex items-center justify-center gap-4 px-2">
              <span className="hidden h-px max-w-[120px] flex-1 bg-gradient-to-r from-transparent to-border-subtle sm:block" aria-hidden="true" />
              <p className="text-center font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-text-muted">
                Prep packs for the companies that visit campus
              </p>
              <span className="hidden h-px max-w-[120px] flex-1 bg-gradient-to-l from-transparent to-border-subtle sm:block" aria-hidden="true" />
            </div>
            <CompanyStrip companies={data!.companies} />
          </Reveal>
        )}

        <Reveal delay={0.06}>
          {/* Cool frosted outer tray so bright elevated white cards pop with clean 3D depth */}
          <div className="relative mt-8 overflow-hidden rounded-[22px] border border-slate-200/90 bg-slate-100/70 p-3 shadow-[0_24px_60px_-34px_rgba(15,23,42,0.14)] backdrop-blur-sm sm:mt-10 sm:p-4 dark:border-white/[0.09] dark:bg-[#0c0c10] dark:shadow-[0_32px_90px_-30px_rgba(0,0,0,0.9)]">
            {/* Header telemetry bar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1.5 pt-0.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.13em] text-slate-600 dark:text-zinc-400">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-[#f4a982]" aria-hidden="true" />
                Platform catalog depth
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 shadow-subtle dark:border-white/[0.08] dark:bg-[#15151a] dark:text-zinc-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 lp-pulse" aria-hidden="true" />
                Live from production bank
              </span>
            </div>

            {data ? (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr">
                {tiles.map((t, i) => {
                  const theme = CARD_THEMES[t.kind];
                  return (
                    <li key={t.label} className="min-w-0">
                      <motion.div
                        initial={reduce ? false : { opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                        onMouseMove={handleTileSpotlight}
                        className={cn(
                          "group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 sm:p-5",
                          theme.card
                        )}
                      >
                        {/* Top color shimmer line revealed cleanly on hover */}
                        <div
                          aria-hidden="true"
                          className={cn(
                            "pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100",
                            theme.topBar
                          )}
                        />

                        {/* Pointer spotlight glow matched to card's color family */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                          style={{
                            background: `radial-gradient(280px circle at var(--mx, 50%) var(--my, 20%), ${theme.spotlight}, transparent 70%)`,
                          }}
                        />

                        <div className="relative z-10">
                          <div className="mb-4 flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                "flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105 group-hover:-rotate-3",
                                theme.iconBox
                              )}
                            >
                              <t.icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                            </span>
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                                theme.tag
                              )}
                            >
                              {t.tag}
                            </span>
                          </div>

                          <p className="font-sans text-[2rem] font-extrabold leading-none tabular-nums tracking-[-0.03em] text-primary sm:text-[2.2rem]">
                            <AnimatedCounter target={t.value} group />
                          </p>
                          <p className="mt-2 text-sm font-bold leading-snug text-primary">{t.label}</p>
                          <p className="mt-1 text-xs font-medium leading-relaxed text-text-secondary">{t.note}</p>
                        </div>

                        <div className="relative z-10">
                          <MetricVisual kind={t.kind} reduce={reduce} />
                        </div>
                      </motion.div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <div
                    key={i}
                    aria-hidden="true"
                    className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-white/[0.07] dark:bg-[#121217]"
                  />
                ))}
              </div>
            )}

            {adoption.length > 0 && (
              <div className="mt-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-subtle dark:border-white/[0.07] dark:bg-[#121217]">
                <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2" aria-label="Usage">
                  {adoption.map((f) => (
                    <li key={f.label} className="inline-flex items-baseline gap-1.5 text-xs font-medium text-text-secondary sm:text-sm">
                      <span className="mr-0.5 inline-block h-1.5 w-1.5 self-center rounded-full bg-emerald-500" aria-hidden="true" />
                      <span className="font-sans text-sm font-extrabold tabular-nums tracking-tight text-primary sm:text-base">
                        <AnimatedCounter target={f.value} group />
                      </span>{" "}
                      <span>{f.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
