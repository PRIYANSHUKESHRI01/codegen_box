"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Code2,
  Globe,
  Layers,
  Rocket,
  Sparkles,
  Terminal,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { cn } from "@/lib/utils";

interface WorkspaceLaunchingSoonProps {
  launchDate: string;
  projectSlug?: string | null;
  projectTitle?: string | null;
}

function formatLaunchDate(isoDate: string): { display: string; short: string; daysRemaining: number | null } {
  const clean = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : "2026-12-31";
  const [y, m, d] = clean.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const display = target.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const short = target.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  return { display, short, daysRemaining: diffDays };
}

export function WorkspaceLaunchingSoon({
  launchDate,
  projectSlug,
  projectTitle,
}: WorkspaceLaunchingSoonProps) {
  const dateInfo = useMemo(() => formatLaunchDate(launchDate), [launchDate]);
  const projectHref = projectSlug
    ? `/dashboard/projects/view?slug=${encodeURIComponent(projectSlug)}`
    : "/dashboard/projects";

  const countdownHeadline =
    dateInfo.daysRemaining === null
      ? dateInfo.display
      : dateInfo.daysRemaining > 1
      ? `${dateInfo.daysRemaining} Days Left`
      : dateInfo.daysRemaining === 1
      ? "Launching Tomorrow"
      : dateInfo.daysRemaining === 0
      ? "Launching Today"
      : dateInfo.short;

  const pillars = [
    {
      icon: Code2,
      stripe: "from-indigo-500 via-blue-500 to-violet-500",
      cardGlow: "hover:border-indigo-500/45 hover:shadow-[0_20px_44px_-18px_rgba(99,102,241,0.45)]",
      iconCls: "text-white bg-gradient-to-br from-indigo-500 to-violet-600 shadow-[0_8px_18px_-6px_rgba(99,102,241,0.65)]",
      badgeCls: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
      badge: "Step 01 · Write Code",
      title: "Cloud Code Editor & Project Architecture",
      description:
        "Write clean production code directly inside your browser workspace with pre-configured runtimes, frameworks, dependencies, and SOW milestones ready to build.",
      bullets: [
        "Zero local machine or Docker setup needed",
        "Multi-file editor & real-world starter codebase",
        "Auto-synced milestones & workspace snapshots",
      ],
    },
    {
      icon: Terminal,
      stripe: "from-emerald-500 via-teal-400 to-cyan-500",
      cardGlow: "hover:border-emerald-500/45 hover:shadow-[0_20px_44px_-18px_rgba(16,185,129,0.45)]",
      iconCls: "text-white bg-gradient-to-br from-emerald-500 to-teal-600 shadow-[0_8px_18px_-6px_rgba(16,185,129,0.65)]",
      badgeCls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      badge: "Step 02 · Test & Debug",
      title: "Live Terminal, Testing & Interactive Debugging",
      description:
        "Execute automated tests, inspect real-time server logs, debug API endpoints and database queries, and verify your app preview before milestone submission.",
      bullets: [
        "Integrated terminal & live application preview",
        "Automated test & acceptance criteria checks",
        "Instant stack-trace inspection & debug logs",
      ],
    },
    {
      icon: Globe,
      stripe: "from-fuchsia-500 via-purple-500 to-amber-500",
      cardGlow: "hover:border-fuchsia-500/45 hover:shadow-[0_20px_44px_-18px_rgba(192,38,211,0.42)]",
      iconCls: "text-white bg-gradient-to-br from-fuchsia-500 to-violet-600 shadow-[0_8px_18px_-6px_rgba(192,38,211,0.6)]",
      badgeCls: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/25",
      badge: "Coming Next · Live Deploy",
      title: "One-Click Cloud Deployments That Employers Value",
      description:
        "Soon after launch, you will be able to deploy finished projects straight to live production URLs — turning your code into verified, employer-ready engineering proof.",
      bullets: [
        "Live shareable production deployment URLs",
        "Built-in cloud hosting & release pipeline",
        "Build & showcase real projects employers trust",
      ],
    },
  ];

  return (
    <DashboardShell
      role="user"
      title={projectTitle ? `${projectTitle} — Workspace` : "Cloud Project Workspace"}
      subtitle="AptRun Cloud IDE, Testing & Debugging Sandbox + Employer-Ready Project Deployment Pipeline"
      back={
        projectSlug
          ? { href: projectHref, label: projectTitle || "Project Details" }
          : { href: "/dashboard/projects", label: "Project Lab" }
      }
    >
      <div className="space-y-7 pb-10">
        {/* Highlighted Launch Spotlight Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-indigo-500/35 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 p-[1px] shadow-[0_24px_60px_-22px_rgba(79,70,229,0.55)]">
          <div className="relative flex flex-col gap-4 rounded-[23px] bg-gradient-to-r from-slate-950 via-indigo-950/95 to-violet-950 px-6 py-5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-fuchsia-500/20 blur-3xl" />
            <div className="flex items-start gap-4 sm:items-center">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-[0_10px_25px_-6px_rgba(245,158,11,0.75)]">
                <Rocket className="h-6 w-6" />
                <span className="absolute -right-1 -top-1 flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-85" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
                </span>
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Cloud Workspace Launching Soon
                </div>
                <div className="mt-0.5 text-lg font-black tracking-tight text-white sm:text-2xl">
                  Going Live on{" "}
                  <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-300 bg-clip-text text-transparent">
                    {dateInfo.display}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 backdrop-blur-sm">
                <CalendarClock className="h-4 w-4 text-emerald-300" />
                <div className="text-left">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/80">Countdown</div>
                  <div className="text-sm font-black leading-tight text-white">{countdownHeadline}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main Hero Card */}
        <section className="relative overflow-hidden rounded-3xl border border-indigo-500/25 bg-gradient-to-br from-indigo-500/[0.09] via-surface to-fuchsia-500/[0.07] p-6 shadow-[0_22px_50px_-24px_rgba(79,70,229,0.28)] transition-all duration-300 hover:shadow-[0_26px_60px_-22px_rgba(79,70,229,0.36)] sm:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/18 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-emerald-500/12 blur-3xl" />

          <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-5">
              {projectTitle && (
                <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-extrabold text-indigo-700 dark:text-indigo-300 shadow-xs">
                  <Layers className="h-3.5 w-3.5" />
                  Selected Project: {projectTitle}
                </span>
              )}

              <h2 className="text-2xl font-black tracking-tight text-primary sm:text-3xl lg:text-[40px] lg:leading-[1.15]">
                Write Code, Test, Debug &amp;{" "}
                <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-indigo-400 dark:via-violet-400 dark:to-fuchsia-400">
                  Deploy Real Projects
                </span>{" "}
                That Matter to Employers
              </h2>

              <p className="text-sm leading-relaxed text-text-secondary sm:text-[15.5px]">
                Our browser-based Cloud Workspace is scheduled to launch on{" "}
                <strong className="font-extrabold text-primary underline decoration-indigo-500/50 decoration-2 underline-offset-4">
                  {dateInfo.display}
                </strong>
                . You will write real full-stack code, run tests and debug interactively right inside your workspace,
                and — with upcoming one-click cloud deployments built directly into AptRun — ship production projects
                with live URLs that prove your skills to employers.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {projectSlug && (
                  <Link
                    href={projectHref}
                    className="inline-flex items-center gap-2 rounded-btn bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-[0_12px_24px_-10px_rgba(79,70,229,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 hover:shadow-[0_16px_30px_-10px_rgba(79,70,229,0.85)] active:scale-[0.98] sm:text-sm"
                  >
                    <BookOpen className="h-4 w-4" />
                    Read Statement of Work &amp; Milestones
                  </Link>
                )}
                <Link
                  href="/dashboard/projects"
                  className="inline-flex items-center gap-2 rounded-btn border border-border-strong bg-surface px-4 py-2.5 text-xs font-bold text-primary shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-500/45 hover:bg-surface-hover hover:shadow-md active:scale-[0.98] sm:text-sm"
                >
                  <Layers className="h-4 w-4 text-accent-primary" />
                  Browse All Projects
                </Link>
                <Link
                  href="/dashboard/practice"
                  className="inline-flex items-center gap-2 rounded-btn border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500/15 hover:shadow-md active:scale-[0.98] sm:text-sm"
                >
                  <Code2 className="h-4 w-4" />
                  Practice DSA Meanwhile
                </Link>
              </div>
            </div>

            {/* Right Interactive Cloud Console Preview Card */}
            <div className="w-full shrink-0 rounded-2xl border border-indigo-500/30 bg-slate-950 p-4 text-slate-100 shadow-[0_24px_48px_-16px_rgba(15,23,42,0.75)] transition-transform duration-300 hover:-translate-y-1 lg:w-[360px]">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="rounded-full border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                  aptrun-cloud-workspace
                </span>
              </div>

              <div className="mt-3.5 space-y-2.5 font-mono text-[11px]">
                <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                  <div className="text-slate-400">$ aptrun workspace status</div>
                  <div className="mt-1.5 flex items-center gap-1.5 font-bold text-amber-300">
                    <Rocket className="h-3.5 w-3.5 shrink-0" />
                    <span>Launching {dateInfo.display}</span>
                  </div>
                </div>
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-slate-200">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>Write code in browser IDE</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>Run tests, inspect logs &amp; debug</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-fuchsia-400" />
                    <span>Upcoming: One-click cloud deployment</span>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-gradient-to-r from-emerald-500/20 to-teal-500/15 px-3.5 py-2.5 font-sans text-xs font-bold text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5" />
                    Build Projects Employers Care About
                  </span>
                  <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
                    {dateInfo.short}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="grid gap-5 md:grid-cols-3">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className={cn(
                  "group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border-subtle bg-surface p-6 shadow-subtle transition-all duration-300 hover:-translate-y-1.5",
                  item.cardGlow
                )}
              >
                <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", item.stripe)} />

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110",
                        item.iconCls
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className={cn("rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider", item.badgeCls)}>
                      {item.badge}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-extrabold text-primary">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-text-secondary sm:text-[13px]">
                    {item.description}
                  </p>
                </div>

                <ul className="mt-5 space-y-2 border-t border-border-subtle pt-3.5">
                  {item.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      </div>
    </DashboardShell>
  );
}
