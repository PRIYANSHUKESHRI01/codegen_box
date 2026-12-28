"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  Check,
  FileSpreadsheet,
  Gauge,
  Gift,
  GraduationCap,
  LockOpen,
  Swords,
  TriangleAlert,
  Users2,
} from "lucide-react";
import { LiveCountdown } from "@/components/landing/LiveCountdown";
import { READINESS_INGREDIENTS } from "@/data/landing";
import { formatInr } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { landingFacts } from "@/lib/useLandingData";
import type { LandingContest, LandingDepartment, LandingRewards } from "@/types/landing";

/**
 * TUF-inspired neutral matte workspace modules shared across HeroStage and /colleges, /students, /rewards.
 * Built with restrained charcoal surfaces (#111115 -> #16161b -> #1e1e25), hairline borders, calibrated
 * vertical checklists, and zero layout shifts when embedded in HeroStage's fixed-height viewport.
 */
const PIPELINE = [
  { label: "Import batch", detail: "CSV accounts & emails auto-sent" },
  { label: "Map recruiter", detail: "Company role & drive schedule" },
  { label: "Set eligibility", detail: "Branch, CGPA & backlog gates" },
  { label: "Publish drive", detail: "Live countdown & student alerts" },
  { label: "Track offers", detail: "Branch-wise final placement tally" },
] as const;
const DEFAULT_PIPELINE_STEP = 3;

const RULES = [
  { icon: GraduationCap, label: "Branch", value: "Department & stream filter" },
  { icon: Gauge, label: "CGPA", value: "Minimum cutoff per drive" },
  { icon: TriangleAlert, label: "Backlogs", value: "Active & history cap" },
  { icon: CalendarClock, label: "Batch year", value: "Graduating cohort lock" },
] as const;

const SKETCH_WIDTHS = [86, 71, 58, 44];

