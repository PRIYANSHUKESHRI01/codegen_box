"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  Gauge,
  Lock,
  Mic,
  Rocket,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { StudentCollegeAssessment, StudentLaunchpadCampaign } from "@/types/collegeAssessment";

interface Props {
  enabled?: boolean;
  /** `"overview"` renders a compact live banner on Dashboard Overview; `"assessments"` renders campaign cards above `/dashboard/assessments`. */
  mode?: "overview" | "assessments";
}

function formatTimeRemaining(endsAtIso: string | null): string | null {
  if (!endsAtIso) return null;
  const ms = new Date(endsAtIso).getTime() - Date.now();
  if (!Number.isFinite(ms)) return null;
  if (ms <= 0) return "Window closed";
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

export function LaunchpadOverviewBanner({ enabled = true, mode = "overview" }: Props) {
  const [campaigns, setCampaigns] = useState<StudentLaunchpadCampaign[]>([]);
  const [assessments, setAssessments] = useState<StudentCollegeAssessment[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    Promise.allSettled([
      api.get<{ campaigns: StudentLaunchpadCampaign[] }>("/assessments/campaigns"),
      api.get<{ assessments: StudentCollegeAssessment[] }>("/assessments"),
    ])
      .then(([campRes, assessRes]) => {
        if (cancelled) return;
        if (campRes.status === "fulfilled") {
          setCampaigns(campRes.value.campaigns ?? []);
        }
        if (assessRes.status === "fulfilled") {
          setAssessments(assessRes.value.assessments ?? []);
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const campaignSlotSlugs = useMemo(() => {
    const slugs = new Set<string>();
    campaigns.forEach((c) => {
      c.assessments.forEach((slot) => slugs.add(slot.slug));
    });
    return slugs;
  }, [campaigns]);

  const standaloneAssessments = useMemo(
    () =>
      mode === "overview"
        ? assessments.filter((a) => !campaignSlotSlugs.has(a.slug) && a.is_open)
        : [],
    [assessments, campaignSlotSlugs, mode]
  );

  const visibleCampaigns = useMemo(
    () =>
      mode === "overview"
        ? campaigns.filter((c) => c.status === "published" && (c.is_open || c.assessments_completed < c.assessments_total))
        : campaigns,
    [campaigns, mode]
  );

  if (!enabled || !loaded) return null;
  if (visibleCampaigns.length === 0 && standaloneAssessments.length === 0) return null;

  return (
    <div className="space-y-4">
      {visibleCampaigns.map((c) => {
        const isTech = c.track === "tech";
        const timeLeft = formatTimeRemaining(c.ends_at);
        const nextOpenSlot = c.assessments.find(
          (slot) => !slot.locked && !slot.blocked_by_proctoring && !slot.abandoned_locked && slot.status !== "completed"
        );
        const lockedAbandonedSlot = !nextOpenSlot
          ? c.assessments.find((slot) => slot.abandoned_locked)
          : undefined;
        const ctaHref = nextOpenSlot
          ? `/dashboard/assessments/view?slug=${encodeURIComponent(nextOpenSlot.slug)}`
          : lockedAbandonedSlot
            ? `/dashboard/assessments/view?slug=${encodeURIComponent(lockedAbandonedSlot.slug)}`
            : "/dashboard/assessments";

        const completionPct =
          c.assessments_total > 0
            ? Math.round((c.assessments_completed / c.assessments_total) * 100)
            : 0;

        return (
          <div
            key={c.id}
            className="relative overflow-hidden rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-50/60 via-surface to-emerald-50/35 p-6 shadow-[0_12px_32px_-12px_rgba(79,70,229,0.18),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-5 transition-all duration-300 ease-out hover:border-indigo-500/45 hover:shadow-[0_18px_40px_-14px_rgba(79,70,229,0.26),0_4px_12px_-2px_rgba(15,23,42,0.08)]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500" />
            <div className="pointer-events-none -right-12 -top-12 absolute h-40 w-40 rounded-full bg-indigo-500/10 blur-2xl" />

            <div className="relative flex flex-wrap items-start justify-between gap-4 pt-1">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-pill bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-[0_4px_12px_-2px_rgba(79,70,229,0.45)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                    <Rocket className="h-3 w-3" /> Launchpad 2026 &middot; Live
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-pill border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide shadow-sm",
                      isTech
                        ? "border-violet-500/25 bg-violet-500/10 text-violet-700"
                        : "border-emerald-500/25 bg-emerald-500/10 text-emerald-700"
                    )}
                  >
                    {isTech ? "Tech Track" : "Non-Tech Track"} &middot; {c.duration_days} Days
                  </span>
                  {timeLeft && (
                    <span className="inline-flex items-center gap-1 rounded-pill border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold text-amber-800 tabular-nums shadow-sm">
                      <Clock className="h-3 w-3 text-amber-600" /> {timeLeft}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-pill border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-700 shadow-sm">
                    <ShieldCheck className="h-3 w-3 text-emerald-600" /> Dual-Camera Proctored
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-extrabold tracking-tight text-primary">{c.title}</h3>
                  {c.subtitle && <p className="mt-0.5 text-xs text-text-muted">{c.subtitle}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {mode === "overview" && (
                  <Link
                    href="/dashboard/assessments"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-pill border border-border-subtle bg-surface px-4 py-2 text-xs font-bold text-primary shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/60 hover:bg-indigo-50/70 hover:text-indigo-700 hover:shadow-sm active:scale-[0.98]"
                  >
                    View All
                  </Link>
                )}
                <Link
                  href={ctaHref}
                  className="group/cta inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_8px_20px_-4px_rgba(79,70,229,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_26px_-4px_rgba(79,70,229,0.68)] hover:brightness-105 active:scale-[0.98]"
                >
                  {nextOpenSlot
                    ? `${nextOpenSlot.reaccess_granted ? "Resume" : nextOpenSlot.status === "in_progress" ? "Resume" : "Start"} Assessment ${nextOpenSlot.number}`
                    : lockedAbandonedSlot
                      ? `Assessment ${lockedAbandonedSlot.number} Locked · Contact Admin`
                    : c.assessments_completed === c.assessments_total
                      ? "Completed · Review Assessments"
                      : "Open Assessments"}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
                </Link>
              </div>
            </div>

            <div className="relative grid gap-3.5 sm:grid-cols-3">
              {c.assessments.map((slot) => {
                const isBlocked = Boolean(slot.blocked_by_proctoring);
                const isAbandonedLocked = !isBlocked && Boolean(slot.abandoned_locked);
                const isDone = !isBlocked && slot.status === "completed";
                const isLocked = !isBlocked && !isAbandonedLocked && slot.locked;
                const isInteractive = !isBlocked && !isLocked;

                return (
                  <div
                    key={slot.slug}
                    className={cn(
                      "group rounded-xl border p-4 flex flex-col justify-between gap-3 transition-all duration-200 ease-out",
                      isBlocked || isAbandonedLocked
                        ? "border-rose-500/35 bg-gradient-to-b from-rose-50/70 to-surface shadow-subtle hover:border-rose-500/55 hover:shadow-sm"
                        : isDone
                          ? "border-emerald-500/35 bg-gradient-to-b from-emerald-50/60 to-surface shadow-subtle hover:-translate-y-0.5 hover:border-emerald-500/60 hover:shadow-md"
                          : isLocked
                            ? "border-border-subtle bg-surface-muted/40 opacity-80"
                            : "border-indigo-500/35 bg-surface shadow-[0_6px_18px_-8px_rgba(79,70,229,0.28)] hover:-translate-y-1 hover:border-indigo-500/70 hover:shadow-[0_14px_28px_-10px_rgba(79,70,229,0.38)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-extrabold text-primary">
                        <span
                          className={cn(
                            "inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold shadow-sm transition-transform duration-200 group-hover:scale-105",
                            isBlocked || isAbandonedLocked
                              ? "bg-rose-600 text-white"
                              : isDone
                                ? "bg-emerald-600 text-white"
                                : isLocked
                                  ? "bg-surface-muted text-text-muted border border-border-subtle"
                                  : "bg-gradient-to-br from-indigo-600 to-violet-600 text-white"
                          )}
                        >
                          {slot.number}
                        </span>
                        Assessment {slot.number}
                      </span>
                      {isBlocked ? (
                        <span className="rounded-pill border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                          Blocked · 0%
                        </span>
                      ) : isAbandonedLocked ? (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                          <Lock className="h-3 w-3" /> Locked · Admin
                        </span>
                      ) : isDone ? (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 tabular-nums">
                          <CheckCircle2 className="h-3 w-3" />{" "}
                          {slot.overall_score_percent !== null ? `${slot.overall_score_percent}%` : "Done"}
                        </span>
                      ) : isLocked ? (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-surface px-2.5 py-0.5 text-[10px] font-bold text-text-muted">
                          <Lock className="h-3 w-3" /> Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 animate-pulse" />
                          {slot.reaccess_granted ? "Re-access Granted" : slot.status === "in_progress" ? "In Progress" : "Unlocked"}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-text-muted">
                      {slot.include_soft_skills && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 font-semibold text-blue-700">
                          <Sparkles className="h-2.5 w-2.5" /> Soft Skills
                        </span>
                      )}
                      {slot.include_coding && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-violet-500/20 bg-violet-500/10 px-2 py-0.5 font-semibold text-violet-700">
                          <Code2 className="h-2.5 w-2.5" /> Coding
                        </span>
                      )}
                      {slot.include_interview && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-700">
                          <Mic className="h-2.5 w-2.5" /> AI Interview
                        </span>
                      )}
                    </div>

                    <div className="border-t border-border-subtle/70 pt-2.5">
                      {isBlocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                          <Lock className="h-3 w-3" /> Closed due to proctoring violation
                        </span>
                      ) : isAbandonedLocked ? (
                        <Link
                          href={`/dashboard/assessments/view?slug=${encodeURIComponent(slot.slug)}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          <Lock className="h-3 w-3" /> Locked · Contact Admin for Re-access
                        </Link>
                      ) : isInteractive ? (
                        <Link
                          href={`/dashboard/assessments/view?slug=${encodeURIComponent(slot.slug)}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
                        >
                          {isDone ? "View Scorecard" : slot.reaccess_granted ? "Resume Assessment" : slot.status === "in_progress" ? "Resume Now" : "Start Assessment"}
                          <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-1" />
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted">
                          <Lock className="h-3 w-3" /> Complete previous assessment to unlock
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="relative rounded-xl border border-indigo-500/15 bg-gradient-to-r from-surface via-indigo-50/40 to-emerald-50/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[11px] text-text-muted tabular-nums shadow-sm">
              <div className="flex flex-wrap items-center gap-5">
                <span className="inline-flex items-center gap-1.5">
                  <Gauge className="h-4 w-4 text-indigo-600" />
                  Readiness:{" "}
                  <strong className={cn("font-extrabold", c.readiness_met ? "text-emerald-600" : "text-amber-600")}>
                    {c.readiness_score_percent}%
                  </strong>{" "}
                  <span>(min {c.min_readiness_percent}%)</span>
                </span>
                <div className="flex items-center gap-2.5">
                  <span>
                    Assessments Done:{" "}
                    <strong className="font-extrabold text-primary">
                      {c.assessments_completed}/{c.assessments_total}
                    </strong>
                  </span>
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-black/5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500 shadow-[0_0_8px_rgba(79,70,229,0.45)] transition-all duration-500"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                </div>
              </div>
              {c.ends_at && (
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-border-subtle bg-surface px-2.5 py-0.5 font-semibold text-text-secondary shadow-sm">
                  <Calendar className="h-3.5 w-3.5 text-indigo-600" /> Due {new Date(c.ends_at).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        );
      })}

      {standaloneAssessments.length > 0 && (
        <div className="rounded-panel border border-emerald-500/30 bg-surface p-4 shadow-subtle space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-primary">
              <ClipboardCheck className="h-4 w-4 text-emerald-600" />
              Assigned Campus Assessments ({standaloneAssessments.length})
            </div>
            <Link
              href="/dashboard/assessments"
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              Open All &rarr;
            </Link>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {standaloneAssessments.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-muted/40 p-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-primary">{a.title}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                    <span className="capitalize">{a.assignment_status.replace("_", " ")}</span>
                    <span>&middot; {a.modules_completed}/{a.modules_total} rounds</span>
                    {a.ends_at && <span>&middot; Due {new Date(a.ends_at).toLocaleDateString()}</span>}
                  </div>
                </div>
                <Link
                  href={`/dashboard/assessments/view?slug=${encodeURIComponent(a.slug)}`}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-pill bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white transition-all duration-150 hover:bg-indigo-700"
                >
                  {a.assignment_status === "completed" ? "Scorecard" : "Open"}
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
