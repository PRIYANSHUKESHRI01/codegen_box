"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  CheckCircle2,
  Code2,
  Cpu,
  FileSpreadsheet,
  Flame,
  GraduationCap,
  Landmark,
  Lock,
  Mic,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  Trophy,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Container } from "@/components/layout/Container";
import { Reveal } from "@/components/landing/Reveal";
import { TalkToTeamModal } from "@/components/marketing-site/TalkToTeamModal";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { landingFacts, useLandingData } from "@/lib/useLandingData";
import type { LandingDepartment, LandingDepth } from "@/types/landing";

type Audience = "colleges" | "students";

type Icon = typeof Cpu;

export const DEPARTMENT_ICONS: Record<string, Icon> = {
  cpu: Cpu,
  briefcase: Briefcase,
  calculator: Calculator,
  landmark: Landmark,
};

export const FALLBACK_DEPARTMENTS: LandingDepartment[] = [
  {
    code: "engineering",
    name: "Engineering & Technology",
    short: "Engineering",
    description: "CSE, IT, ECE, EEE, Mechanical, Civil and more.",
    accent: "indigo",
    icon: "cpu",
    disciplines: 0,
  },
  {
    code: "management",
    name: "Management",
    short: "Management",
    description: "BBA, MBA and allied programmes.",
    accent: "violet",
    icon: "briefcase",
    disciplines: 0,
  },
  {
    code: "commerce",
    name: "Commerce",
    short: "Commerce",
    description: "B.Com, M.Com and accounting programmes.",
    accent: "emerald",
    icon: "calculator",
    disciplines: 0,
  },
  {
    code: "arts",
    name: "Arts & Humanities",
    short: "Arts & Humanities",
    description: "Humanities and social-science programmes.",
    accent: "rose",
    icon: "landmark",
    disciplines: 0,
  },
];

type Tone = "indigo" | "violet" | "emerald" | "rose";

const TONES: Record<
  Tone,
  {
    iconGrad: string;
    iconSoft: string;
    cardActive: string;
    cardHover: string;
    pill: string;
    bar: string;
    dot: string;
  }
> = {
  indigo: {
    iconGrad:
      "bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-sm shadow-indigo-500/25",
    iconSoft:
      "bg-indigo-50 border-indigo-200/80 text-indigo-600 dark:bg-indigo-500/15 dark:border-indigo-400/30 dark:text-indigo-300",
    cardActive:
      "border-indigo-300/90 bg-gradient-to-br from-indigo-50/75 via-white to-blue-50/40 shadow-[0_12px_28px_-16px_rgba(79,70,229,0.35)] dark:border-indigo-400/40 dark:from-indigo-950/45 dark:via-[#151823] dark:to-blue-950/25 dark:shadow-[0_14px_30px_-16px_rgba(79,70,229,0.45)]",
    cardHover:
      "hover:border-indigo-200 hover:bg-indigo-50/30 dark:hover:border-indigo-400/30 dark:hover:bg-indigo-500/10",
    pill:
      "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30",
    bar: "bg-gradient-to-r from-indigo-500 to-blue-500",
    dot: "bg-indigo-500",
  },
  violet: {
    iconGrad:
      "bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-sm shadow-violet-500/25",
    iconSoft:
      "bg-violet-50 border-violet-200/80 text-violet-600 dark:bg-violet-500/15 dark:border-violet-400/30 dark:text-violet-300",
    cardActive:
      "border-violet-300/90 bg-gradient-to-br from-violet-50/75 via-white to-purple-50/40 shadow-[0_12px_28px_-16px_rgba(124,58,237,0.35)] dark:border-violet-400/40 dark:from-violet-950/45 dark:via-[#151823] dark:to-purple-950/25 dark:shadow-[0_14px_30px_-16px_rgba(124,58,237,0.45)]",
    cardHover:
      "hover:border-violet-200 hover:bg-violet-50/30 dark:hover:border-violet-400/30 dark:hover:bg-violet-500/10",
    pill:
      "bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/30",
    bar: "bg-gradient-to-r from-violet-500 to-purple-500",
    dot: "bg-violet-500",
  },
  emerald: {
    iconGrad:
      "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/25",
    iconSoft:
      "bg-emerald-50 border-emerald-200/80 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-300",
    cardActive:
      "border-emerald-300/90 bg-gradient-to-br from-emerald-50/75 via-white to-teal-50/40 shadow-[0_12px_28px_-16px_rgba(16,185,129,0.35)] dark:border-emerald-400/40 dark:from-emerald-950/45 dark:via-[#151823] dark:to-teal-950/25 dark:shadow-[0_14px_30px_-16px_rgba(16,185,129,0.4)]",
    cardHover:
      "hover:border-emerald-200 hover:bg-emerald-50/30 dark:hover:border-emerald-400/30 dark:hover:bg-emerald-500/10",
    pill:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30",
    bar: "bg-gradient-to-r from-emerald-500 to-teal-500",
    dot: "bg-emerald-500",
  },
  rose: {
    iconGrad:
      "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm shadow-rose-500/25",
    iconSoft:
      "bg-rose-50 border-rose-200/80 text-rose-600 dark:bg-rose-500/15 dark:border-rose-400/30 dark:text-rose-300",
    cardActive:
      "border-rose-300/90 bg-gradient-to-br from-rose-50/75 via-white to-pink-50/40 shadow-[0_12px_28px_-16px_rgba(244,63,94,0.35)] dark:border-rose-400/40 dark:from-rose-950/45 dark:via-[#151823] dark:to-pink-950/25 dark:shadow-[0_14px_30px_-16px_rgba(244,63,94,0.4)]",
    cardHover:
      "hover:border-rose-200 hover:bg-rose-50/30 dark:hover:border-rose-400/30 dark:hover:bg-rose-500/10",
    pill:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30",
    bar: "bg-gradient-to-r from-rose-500 to-pink-500",
    dot: "bg-rose-500",
  },
};

export const toneOf = (accent: string): Tone =>
  accent in TONES ? (accent as Tone) : "indigo";