/** Brand accent strip helper kept exported for /rewards. */
export function brandBackground(color: string) {
  return { background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 62%, #000))` };
}

export function CardShell({
  children,
  className,
  embedded = false,
}: {
  children: ReactNode;
  className?: string;
  embedded?: boolean;
}) {
  if (embedded) {
    return <div className={cn("relative flex h-full flex-col text-zinc-100", className)}>{children}</div>;
  }

  return (
    <div
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111115] p-4 text-zinc-100 shadow-[0_18px_44px_-24px_rgba(0,0,0,0.85)] sm:p-5",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CampusCard({
  departments,
  loaded,
  embedded = false,
}: {
  departments: LandingDepartment[];
  loaded: boolean;
  embedded?: boolean;
}) {
  const [selectedStep, setSelectedStep] = useState(DEFAULT_PIPELINE_STEP);

  return (
    <CardShell embedded={embedded}>
      {/* Top Document Header */}
      <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.09] bg-[#1a1a20] text-[#f4a982]">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold leading-tight text-white">Placement cell</p>
            <p className="text-[11px] font-medium text-zinc-400">One console for every drive</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 lp-pulse" aria-hidden="true" />
          Live drive
        </span>
      </div>

      {/* TUF-style Split Workspace: Left Rules & Telemetry Specs + Right Numbered Workflow Rail */}
      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
        {/* Left Specification Column */}
        <div className="flex flex-col justify-between gap-3 sm:col-span-6">
          {/* Drive Specification List (key/value pairs like TUF specs) */}
          <div className="rounded-xl border border-white/[0.07] bg-[#16161b] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-400">
                Eligibility, set per drive
              </p>
              <span
                title="Batch from one CSV"
                className="inline-flex shrink-0 items-center gap-1 rounded border border-white/[0.06] bg-[#111115] px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-300"
              >
                <FileSpreadsheet className="h-2.5 w-2.5 text-[#f4a982]" aria-hidden="true" />
                CSV sync
              </span>
            </div>
            <ul className="space-y-1.5">
              {RULES.map(({ icon: Icon, label, value }) => (
                <li
                  key={label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-[#1c1c22] px-2.5 py-1.5"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
                    <Icon className="h-3 w-3 text-[#f4a982]" aria-hidden="true" />
                    {label}
                  </span>
                  <span className="truncate text-[10.5px] text-zinc-400">{value}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Department Readiness Bars */}
          <div className="rounded-xl border border-white/[0.07] bg-[#16161b] p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Readiness by department
              </p>
              <span className="rounded border border-white/[0.08] bg-[#111115] px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-400">
                Preview
              </span>
            </div>
            <ul className="space-y-2">
              {(loaded ? departments.slice(0, 4) : Array.from({ length: 4 }, () => null)).map((d, i) => (
                <li key={d?.code ?? i} className="grid grid-cols-[6rem_1fr] items-center gap-2.5">
                  {d ? (
                    <span className="truncate text-[11px] font-medium text-zinc-300">{d.short}</span>
                  ) : (
                    <span className="h-3 w-16 animate-pulse rounded bg-white/10" aria-hidden="true" />
                  )}
                  <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[#25252e]">
                    <motion.span
                      initial={{ width: 0 }}
                      whileInView={{ width: `${SKETCH_WIDTHS[i]}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.8, delay: 0.15 + i * 0.08, ease: "easeOut" }}
                      className="block h-full rounded-full bg-gradient-to-r from-[#f4a982] to-amber-300"
                    />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right Interactive Workflow Checklist (TUF numbered step rows) */}
        <div className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-[#16161b] p-3 sm:col-span-6">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                Drive execution flow
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                {selectedStep + 1}/{PIPELINE.length}
              </span>
            </div>

            <ol aria-label="A campus drive, step by step" className="space-y-1.5">
              {PIPELINE.map((step, i) => {
                const done = i < selectedStep;
                const active = i === selectedStep;
                return (
                  <li key={step.label}>
                    <button
                      type="button"
                      onClick={() => setSelectedStep(i)}
                      className={cn(
                        "flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f4a982]",
                        active
                          ? "border-white/[0.12] bg-[#23232b]"
                          : "border-transparent bg-transparent hover:bg-white/[0.03]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition-colors",
                          done && "text-emerald-400",
                          active && "bg-zinc-100 text-zinc-950",
                          !done && !active && "border border-white/15 text-zinc-500"
                        )}
                      >
                        {done ? <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block text-xs leading-tight",
                            active ? "font-semibold text-white" : done ? "font-medium text-zinc-300" : "font-medium text-zinc-500"
                          )}
                        >
                          {step.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[10.5px] text-zinc-500">
                          {step.detail}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <p className="mt-2.5 flex items-center gap-1.5 border-t border-white/[0.06] pt-2.5 text-[11px] font-medium text-zinc-400">
            <Users2 className="h-3.5 w-3.5 shrink-0 text-[#f4a982]" aria-hidden="true" />
            Section coordinators see only their own students
          </p>
        </div>
      </div>
    </CardShell>
  );
}

export function TonightCard({
  contest,
  status,
  facts,
  onDone,
  embedded = false,
}: {
  contest: LandingContest | null;
  status: "loading" | "ready" | "error";
  facts: ReturnType<typeof landingFacts>;
  onDone: () => void;
  embedded?: boolean;
}) {
  const live = !!contest?.is_live;

  return (
    <CardShell embedded={embedded}>
      <div className="mb-2.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.09] bg-[#1a1a20] text-[#f4a982]">
            <Swords className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold leading-tight text-white sm:text-sm">AptRun Daily Challenge</p>
            <p className="text-[11px] font-medium text-zinc-400">
              {facts.dailyProblems} problems &middot; {facts.dailyMinutes} min{facts.dailyPoints ? ` · ${facts.dailyPoints} pts` : ""}
            </p>
          </div>
        </div>
        <span className="rounded border border-[#f4a982]/30 bg-[#f4a982]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#f4a982]">
          Rated
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-1.5 rounded-xl border border-white/[0.07] bg-[#16161b] px-3 py-2.5">
        {contest ? (
          <>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              {live && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 lp-pulse" aria-hidden="true" />}
              {live ? "Live now · ends in" : "Time left"}
            </p>
            <LiveCountdown to={live ? contest.ends_at : contest.start_at} onDone={onDone} tone="dark" />
          </>
        ) : status === "loading" ? (
          <div className="space-y-2" aria-hidden="true">
            <div className="h-3 w-20 animate-pulse rounded bg-white/10" />
            <div className="h-10 w-44 animate-pulse rounded-lg bg-white/[0.06]" />
          </div>
        ) : (
          <p className="text-sm font-bold text-white">Every night at {facts.dailyTime}</p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/signup"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
        >
          Play tonight, free
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        {contest?.registered != null && (
          <span className="font-mono text-[11px] font-medium text-zinc-400">
            {contest.registered.toLocaleString("en-IN")} registered
          </span>
        )}
      </div>
    </CardShell>
  );
}

export function RewardsCard({
  rewards,
  status,
  resets,
  onDone,
  embedded = false,
}: {
  rewards: LandingRewards | null;
  status: "loading" | "ready" | "error";
  resets: string;
  onDone: () => void;
  embedded?: boolean;
}) {
  const reduce = useReducedMotion();
  const prizes = rewards?.prizes.slice(0, 2) ?? [];

  return (
    <CardShell embedded={embedded}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.09] bg-[#1a1a20] text-[#f4a982]">
            <Gift className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold leading-tight text-white sm:text-sm">This week&apos;s vouchers</p>
            <p className="text-[11px] font-medium text-zinc-400">For the weekly top ranks</p>
          </div>
        </div>
        {rewards?.live ? (
          <span className="whitespace-nowrap rounded border border-white/[0.08] bg-[#16161b] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
            Resets <LiveCountdown to={rewards.week.resets_at} onDone={onDone} variant="text" />
          </span>
        ) : (
          <span className="rounded border border-white/[0.08] bg-[#16161b] px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
            Every {resets}
          </span>
        )}
      </div>

      {rewards?.live ? (
        <ul className="flex flex-col gap-2">
          {prizes.map((p) => (
            <li
              key={p.rank}
              className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#16161b] p-2 text-zinc-100"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- static export: next/image's optimiser is unavailable */}
              <img
                src={p.logo}
                alt=""
                width={30}
                height={30}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="h-7.5 w-7.5 shrink-0 rounded-md bg-white object-contain p-1"
              />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#f4a982]">Rank #{p.rank}</p>
                <p className="truncate text-xs font-semibold leading-tight text-white">{p.brand}</p>
              </div>
              <p className="shrink-0 rounded border border-white/[0.08] bg-[#111115] px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-white">
                {formatInr(p.amount)}
              </p>
            </li>
          ))}
        </ul>
      ) : status === "loading" ? (
        <div className="flex flex-col gap-2" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-white/[0.06]" />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-white/[0.07] bg-[#16161b] p-2.5">
          <ul className="grid grid-cols-4 gap-1.5" aria-label="Voucher brands">
            {(rewards?.shelf ?? []).slice(0, 8).map((b) => (
              <motion.li
                key={b.key}
                whileHover={reduce ? undefined : { y: -2 }}
                className="flex h-8 items-center justify-center rounded-lg border border-white/10 bg-white p-1"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
                <img
                  src={b.logo}
                  alt={b.brand}
                  title={b.brand}
                  width={22}
                  height={22}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="h-full w-full object-contain"
                />
              </motion.li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] font-medium text-zinc-400">
            This week&apos;s lineup is announced on {resets}.
          </p>
        </div>
      )}

      <Link
        href="/rewards"
        className="mt-auto inline-flex items-center gap-1 pt-2.5 text-xs font-semibold text-[#f4a982] transition-colors hover:text-amber-200 hover:underline underline-offset-4"
      >
        How the rewards work <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </CardShell>
  );
}

export function VaultChip({ bar, compact = false }: { bar: number; compact?: boolean }) {
  const r = 14;
  const c = 2 * Math.PI * r;

  return (
    <Link
      href="#vault"
      className={cn(
        "group flex items-center gap-2.5 rounded-xl border border-emerald-400/25 bg-[#16161b] text-zinc-100 transition-colors hover:border-emerald-400/50 hover:bg-[#1c1c22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400",
        compact ? "p-2.5" : "px-3 py-1.5"
      )}
    >
      <span className="relative h-8 w-8 shrink-0">
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3.5" className="stroke-white/10" />
          <motion.circle
            cx="18"
            cy="18"
            r={r}
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="stroke-emerald-400"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - bar / 100) }}
            transition={{ duration: 1.2, delay: 0.5, ease: "easeOut" }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-emerald-400">
          <LockOpen className="h-3 w-3" aria-hidden="true" />
        </span>
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[11.5px] font-semibold leading-tight text-white">
          Mellow Vault opens at {bar}%
        </span>
        <span className="block truncate text-[10.5px] font-medium text-zinc-400">
          Reach it and employers can find you
        </span>
      </span>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
    </Link>
  );
}

/** The readiness score and the door it opens: a ring that fills to the Vault bar, and what moves the score. For the student-facing pages. */
export function ReadinessCard({ bar }: { bar: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;

  return (
    <CardShell>
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
          <Gauge className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-bold leading-tight text-white">Your readiness</p>
          <p className="text-[11px] font-medium text-zinc-400">One score for everything you do</p>
        </div>
      </div>

      <div className="flex flex-1 items-center gap-4">
        <span className="relative h-[84px] w-[84px] shrink-0">
          <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="44" cy="44" r={r} fill="none" strokeWidth="9" className="stroke-white/10" />
            <motion.circle
              cx="44"
              cy="44"
              r={r}
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              className="stroke-emerald-400"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              whileInView={{ strokeDashoffset: c * (1 - bar / 100) }}
              viewport={{ once: true }}
              transition={{ duration: 1.4, delay: 0.3, ease: "easeOut" }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-emerald-400">
            <LockOpen className="h-5 w-5" aria-hidden="true" />
          </span>
        </span>
        <div>
          <p className="font-mono text-2xl font-black tabular-nums tracking-tight text-white">{bar}%</p>
          <p className="text-xs font-medium leading-snug text-zinc-400">opens Mellow Vault to employers</p>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="What moves your score">
        {READINESS_INGREDIENTS.map((item) => (
          <li
            key={item}
            className="rounded-md border border-white/[0.08] bg-[#16161b] px-2 py-0.5 text-[11px] font-medium text-zinc-300"
          >
            {item}
          </li>
        ))}
      </ul>
    </CardShell>
  );
}
