"use client";

import { MotionConfig, motion, useReducedMotion, type Variants } from "framer-motion";
import {
  Briefcase,
  Code2,
  Gauge,
  Mic,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ShowcaseStats } from "./LoginShowcase";

interface HighlightItem {
  icon: LucideIcon;
  title: string;
  body: string;
  tile: string;
}

const HIGHLIGHTS: HighlightItem[] = [
  {
    icon: Code2,
    title: "Real Judge & DSA Arena",
    body: "Solve placement-grade coding problems with instant multi-language verdicts and complexity insights.",
    tile: "from-emerald-400 to-teal-600 shadow-[0_8px_18px_-6px_rgba(16,185,129,0.65)]",
  },
  {
    icon: Mic,
    title: "AI Mock Interviews & Skill Labs",
    body: "Practise spoken answers, listening drills, vocabulary sprints, and interactive flashcards.",
    tile: "from-indigo-500 to-violet-600 shadow-[0_8px_18px_-6px_rgba(99,102,241,0.65)]",
  },
  {
    icon: Gauge,
    title: "Live Readiness Score",
    body: "Track the exact placement readiness benchmark recruiters look for — and what moves it up.",
    tile: "from-sky-400 to-blue-600 shadow-[0_8px_18px_-6px_rgba(14,165,233,0.65)]",
  },
  {
    icon: Briefcase,
    title: "Drives & Mellow Vault",
    body: "Stay ahead of every campus drive, nightly challenge, and verified hiring shortlist.",
    tile: "from-amber-400 to-orange-500 shadow-[0_8px_18px_-6px_rgba(245,158,11,0.65)]",
  },
];

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Left showcase column for /signup — matches LoginShowcase's visual system
 * (ambient aurora glow, crisp glass feature list, gradient icon tiles, and live
 * platform counters) while tailored to first-time student onboarding.
 */
export function SignupShowcase({ stats }: { stats: ShowcaseStats | null }) {
  const reduce = useReducedMotion();
  const rise = reduce ? 0 : 14;
  const formatCount = (v: number | undefined) => (v === undefined ? "—" : v.toLocaleString("en-IN"));

  const container: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } },
  };
  const item: Variants = {
    hidden: { opacity: 0, y: rise },
    show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
  };
  const card: Variants = {
    hidden: { opacity: 0, y: rise },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: EASE, staggerChildren: 0.05, delayChildren: 0.1 },
    },
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative">
        {/* Ambient emerald + indigo backdrop */}
        <div aria-hidden className="pointer-events-none absolute -inset-x-10 -inset-y-8 -z-10 overflow-hidden">
          <div className="absolute -left-14 -top-10 h-72 w-72 rounded-full bg-emerald-500/18 blur-3xl" />
          <div className="absolute -bottom-10 right-0 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />
        </div>

        <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
          <div className="space-y-4">
            <motion.h1
              variants={item}
              className="text-balance text-3xl font-extrabold leading-[1.15] tracking-tight text-primary xl:text-[40px]"
            >
              Build skills that get you{" "}
              <span className="bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 bg-clip-text text-transparent">
                shortlisted faster
              </span>
              .
            </motion.h1>

            <motion.p
              variants={item}
              className="max-w-lg text-pretty text-[15px] font-medium leading-relaxed text-text-secondary"
            >
              Create your free student account in 30 seconds to unlock company-wise prep packs, AI interview practice, and real-time coding execution.
            </motion.p>
          </div>

          <motion.div
            variants={card}
            className="relative overflow-hidden rounded-panel border border-border-subtle bg-surface/75 shadow-subtle backdrop-blur-md transition-all duration-300 hover:border-border-strong hover:shadow-card"
          >
            <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-emerald-500/60 via-teal-500/40 to-transparent" />
            <ul className="divide-y divide-border-subtle p-2">
              {HIGHLIGHTS.map((h) => {
                const Icon = h.icon;
                return (
                  <motion.li
                    key={h.title}
                    variants={item}
                    className="group flex items-start gap-3.5 rounded-xl px-3 py-3 transition-colors hover:bg-elevated/60"
                  >
                    <span
                      className={cn(
                        "relative mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br text-white ring-1 ring-inset ring-white/25 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105",
                        h.tile
                      )}
                    >
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-t-[inherit] bg-gradient-to-b from-white/30 to-transparent"
                      />
                      <Icon className="relative h-4 w-4" strokeWidth={2.2} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-bold text-primary">{h.title}</span>
                      <span className="mt-0.5 block text-xs font-medium leading-relaxed text-text-secondary">
                        {h.body}
                      </span>
                    </span>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>

          <motion.div variants={item} className="grid grid-cols-3 gap-4 border-t border-border-subtle pt-4">
            <div>
              <strong className="block font-mono text-xl font-extrabold text-primary tabular-nums">
                {stats ? formatCount(stats.problems_total) : "—"}
              </strong>
              <span className="text-xs font-medium text-text-muted">Practice problems</span>
            </div>
            <div>
              <strong className="block font-mono text-xl font-extrabold text-primary tabular-nums">
                {stats ? formatCount(stats.languages_total) : "—"}
              </strong>
              <span className="text-xs font-medium text-text-muted">Judge languages</span>
            </div>
            <div>
              <strong className="flex items-center gap-1 font-mono text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                <Trophy className="h-4 w-4 shrink-0" aria-hidden />
                Free
              </strong>
              <span className="text-xs font-medium text-text-muted">Student access</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}
