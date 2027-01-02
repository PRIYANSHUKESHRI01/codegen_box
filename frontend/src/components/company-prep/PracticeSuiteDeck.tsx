"use client";

import Link from "next/link";
import type { CSSProperties, MouseEvent } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Brain,
  Code2,
  Cpu,
  Headphones,
  ListChecks,
  MessagesSquare,
  Mic,
  ShieldCheck,
  Sparkles,
  Timer,
  Volume2,
} from "lucide-react";
import { hpEase } from "@/components/portal/kit";
import {
  companyPracticeHref,
  filterQuestionsByTrack,
  isQuestionPracticed,
  summarizePracticeProgress,
} from "@/lib/companyPrepPractice";
import { cn } from "@/lib/utils";
import type { CompanyPrepDetail } from "@/types/companyPrep";

function trackPointer(e: MouseEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

interface RoundCardProps {
  accentRgb: string;
  topBarClass: string;
  iconBgClass: string;
  badgeClass: string;
  hoverBorderClass: string;
  hoverShadowClass: string;
  icon: typeof Cpu;
  badge: string;
  eyebrow: string;
  title: string;
  description: string;
  primaryHref: string;
  primaryIcon: typeof Timer;
  primaryLabel: string;
  primaryClass: string;
  secondaryHref?: string;
  secondaryIcon?: typeof Brain;
  secondaryLabel?: string;
  secondaryBadge?: string | null;
  index: number;
}

function RoundCard({
  accentRgb,
  topBarClass,
  iconBgClass,
  badgeClass,
  hoverBorderClass,
  hoverShadowClass,
  icon: Icon,
  badge,
  eyebrow,
  title,
  description,
  primaryHref,
  primaryIcon: PrimaryIcon,
  primaryLabel,
  primaryClass,
  secondaryHref,
  secondaryIcon: SecondaryIcon,
  secondaryLabel,
  secondaryBadge,
  index,
}: RoundCardProps) {
  const style = { "--card-rgb": accentRgb } as CSSProperties;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: hpEase, delay: 0.06 + index * 0.055 }}
      onMouseMove={trackPointer}
      style={style}
      className={cn(
        "group/card relative flex h-full flex-col justify-between gap-4 overflow-hidden rounded-[22px] border border-border-subtle bg-surface p-5",
        "shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_24px_-16px_rgba(15,23,42,0.14)]",
        "transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "hover:-translate-y-1.5",
        hoverBorderClass,
        hoverShadowClass
      )}
    >
      {/* Top accent hairline */}
      <span aria-hidden className={cn("absolute inset-x-0 top-0 h-[3px] opacity-85 transition-opacity group-hover/card:opacity-100", topBarClass)} />

      {/* Pointer spotlight */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100 bg-[radial-gradient(280px_circle_at_var(--mx,50%)_var(--my,0%),rgb(var(--card-rgb)/0.11),transparent_65%)]"
      />

      <div className="relative z-10 space-y-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <span
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-md ring-1 ring-inset ring-white/25 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:-rotate-3 group-hover/card:scale-110",
              iconBgClass
            )}
          >
            <Icon className="h-5 w-5" aria-hidden />
          </span>

          <span className={cn("tabular rounded-full px-2.5 py-1 text-3xs font-extrabold ring-1 ring-inset", badgeClass)}>
            {badge}
          </span>
        </div>

        <div className="space-y-1">
          <span className="block text-3xs font-extrabold uppercase tracking-[0.1em] text-text-muted">{eyebrow}</span>
          <h3 className="text-sm font-extrabold tracking-tight text-primary">{title}</h3>
          <p className="text-xs leading-relaxed text-text-secondary">{description}</p>
        </div>
      </div>

      <div className="relative z-10 space-y-2 border-t border-border-subtle/70 pt-3.5">
        <Link
          href={primaryHref}
          className={cn(
            "hp-btn-sheen group/btn flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]",
            primaryClass
          )}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <PrimaryIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{primaryLabel}</span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover/btn:translate-x-1" aria-hidden />
        </Link>

        {secondaryHref && SecondaryIcon && secondaryLabel && (
          <Link
            href={secondaryHref}
            className="group/sec flex w-full items-center justify-between gap-2 rounded-xl border border-border-strong bg-elevated/45 px-3.5 py-2 text-2xs font-bold text-primary transition-all duration-200 hover:border-[rgb(var(--card-rgb)/0.45)] hover:bg-surface hover:shadow-subtle active:scale-[0.98]"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <SecondaryIcon className="h-3.5 w-3.5 shrink-0 text-[rgb(var(--card-rgb))]" aria-hidden />
              <span className="truncate">{secondaryLabel}</span>
            </span>
            {secondaryBadge ? (
              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-3xs font-extrabold text-emerald-700 dark:text-emerald-300">
                {secondaryBadge}
              </span>
            ) : (
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform duration-200 group-hover/sec:translate-x-0.5 group-hover/sec:text-primary" aria-hidden />
            )}
          </Link>
        )}
      </div>
    </motion.div>
  );
}

