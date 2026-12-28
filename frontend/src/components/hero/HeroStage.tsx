"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  ArrowRight,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Code2,
  LockOpen,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { CampusCard, RewardsCard, TonightCard, VaultChip } from "@/components/landing/StageCards";
import { PROMISES } from "@/components/landing/StudentPayoff";
import { READINESS_INGREDIENTS } from "@/data/landing";
import { cn } from "@/lib/utils";
import { landingFacts, useLandingData } from "@/lib/useLandingData";

type WorkspaceTab = "drives" | "prep" | "vault";

const WORKSPACE_TABS: {
  id: WorkspaceTab;
  label: string;
  hint: string;
  icon: typeof Briefcase;
}[] = [
  { id: "drives", label: "Drive Console", hint: "Placement cell", icon: Briefcase },
  { id: "prep", label: "Coding & AI Prep", hint: "IDE + interviews", icon: Code2 },
  { id: "vault", label: "Mellow Vault", hint: "Hiring readiness", icon: LockOpen },
];

/** Scroll midpoints inside the sticky runway when jumping directly to a tab by clicking it. */
const TAB_SCROLL_STOPS = [0.04, 0.5, 0.9] as const;

/**
 * Scroll-Driven 3-Pane Workspace Showcase (Apple / Linear / TakeUForward pinned progression):
 *   - Never auto-cycles on a timer; stays fixed on Drive Console until the visitor scrolls or clicks.
 *   - On desktop (`lg+`), scrolling pins the console cleanly under the navbar and steps smoothly through
 *     1) Drive Console -> 2) Coding & AI Prep -> 3) Mellow Vault before releasing into the rest of the page.
 *   - Clicking any module tab immediately switches the view and glides smoothly to its scroll stop.
 */
