"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  Lock,
  Mic,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { LaunchpadOverviewBanner } from "@/components/dashboard/home/LaunchpadOverviewBanner";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { StudentCollegeAssessment } from "@/types/collegeAssessment";

type FilterTab = "all" | "active" | "completed" | "locked";

export default function StudentAssessmentsPage() {
  const { status } = useAuthGuard(["user"]);
  const [assessments, setAssessments] = useState<StudentCollegeAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");

  useEffect(() => {
    if (status !== "ready") return;
    let cancelled = false;
    const fetchAll = () => {
      api
        .get<{ assessments: StudentCollegeAssessment[] }>("/assessments")
        .then((res) => {
          if (!cancelled) {
            setAssessments(res.assessments ?? []);
          }
        })
        .catch((err) => {
          if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not load your assessments.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    };
    fetchAll();
    const timer = window.setInterval(() => {
      fetchAll();
    }, 12_000);
    const onFocus = () => fetchAll();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [status]);

  const counts = useMemo(() => {
    let completed = 0;
    let locked = 0;
    let active = 0;
    assessments.forEach((a) => {
      const isCardLocked = Boolean(a.abandoned_locked || a.blocked_by_proctoring || a.campaign_locked);
      if (isCardLocked) locked += 1;
      else if (a.assignment_status === "completed") completed += 1;
      else active += 1;
    });
    return { all: assessments.length, active, completed, locked };
  }, [assessments]);

  const filteredAssessments = useMemo(() => {
    return assessments.filter((a) => {
      const isCardLocked = Boolean(a.abandoned_locked || a.blocked_by_proctoring || a.campaign_locked);
      if (filterTab === "locked") return isCardLocked;
      if (filterTab === "completed") return !isCardLocked && a.assignment_status === "completed";
      if (filterTab === "active") return !isCardLocked && a.assignment_status !== "completed";
      return true;
    });
  }, [assessments, filterTab]);

  if (status !== "ready" || loading) return <SessionLoader />;

  return (
    <DashboardShell
      role="user"
      title="Campus Assessments"
      subtitle="Proctored multi-round evaluations mapped to your cohort. Complete each sitting smoothly in one continuous flow."
      back={{ href: "/dashboard", label: "Overview" }}
    >
      <div className="space-y-6">
        {/* Top Navigation & Quick Stats Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-pill border border-border-subtle bg-surface px-3.5 py-1.5 text-xs font-bold text-text-secondary shadow-subtle transition-all duration-150 hover:-translate-x-0.5 hover:border-indigo-500/40 hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>

          {assessments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-border-subtle bg-surface px-3 py-1 text-primary shadow-subtle tabular-nums">
                <ClipboardCheck className="h-3.5 w-3.5 text-indigo-600" />
                {counts.all} Total
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-indigo-700 tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {counts.active} Active
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-emerald-700 tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {counts.completed} Completed
              </span>
              {counts.locked > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-rose-700 tabular-nums">
                  <Lock className="h-3.5 w-3.5" />
                  {counts.locked} Locked
                </span>
              )}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <LaunchpadOverviewBanner enabled={status === "ready"} mode="assessments" />

        {assessments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-subtle bg-surface p-12 text-center shadow-subtle">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-extrabold text-primary">No assessments assigned right now</h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-text-muted">
              When a Launchpad campaign or internal campus assessment is published for your college or branch, it will appear here immediately.
            </p>
            <div className="mt-5">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-pill border border-border-subtle bg-surface-muted px-4 py-2 text-xs font-bold text-primary transition hover:border-indigo-500/40 hover:bg-surface-hover"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Return to Overview
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold tracking-tight text-primary">Your Assessment Cards</h2>
                <p className="text-[11px] text-text-muted">
                  Each assessment runs in one continuous dual-camera proctored sitting across all enabled rounds.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "all", label: `All (${counts.all})` },
                    { key: "active", label: `Active (${counts.active})` },
                    { key: "completed", label: `Completed (${counts.completed})` },
                    { key: "locked", label: `Locked (${counts.locked})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterTab(tab.key)}
                    className={cn(
                      "cursor-pointer rounded-pill border px-3 py-1 text-[11px] font-bold transition-all duration-150 active:scale-[0.98]",
                      filterTab === tab.key
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-subtle"
                        : "border-border-subtle bg-surface text-text-secondary hover:border-indigo-500/40 hover:text-primary"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredAssessments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-subtle bg-surface/60 p-8 text-center text-xs text-text-muted">
                No {filterTab} assessments found.
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {filteredAssessments.map((a) => {
                  const pct = a.modules_total > 0 ? Math.round((a.modules_completed / a.modules_total) * 100) : 0;
                  const isCardLocked = Boolean(a.abandoned_locked || a.blocked_by_proctoring || a.campaign_locked);
                  const isDone = !isCardLocked && a.assignment_status === "completed";
                  const isInProgress = !isCardLocked && a.assignment_status === "in_progress";

                  return (
                    <div
                      key={a.id}
                      className={cn(
                        "group relative overflow-hidden flex flex-col justify-between rounded-3xl border p-6 backdrop-blur-sm transition-all duration-300 ease-out",
                        isCardLocked
                          ? "border-rose-500/35 bg-gradient-to-br from-rose-50/80 via-surface to-amber-50/30 shadow-[0_14px_32px_-16px_rgba(244,63,94,0.28),0_2px_8px_-2px_rgba(15,23,42,0.05)] hover:-translate-y-1 hover:border-rose-500/55 hover:shadow-[0_22px_44px_-16px_rgba(244,63,94,0.36)]"
                          : isDone
                            ? "border-emerald-500/35 bg-gradient-to-br from-emerald-50/75 via-surface to-teal-50/30 shadow-[0_14px_32px_-16px_rgba(16,185,129,0.26),0_2px_8px_-2px_rgba(15,23,42,0.05)] hover:-translate-y-1.5 hover:border-emerald-500/60 hover:shadow-[0_24px_48px_-16px_rgba(16,185,129,0.36)]"
                            : "border-indigo-500/30 bg-gradient-to-br from-indigo-50/75 via-surface to-violet-50/35 shadow-[0_14px_34px_-16px_rgba(79,70,229,0.24),0_2px_8px_-2px_rgba(15,23,42,0.05)] hover:-translate-y-1.5 hover:border-indigo-500/60 hover:shadow-[0_24px_50px_-16px_rgba(79,70,229,0.36)]"
                      )}
                    >
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-x-0 top-0 h-1.5",
                          isCardLocked
                            ? "bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500"
                            : isDone
                              ? "bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500"
                              : "bg-gradient-to-r from-indigo-600 via-violet-500 to-blue-500"
                        )}
                      />
                      <div
                        className={cn(
                          "pointer-events-none -right-10 -top-10 absolute h-32 w-32 rounded-full blur-2xl transition-opacity duration-300 group-hover:opacity-90",
                          isCardLocked
                            ? "bg-rose-500/15"
                            : isDone
                              ? "bg-emerald-500/15"
                              : "bg-indigo-500/15"
                        )}
                      />

                      <div className="relative space-y-4 pt-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-transform duration-300 group-hover:scale-110",
                                isCardLocked
                                  ? "bg-gradient-to-br from-rose-500 to-red-600"
                                  : isDone
                                    ? "bg-gradient-to-br from-emerald-500 to-teal-600"
                                    : "bg-gradient-to-br from-indigo-600 to-violet-600"
                              )}
                            >
                              {isCardLocked ? (
                                <Lock className="h-4 w-4" />
                              ) : isDone ? (
                                <Trophy className="h-4 w-4" />
                              ) : (
                                <ClipboardCheck className="h-4 w-4" />
                              )}
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide shadow-xs",
                                isCardLocked && "border-rose-500/30 bg-rose-500/10 text-rose-700",
                                !isCardLocked && isDone && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
                                !isCardLocked && isInProgress && "border-amber-500/30 bg-amber-500/10 text-amber-700",
                                !isCardLocked && !isDone && !isInProgress && "border-indigo-500/25 bg-indigo-500/10 text-indigo-700"
                              )}
                            >
                              {isCardLocked ? (
                                <Lock className="h-3 w-3" />
                              ) : isDone ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                              )}
                              {a.blocked_by_proctoring
                                ? "Blocked · Violation"
                                : a.abandoned_locked
                                  ? "Locked · Contact Admin"
                                  : a.campaign_locked
                                    ? "Locked"
                                    : a.reaccess_granted && !isDone
                                      ? "Re-access Granted"
                                      : a.assignment_status.replace("_", " ")}
                            </span>
                          </div>

                          {a.scores_published && a.overall_score_percent !== null ? (
                            <span className="inline-flex items-center gap-1 rounded-pill border border-indigo-500/30 bg-indigo-500/15 px-3 py-1 text-xs font-extrabold text-indigo-700 tabular-nums shadow-xs">
                              <Trophy className="h-3.5 w-3.5 text-amber-500" />
                              Score: {a.overall_score_percent}%
                            </span>
                          ) : a.modules_completed > 0 || isDone ? (
                            <span className="rounded-pill border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 shadow-xs">
                              Result Pending Publication
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-pill border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 shadow-xs">
                              <ShieldCheck className="h-3 w-3" /> Dual-Cam Proctored
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-base font-black leading-snug tracking-tight text-primary">{a.title}</h3>
                          {a.description && <p className="mt-1 text-xs leading-relaxed text-text-muted line-clamp-2">{a.description}</p>}
                        </div>

                        <div className="flex flex-wrap gap-2 text-[11px]">
                          {a.modules.soft_skills.enabled && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold transition-transform duration-200 group-hover:-translate-y-0.5",
                                a.modules.soft_skills.completed
                                  ? "border-blue-500/35 bg-blue-500/12 text-blue-700 shadow-2xs"
                                  : "border-blue-500/20 bg-blue-500/[0.06] text-blue-700"
                              )}
                            >
                              <Sparkles className="h-3 w-3" /> Soft Skills
                              {a.modules.soft_skills.completed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                            </span>
                          )}
                          {a.modules.coding.enabled && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold transition-transform duration-200 group-hover:-translate-y-0.5",
                                a.modules.coding.completed
                                  ? "border-violet-500/35 bg-violet-500/12 text-violet-700 shadow-2xs"
                                  : "border-violet-500/20 bg-violet-500/[0.06] text-violet-700"
                              )}
                            >
                              <Code2 className="h-3 w-3" /> Coding
                              {a.modules.coding.completed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                            </span>
                          )}
                          {a.modules.interview.enabled && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold transition-transform duration-200 group-hover:-translate-y-0.5",
                                a.modules.interview.completed
                                  ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 shadow-2xs"
                                  : "border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-700"
                              )}
                            >
                              <Mic className="h-3 w-3" /> AI Interview
                              {a.modules.interview.completed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                            </span>
                          )}
                        </div>

                        <div className="space-y-1.5 rounded-xl border border-border-subtle/60 bg-surface/80 p-3">
                          <div className="flex items-center justify-between text-[11px] text-text-muted tabular-nums">
                            <span className="font-semibold">
                              Progress: <strong className="text-primary">{a.modules_completed}/{a.modules_total} rounds</strong>
                            </span>
                            <span className="font-extrabold text-primary">{pct}%</span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-black/5">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all duration-500",
                                isCardLocked
                                  ? "bg-gradient-to-r from-rose-500 to-pink-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]"
                                  : isDone
                                    ? "bg-gradient-to-r from-emerald-500 to-teal-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                                    : "bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500 shadow-[0_0_8px_rgba(79,70,229,0.45)]"
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="relative mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/70 pt-3.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                          {a.enforce_sequence && (
                            <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-surface px-2.5 py-0.5 font-semibold">
                              <Lock className="h-3 w-3 text-indigo-600" /> Sequential
                            </span>
                          )}
                          {a.ends_at && (
                            <span className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-surface px-2.5 py-0.5 font-semibold tabular-nums">
                              <Calendar className="h-3 w-3 text-indigo-600" /> Due {new Date(a.ends_at).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        {isCardLocked ? (
                          <span
                            data-testid={`assessment-card-locked-${a.slug}`}
                            title={
                              a.abandoned_lock_reason ||
                              a.campaign_lock_reason ||
                              "Locked until Admin or SuperAdmin grants re-access."
                            }
                            className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-pill border border-rose-500/35 bg-gradient-to-r from-rose-500/15 to-amber-500/10 px-4 py-1.5 text-xs font-extrabold text-rose-700 shadow-xs"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Locked
                          </span>
                        ) : (
                          <Link
                            href={`/dashboard/assessments/view?slug=${encodeURIComponent(a.slug)}`}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1.5 rounded-pill px-4 py-2 text-xs font-extrabold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98]",
                              isDone
                                ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105"
                                : "bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 hover:brightness-105"
                            )}
                          >
                            {isDone
                              ? a.scores_published
                                ? "View Scorecard"
                                : "View Status"
                              : a.reaccess_granted
                                ? "Resume Assessment"
                                : isInProgress
                                  ? "Open Assessment"
                                  : "Open Assessment"}
                            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