export function PracticeSuiteDeck({
  companySlug,
  companyName,
  questions,
  practiceSuite,
}: {
  companySlug: string;
  companyName: string;
  questions: CompanyPrepDetail["prep_questions"];
  recommendedProblems?: CompanyPrepDetail["recommended_problems"];
  practiceSuite: NonNullable<CompanyPrepDetail["practice_suite"]>;
  returnTo?: string;
}) {
  const stats = summarizePracticeProgress(questions);

  const techQuestions = filterQuestionsByTrack(questions, "technical");
  const commQuestions = filterQuestionsByTrack(questions, "communication");
  const hrQuestions = filterQuestionsByTrack(questions, "hr");

  const hasCommRound = commQuestions.length > 0;
  // For companies without a separate verbal/communication round (e.g. LTIMindtree),
  // split Card 1 into Quantitative/Logical Aptitude and Card 3 into Pseudocode & CS Core so all 4 cards carry live questions.
  const ltiAptQuestions = techQuestions.filter((q) => q.category === "Aptitude");
  const ltiTechQuestions = techQuestions.filter((q) => q.category !== "Aptitude");
  const ltiTechRound = ltiTechQuestions[0]?.round_name ?? null;
  const ltiAptRound = ltiAptQuestions[0]?.round_name ?? null;

  const hasAptitudeInTech = techQuestions.some((q) => q.category === "Aptitude");
  const card1Questions = hasCommRound || ltiAptQuestions.length === 0 ? techQuestions : ltiAptQuestions;
  const card1Practiced = card1Questions.filter(isQuestionPracticed).length;
  const card1Title =
    companySlug === "accenture"
      ? "Cognitive & Technical Tests"
      : !hasCommRound && ltiAptQuestions.length > 0
        ? "Quantitative & Logical"
        : hasAptitudeInTech
          ? "Aptitude & Technical Tests"
          : "Technical & Pseudocode";
  const techSetCount = new Set(card1Questions.map((q) => q.set_number ?? 1)).size;
  const codingSetCount = new Set(filterQuestionsByTrack(questions, "coding").map((q) => q.set_number ?? 1)).size;
  const commSetCount = new Set((!hasCommRound ? ltiTechQuestions : commQuestions).map((q) => q.set_number ?? 1)).size;
  const hrSetCount = new Set(hrQuestions.map((q) => q.set_number ?? 1)).size;
  const card1Desc =
    companySlug === "accenture" && techSetCount > 1
      ? `Practice ${techSetCount} year-wise paper sets (${card1Questions.length} English, reasoning, MS Office, cloud & pseudocode MCQs).`
      : techSetCount > 1
        ? `Practice ${techSetCount} year-wise paper sets (${card1Questions.length} real ${companyName} aptitude, reasoning & technical MCQs).`
        : !hasCommRound && ltiAptQuestions.length > 0
          ? `Browse all ${card1Questions.length} quantitative & logical reasoning PYQs first, or take a timed practice drill.`
          : `Browse all ${card1Questions.length} aptitude, pseudocode & CS MCQs first, then solve any question step-by-step.`;

  const softSkill = practiceSuite.soft_skill_set;
  const speakingPrompts = practiceSuite.speaking_prompts ?? [];

  const isWctCompany = commQuestions.some((q) => (q.round_name ?? "").toLowerCase().includes("wct"));
  const isVersantCompany = commQuestions.some(
    (q) =>
      (q.round_name ?? "").toLowerCase().includes("versant") ||
      (q.question ?? "").toLowerCase().includes("speechx") ||
      (q.question ?? "").trim().startsWith("[")
  );

  const card3Badge = !hasCommRound
    ? `${ltiTechQuestions.filter(isQuestionPracticed).length}/${ltiTechQuestions.length} solved`
    : speakingPrompts.length > 0
      ? `${commQuestions.length} PYQs + ${speakingPrompts.length} AI`
      : `${commQuestions.filter(isQuestionPracticed).length}/${commQuestions.length} practiced`;

  const card3Eyebrow = !hasCommRound
    ? "Round 3 · CS Core"
    : isWctCompany
      ? "Round 3 · Essay Writing"
      : isVersantCompany
        ? "Round 3 · Versant / Voice"
        : "Round 3 · Verbal";

  const card3Title = !hasCommRound
    ? "Pseudocode & CS Core"
    : isWctCompany
      ? "Written Communication (WCT)"
      : isVersantCompany
        ? companySlug === "tech-mahindra"
          ? "SpeechX & Conversational"
          : "Communication (Versant)"
        : companySlug === "capgemini"
          ? "English Communication"
          : "Verbal Ability";

  const card3Description = !hasCommRound
    ? `Browse all ${ltiTechQuestions.length} C debugging, SQL query & CS Core PYQs and check your solutions.`
    : isWctCompany
      ? `Browse all ${commQuestions.length} real WCT essay prompts, draft 200-300 word essays, and compare with model answers.`
      : isVersantCompany
        ? `Inspect all ${commQuestions.length} spoken, reading, sentence-build & fluency prompts before practicing aloud.`
        : `Browse all ${commQuestions.length} grammar, reading & verbal reasoning PYQs and verify every option.`;

  const card3PrimaryHref = !hasCommRound
    ? companyPracticeHref(companySlug, {
        track: "technical",
        round: ltiTechRound,
        mode: "practice",
        proctored: true,
        lockRound: true,
      })
    : companyPracticeHref(companySlug, {
        track: "communication",
        mode: "practice",
        proctored: true,
        lockRound: true,
      });

  const card3PrimaryLabel = !hasCommRound
    ? commSetCount > 1
      ? `View ${commSetCount} CS Core Sets (${ltiTechQuestions.length})`
      : `View CS Core PYQs (${ltiTechQuestions.length})`
    : isWctCompany
      ? commSetCount > 1
        ? `View ${commSetCount} WCT Sets (${commQuestions.length})`
        : `View WCT Prompts (${commQuestions.length})`
      : isVersantCompany
        ? commSetCount > 1
          ? `View ${commSetCount} Versant Sets (${commQuestions.length})`
          : `View Versant PYQs (${commQuestions.length})`
        : commSetCount > 1
          ? `View ${commSetCount} Verbal Sets (${commQuestions.length})`
          : `View Verbal PYQs (${commQuestions.length})`;

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: hpEase, delay: 0.05 }}
      aria-labelledby="practice-suite-heading"
      className="relative overflow-hidden rounded-[28px] border border-[rgb(var(--brand-rgb)/0.25)] bg-surface p-5 shadow-[var(--hp-edge),var(--hp-shadow)] sm:p-7"
    >
      {/* Ambient backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_75%_at_100%_0%,rgb(var(--brand-rgb)/0.11),transparent_65%),radial-gradient(45%_70%_at_0%_100%,rgba(99,102,241,0.08),transparent_65%)]"
      />

      <div className="relative space-y-6">
        {/* Header & mastery bar */}
        <div className="flex flex-col gap-4 border-b border-border-subtle/80 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgb(var(--brand-rgb)/0.12)] px-3 py-1 text-3xs font-extrabold uppercase tracking-[0.12em] text-primary ring-1 ring-inset ring-[rgb(var(--brand-rgb)/0.28)]">
                <Sparkles className="h-3 w-3 text-[rgb(var(--brand-rgb))]" aria-hidden />
                Interactive Practice Suite
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-3xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                Proctored Practice · Camera &amp; Fullscreen (No Dual-Phone)
              </span>
            </div>
            <h2 id="practice-suite-heading" className="text-xl font-extrabold tracking-tight text-primary sm:text-2xl">
              Solve &amp; Practice {companyName} PYQs Inside AptRun
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-text-secondary sm:text-13">
              Select any round below to view its full question list first, then pick any question to solve in single-camera proctored or free practice mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="min-w-[195px] rounded-2xl border border-border-subtle bg-elevated/70 px-4 py-3 shadow-subtle backdrop-blur-sm">
              <div className="flex items-center justify-between gap-3 text-2xs font-bold">
                <span className="text-text-muted">PYQ Mastery</span>
                <span className="tabular font-extrabold text-primary">
                  {stats.practiced}/{stats.total} ({stats.pct}%)
                </span>
              </div>
              <div
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface ring-1 ring-inset ring-border-subtle"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={stats.total}
                aria-valuenow={stats.practiced}
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${stats.pct}%` }}
                  transition={{ duration: 0.7, ease: hpEase }}
                  className="h-full rounded-full bg-gradient-to-r from-[rgb(var(--brand-rgb))] to-indigo-500"
                />
              </div>
            </div>

            <Link
              href={companyPracticeHref(companySlug, { track: "all", mode: "practice", proctored: true })}
              className="hp-btn-sheen group inline-flex h-12 items-center gap-2 rounded-2xl bg-gradient-to-b from-indigo-500 to-violet-600 px-5 text-xs font-bold text-white shadow-[0_12px_26px_-10px_rgba(79,70,229,0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-10px_rgba(79,70,229,0.9)] active:scale-[0.98]"
            >
              <ListChecks className="h-4 w-4" aria-hidden />
              Browse All {stats.total} PYQs
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </div>
        </div>

        {/* 4 Elevated Round Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <RoundCard
            index={0}
            accentRgb="14 165 233"
            topBarClass="bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500"
            iconBgClass="bg-gradient-to-br from-sky-400 to-blue-600"
            badgeClass="bg-sky-500/10 text-sky-700 ring-sky-500/25 dark:text-sky-300"
            hoverBorderClass="hover:border-sky-500/45"
            hoverShadowClass="hover:shadow-[0_24px_46px_-22px_rgba(14,165,233,0.45)]"
            icon={Cpu}
            badge={`${card1Practiced}/${card1Questions.length} solved`}
            eyebrow="Round 1 · Cognitive"
            title={card1Title}
            description={card1Desc}
            primaryHref={companyPracticeHref(companySlug, {
              track: "technical",
              round: !hasCommRound && ltiAptRound ? ltiAptRound : undefined,
              mode: "practice",
              proctored: true,
              lockRound: true,
            })}
            primaryIcon={Timer}
            primaryLabel={
              techSetCount > 1
                ? `View ${techSetCount} Paper Sets (${card1Questions.length})`
                : !hasCommRound && ltiAptQuestions.length > 0
                  ? `View Aptitude PYQs (${card1Questions.length})`
                  : `View Aptitude & Tech (${card1Questions.length})`
            }
            primaryClass="bg-gradient-to-b from-sky-500 to-blue-600"
            secondaryHref={
              softSkill
                ? `/dashboard/soft-skills/session?slug=${encodeURIComponent(softSkill.slug)}`
                : companyPracticeHref(companySlug, {
                    track: "technical",
                    round: !hasCommRound && ltiAptRound ? ltiAptRound : undefined,
                    mode: "practice",
                    proctored: false,
                    lockRound: true,
                  })
            }
            secondaryIcon={softSkill ? Brain : ListChecks}
            secondaryLabel={
              softSkill
                ? `Cognitive Set 1 (${softSkill.question_count} Q · ${softSkill.duration_minutes}m)`
                : "Browse in Free Practice Mode"
            }
            secondaryBadge={softSkill?.best_score !== null && softSkill?.best_score !== undefined ? `${Math.round(softSkill.best_score)}%` : null}
          />

          <RoundCard
            index={1}
            accentRgb="99 102 241"
            topBarClass="bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500"
            iconBgClass="bg-gradient-to-br from-indigo-500 to-violet-600"
            badgeClass="bg-indigo-500/10 text-indigo-700 ring-indigo-500/25 dark:text-indigo-300"
            hoverBorderClass="hover:border-indigo-500/45"
            hoverShadowClass="hover:shadow-[0_24px_46px_-22px_rgba(99,102,241,0.48)]"
            icon={Code2}
            badge={`${stats.codingSolved}/${stats.codingTotal} solved`}
            eyebrow="Round 2 · Coding"
            title="Coding Assessment PYQs"
            description={`View all ${stats.codingTotal} real ${companyName} coding problems with sample & hidden test cases inside AptRun.`}
            primaryHref={companyPracticeHref(companySlug, {
              track: "coding",
              proctored: true,
              lockRound: true,
            })}
            primaryIcon={ShieldCheck}
            primaryLabel={codingSetCount > 1 ? `View ${codingSetCount} Coding Sets (${stats.codingTotal})` : `View Coding PYQs (${stats.codingTotal})`}
            primaryClass="bg-gradient-to-b from-indigo-500 to-violet-600"
            secondaryHref={companyPracticeHref(companySlug, {
              track: "coding",
              proctored: false,
              lockRound: true,
            })}
            secondaryIcon={Code2}
            secondaryLabel="Browse in Free Coding Mode"
          />

          <RoundCard
            index={2}
            accentRgb="245 158 11"
            topBarClass="bg-gradient-to-r from-amber-400 via-orange-500 to-rose-400"
            iconBgClass="bg-gradient-to-br from-amber-400 to-orange-500"
            badgeClass="bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300"
            hoverBorderClass="hover:border-amber-500/45"
            hoverShadowClass="hover:shadow-[0_24px_46px_-22px_rgba(245,158,11,0.42)]"
            icon={Headphones}
            badge={card3Badge}
            eyebrow={card3Eyebrow}
            title={card3Title}
            description={card3Description}
            primaryHref={card3PrimaryHref}
            primaryIcon={Volume2}
            primaryLabel={card3PrimaryLabel}
            primaryClass="bg-gradient-to-b from-amber-500 to-orange-600"
            secondaryHref={
              speakingPrompts.length > 0
                ? companyPracticeHref(companySlug, { track: "voice-sets", lockRound: true })
                : !hasCommRound
                  ? companyPracticeHref(companySlug, {
                      track: "technical",
                      round: ltiTechRound,
                      mode: "practice",
                      proctored: false,
                      lockRound: true,
                    })
                  : companyPracticeHref(companySlug, {
                      track: "communication",
                      mode: "practice",
                      proctored: false,
                      lockRound: true,
                    })
            }
            secondaryIcon={speakingPrompts.length > 0 ? Mic : ListChecks}
            secondaryLabel={speakingPrompts.length > 0 ? `AI-Scored Voice Sets (${speakingPrompts.length})` : "Browse in Free Practice Mode"}
          />

          <RoundCard
            index={3}
            accentRgb="16 185 129"
            topBarClass="bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500"
            iconBgClass="bg-gradient-to-br from-emerald-500 to-teal-600"
            badgeClass="bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300"
            hoverBorderClass="hover:border-emerald-500/45"
            hoverShadowClass="hover:shadow-[0_24px_46px_-22px_rgba(16,185,129,0.42)]"
            icon={MessagesSquare}
            badge={`${hrQuestions.filter(isQuestionPracticed).length}/${hrQuestions.length} practiced`}
            eyebrow="Round 4 · Interview"
            title={companySlug === "accenture" ? "Technical & Soft Skills Interview" : "Technical & HR Interview"}
            description={
              companySlug === "accenture"
                ? `Browse all ${hrQuestions.length} OOPs, SQL/DBMS, OS, project & STAR behavioral interview PYQs and draft or speak your answer.`
                : "Browse all technical interview & STAR behavioral PYQs, pick any question, and draft or speak your answer."
            }
            primaryHref={companyPracticeHref(companySlug, {
              track: "hr",
              mode: "practice",
              proctored: true,
              lockRound: true,
            })}
            primaryIcon={MessagesSquare}
            primaryLabel={hrSetCount > 1 ? `View ${hrSetCount} Interview Sets (${hrQuestions.length})` : `View Interview PYQs (${hrQuestions.length})`}
            primaryClass="bg-gradient-to-b from-emerald-500 to-teal-600"
            secondaryHref="/dashboard/interviews"
            secondaryIcon={Mic}
            secondaryLabel="Open Mock AI Interviews"
          />
        </div>
      </div>
    </motion.section>
  );
}
