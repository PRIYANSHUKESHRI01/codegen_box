"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { TalkToTeamModal } from "@/components/marketing-site/TalkToTeamModal";

const TRUST_POINTS = ["Free for students", "Set up by our team", "Proctored and fair"];

/**
 * Hero copy & primary entry doors: generous typographic breathing room, clean hierarchy
 * (semibold/bold display H1 paired with lighter body copy), and balanced above-the-fold spacing.
 */
export function HeroContent() {
  const reduce = useReducedMotion();
  const [demoOpen, setDemoOpen] = useState(false);

  const container = { hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.06 } } };
  const item = {
    hidden: { opacity: 0, y: reduce ? 0 : 10 },
    show: { opacity: 1, y: 0, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const } },
  };

  return (
    <>
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="mx-auto flex max-w-4xl flex-col items-center px-4 pb-8 pt-6 text-center sm:pb-11 sm:pt-10"
      >
        <motion.h1
          variants={item}
          className="mb-5 text-balance text-[clamp(2rem,8vw,2.6rem)] font-bold leading-[1.12] tracking-[-0.032em] text-primary sm:text-[2.85rem] lg:text-[3.3rem]"
        >
          Every student placement-ready.
          <br className="hidden sm:block" />{" "}
          <span className="bg-gradient-to-r from-[#4338ca] via-[#4f46e5] to-[#6366f1] bg-clip-text text-transparent dark:from-white dark:via-zinc-100 dark:to-[#f4a982] sm:inline-block sm:whitespace-nowrap">
            Every drive, one platform.
          </span>
        </motion.h1>

        <motion.p
          variants={item}
          className="mb-7 max-w-[37rem] text-balance text-[15px] font-normal leading-[1.65] text-text-secondary sm:text-[17px]"
        >
          Unite your placement cell and students in one workspace for proctored drives, coding &amp; AI mock interviews,
          weekly rewards, and direct hiring on Mellow Vault.
        </motion.p>

        <motion.div
          variants={item}
          className="mx-auto mb-6 flex w-full max-w-sm flex-col items-center justify-center gap-3 sm:max-w-none sm:flex-row"
        >
          <Button
            variant="primary"
            size="lg"
            rightIcon={<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
            onClick={() => setDemoOpen(true)}
            className="hp-btn-sheen group min-h-[46px] w-full justify-center rounded-xl bg-gradient-to-b from-[#5b52f0] to-[#4338ca] px-6 font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_12px_28px_-8px_rgba(79,70,229,0.5)] transition-all hover:-translate-y-0.5 hover:brightness-105 sm:w-auto"
          >
            Book a demo
          </Button>
          <ButtonLink
            href="/signup"
            variant="secondary"
            size="lg"
            leftIcon={<GraduationCap className="h-4 w-4 text-accent-primary" />}
            className="min-h-[46px] w-full justify-center rounded-xl border-border-strong/90 bg-surface/95 px-5 font-semibold shadow-[0_2px_8px_-2px_rgba(15,23,42,0.06)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-surface sm:w-auto"
          >
            I&apos;m a student
          </ButtonLink>
        </motion.div>

        <motion.ul
          variants={item}
          aria-label="Why teams choose AptRun"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-text-secondary"
        >
          {TRUST_POINTS.map((point, idx) => (
            <li key={point} className="inline-flex items-center gap-1.5">
              {idx > 0 && <span className="mr-2 hidden h-3 w-px bg-border-strong/70 sm:inline-block" aria-hidden="true" />}
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={2.75} aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </motion.ul>
      </motion.div>

      <TalkToTeamModal key={demoOpen ? "open" : "closed"} open={demoOpen} onClose={() => setDemoOpen(false)} defaultAudience="institution" />
    </>
  );
}