const STEP_ACCENTS = [
  {
    activeIcon:
      "bg-gradient-to-br from-indigo-600 to-blue-600 text-white border-transparent shadow-md shadow-indigo-500/25",
    idleIcon:
      "bg-indigo-50 border-indigo-200/70 text-indigo-600 dark:bg-indigo-500/15 dark:border-indigo-400/25 dark:text-indigo-300",
    activeCard:
      "border-indigo-200/90 bg-white shadow-[0_14px_34px_-16px_rgba(79,70,229,0.28)] dark:border-indigo-400/35 dark:bg-[#151823] dark:shadow-[0_14px_34px_-16px_rgba(0,0,0,0.75)]",
    badge:
      "bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/25",
    stepText: "text-indigo-600 dark:text-indigo-400",
  },
  {
    activeIcon:
      "bg-gradient-to-br from-violet-600 to-purple-600 text-white border-transparent shadow-md shadow-violet-500/25",
    idleIcon:
      "bg-violet-50 border-violet-200/70 text-violet-600 dark:bg-violet-500/15 dark:border-violet-400/25 dark:text-violet-300",
    activeCard:
      "border-violet-200/90 bg-white shadow-[0_14px_34px_-16px_rgba(124,58,237,0.28)] dark:border-violet-400/35 dark:bg-[#151823] dark:shadow-[0_14px_34px_-16px_rgba(0,0,0,0.75)]",
    badge:
      "bg-violet-50 text-violet-700 border-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/25",
    stepText: "text-violet-600 dark:text-violet-400",
  },
  {
    activeIcon:
      "bg-gradient-to-br from-emerald-600 to-teal-600 text-white border-transparent shadow-md shadow-emerald-500/25",
    idleIcon:
      "bg-emerald-50 border-emerald-200/70 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-400/25 dark:text-emerald-300",
    activeCard:
      "border-emerald-200/90 bg-white shadow-[0_14px_34px_-16px_rgba(16,185,129,0.28)] dark:border-emerald-400/35 dark:bg-[#151823] dark:shadow-[0_14px_34px_-16px_rgba(0,0,0,0.75)]",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25",
    stepText: "text-emerald-600 dark:text-emerald-400",
  },
  {
    activeIcon:
      "bg-gradient-to-br from-amber-500 to-orange-600 text-white border-transparent shadow-md shadow-amber-500/25",
    idleIcon:
      "bg-amber-50 border-amber-200/70 text-amber-600 dark:bg-amber-500/15 dark:border-amber-400/25 dark:text-amber-300",
    activeCard:
      "border-amber-200/90 bg-white shadow-[0_14px_34px_-16px_rgba(245,158,11,0.28)] dark:border-amber-400/35 dark:bg-[#151823] dark:shadow-[0_14px_34px_-16px_rgba(0,0,0,0.75)]",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25",
    stepText: "text-amber-600 dark:text-amber-400",
  },
] as const;

const TPO_POINTS = [
  {
    step: "01",
    id: "batch",
    route: "tpo.aptrun.in / batch-onboarding",
    badge: "CSV Auto-Sync",
    title: "Onboard a batch in minutes",
    body: "Upload one CSV and every student gets a login by email, automatically.",
    icon: FileSpreadsheet,
  },
  {
    step: "02",
    id: "eligibility",
    route: "tpo.aptrun.in / drive-eligibility",
    badge: "Rule Engine",
    title: "Drives with real eligibility",
    body: "Map recruiters and set CGPA, backlog and branch rules for each drive.",
    icon: SlidersHorizontal,
  },
  {
    step: "03",
    id: "proctor",
    route: "tpo.aptrun.in / proctor-guard",
    badge: "3-Strike Lock",
    title: "Proctored, defensible scores",
    body: "Fullscreen, tab-switch detection and automatic lockouts on every mock.",
    icon: ShieldCheck,
  },
  {
    step: "04",
    id: "readiness",
    route: "tpo.aptrun.in / readiness-matrix",
    badge: "Exportable",
    title: "Readiness, by branch and year",
    body: "One score per student, rolled up for your cell and exportable as a report.",
    icon: BarChart3,
  },
] as const;

const STUDENT_POINTS = [
  {
    step: "01",
    id: "centre",
    route: "app.aptrun.in / learning-centre",
    badge: "Guided Track",
    title: "A personal learning centre",
    body: "DSA, aptitude, core subjects and AI voice mocks — mapped to your branch.",
    icon: BookOpen,
  },
  {
    step: "02",
    id: "score",
    route: "app.aptrun.in / readiness-index",
    badge: "Live Benchmark",
    title: "One readiness score",
    body: "Updated after every quiz, coding problem and mock interview you finish.",
    icon: Flame,
  },
  {
    step: "03",
    id: "vault",
    route: "app.aptrun.in / mellow-vault",
    badge: "Daily 9:30 PM",
    title: "Something to play for",
    body: "Daily 15-minute challenges that unlock weekly drops in the Mellow Vault.",
    icon: Trophy,
  },
  {
    step: "04",
    id: "employers",
    route: "app.aptrun.in / skill-passport",
    badge: "Verified",
    title: "A path to employers",
    body: "Consistent performers are surfaced to recruiters directly through your cell.",
    icon: Award,
  },
] as const;

const ELIGIBILITY_RULES = [
  { id: "cgpa", label: "CGPA ≥ 7.0", reduction: 54 },
  { id: "backlogs", label: "0 Active Backlogs", reduction: 32 },
  { id: "attendance", label: "Readiness ≥ 65%", reduction: 26 },
] as const;

