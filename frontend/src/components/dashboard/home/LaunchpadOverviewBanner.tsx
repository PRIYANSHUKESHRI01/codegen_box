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
import { getStoredUser } from "@/lib/auth";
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
  const cacheKey = useMemo(() => {
    if (typeof window === "undefined") return null;
    try {
      const uid = getStoredUser()?.id ?? "anon";
      return `aptrun:launchpad-overview:${uid}`;
    } catch {
      return null;
    }
  }, []);

  const initialCache = useMemo(() => {
    if (!cacheKey || typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(cacheKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        campaigns?: StudentLaunchpadCampaign[];
        assessments?: StudentCollegeAssessment[];
      };
      if (parsed && (Array.isArray(parsed.campaigns) || Array.isArray(parsed.assessments))) {
        return {
          campaigns: parsed.campaigns ?? [],
          assessments: parsed.assessments ?? [],
        };
      }
      return null;
    } catch {
      return null;
    }
  }, [cacheKey]);

  const [campaigns, setCampaigns] = useState<StudentLaunchpadCampaign[]>(() => initialCache?.campaigns ?? []);
  const [assessments, setAssessments] = useState<StudentCollegeAssessment[]>(() => initialCache?.assessments ?? []);
  const [loaded, setLoaded] = useState(() => Boolean(initialCache));

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const refreshData = () => {
      Promise.allSettled([
        api.get<{ campaigns: StudentLaunchpadCampaign[] }>("/assessments/campaigns"),
        api.get<{ assessments: StudentCollegeAssessment[] }>("/assessments"),
      ])
        .then(([campRes, assessRes]) => {
          if (cancelled) return;
          const nextCampaigns = campRes.status === "fulfilled" ? (campRes.value.campaigns ?? []) : null;
          const nextAssessments = assessRes.status === "fulfilled" ? (assessRes.value.assessments ?? []) : null;

          if (nextCampaigns !== null) {
            setCampaigns(nextCampaigns);
          }
          if (nextAssessments !== null) {
            setAssessments(nextAssessments);
            if (typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("aptrun:assessments-count", { detail: nextAssessments.length }));
              try {
                const uid = getStoredUser()?.id ?? "anon";
                window.localStorage.setItem(`aptrun:student-assessments-count:${uid}`, String(nextAssessments.length));
              } catch {
                /* ignore storage quota */
              }
            }
          }

          if (cacheKey && typeof window !== "undefined" && (nextCampaigns !== null || nextAssessments !== null)) {
            try {
              window.localStorage.setItem(
                cacheKey,
                JSON.stringify({
                  campaigns: nextCampaigns ?? campaigns,
                  assessments: nextAssessments ?? assessments,
                })
              );
            } catch {
              /* ignore storage quota */
            }
          }
        })
        .finally(() => {
          if (!cancelled) setLoaded(true);
        });
    };

    refreshData();
    const timer = window.setInterval(refreshData, 15_000);
    window.addEventListener("focus", refreshData);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshData);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, cacheKey]);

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
            className="group/banner relative overflow-hidden rounded-3xl border border-indigo-500/25 bg-gradient-to-br from-indigo-50/75 via-surface to-emerald-50/45 dark:border-indigo-400/25 dark:from-[#151a2e] dark:via-surface dark:to-[#0f1d1b] p-6 shadow-[0_20px_48px_-18px_rgba(79,70,229,0.24),0_4px_14px_-4px_rgba(15,23,42,0.06)] dark:shadow-[0_24px_56px_-18px_rgba(0,0,0,0.65)] space-y-5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-indigo-500/45 dark:hover:border-indigo-400/45 hover:shadow-[0_26px_60px_-18px_rgba(79,70,229,0.34),0_8px_20px_-4px_rgba(15,23,42,0.09)] dark:hover:shadow-[0_28px_64px_-16px_rgba(79,70,229,0.3)]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500" />
            <div className="pointer-events-none -right-14 -top-14 absolute h-48 w-48 rounded-full bg-indigo-500/15 dark:bg-indigo-500/10 blur-3xl transition-opacity duration-500 group-hover/banner:opacity-90" />
            <div className="pointer-events-none -left-12 -bottom-12 absolute h-40 w-40 rounded-full bg-emerald-500/10 dark:bg-emerald-500/8 blur-3xl" />

            <div className="relative flex flex-wrap items-start justify-between gap-4 pt-1">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-pill bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-[0_6px_16px_-3px_rgba(79,70,229,0.5)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                    <Rocket className="h-3 w-3" /> Launchpad 2026 &middot; Live
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-pill border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide shadow-xs",
                      isTech
                        ? "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/30 dark:bg-violet-500/15 dark:text-violet-300"
                        : "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                    )}
                  >
                    {isTech ? "Tech Track" : "Non-Tech Track"} &middot; {c.duration_days} Days
                  </span>
                  {timeLeft && (
                    <span className="inline-flex items-center gap-1 rounded-pill border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300 px-2.5 py-1 text-[10px] font-bold tabular-nums shadow-xs">
                      <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" /> {timeLeft}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-pill border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300 px-2.5 py-1 text-[10px] font-bold shadow-xs">
                    <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> Dual-Camera Proctored
                  </span>
                </div>

                <div>
                  <h3 className="text-lg sm:text-xl font-black tracking-tight text-primary">{c.title}</h3>
                  {c.subtitle && <p className="mt-0.5 text-xs font-medium text-text-muted">{c.subtitle}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {mode === "overview" && (
                  <Link
                    href="/dashboard/assessments"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-pill border border-border-subtle bg-surface/95 px-4 py-2 text-xs font-bold text-primary shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/60 hover:bg-indigo-50/70 hover:text-indigo-700 dark:bg-elevated/80 dark:border-white/10 dark:hover:border-indigo-400/50 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300 hover:shadow-md active:scale-[0.98]"
                  >
                    View All
                  </Link>
                )}
                {!nextOpenSlot && lockedAbandonedSlot ? (
                  <span
                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-pill border border-rose-500/35 bg-gradient-to-r from-rose-500/15 to-amber-500/10 dark:border-rose-400/35 dark:from-rose-500/20 dark:to-amber-500/15 px-4 py-2.5 text-xs font-extrabold text-rose-700 dark:text-rose-300 shadow-[0_6px_18px_-6px_rgba(244,63,94,0.3)]"
                    title={lockedAbandonedSlot.abandoned_lock_reason || "Contact Admin / SuperAdmin for re-access."}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Assessment {lockedAbandonedSlot.number} Locked · Contact Admin
                  </span>
                ) : (
                  <Link
                    href={ctaHref}
                    className="group/cta inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(79,70,229,0.58)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-6px_rgba(79,70,229,0.7)] hover:brightness-105 active:scale-[0.98]"
                  >
                    {nextOpenSlot
                      ? `${nextOpenSlot.reaccess_granted ? "Resume" : nextOpenSlot.status === "in_progress" ? "Resume" : "Start"} Assessment ${nextOpenSlot.number}`
                      : c.assessments_completed === c.assessments_total
                        ? "Completed · Review Assessments"
                        : "Open Assessments"}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
                  </Link>
                )}
              </div>
            </div>

            <div className="relative grid gap-4 sm:grid-cols-3">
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
                      "group relative overflow-hidden rounded-2xl border p-4 flex flex-col justify-between gap-3.5 backdrop-blur-sm transition-all duration-300 ease-out",
                      isBlocked || isAbandonedLocked
                        ? "border-rose-500/35 bg-gradient-to-br from-rose-50/85 via-surface to-amber-50/25 dark:border-rose-500/35 dark:from-rose-950/35 dark:via-elevated/95 dark:to-amber-950/15 shadow-[0_8px_24px_-12px_rgba(244,63,94,0.28)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.65)] hover:-translate-y-1 hover:border-rose-500/60 dark:hover:border-rose-400/55 hover:shadow-[0_16px_32px_-12px_rgba(244,63,94,0.36)]"
                        : isDone
                          ? "border-emerald-500/35 bg-gradient-to-br from-emerald-50/80 via-surface to-teal-50/30 dark:border-emerald-500/35 dark:from-emerald-950/35 dark:via-elevated/95 dark:to-teal-950/15 shadow-[0_8px_24px_-12px_rgba(16,185,129,0.28)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.65)] hover:-translate-y-1 hover:border-emerald-500/60 dark:hover:border-emerald-400/55 hover:shadow-[0_18px_34px_-12px_rgba(16,185,129,0.36)]"
                          : isLocked
                            ? "border-border-subtle bg-surface-muted/50 dark:border-white/10 dark:bg-elevated/70 opacity-90 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-sm"
                            : "border-indigo-500/35 bg-gradient-to-br from-indigo-50/75 via-surface to-violet-50/30 dark:border-indigo-500/35 dark:from-indigo-950/40 dark:via-elevated/95 dark:to-violet-950/20 shadow-[0_10px_28px_-12px_rgba(79,70,229,0.34)] dark:shadow-[0_12px_30px_-14px_rgba(0,0,0,0.65)] hover:-translate-y-1.5 hover:border-indigo-500/70 dark:hover:border-indigo-400/60 hover:shadow-[0_20px_38px_-12px_rgba(79,70,229,0.44)]"
                    )}
                  >
                    <div
                      className={cn(
                        "pointer-events-none absolute inset-x-0 top-0 h-1 transition-opacity duration-300",
                        isBlocked || isAbandonedLocked
                          ? "bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500"
                          : isDone
                            ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                            : isLocked
                              ? "bg-slate-300/60 dark:bg-white/15"
                              : "bg-gradient-to-r from-indigo-600 via-violet-500 to-blue-500"
                      )}
                    />
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="inline-flex items-center gap-2 text-xs font-extrabold text-primary">
                        <span
                          className={cn(
                            "inline-flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-black shadow-sm transition-transform duration-300 group-hover:scale-110",
                            isBlocked || isAbandonedLocked
                              ? "bg-rose-600 bg-gradient-to-br from-rose-500 to-red-600 text-white ring-4 ring-rose-500/15"
                              : isDone
                                ? "bg-emerald-600 bg-gradient-to-br from-emerald-500 to-teal-600 text-white ring-4 ring-emerald-500/15"
                                : isLocked
                                  ? "bg-surface-muted text-text-muted border border-border-subtle dark:bg-white/10 dark:border-white/10"
                                  : "bg-indigo-600 bg-gradient-to-br from-indigo-600 to-violet-600 text-white ring-4 ring-indigo-500/20"
                          )}
                        >
                          {slot.number}
                        </span>
                        Assessment {slot.number}
                      </span>
                      {isBlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300">
                          <Lock className="h-2.5 w-2.5" /> Blocked · 0%
                        </span>
                      ) : isAbandonedLocked ? (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300">
                          <Lock className="h-3 w-3" /> Locked · Admin
                        </span>
                      ) : isDone ? (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300 tabular-nums">
                          <CheckCircle2 className="h-3 w-3" />{" "}
                          {(slot.scores_published ?? c.scores_published) && slot.overall_score_percent !== null
                            ? `${slot.overall_score_percent}%`
                            : "Done · Pending"}
                        </span>
                      ) : isLocked ? (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-surface px-2.5 py-0.5 text-[10px] font-bold text-text-muted dark:bg-white/5 dark:border-white/10">
                          <Lock className="h-3 w-3" /> Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:border-indigo-400/35 dark:bg-indigo-500/15 dark:text-indigo-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400 animate-pulse" />
                          {slot.reaccess_granted ? "Re-access Granted" : slot.status === "in_progress" ? "In Progress" : "Unlocked"}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-text-muted">
                      {slot.include_soft_skills && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-blue-500/25 bg-blue-500/10 px-2 py-0.5 font-semibold text-blue-700 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-300 transition-transform duration-200 group-hover:-translate-y-0.5">
                          <Sparkles className="h-2.5 w-2.5" /> Soft Skills
                        </span>
                      )}
                      {slot.include_coding && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 font-semibold text-violet-700 dark:border-violet-400/30 dark:bg-violet-500/15 dark:text-violet-300 transition-transform duration-200 group-hover:-translate-y-0.5">
                          <Code2 className="h-2.5 w-2.5" /> Coding
                        </span>
                      )}
                      {slot.include_interview && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300 transition-transform duration-200 group-hover:-translate-y-0.5">
                          <Mic className="h-2.5 w-2.5" /> AI Interview
                        </span>
                      )}
                    </div>

                    <div className="border-t border-border-subtle/70 pt-2.5">
                      {isBlocked ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                          <Lock className="h-3 w-3" /> Closed due to proctoring violation
                        </span>
                      ) : isAbandonedLocked ? (
                        <span
                          className="inline-flex cursor-not-allowed items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400"
                          title={slot.abandoned_lock_reason || "Contact Admin / SuperAdmin to unlock."}
                        >
                          <Lock className="h-3 w-3" /> Locked · Contact Admin
                        </span>
                      ) : isInteractive ? (
                        <Link
                          href={`/dashboard/assessments/view?slug=${encodeURIComponent(slot.slug)}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 transition-colors hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline"
                        >
                          {isDone
                            ? (slot.scores_published ?? c.scores_published)
                              ? "View Scorecard"
                              : "Submitted · Pending Score"
                            : slot.reaccess_granted
                              ? "Resume Assessment"
                              : slot.status === "in_progress"
                                ? "Resume Now"
                                : "Start Assessment"}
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

            <div className="relative rounded-2xl border border-indigo-500/20 bg-gradient-to-r from-surface/95 via-indigo-50/45 to-emerald-50/40 dark:border-white/10 dark:from-elevated/90 dark:via-indigo-950/35 dark:to-emerald-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[11px] text-text-muted tabular-nums shadow-sm backdrop-blur-sm">
              <div className="flex flex-wrap items-center gap-5">
                <span className="inline-flex items-center gap-1.5">
                  <Gauge className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Readiness:{" "}
                  <strong className={cn("font-extrabold", c.readiness_met ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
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
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-surface-muted dark:bg-white/10 ring-1 ring-inset ring-black/5 dark:ring-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500 shadow-[0_0_8px_rgba(79,70,229,0.45)] transition-all duration-500"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                </div>
              </div>
              {c.ends_at && (
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-border-subtle bg-surface dark:border-white/10 dark:bg-surface/80 px-2.5 py-0.5 font-semibold text-text-secondary shadow-sm">
                  <Calendar className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" /> Due {new Date(c.ends_at).toLocaleDateString()}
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
              <ClipboardCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Assigned Campus Assessments ({standaloneAssessments.length})
            </div>
            <Link
              href="/dashboard/assessments"
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open All &rarr;
            </Link>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {standaloneAssessments.map((a) => {
              const isCardLocked = Boolean(a.abandoned_locked || a.blocked_by_proctoring || a.campaign_locked);
              return (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-muted/40 p-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-primary">{a.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                      <span className="capitalize">
                        {isCardLocked ? "Locked" : a.assignment_status.replace("_", " ")}
                      </span>
                      <span>&middot; {a.modules_completed}/{a.modules_total} rounds</span>
                      {a.ends_at && <span>&middot; Due {new Date(a.ends_at).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  {isCardLocked ? (
                    <span className="inline-flex shrink-0 cursor-not-allowed items-center gap-1 rounded-pill border border-rose-500/30 bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300">
                      <Lock className="h-3.5 w-3.5" />
                      Locked
                    </span>
                  ) : (
                    <Link
                      href={`/dashboard/assessments/view?slug=${encodeURIComponent(a.slug)}`}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-pill bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white transition-all duration-150 hover:bg-indigo-700"
                    >
                      {a.assignment_status === "completed" ? (a.scores_published ? "Scorecard" : "Status") : "Open"}
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