export function HeroStage() {
  const { data, status, refresh } = useLandingData();
  const reduce = useReducedMotion();
  const uid = useId();
  const facts = landingFacts(data);

  const runwayRef = useRef<HTMLDivElement>(null);
  const ignoreScrollUntilRef = useRef(0);
  const [tab, setTab] = useState<WorkspaceTab>("drives");

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ["start 84px", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    mass: 0.4,
  });

  useMotionValueEvent(smoothProgress, "change", (latest) => {
    if (reduce) return;
    if (typeof window !== "undefined" && window.innerWidth < 1024) return;
    if (Date.now() < ignoreScrollUntilRef.current) return;

    const nextIdx = latest < 0.34 ? 0 : latest < 0.68 ? 1 : 2;
    const nextTab = WORKSPACE_TABS[nextIdx].id;
    setTab((prev) => (prev === nextTab ? prev : nextTab));
  });

  const selectTab = (next: WorkspaceTab) => {
    setTab(next);

    if (typeof window === "undefined" || window.innerWidth < 1024 || !runwayRef.current) return;
    const idx = WORKSPACE_TABS.findIndex((t) => t.id === next);
    if (idx < 0) return;

    const runway = runwayRef.current;
    const stickyTop = 84;
    const runwayTop = runway.getBoundingClientRect().top + window.scrollY - stickyTop;
    const maxTravel = Math.max(0, runway.offsetHeight - window.innerHeight + stickyTop);
    if (maxTravel <= 0) return;

    const targetY = runwayTop + maxTravel * TAB_SCROLL_STOPS[idx];
    ignoreScrollUntilRef.current = Date.now() + 700;
    try {
      window.scrollTo({ top: Math.max(0, targetY), behavior: reduce ? "auto" : "smooth" });
    } catch {
      /* jsdom environments without scrollTo */
    }
  };

  const activeIdx = WORKSPACE_TABS.findIndex((t) => t.id === tab);

  return (
    <div ref={runwayRef} className="relative mx-auto w-full max-w-6xl px-0 sm:px-2 lg:h-[210vh] lg:min-h-[1500px]">
      <div className="lg:sticky lg:top-[84px]">
        {/* Restrained dual-tone horizon aura anchoring the obsidian console onto light/dark pages */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-8 -top-6 bottom-6 -z-10 rounded-[36px] bg-gradient-to-r from-indigo-500/20 via-[#f4a982]/15 to-indigo-500/20 opacity-75 blur-3xl dark:opacity-45"
        />
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.21, 0.47, 0.32, 0.98] }}
          className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0b0b0e] text-zinc-100 shadow-[0_36px_90px_-30px_rgba(0,0,0,0.65)] ring-1 ring-black/10 dark:shadow-[0_38px_100px_-28px_rgba(0,0,0,0.95)]"
        >
          {/* Top specular highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-[#f4a982]/40 to-transparent"
          />

          {/* Application Chrome Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0f0f13] px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              </span>
              <span className="hidden rounded-md border border-white/[0.08] bg-[#16161b] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-zinc-300 sm:inline-block">
                aptrun.com / campus-workspace
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden font-mono text-[10px] text-zinc-500 lg:inline-block">
                Scroll to step · {activeIdx + 1}/3
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#16161b] px-2.5 py-0.5 font-mono text-[10px] text-zinc-300">
                <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                Live contest &amp; voucher feed
              </span>
            </div>
          </div>

          {/* Fixed-height 3-Pane Split Workspace (no jump on scroll/tab transitions) */}
          <div className="grid grid-cols-1 lg:h-[456px] lg:grid-cols-[228px_minmax(0,1fr)_316px] xl:grid-cols-[240px_minmax(0,1fr)_336px]">
            {/* Left Navigation Rail with scroll-linked progress track */}
            <aside className="flex flex-col justify-between gap-3 border-b border-white/[0.07] bg-[#0d0d11] p-3 lg:h-full lg:border-b-0 lg:border-r lg:p-3.5">
              <div>
                <div className="mb-2 hidden items-center justify-between px-2 lg:flex">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                    Platform modules
                  </p>
                  <span className="font-mono text-[10px] text-zinc-500">0{activeIdx + 1}/03</span>
                </div>

                <div className="relative flex items-stretch gap-2">
                  {/* Scroll-linked vertical progress rail (desktop) */}
                  <div
                    aria-hidden="true"
                    className="relative hidden w-[3px] shrink-0 overflow-hidden rounded-full bg-white/[0.08] lg:block"
                  >
                    <motion.div
                      className="w-full origin-top rounded-full bg-gradient-to-b from-[#f4a982] to-amber-300"
                      style={{ height: "100%", scaleY: reduce ? (activeIdx + 1) / 3 : smoothProgress }}
                    />
                  </div>

                  <nav aria-label="Product workspace preview" className="grid flex-1 grid-cols-3 gap-1.5 lg:grid-cols-1 lg:gap-1.5">
                    {WORKSPACE_TABS.map(({ id, label, hint, icon: Icon }) => {
                      const active = tab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => selectTab(id)}
                          aria-pressed={active}
                          className={cn(
                            "relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a982] lg:px-2.5 lg:py-2.5",
                            active ? "text-[#0b0b0e]" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId={`hero-nav-${uid}`}
                              transition={{ type: "spring", stiffness: 420, damping: 34 }}
                              className="absolute inset-0 rounded-xl bg-[#f4a982] shadow-[0_6px_20px_-8px_rgba(244,169,130,0.65)]"
                            />
                          )}
                          <span
                            className={cn(
                              "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors",
                              active
                                ? "border-black/15 bg-black/10 text-[#0b0b0e]"
                                : "border-white/[0.08] bg-[#16161b] text-zinc-400"
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span className="relative z-10 min-w-0 flex-1">
                            <span className="block truncate text-[11px] font-bold leading-tight sm:text-xs">{label}</span>
                            <span
                              className={cn(
                                "hidden truncate text-[10px] font-medium lg:block",
                                active ? "text-[#0b0b0e]/75" : "text-zinc-500"
                              )}
                            >
                              {hint}
                            </span>
                          </span>
                          {active && <ArrowRight className="relative z-10 hidden h-3.5 w-3.5 shrink-0 lg:block" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              </div>

              <VaultChip bar={facts.vaultBar} compact />
            </aside>

            {/* Center Interactive Canvas (fixed height across all tabs) */}
            <div className="min-w-0 bg-[#111115] p-4 sm:p-5 lg:h-full lg:overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                {tab === "drives" && (
                  <motion.div
                    key="drives"
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full"
                  >
                    <CampusCard embedded departments={data?.departments ?? []} loaded={status !== "loading"} />
                  </motion.div>
                )}

                {tab === "prep" && (
                  <motion.div
                    key="prep"
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full"
                  >
                    <CodingAiPreview />
                  </motion.div>
                )}

                {tab === "vault" && (
                  <motion.div
                    key="vault"
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full"
                  >
                    <VaultPreview bar={facts.vaultBar} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Right Live Telemetry Rail (Daily Challenge + Weekly Rewards) */}
            <div className="flex flex-col divide-y divide-white/[0.07] border-t border-white/[0.07] bg-[#0e0e12] lg:h-full lg:border-l lg:border-t-0">
              <div className="flex-1 p-4">
                <TonightCard embedded contest={data?.contest ?? null} status={status} facts={facts} onDone={refresh} />
              </div>
              <div className="flex-1 p-4">
                <RewardsCard embedded rewards={data?.rewards ?? null} status={status} resets={facts.weekResets} onDone={refresh} />
              </div>
            </div>
          </div>

          {/* Bottom Console Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-[#0b0b0e] px-4 py-2 text-[11px] text-zinc-500 sm:px-5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Proctored assessment sandbox
            </span>
            <p className="text-[10.5px] font-medium text-zinc-500">
              Tonight&apos;s contest and this week&apos;s vouchers are live. Workspace views shown as previews.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/* ------------------------------ Center Canvas Interactive Previews (TUF Split Layout) ------------------------------ */

const PREP_CHECKLIST = [
  "Clarify problem constraints",
  "Optimize time & space complexity",
  "Pass hidden judge test cases",
  "Voice mock follow-up questions",
  "Written AI rubric review",
] as const;

function CodingAiPreview() {
  return (
    <div className="flex h-full flex-col justify-between text-zinc-100">
      <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.09] bg-[#1a1a20] text-[#f4a982]">
            <Terminal className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold leading-tight text-white">Practice Arena &amp; AI Interview</p>
            <p className="text-[11px] font-medium text-zinc-400">Code execution paired with live voice rubric</p>
          </div>
        </div>
        <span className="rounded border border-white/[0.08] bg-[#16161b] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
          Preview
        </span>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="flex flex-col justify-between gap-3 sm:col-span-6">
          <div className="flex-1 overflow-hidden rounded-xl border border-white/[0.07] bg-[#0c0c10]">
            <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#16161b] px-3 py-1.5 font-mono text-[10px] text-zinc-400">
              <span>solution.py</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Tests passed
              </span>
            </div>
            <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-[1.65] text-zinc-300">
              <code>
                <span className="text-[#f4a982]">def</span> <span className="text-white">max_subarray</span>(nums):
                {"\n"}  best = cur = nums[<span className="text-amber-300">0</span>]
                {"\n"}  <span className="text-[#f4a982]">for</span> x <span className="text-[#f4a982]">in</span> nums[<span className="text-amber-300">1</span>:]:
                {"\n"}    cur = <span className="text-emerald-300">max</span>(x, cur + x)
                {"\n"}    best = <span className="text-emerald-300">max</span>(best, cur)
                {"\n"}  <span className="text-[#f4a982]">return</span> best
              </code>
            </pre>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#16161b] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                <Bot className="h-3.5 w-3.5 text-[#f4a982]" aria-hidden="true" />
                AI rubric axes
              </span>
              <span className="text-[10px] text-zinc-500">Reviewable feedback</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {["DSA depth", "Edge cases", "Clarity"].map((axis) => (
                <div key={axis} className="rounded-lg border border-white/[0.06] bg-[#1c1c22] px-2 py-1.5">
                  <p className="truncate text-[10.5px] font-medium text-zinc-200">{axis}</p>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#2a2a33]">
                    <span className="block h-full w-4/5 rounded-full bg-[#f4a982]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-[#16161b] p-3 sm:col-span-6">
          <div>
            <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              Round readiness steps
            </p>
            <ul className="space-y-1.5">
              {PREP_CHECKLIST.map((step, idx) => {
                const done = idx < 2;
                const active = idx === 2;
                return (
                  <li
                    key={step}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg border px-2.5 py-2",
                      active ? "border-white/[0.12] bg-[#23232b]" : "border-transparent"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                        done && "text-emerald-400",
                        active && "bg-zinc-100 text-zinc-950",
                        !done && !active && "border border-white/15 text-zinc-500"
                      )}
                    >
                      {done ? <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" /> : idx + 1}
                    </span>
                    <span
                      className={cn(
                        "text-xs",
                        active ? "font-semibold text-white" : done ? "font-medium text-zinc-300" : "font-medium text-zinc-500"
                      )}
                    >
                      {step}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <Link
            href="/students"
            className="mt-2.5 inline-flex items-center gap-1 border-t border-white/[0.06] pt-2.5 text-xs font-semibold text-[#f4a982] hover:underline underline-offset-4"
          >
            Explore student workspace <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function VaultPreview({ bar }: { bar: number }) {
  return (
    <div className="flex h-full flex-col justify-between text-zinc-100">
      <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
            <LockOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold leading-tight text-white">Mellow Vault Discovery</p>
            <p className="text-[11px] font-medium text-zinc-400">Consent-first employer discovery at {bar}% readiness</p>
          </div>
        </div>
        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
          Bar: {bar}%
        </span>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="flex flex-col justify-between gap-3 sm:col-span-6">
          <div className="rounded-xl border border-white/[0.07] bg-[#16161b] p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Unified readiness gate</span>
              <span className="font-mono text-[11px] text-emerald-400">{bar}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#25252e]">
              <div className="h-full rounded-full bg-gradient-to-r from-[#f4a982] to-emerald-400" style={{ width: `${bar}%` }} />
            </div>
            <p className="mt-2.5 text-[11.5px] leading-relaxed text-zinc-400">
              Your practice, mocks, soft skills, and daily contests combine into one score. Clear {bar}% to unlock direct employer invites.
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#16161b] p-3">
            <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              Student control guarantees
            </p>
            <ul className="space-y-1.5">
              {PROMISES.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-[#1c1c22] px-2.5 py-1.5 text-xs text-zinc-200">
                  <Icon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-[#16161b] p-3 sm:col-span-6">
          <div>
            <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              What moves your score
            </p>
            <ul className="space-y-1.5">
              {READINESS_INGREDIENTS.map((item, i) => (
                <li
                  key={item}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-2.5 py-2",
                    i === 0 ? "border-white/[0.12] bg-[#23232b]" : "border-transparent"
                  )}
                >
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200">
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    {item}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">Tracked</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="#vault"
            className="mt-2.5 inline-flex items-center gap-1 border-t border-white/[0.06] pt-2.5 text-xs font-semibold text-emerald-400 hover:underline underline-offset-4"
          >
            Try the interactive readiness slider below <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