export function AudienceShowcase() {
  const [audience, setAudience] = useState<Audience>("colleges");
  const [demoOpen, setDemoOpen] = useState(false);
  const [activeTpo, setActiveTpo] = useState(0);
  const [activeStudent, setActiveStudent] = useState(0);
  const [selectedDept, setSelectedDept] = useState<string>("engineering");
  const [activeRules, setActiveRules] = useState<Record<string, boolean>>({
    cgpa: true,
    backlogs: true,
    attendance: false,
  });

  const baseId = useId();
  const { data } = useLandingData();
  const facts = landingFacts(data);
  const departments =
    data?.departments && data.departments.length > 0
      ? data.departments
      : FALLBACK_DEPARTMENTS;

  const totalDepartments = data?.stats?.depth?.departments ?? departments.length;
  const totalBranches =
    data?.stats?.depth?.branches ??
    departments.reduce(
      (sum: number, d: LandingDepartment) => sum + (d.disciplines ?? 0),
      0
    );

  // Sync with /#colleges or /#students hash links from nav/footer.
  useEffect(() => {
    const syncHash = () => {
      const h = window.location.hash;
      if (h === "#students") setAudience("students");
      else if (h === "#colleges") setAudience("colleges");
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const switchTab = (next: Audience) => {
    setAudience(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.hash = next;
      window.history.replaceState(null, "", url.toString());
    }
  };

  const onTabKeyDown = (e: React.KeyboardEvent, current: Audience) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      switchTab(current === "colleges" ? "students" : "colleges");
    } else if (e.key === "Home") {
      e.preventDefault();
      switchTab("colleges");
    } else if (e.key === "End") {
      e.preventDefault();
      switchTab("students");
    }
  };

  const toggleRule = (id: string) => {
    setActiveRules((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalCohort = 420;
  const eligibleCount = ELIGIBILITY_RULES.reduce(
    (acc, rule) => (activeRules[rule.id] ? acc - rule.reduction : acc),
    totalCohort
  );
  const activeTpoPoint = TPO_POINTS[activeTpo];
  const activeStudentPoint = STUDENT_POINTS[activeStudent];

  return (
    <section
      id="platform"
      aria-labelledby="audience-heading"
      className="relative overflow-hidden border-t border-border-subtle bg-gradient-to-b from-white via-slate-50/50 to-white dark:bg-none dark:bg-background pt-12 pb-20 sm:pt-14 sm:pb-24"
    >
      {/* Invisible scroll targets for /#colleges and /#students links */}
      <span id="colleges" className="sr-only" aria-hidden="true" />
      <span id="students" className="sr-only" aria-hidden="true" />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-6 h-80 bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.08),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.14),transparent_70%)]"
      />

      <Container className="relative">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <h2
              id="audience-heading"
              className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              One platform for your campus
              <span className="block bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-600 dark:from-indigo-400 dark:via-violet-400 dark:to-sky-400 bg-clip-text text-transparent">
                and every student in it
              </span>
            </h2>
            <p className="mx-auto mt-3.5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-zinc-400">
              Your placement cell runs the season. Each student gets a personal
              learning centre, weekly rewards and a way to be found by
              employers.
            </p>

            {/* Animated Segmented Audience Switcher */}
            <div className="mt-7 inline-flex rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-[0_10px_32px_-14px_rgba(15,23,42,0.16)] backdrop-blur-sm dark:border-white/[0.09] dark:bg-[#12151E]/95 dark:shadow-[0_12px_36px_-14px_rgba(0,0,0,0.75)]">
              <div
                role="tablist"
                aria-label="Choose your view"
                className="flex flex-wrap items-center gap-1"
              >
                {(
                  [
                    {
                      id: "colleges",
                      label: "For placement cells",
                      icon: Building2,
                    },
                    {
                      id: "students",
                      label: "For students",
                      icon: GraduationCap,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = audience === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`${baseId}-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="audience-panel"
                      tabIndex={active ? 0 : -1}
                      onClick={() => switchTab(tab.id)}
                      onKeyDown={(e) => onTabKeyDown(e, tab.id)}
                      className={`relative inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        active
                          ? "text-white"
                          : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={`${baseId}-audience-pill`}
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          className={`absolute inset-0 rounded-xl shadow-md ${
                            tab.id === "students"
                              ? "bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 shadow-emerald-600/25"
                              : "bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 shadow-indigo-600/25"
                          }`}
                        />
                      )}
                      <Icon className="relative z-10 h-4 w-4" />
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Reveal>

        {/* Active Panel with Smooth Motion Transition */}
        <div
          id="audience-panel"
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${audience}`}
          className="mt-12"
        >
          <AnimatePresence initial={false}>
            {audience === "colleges" ? (
              <motion.div
                key="panel-colleges"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10"
              >
                {/* Left Column: Interactive TPO Workflow Selector */}
                <div className="lg:col-span-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/70 bg-indigo-50/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-300">
                    Built for the TPO
                  </span>
                  <h3 className="mt-3.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                    Run the whole placement season from one dashboard
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-base">
                    Everything a TPO manages, from the first recruiter to the
                    last offer letter — click a workflow to inspect it live.
                  </p>

                  <ul className="mt-6 space-y-2.5">
                    {TPO_POINTS.map((p, idx) => {
                      const Icon = p.icon;
                      const isActive = activeTpo === idx;
                      const accent = STEP_ACCENTS[idx];
                      return (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => setActiveTpo(idx)}
                            onMouseEnter={() => setActiveTpo(idx)}
                            aria-pressed={isActive}
                            className={`group relative flex w-full items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                              isActive
                                ? accent.activeCard
                                : "border-transparent bg-transparent hover:border-slate-200/80 hover:bg-white/75 dark:hover:border-white/[0.08] dark:hover:bg-white/[0.03]"
                            }`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId={`${baseId}-tpo-indicator`}
                                transition={{
                                  type: "spring",
                                  stiffness: 420,
                                  damping: 34,
                                }}
                                className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-gradient-to-b from-indigo-600 to-violet-600"
                              />
                            )}
                            <div
                              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 ${
                                isActive
                                  ? `${accent.activeIcon} scale-[1.04]`
                                  : `${accent.idleIcon} group-hover:scale-[1.03]`
                              }`}
                            >
                              <Icon className="h-[18px] w-[18px]" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2">
                                  <span
                                    className={`font-mono text-[10px] font-bold ${
                                      isActive
                                        ? accent.stepText
                                        : "text-slate-400 dark:text-zinc-500"
                                    }`}
                                  >
                                    {p.step}
                                  </span>
                                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {p.title}
                                  </span>
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                    isActive
                                      ? accent.badge
                                      : "border-slate-200/70 bg-slate-100/80 text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-zinc-400"
                                  }`}
                                >
                                  {p.badge}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-[13px]">
                                {p.body}
                              </p>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => setDemoOpen(true)}
                      rightIcon={
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      }
                      className="group rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 shadow-md shadow-indigo-600/20 hover:shadow-lg hover:shadow-indigo-600/30"
                    >
                      Book a demo
                    </Button>
                    <ButtonLink
                      href="/colleges"
                      variant="secondary"
                      size="lg"
                      rightIcon={
                        <ArrowRight className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:text-zinc-400 dark:group-hover:text-indigo-300" />
                      }
                      className="group rounded-xl border-slate-200/90 bg-white text-slate-700 shadow-2xs hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 dark:border-white/[0.1] dark:bg-[#151822] dark:text-zinc-200 dark:hover:border-indigo-400/40 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                    >
                      Explore for colleges
                    </ButtonLink>
                  </div>
                </div>

                {/* Right Column: Gradient-Bordered Interactive TPO Command Console */}
                <div className="lg:col-span-7">
                  <div className="rounded-[29px] bg-gradient-to-br from-indigo-200/80 via-slate-200/75 to-violet-200/80 p-[1px] shadow-[0_26px_72px_-24px_rgba(79,70,229,0.22)] dark:from-indigo-500/30 dark:via-white/10 dark:to-violet-500/30 dark:shadow-[0_26px_72px_-24px_rgba(0,0,0,0.85)]">
                    <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#10131A]">
                      {/* Console Top Chrome */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-slate-50/90 via-indigo-50/35 to-slate-50/90 px-5 py-3.5 dark:border-white/[0.07] dark:from-[#151822] dark:via-indigo-950/35 dark:to-[#151822]">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex items-center gap-1.5"
                            aria-hidden="true"
                          >
                            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                          </span>
                          <span className="ml-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-600 shadow-2xs dark:border-white/[0.08] dark:bg-[#0B0D13] dark:text-zinc-300">
                            {activeTpoPoint.route}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="hidden items-center gap-1 rounded-lg border border-slate-200/80 bg-white p-0.5 sm:inline-flex dark:border-white/[0.08] dark:bg-[#0B0D13]">
                            {TPO_POINTS.map((pt, idx) => (
                              <button
                                key={pt.id}
                                type="button"
                                onClick={() => setActiveTpo(idx)}
                                aria-label={`Step ${pt.step}`}
                                className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                                  activeTpo === idx
                                    ? "bg-indigo-600 text-white"
                                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                                }`}
                              >
                                {pt.step}
                              </button>
                            ))}
                          </div>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            {activeTpoPoint.badge}
                          </span>
                        </div>
                      </div>

                      {/* Animated Interactive Module Viewport — fixed desktop height across all 4 tabs */}
                      <div className="p-5 sm:p-6">
                        <div className="sm:h-[268px] sm:flex sm:flex-col sm:justify-center">
                        <motion.div
                          key={`tpo-view-${activeTpo}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.24,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          {activeTpo === 0 && (
                            <div className="space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200/70 bg-gradient-to-r from-indigo-50/85 via-blue-50/60 to-violet-50/60 p-4 dark:border-indigo-400/25 dark:from-indigo-950/45 dark:via-blue-950/30 dark:to-violet-950/35">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-sm shadow-indigo-500/30">
                                    <FileSpreadsheet className="h-5 w-5" />
                                  </div>
                                  <div>
                                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                      2026_final_year_cohort.csv
                                    </p>
                                    <p className="text-xs text-slate-600 dark:text-zinc-400">
                                      Auto-mapped · Roll No, Branch, CGPA, Email
                                    </p>
                                  </div>
                                </div>
                                <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-[#0B0D13] dark:text-emerald-300 dark:ring-emerald-400/30">
                                  0 duplicates · Ready
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                {[
                                  {
                                    branch: "CSE & IT",
                                    count: "184",
                                    state: "Invited",
                                    box: "border-indigo-200/75 bg-gradient-to-br from-indigo-50/65 to-white dark:border-indigo-400/25 dark:from-indigo-950/35 dark:to-[#141720]",
                                    text: "text-indigo-700 dark:text-indigo-300",
                                  },
                                  {
                                    branch: "ECE / EEE",
                                    count: "128",
                                    state: "Invited",
                                    box: "border-violet-200/75 bg-gradient-to-br from-violet-50/65 to-white dark:border-violet-400/25 dark:from-violet-950/35 dark:to-[#141720]",
                                    text: "text-violet-700 dark:text-violet-300",
                                  },
                                  {
                                    branch: "MBA / BBA",
                                    count: "96",
                                    state: "Invited",
                                    box: "border-emerald-200/75 bg-gradient-to-br from-emerald-50/65 to-white dark:border-emerald-400/25 dark:from-emerald-950/35 dark:to-[#141720]",
                                    text: "text-emerald-700 dark:text-emerald-300",
                                  },
                                  {
                                    branch: "B.Com",
                                    count: "112",
                                    state: "Queued",
                                    box: "border-amber-200/75 bg-gradient-to-br from-amber-50/65 to-white dark:border-amber-400/25 dark:from-amber-950/35 dark:to-[#141720]",
                                    text: "text-amber-700 dark:text-amber-300",
                                  },
                                ].map((row) => (
                                  <div
                                    key={row.branch}
                                    className={`rounded-xl border p-3 ${row.box}`}
                                  >
                                    <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                                      {row.branch}
                                    </p>
                                    <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                                      {row.count}
                                    </p>
                                    <span
                                      className={`mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold ${row.text}`}
                                    >
                                      <CheckCircle2 className="h-3 w-3" />
                                      {row.state}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-zinc-400">
                                  <span>Credential dispatch progress</span>
                                  <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                                    520 / 520 logins issued
                                  </span>
                                </div>
                                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                                  <motion.div
                                    initial={{ width: "35%" }}
                                    animate={{ width: "100%" }}
                                    transition={{
                                      duration: 0.7,
                                      ease: [0.22, 1, 0.36, 1],
                                    }}
                                    className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {activeTpo === 1 && (
                            <div className="space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-300">
                                    Interactive Eligibility Builder
                                  </p>
                                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                                    Toggle drive filters to preview eligible
                                    shortlist
                                  </p>
                                </div>
                                <div className="rounded-xl border border-violet-200/90 bg-gradient-to-br from-violet-50 to-indigo-50/70 px-3.5 py-2 text-right shadow-2xs dark:border-violet-400/25 dark:from-violet-950/40 dark:to-indigo-950/30">
                                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                                    Eligible Cohort
                                  </span>
                                  <span className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                                    {eligibleCount}
                                    <span className="text-xs font-normal text-slate-500 dark:text-zinc-400">
                                      {" "}
                                      / {totalCohort}
                                    </span>
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                {ELIGIBILITY_RULES.map((rule) => {
                                  const on = !!activeRules[rule.id];
                                  return (
                                    <button
                                      key={rule.id}
                                      type="button"
                                      onClick={() => toggleRule(rule.id)}
                                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                                        on
                                          ? "border-transparent bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/25"
                                          : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-slate-900 dark:border-white/[0.1] dark:bg-[#151822] dark:text-zinc-300 dark:hover:border-indigo-400/40 dark:hover:text-white"
                                      }`}
                                    >
                                      <CheckCircle2
                                        className={`h-3.5 w-3.5 ${
                                          on ? "text-white" : "text-slate-300 dark:text-zinc-600"
                                        }`}
                                      />
                                      {rule.label}
                                    </button>
                                  );
                                })}
                              </div>

                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                                {[
                                  {
                                    abbr: "CT",
                                    company: "Campus Tech Drive",
                                    role: "SDE Intern · 8.5 LPA",
                                    status: "Auto-notified",
                                    card: "border-indigo-200/80 bg-gradient-to-br from-indigo-50/60 via-white to-white dark:border-indigo-400/25 dark:from-indigo-950/35 dark:via-[#141720] dark:to-[#141720]",
                                    avatar:
                                      "bg-gradient-to-br from-indigo-500 to-blue-600 text-white",
                                    badge:
                                      "bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
                                  },
                                  {
                                    abbr: "FA",
                                    company: "FinServe Analytics",
                                    role: "Analyst · 6.8 LPA",
                                    status: "Shortlist locked",
                                    card: "border-violet-200/80 bg-gradient-to-br from-violet-50/60 via-white to-white dark:border-violet-400/25 dark:from-violet-950/35 dark:via-[#141720] dark:to-[#141720]",
                                    avatar:
                                      "bg-gradient-to-br from-violet-500 to-purple-600 text-white",
                                    badge:
                                      "bg-violet-100/80 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
                                  },
                                  {
                                    abbr: "CS",
                                    company: "Core Systems",
                                    role: "GET · 5.5 LPA",
                                    status: "Round 1 live",
                                    card: "border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 via-white to-white dark:border-emerald-400/25 dark:from-emerald-950/35 dark:via-[#141720] dark:to-[#141720]",
                                    avatar:
                                      "bg-gradient-to-br from-emerald-500 to-teal-600 text-white",
                                    badge:
                                      "bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
                                  },
                                ].map((drive) => (
                                  <div
                                    key={drive.company}
                                    className={`rounded-xl border p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${drive.card}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold shadow-2xs ${drive.avatar}`}
                                      >
                                        {drive.abbr}
                                      </span>
                                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                        {drive.company}
                                      </p>
                                    </div>
                                    <p className="mt-2 text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                                      {drive.role}
                                    </p>
                                    <span
                                      className={`mt-2 inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold ${drive.badge}`}
                                    >
                                      {drive.status}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {activeTpo === 2 && (
                            <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                {[
                                  {
                                    label: "Fullscreen",
                                    value: "Locked",
                                    icon: Lock,
                                    card: "border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 to-white dark:border-emerald-400/25 dark:from-emerald-950/35 dark:to-[#141720]",
                                    iconBox:
                                      "bg-emerald-600 text-white",
                                    pill: "text-emerald-700 bg-emerald-100/70 dark:text-emerald-300 dark:bg-emerald-500/15",
                                  },
                                  {
                                    label: "Tab Switches",
                                    value: "0 / 3",
                                    icon: ShieldCheck,
                                    card: "border-indigo-200/80 bg-gradient-to-br from-indigo-50/60 to-white dark:border-indigo-400/25 dark:from-indigo-950/35 dark:to-[#141720]",
                                    iconBox:
                                      "bg-indigo-600 text-white",
                                    pill: "text-indigo-700 bg-indigo-100/70 dark:text-indigo-300 dark:bg-indigo-500/15",
                                  },
                                  {
                                    label: "Clipboard",
                                    value: "Blocked",
                                    icon: Terminal,
                                    card: "border-violet-200/80 bg-gradient-to-br from-violet-50/60 to-white dark:border-violet-400/25 dark:from-violet-950/35 dark:to-[#141720]",
                                    iconBox:
                                      "bg-violet-600 text-white",
                                    pill: "text-violet-700 bg-violet-100/70 dark:text-violet-300 dark:bg-violet-500/15",
                                  },
                                  {
                                    label: "Invigilation",
                                    value: "184 Live",
                                    icon: Users,
                                    card: "border-sky-200/80 bg-gradient-to-br from-sky-50/60 to-white dark:border-sky-400/25 dark:from-sky-950/35 dark:to-[#141720]",
                                    iconBox: "bg-sky-600 text-white",
                                    pill: "text-sky-700 bg-sky-100/70 dark:text-sky-300 dark:bg-sky-500/15",
                                  },
                                ].map((item) => {
                                  const Icon = item.icon;
                                  return (
                                    <div
                                      key={item.label}
                                      className={`rounded-xl border p-3 ${item.card}`}
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                                          {item.label}
                                        </span>
                                        <span
                                          className={`flex h-5 w-5 items-center justify-center rounded-md ${item.iconBox}`}
                                        >
                                          <Icon className="h-3 w-3" />
                                        </span>
                                      </div>
                                      <span
                                        className={`mt-2 inline-block rounded-md px-2 py-0.5 font-mono text-xs font-bold ${item.pill}`}
                                      >
                                        {item.value}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-300 shadow-inner">
                                <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2 text-[10px] text-slate-400">
                                  <span>PROCTOR TELEMETRY STREAM</span>
                                  <span className="text-emerald-400">
                                    ● INTEGRITY VERIFIED
                                  </span>
                                </div>
                                <p>
                                  <span className="text-slate-500">
                                    10:14:02
                                  </span>{" "}
                                  <span className="text-emerald-400">
                                    [OK]
                                  </span>{" "}
                                  Session #CS-409 fullscreen handshake locked
                                </p>
                                <p>
                                  <span className="text-slate-500">
                                    10:18:45
                                  </span>{" "}
                                  <span className="text-amber-400">
                                    [WARN]
                                  </span>{" "}
                                  Focus blur detected on #EC-112 · Strike 1/3
                                  logged
                                </p>
                                <p>
                                  <span className="text-slate-500">
                                    10:22:19
                                  </span>{" "}
                                  <span className="text-indigo-400">
                                    [SIGNED]
                                  </span>{" "}
                                  Submission SHA-256 score committed for TPO
                                  export
                                </p>
                              </div>
                            </div>
                          )}

                          {activeTpo === 3 && (
                            <div className="space-y-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                                    Branch Readiness Matrix
                                  </p>
                                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                    Live cohort index across departments
                                  </p>
                                </div>
                                <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300">
                                  Export .XLSX / .PDF
                                </span>
                              </div>
                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {departments.map(
                                  (d: LandingDepartment, i: number) => {
                                    const tone = TONES[toneOf(d.accent)];
                                    const pct = [82, 76, 71, 68][i % 4];
                                    return (
                                      <div
                                        key={d.code}
                                        className="rounded-xl border border-slate-200/80 bg-slate-50/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]"
                                      >
                                        <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-zinc-200">
                                          <span className="flex items-center gap-2">
                                            <span
                                              className={`h-2 w-2 rounded-full ${tone.dot}`}
                                            />
                                            {d.short}
                                          </span>
                                          <span className="font-mono text-slate-700 dark:text-zinc-300">
                                            {pct}% ready
                                          </span>
                                        </div>
                                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                                          <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${pct}%` }}
                                            transition={{
                                              duration: 0.55,
                                              delay: i * 0.05,
                                              ease: [0.22, 1, 0.36, 1],
                                            }}
                                            className={`h-full rounded-full ${tone.bar}`}
                                          />
                                        </div>
                                      </div>
                                    );
                                  }
                                )}
                              </div>
                              <div className="flex items-center justify-between rounded-xl border border-amber-200/70 bg-amber-50/45 px-3.5 py-2 text-xs dark:border-amber-400/25 dark:bg-amber-500/10">
                                <span className="font-medium text-slate-600 dark:text-zinc-300">
                                  Weighted campus readiness index
                                </span>
                                <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                                  74.3% · Ready for Day-1 drives
                                </span>
                              </div>
                            </div>
                          )}
                        </motion.div>
                        </div>

                        {/* Always-visible Department Coverage Dock */}
                        <div className="mt-5 border-t border-slate-100 pt-5 dark:border-white/[0.07]">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-300">
                                Every department, one setup
                              </p>
                              <p className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-white">
                                Not just engineering
                              </p>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-slate-600 dark:text-zinc-400">
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-white/[0.06] dark:text-zinc-300">
                                {totalDepartments} departments
                              </span>
                              {totalBranches > 0 && (
                                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25">
                                  {totalBranches} branches
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {departments.map((d: LandingDepartment) => {
                              const Icon = DEPARTMENT_ICONS[d.icon] ?? Cpu;
                              const t = TONES[toneOf(d.accent)];
                              const isSelected = selectedDept === d.code;
                              return (
                                <button
                                  key={d.code}
                                  type="button"
                                  onClick={() => setSelectedDept(d.code)}
                                  className={`group flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                                    isSelected
                                      ? t.cardActive
                                      : `border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-[#141720] ${t.cardHover}`
                                  }`}
                                >
                                  <div
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${t.iconGrad}`}
                                  >
                                    <Icon className="h-[18px] w-[18px]" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                                        {d.short}
                                      </h4>
                                      {isSelected && (
                                        <span
                                          className={`h-2 w-2 shrink-0 rounded-full ${t.dot}`}
                                        />
                                      )}
                                    </div>
                                    <p className="mt-0.5 text-[11.5px] leading-snug text-slate-500 dark:text-zinc-400">
                                      {d.description}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="panel-students"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10"
              >
                {/* Left Column: Interactive Student Journey Selector */}
                <div className="lg:col-span-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                    Built for students
                  </span>
                  <h3 className="mt-3.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                    Practise daily. Compete weekly. Get found.
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-base">
                    No clutter, no guesswork — structured sheets, live AI voice
                    feedback and weekly challenges.
                  </p>

                  <ul className="mt-6 space-y-2.5">
                    {STUDENT_POINTS.map((p, idx) => {
                      const Icon = p.icon;
                      const isActive = activeStudent === idx;
                      const accent = STEP_ACCENTS[idx];
                      return (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => setActiveStudent(idx)}
                            onMouseEnter={() => setActiveStudent(idx)}
                            aria-pressed={isActive}
                            className={`group relative flex w-full items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                              isActive
                                ? accent.activeCard
                                : "border-transparent bg-transparent hover:border-slate-200/80 hover:bg-white/75 dark:hover:border-white/[0.08] dark:hover:bg-white/[0.03]"
                            }`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId={`${baseId}-student-indicator`}
                                transition={{
                                  type: "spring",
                                  stiffness: 420,
                                  damping: 34,
                                }}
                                className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-gradient-to-b from-emerald-500 to-teal-600"
                              />
                            )}
                            <div
                              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 ${
                                isActive
                                  ? `${accent.activeIcon} scale-[1.04]`
                                  : `${accent.idleIcon} group-hover:scale-[1.03]`
                              }`}
                            >
                              <Icon className="h-[18px] w-[18px]" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2">
                                  <span
                                    className={`font-mono text-[10px] font-bold ${
                                      isActive
                                        ? accent.stepText
                                        : "text-slate-400 dark:text-zinc-500"
                                    }`}
                                  >
                                    {p.step}
                                  </span>
                                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {p.title}
                                  </span>
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                    isActive
                                      ? accent.badge
                                      : "border-slate-200/70 bg-slate-100/80 text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-zinc-400"
                                  }`}
                                >
                                  {p.badge}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-[13px]">
                                {p.body}
                              </p>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <ButtonLink
                      href="/signup"
                      size="lg"
                      rightIcon={
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      }
                      className="group rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 shadow-md shadow-emerald-600/20 hover:shadow-lg hover:shadow-emerald-600/30"
                    >
                      Create student account
                    </ButtonLink>
                    <ButtonLink
                      href="/mellow-vault"
                      variant="secondary"
                      size="lg"
                      rightIcon={
                        <ArrowRight className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-emerald-700 dark:text-zinc-400 dark:group-hover:text-emerald-300" />
                      }
                      className="group rounded-xl border-slate-200/90 bg-white text-slate-700 shadow-2xs hover:border-emerald-200 hover:bg-emerald-50/40 hover:text-emerald-700 dark:border-white/[0.1] dark:bg-[#151822] dark:text-zinc-200 dark:hover:border-emerald-400/40 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
                    >
                      How Mellow Vault works
                    </ButtonLink>
                  </div>
                </div>

                {/* Right Column: Interactive Student Workspace Strip + Live LearningGrid */}
                <div className="space-y-4 lg:col-span-7">
                  <div className="rounded-2xl bg-gradient-to-br from-emerald-200/75 via-slate-200/70 to-indigo-200/75 p-[1px] shadow-[0_14px_40px_-20px_rgba(16,185,129,0.20)] dark:from-emerald-500/30 dark:via-white/10 dark:to-indigo-500/30 dark:shadow-[0_14px_40px_-20px_rgba(0,0,0,0.75)]">
                    <div className="overflow-hidden rounded-[15px] bg-white dark:bg-[#10131A]">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-slate-50/90 via-emerald-50/40 to-slate-50/90 px-4 py-2.5 dark:border-white/[0.07] dark:from-[#151822] dark:via-emerald-950/30 dark:to-[#151822]">
                        <span className="font-mono text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                          {activeStudentPoint.route}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {activeStudentPoint.badge}
                        </span>
                      </div>

                      <div className="p-4">
                        <div className="sm:h-[88px] sm:flex sm:flex-col sm:justify-center">
                        <motion.div
                          key={`student-view-${activeStudent}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.22,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          {activeStudent === 0 && (
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                              {[
                                {
                                  label: "DSA Sheet",
                                  meta: "19 languages",
                                  box: "border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 to-white dark:border-indigo-400/25 dark:from-indigo-950/35 dark:to-[#141720]",
                                  dot: "bg-indigo-500",
                                },
                                {
                                  label: "AI Voice Mock",
                                  meta: "Live rubric",
                                  box: "border-violet-200/80 bg-gradient-to-br from-violet-50/70 to-white dark:border-violet-400/25 dark:from-violet-950/35 dark:to-[#141720]",
                                  dot: "bg-violet-500",
                                },
                                {
                                  label: "Core CS",
                                  meta: "OS · DBMS · CN",
                                  box: "border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 to-white dark:border-emerald-400/25 dark:from-emerald-950/35 dark:to-[#141720]",
                                  dot: "bg-emerald-500",
                                },
                                {
                                  label: "Company Packs",
                                  meta: "OA -> HR",
                                  box: "border-amber-200/80 bg-gradient-to-br from-amber-50/70 to-white dark:border-amber-400/25 dark:from-amber-950/35 dark:to-[#141720]",
                                  dot: "bg-amber-500",
                                },
                              ].map((track) => (
                                <div
                                  key={track.label}
                                  className={`rounded-xl border p-2.5 ${track.box}`}
                                >
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full ${track.dot}`}
                                    />
                                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                      {track.label}
                                    </p>
                                  </div>
                                  <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                                    {track.meta}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          {activeStudent === 1 && (
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {[
                                {
                                  label: "Coding",
                                  score: "84",
                                  box: "border-indigo-200/80 bg-indigo-50/50 dark:border-indigo-400/25 dark:bg-indigo-950/35",
                                },
                                {
                                  label: "Aptitude",
                                  score: "78",
                                  box: "border-violet-200/80 bg-violet-50/50 dark:border-violet-400/25 dark:bg-violet-950/35",
                                },
                                {
                                  label: "Voice AI",
                                  score: "81",
                                  box: "border-sky-200/80 bg-sky-50/50 dark:border-sky-400/25 dark:bg-sky-950/35",
                                },
                                {
                                  label: "Readiness",
                                  score: "81/100",
                                  box: "border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50/70 dark:border-emerald-400/35 dark:from-emerald-950/45 dark:to-teal-950/30",
                                },
                              ].map((m) => (
                                <div
                                  key={m.label}
                                  className={`rounded-xl border p-2.5 ${m.box}`}
                                >
                                  <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                                    {m.label}
                                  </p>
                                  <p className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-white">
                                    {m.score}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          {activeStudent === 2 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-gradient-to-r from-amber-50/70 via-orange-50/40 to-white p-3 dark:border-amber-400/25 dark:from-amber-950/35 dark:via-orange-950/20 dark:to-[#141720]">
                              <div>
                                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                  Tonight&apos;s Daily Challenge ·{" "}
                                  {facts.dailyTime}
                                </p>
                                <p className="text-[11px] text-slate-600 dark:text-zinc-400">
                                  Complete 15-min sprint to advance your Mellow
                                  Vault streak
                                </p>
                              </div>
                              <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-[#0B0D13] dark:text-amber-300 dark:ring-amber-400/30">
                                {facts.vaultBar}% unlocked
                              </span>
                            </div>
                          )}

                          {activeStudent === 3 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/70 via-violet-50/40 to-white p-3 dark:border-indigo-400/25 dark:from-indigo-950/35 dark:via-violet-950/20 dark:to-[#141720]">
                              <div>
                                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                  Verified Skill Passport
                                </p>
                                <p className="text-[11px] text-slate-600 dark:text-zinc-400">
                                  Proctored scores shared directly with visiting
                                  campus recruiters
                                </p>
                              </div>
                              <span className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs">
                                Recruiter visible
                              </span>
                            </div>
                          )}
                        </motion.div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <LearningGrid depth={data?.stats?.depth} facts={facts} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Container>

      <TalkToTeamModal open={demoOpen} onClose={() => setDemoOpen(false)} />
    </section>
  );
}

export function LearningGrid({
  depth,
  facts,
}: {
  depth: LandingDepth | undefined;
  facts: ReturnType<typeof landingFacts>;
}) {
  const problems = depth?.problems ?? 0;
  const languages = depth?.languages ?? 0;
  const testCases = depth?.test_cases ?? 0;
  const interviewQ = depth?.interview_questions ?? 0;
  const interviewDomains = depth?.interview_domains ?? 0;
  const techStacks = depth?.interview_stacks ?? 0;
  const assessmentQ = depth?.assessment_questions ?? 0;
  const deptCount = depth?.departments ?? 0;
  const branches = depth?.branches ?? 0;
  const companyPackQ = depth?.company_questions ?? 0;
  const companyPacks = depth?.company_packs ?? 0;

  return (
    <div className="rounded-[29px] bg-gradient-to-br from-indigo-200/70 via-slate-200/70 to-emerald-200/70 p-[1px] shadow-[0_24px_70px_-24px_rgba(15,23,42,0.14)] dark:from-indigo-500/30 dark:via-white/10 dark:to-emerald-500/30 dark:shadow-[0_24px_70px_-24px_rgba(0,0,0,0.85)]">
      <div className="rounded-[28px] bg-white p-6 dark:bg-[#10131A] sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-300">
              Inside your learning centre
            </p>
            <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              Every track in one workspace
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live bank
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="group rounded-2xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50/55 via-white to-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-500/10 dark:border-indigo-400/25 dark:from-indigo-950/35 dark:via-[#141720] dark:to-[#141720] dark:hover:border-indigo-400/45">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-sm shadow-indigo-500/25">
                <Code2 className="h-[18px] w-[18px]" />
              </span>
              <span className="rounded-md border border-indigo-200/70 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-300">
                Arena
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {problems > 0 ? <AnimatedCounter target={problems} group /> : "—"}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-zinc-200">
              Coding problems
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              {languages > 0 && testCases > 0
                ? `Across ${languages} languages, judged on ${testCases.toLocaleString()} test cases.`
                : "Multi-language problems judged against real test cases."}
            </p>
            <div className="mt-3 flex flex-wrap gap-1 border-t border-indigo-100/70 pt-2.5 dark:border-indigo-400/15">
              {["C++", "Py", "Java", "JS"].map((lang) => (
                <span
                  key={lang}
                  className="rounded border border-slate-200/80 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:border-white/10 dark:bg-[#0B0D13] dark:text-zinc-300"
                >
                  {lang}
                </span>
              ))}
            </div>
          </div>

          <div className="group rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/55 via-white to-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md hover:shadow-violet-500/10 dark:border-violet-400/25 dark:from-violet-950/35 dark:via-[#141720] dark:to-[#141720] dark:hover:border-violet-400/45">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-sm shadow-violet-500/25">
                <Mic className="h-[18px] w-[18px]" />
              </span>
              <span className="rounded-md border border-violet-200/70 bg-violet-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-300">
                Voice AI
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {interviewQ > 0 ? (
                <AnimatedCounter target={interviewQ} group />
              ) : (
                "—"
              )}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-zinc-200">
              AI voice interview prompts
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              {interviewDomains > 0 && techStacks > 0
                ? `Spoken mock interviews across ${interviewDomains} domains and ${techStacks} tech stacks.`
                : "Spoken mock interviews with rubric scoring and feedback."}
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-violet-100/70 pt-2.5 dark:border-violet-400/15">
              <span className="flex items-end gap-0.5" aria-hidden="true">
                {[3, 6, 4, 8, 5, 7, 4].map((h, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-violet-500/80"
                    style={{ height: `${h * 1.8}px` }}
                  />
                ))}
              </span>
              <span className="font-mono text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                Scored + feedback
              </span>
            </div>
          </div>

          <div className="group rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/55 via-white to-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-500/10 dark:border-emerald-400/25 dark:from-emerald-950/35 dark:via-[#141720] dark:to-[#141720] dark:hover:border-emerald-400/45">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/25">
                <BookOpen className="h-[18px] w-[18px]" />
              </span>
              <span className="rounded-md border border-emerald-200/70 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                Core &amp; Soft
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {assessmentQ > 0 ? (
                <AnimatedCounter target={assessmentQ} group />
              ) : (
                "—"
              )}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-zinc-200">
              Assessment &amp; soft-skill questions
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              {deptCount > 0 && branches > 0
                ? `Aptitude, core and domain drills across ${deptCount} departments and ${branches} branches.`
                : "Aptitude, core and soft-skill drills mapped to your branch."}
            </p>
            <div className="mt-3 flex gap-1 border-t border-emerald-100/70 pt-3 dark:border-emerald-400/15">
              <span className="h-1 flex-1 rounded-full bg-indigo-500" />
              <span className="h-1 flex-1 rounded-full bg-emerald-500" />
              <span className="h-1 flex-1 rounded-full bg-sky-500" />
              <span className="h-1 flex-1 rounded-full bg-amber-500" />
            </div>
          </div>

          <div className="group rounded-2xl border border-amber-200/70 bg-gradient-to-br from-amber-50/55 via-white to-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md hover:shadow-amber-500/10 dark:border-amber-400/25 dark:from-amber-950/35 dark:via-[#141720] dark:to-[#141720] dark:hover:border-amber-400/45">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-500/25">
                <Briefcase className="h-[18px] w-[18px]" />
              </span>
              <span className="rounded-md border border-amber-200/70 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300">
                Recruiters
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {companyPackQ > 0 ? (
                <AnimatedCounter target={companyPackQ} group />
              ) : companyPacks > 0 ? (
                <AnimatedCounter target={companyPacks} group />
              ) : (
                "—"
              )}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-zinc-200">
              {companyPackQ > 0
                ? "Company prep questions"
                : "Company prep packs"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              {companyPacks > 0
                ? `Role-specific practice across ${companyPacks} company packs, plus a ${facts.vaultBar}% Mellow Vault track.`
                : `Role-specific practice packs, plus a ${facts.vaultBar}% Mellow Vault track.`}
            </p>
            <div className="mt-3 flex items-center gap-1.5 border-t border-amber-100/70 pt-2.5 font-mono text-[10px] font-semibold text-slate-600 dark:border-amber-400/15 dark:text-zinc-300">
              <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 dark:border-white/10 dark:bg-[#0B0D13]">
                OA
              </span>
              <span>→</span>
              <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 dark:border-white/10 dark:bg-[#0B0D13]">
                Tech
              </span>
              <span>→</span>
              <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                HR
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-white/[0.07] dark:text-zinc-400">
          <span>
            Daily challenges run at{" "}
            <strong className="font-semibold text-slate-800 dark:text-white">
              {facts.dailyTime}
            </strong>
          </span>
          <span className="font-medium text-indigo-700 dark:text-indigo-300">
            {facts.vaultBar}% to your next Vault unlock
          </span>
        </div>
      </div>
    </div>
  );
}
