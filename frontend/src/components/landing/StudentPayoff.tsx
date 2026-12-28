"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  EyeOff,
  Gift,
  Lock,
  LockOpen,
  ShieldCheck,
  Trophy,
  UserCheck,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { LiveCountdown } from "@/components/landing/LiveCountdown";
import { Reveal } from "@/components/landing/Reveal";
import { MELLOW_VAULT_SITE, READINESS_INGREDIENTS } from "@/data/landing";
import { formatInr } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { landingFacts, useLandingData } from "@/lib/useLandingData";

export const PROMISES = [
  { icon: UserCheck, label: "Opt-in only" },
  { icon: EyeOff, label: "Hide any time" },
  { icon: ShieldCheck, label: "Decline any company" },
] as const;

/**
 * Dual student-outcome console: Weekly Leaderboard Rewards on the left, Mellow Vault Readiness Gate on the right.
 * Built with restrained neutral-graphite surfaces, razor-thin hairline borders, and focused interactive states
 * so both cards read like native product panels rather than heavy marketing banners.
 */
export function StudentPayoff() {
  return (
    <section
      aria-labelledby="payoff-heading"
      className="relative scroll-mt-16 border-t border-border-subtle bg-background py-14 sm:py-20"
    >
      <Container size="xl">
        {/* Editorial split header */}
        <Reveal className="mb-8 flex flex-col gap-3 sm:mb-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="mb-2.5 inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-[#f4a982]" aria-hidden="true" />
              For students
            </span>
            <h2
              id="payoff-heading"
              className="text-balance text-[1.75rem] font-bold leading-[1.12] tracking-[-0.03em] text-primary sm:text-[2.25rem]"
            >
              Something to play for. Somewhere to go.
            </h2>
          </div>
          <p className="max-w-md text-sm font-medium leading-relaxed text-text-secondary lg:text-right">
            Weekly rewards keep practice consistent. Mellow Vault turns your readiness into real interview invites.
          </p>
        </Reveal>

        <div className="grid items-stretch gap-5 lg:grid-cols-2 lg:gap-6">
          <Reveal className="h-full min-w-0">
            <RewardsCard />
          </Reveal>
          <Reveal delay={0.07} className="h-full min-w-0">
            <VaultCard />
          </Reveal>
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------------------ rewards ------------------------------------------- */

function RewardsCard() {
  const reduce = useReducedMotion();
  const listUid = useId();
  const { data, status, refresh } = useLandingData();
  const facts = landingFacts(data);
  const rewards = data?.rewards ?? null;
  const contest = data?.contest ?? null;
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      title: "Play the nightly contest",
      meta: `${facts.dailyTime} · ${facts.dailyMinutes} min`,
      body: `${facts.dailyProblems} rated problems every evening.`,
    },
    {
      title: "Climb the weekly board",
      meta: `${facts.weekResets}–Sun`,
      body: `Resets from zero each ${facts.weekResets}.`,
    },
    {
      title: "Win vouchers",
      meta: "Weekly drop",
      body: "Top finishers claim the week's vouchers.",
    },
  ];

  return (
    <article
      id="rewards"
      aria-labelledby="rewards-heading"
      className="flex h-full scroll-mt-24 flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#101013] p-5 text-zinc-100 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.65)] sm:p-6"
    >
      <div>
        {/* Top bar: subtle label + live clock */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[#f4a982]/30 bg-[#f4a982]/10 text-[#f4a982]">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              Weekly rewards
            </span>
          </div>

          {rewards?.live ? (
            <div className="inline-flex items-center gap-2 rounded-md border border-white/[0.08] bg-[#17171c] px-2.5 py-1 text-[11px] font-medium text-zinc-300">
              <span className="text-zinc-500">Resets in</span>
              <LiveCountdown to={rewards.week.resets_at} onDone={refresh} variant="text" className="font-mono font-semibold text-zinc-100" />
            </div>
          ) : contest ? (
            <div className="inline-flex items-center gap-2 rounded-md border border-white/[0.08] bg-[#17171c] px-2.5 py-1 text-[11px] font-medium text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-[#f4a982]" aria-hidden="true" />
              {contest.is_live ? (
                <span className="font-mono font-semibold text-zinc-100">Daily Challenge live</span>
              ) : (
                <>
                  <span className="text-zinc-500">Tonight</span>
                  <LiveCountdown to={contest.start_at} onDone={refresh} variant="text" className="font-mono font-semibold text-zinc-100" />
                </>
              )}
            </div>
          ) : null}
        </div>

        {/* Title & subtitle */}
        <div className="mt-4">
          <h3 id="rewards-heading" className="text-balance text-xl font-bold leading-snug tracking-[-0.02em] text-white sm:text-[1.4rem]">
            Top the weekly leaderboard. <span className="text-[#f4a982]">Win vouchers.</span>
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
            Every student competes on one shared board—the week&apos;s top rankers earn gift vouchers from brands they already use.
          </p>
        </div>

        {/* Inner product workspace frame (2-part matte console) */}
        <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.08] bg-[#151519]">
          {/* Interactive step sequence (TUF-style clean active row highlight) */}
          <ol className="divide-y divide-white/[0.06] p-2">
            {steps.map((step, idx) => {
              const isSelected = activeStep === idx;
              return (
                <li key={step.title}>
                  <button
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className="relative flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a982]/60"
                  >
                    {isSelected && (
                      <motion.span
                        layoutId={`reward-step-${listUid}`}
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg border border-white/[0.08] bg-[#212127]"
                      />
                    )}
                    <span
                      className={cn(
                        "relative z-10 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-colors",
                        isSelected
                          ? "bg-[#f4a982] text-[#101013]"
                          : "border border-white/15 bg-[#1b1b20] text-zinc-400"
                      )}
                    >
                      {idx + 1}
                    </span>
                    <div className="relative z-10 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={cn("text-xs font-semibold sm:text-[13px]", isSelected ? "text-white" : "text-zinc-300")}>
                          {step.title}
                        </span>
                        <span className="font-mono text-[10px] font-medium text-zinc-500">{step.meta}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">{step.body}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Lower docked voucher / brand shelf */}
          <div className="border-t border-white/[0.07] bg-[#121216] p-3.5 sm:p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h4 className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                <Gift className="h-3.5 w-3.5 text-[#f4a982]" aria-hidden="true" />
                On offer this week
              </h4>
              {rewards?.participants != null ? (
                <span className="font-mono text-[11px] text-zinc-400">
                  {rewards.participants.toLocaleString("en-IN")} on board
                </span>
              ) : (
                <span className="font-mono text-[11px] text-zinc-500">Every {facts.weekResets}</span>
              )}
            </div>

            {rewards?.live ? (
              <ol className="grid gap-2 sm:grid-cols-2">
                {rewards.prizes.map((p) => (
                  <li
                    key={p.rank}
                    className="flex items-center gap-2.5 rounded-lg border border-white/[0.08] bg-[#1a1a20] p-2.5 transition-colors hover:border-white/15"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- static export: next/image's optimiser is unavailable */}
                    <img
                      src={p.logo}
                      alt=""
                      width={34}
                      height={34}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="h-8 w-8 shrink-0 rounded-md bg-white object-contain p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#f4a982]">
                        Rank #{p.rank}
                      </div>
                      <div className="truncate text-xs font-semibold text-white">{p.brand}</div>
                      <div className="truncate text-[11px] text-zinc-400">{p.tagline}</div>
                    </div>
                    <div className="shrink-0 rounded-md border border-white/[0.08] bg-[#111115] px-2 py-1 font-mono text-xs font-bold tabular-nums text-zinc-100">
                      {formatInr(p.amount)}
                    </div>
                  </li>
                ))}
              </ol>
            ) : status === "loading" ? (
              <div className="grid gap-2 sm:grid-cols-2" aria-hidden="true">
                {[0, 1].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-white/[0.06]" />
                ))}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-zinc-400">
                This week&apos;s vouchers are announced on {facts.weekResets}, featuring brands from the shelf below.
              </p>
            )}

            {rewards && rewards.shelf.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  The shelf
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {rewards.shelf.map((b, i) => (
                    <motion.div
                      key={b.key}
                      initial={reduce ? false : { opacity: 0, y: 4 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.22, delay: i * 0.025 }}
                      whileHover={reduce ? undefined : { y: -2 }}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white p-1 shadow-sm"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
                      <img
                        src={b.logo}
                        alt={b.brand}
                        title={b.brand}
                        width={20}
                        height={20}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="h-full w-full object-contain"
                      />
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer actions */}
      <div className="mt-5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/signup"
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-zinc-100 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 sm:text-sm"
          >
            Join free and play tonight
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/rewards"
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
          >
            How the rewards work, and the rules
            <ArrowRight className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
          </Link>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
          Brand names and logos belong to their owners and appear only to show the kind of voucher on offer. AptRun is not affiliated with, or endorsed by, any of them.
        </p>
      </div>
    </article>
  );
}

/* ------------------------------------------- vault -------------------------------------------- */

function VaultCard() {
  const facts = landingFacts(useLandingData().data);

  return (
    <article
      id="vault"
      aria-labelledby="vault-heading"
      className="flex h-full scroll-mt-24 flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#101013] p-5 text-zinc-100 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.65)] sm:p-6"
    >
      <div>
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-4">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              Mellow Vault · Get hired
            </span>
          </div>

          <span className="rounded-md border border-white/[0.08] bg-[#17171c] px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-300">
            Gate: {facts.vaultBar}%
          </span>
        </div>

        {/* Title & subtitle */}
        <div className="mt-4">
          <h3 id="vault-heading" className="text-balance text-xl font-bold leading-snug tracking-[-0.02em] text-white sm:text-[1.4rem]">
            Reach {facts.vaultBar}% readiness. <span className="text-emerald-400">Unlock Mellow Vault.</span>
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
            Mellow Vault is where employers already hire. Cross {facts.vaultBar}% and teams can find and invite you, while you stay in control.
          </p>
        </div>

        <div className="mt-5">
          <VaultSimulator bar={facts.vaultBar} />
        </div>

        {/* Clean check strip */}
        <ul className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label="You stay in control">
          {PROMISES.map(({ icon: PromiseIcon, label }) => (
            <li key={label} className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
              <PromiseIcon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>

      {/* Footer actions */}
      <div className="mt-5 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/signup"
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-zinc-100 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 sm:text-sm"
          >
            Create student account
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <a
            href={MELLOW_VAULT_SITE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#18181d] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-[#202026] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 sm:text-sm"
          >
            Visit Mellow Vault
            <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link href="/vault" className="inline-flex items-center gap-1 font-medium text-zinc-300 transition-colors hover:text-white">
            How Mellow Vault works <ArrowRight className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
          </Link>
          <span className="text-[11px] text-zinc-500">
            Expert &amp; campus plans ·{" "}
            <Link href="/pricing" className="font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline">
              See plans
            </Link>
          </span>
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------- simulator ---------------------------------------- */

/** Width of the slider's thumb in px (see `.lp-range` in globals.css). Needed to line the fill and the Vault line up with it. */
const THUMB_PX = 26;

/** Interactive readiness simulator: drag the slider to see Mellow Vault lock and unlock at the server's bar. */
export function VaultSimulator({ bar }: { bar: number }) {
  const reduce = useReducedMotion();
  const sliderId = useId();
  const [score, setScore] = useState(() => Math.max(0, bar - 8));
  const open = score >= bar;
  const needed = Math.max(0, bar - score);

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#151519]">
      {/* Upper metric & slider area */}
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <label htmlFor={sliderId} className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              Your readiness score
            </label>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span
                className={cn(
                  "font-mono text-3xl font-bold tabular-nums tracking-tight transition-colors duration-200",
                  open ? "text-emerald-400" : "text-white"
                )}
              >
                {score}%
              </span>
              <span className="text-[11px] text-zinc-500">
                {open ? "Ready for discovery" : `${needed}% away`}
              </span>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={open ? "unlocked" : "locked"}
              initial={reduce ? false : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -3 }}
              transition={{ duration: 0.14 }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold",
                open
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400"
                  : "border-white/10 bg-[#1e1e24] text-zinc-300"
              )}
            >
              {open ? <LockOpen className="h-3.5 w-3.5" aria-hidden="true" /> : <Lock className="h-3.5 w-3.5 text-[#f4a982]" aria-hidden="true" />}
              {open ? "Unlocked" : "Locked"}
            </motion.span>
          </AnimatePresence>
        </div>

        {/* Scrubber track */}
        <div className="relative mt-4 pb-6">
          <input
            id={sliderId}
            type="range"
            min={0}
            max={100}
            step={1}
            value={score}
            onChange={(e) => setScore(Number(e.target.value))}
            aria-valuetext={`${score} percent readiness. Mellow Vault is ${open ? "unlocked" : "locked"}.`}
            className="lp-range"
            style={
              {
                "--lp-fill": `calc(${score}% + ${(0.5 - score / 100) * THUMB_PX}px)`,
                "--lp-a": open ? "#10b981" : "#f4a982",
                "--lp-b": open ? "#34d399" : "#f59e0b",
              } as React.CSSProperties
            }
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[-3px] flex flex-col items-center"
            style={{ left: `calc(${bar}% + ${(0.5 - bar / 100) * THUMB_PX}px)`, transform: "translateX(-50%)" }}
          >
            <span className={cn("h-8 w-0.5 rounded-full transition-colors", open ? "bg-emerald-400" : "bg-zinc-300")} />
            <span className={cn("mt-1 whitespace-nowrap font-mono text-[10px] font-semibold uppercase tracking-wider", open ? "text-emerald-400" : "text-zinc-400")}>
              Vault opens at {bar}%
            </span>
          </div>
        </div>

        {/* Live gate status strip */}
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "mt-1 flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors duration-200",
            open ? "border-emerald-500/30 bg-emerald-500/[0.08]" : "border-white/[0.08] bg-[#1a1a20]"
          )}
        >
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors",
              open ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-400" : "border-white/10 bg-[#23232a] text-zinc-400"
            )}
          >
            {open ? <Check className="h-4 w-4" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">
              {open ? "Mellow Vault is unlocked" : "Mellow Vault is locked"}
            </p>
            <p className="text-[11px] leading-snug text-zinc-400">
              {open
                ? "Employers hiring on Mellow Vault can now find you, as soon as you give your consent."
                : `${needed} more ${needed === 1 ? "point" : "points"} to open it. Keep practising and it opens on its own.`}
            </p>
          </div>
        </div>
      </div>

      {/* Lower docked score contributors strip */}
      <div className="border-t border-white/[0.07] bg-[#121216] px-4 py-3">
        <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
          What moves your score
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {READINESS_INGREDIENTS.map((item) => (
            <li
              key={item}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.07] bg-[#1b1b21] px-2 py-0.5 text-[11px] font-medium text-zinc-300"
            >
              <Check className="h-3 w-3 text-emerald-500/80" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
