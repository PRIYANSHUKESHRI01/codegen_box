"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Mic, CheckCircle2, Loader2, PlayCircle, Layers, ArrowDown, CalendarClock } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { MockInterviewExplorer } from "@/components/dashboard/interviews/MockInterviewExplorer";
import { VoiceVerificationGate } from "@/components/dashboard/voice/VoiceVerificationGate";
import { UsageLimitBanner } from "@/components/billing/UsageLimitBanner";
import { FreeTrialBanner } from "@/components/billing/FreeTrialBanner";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { useEntitlements } from "@/lib/useEntitlements";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { canStartNow, scheduleNote } from "@/lib/interviewSchedule";
import type { StudentInterviewSummary } from "@/types/interview";
import type { StudentInterviewTrackSummary } from "@/types/interviewTrack";

const TYPE_BADGE: Record<string, { label: string; className: string }> = {
  tpo_mock: { label: "Mock", className: "bg-cyan-500/10 text-cyan-400 border-cyan-500/25" },
  company: { label: "Company", className: "bg-accent-secondary/10 text-accent-secondary border-accent-secondary/25" },
  company_hiring: { label: "Shortlisted", className: "bg-teal-500/10 text-teal-500 border-teal-500/25" },
};

// The explorer keeps its place in the address (?domain=…&stack=…), which Next only lets a page read inside a Suspense boundary.
export default function InterviewsListPage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <InterviewsListContent />
    </Suspense>
  );
}

function InterviewsListContent() {
  const { status } = useAuthGuard(["user"]);
  // Once a domain is open the page is about that domain alone: the interviews the college and Mellow scheduled come back with "All domains".
  const params = useSearchParams();
  const domain = params.get("domain");
  const stackParam = params.get("stack");
  const setParam = params.get("set");
  const focused = domain !== null;
  const [interviews, setInterviews] = useState<StudentInterviewSummary[]>([]);
  const [tracks, setTracks] = useState<StudentInterviewTrackSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const entitlements = useEntitlements(status === "ready");

  useEffect(() => {
    if (status !== "ready") return;
    Promise.all([
      api.get<{ interviews: StudentInterviewSummary[] }>("/interviews").catch(() => ({ interviews: [] })),
      api.get<{ tracks: StudentInterviewTrackSummary[] }>("/interview-tracks").catch(() => ({ tracks: [] })),
    ])
      .then(([interviewsRes, tracksRes]) => {
        setInterviews(interviewsRes.interviews);
        setTracks(tracksRes.tracks);
      })
      .finally(() => setLoading(false));
  }, [status]);

  if (status !== "ready") return <SessionLoader />;

  // The student's own practice interviews live in their own section, so the ones set by their college stay easy to find.
  const practice = interviews.filter((i) => i.interview_type === "practice");
  const assigned = interviews.filter((i) => i.interview_type !== "practice");
  const notStartedAll = assigned.filter((i) => !i.my_session_status || i.my_session_status === "invited");
  // A college mock with a window: what is open now, what is coming, and what closed before the student started it.
  const notStarted = notStartedAll.filter((i) => i.schedule_state !== "upcoming" && i.schedule_state !== "closed");
  const scheduled = notStartedAll.filter((i) => i.schedule_state === "upcoming");
  const missed = notStartedAll.filter((i) => i.schedule_state === "closed");
  const inProgress = assigned.filter((i) => i.my_session_status === "in_progress");
  const completed = assigned.filter((i) => i.my_session_status === "completed");
  // What still needs the student: scheduled for them and not finished.
  const assignedCount = tracks.length + notStarted.length + inProgress.length + scheduled.length;

  return (
    <DashboardShell
      role="user"
      title="Mock AI Interview"
      subtitle="Voice interviews — each question is read aloud, you answer by speaking, and AI scores your result instantly."
      // The header's arrow steps out of the domain / stack that is open instead of leaving the page (it follows the page tree when nothing is open).
      back={
        focused
          ? stackParam && setParam
            ? { href: `/dashboard/interviews?domain=${encodeURIComponent(domain ?? "")}&stack=${encodeURIComponent(stackParam)}`, label: "Interview series" }
            : stackParam
              ? { href: `/dashboard/interviews?domain=${encodeURIComponent(domain ?? "")}`, label: "Tech stacks" }
              : { href: "/dashboard/interviews", label: "All domains" }
          : undefined
      }
    >
      {!loading && entitlements && (
        <UsageLimitBanner
          label="mock interviews"
          used={entitlements.mock_interviews_used_today}
          max={entitlements.max_mock_interviews_per_day}
        />
      )}
      {/* The free plan gets one AI mock interview, ever — no daily counter, so this is its banner. */}
      <FreeTrialBanner feature="mock_interview" />

      {/* Practise by domain, then tech stack, then a mock interview — the same path as the Vault AI Interview, without the qualification. */}
      <div className="mt-4 space-y-5">
        <VoiceVerificationGate surfaceLabel="Mock AI Interview" returnTo="/dashboard/interviews">
          <div className="space-y-3">
            {!focused && !loading && assignedCount > 0 && (
              <a href="#from-your-college" className="inline-flex items-center gap-1.5 rounded-full border border-accent-primary/30 bg-accent-primary/[0.07] px-3 py-1.5 text-2xs font-bold text-accent-primary transition-colors hover:bg-accent-primary/10">
                <ArrowDown className="h-3 w-3" aria-hidden /> {assignedCount} {assignedCount === 1 ? "interview" : "interviews"} waiting from your college
              </a>
            )}
            <MockInterviewExplorer />
          </div>

          {focused ? null : loading ? (
            <div className="mt-6 p-10 flex items-center justify-center gap-2 text-xs text-text-muted">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading interviews...
            </div>
          ) : interviews.length === 0 && tracks.length === 0 ? (
            <div id="from-your-college" className="mt-8 p-10 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
              Nothing from your college yet — shortlisted interviews and mock rounds they schedule for you will appear here.
            </div>
          ) : (
            <div id="from-your-college" className="mt-8 space-y-8 scroll-mt-20">
              {tracks.length > 0 && <TrackSection tracks={tracks} />}
              {inProgress.length > 0 && <InterviewSection title="Resume" interviews={inProgress} accent="warning" />}
              {notStarted.length > 0 && <InterviewSection title="Available" interviews={notStarted} accent="primary" />}
              {scheduled.length > 0 && <InterviewSection title="Scheduled" interviews={scheduled} accent="primary" />}
              {completed.length > 0 && <InterviewSection title="Completed" interviews={completed} accent="muted" />}
              {missed.length > 0 && <InterviewSection title="Closed" interviews={missed} accent="muted" />}
              {practice.length > 0 && <InterviewSection title="Your practice interviews" interviews={practice} accent="primary" />}
            </div>
          )}
        </VoiceVerificationGate>
      </div>
    </DashboardShell>
  );
}

function TrackSection({ tracks }: { tracks: StudentInterviewTrackSummary[] }) {
  return (
    <section className="space-y-4">
      <h2 className="text-base font-bold text-primary flex items-center gap-2">
        <Layers className="w-4 h-4 text-accent-primary" />
        <span>Final Interviews</span>
        <span className="text-xs font-normal text-text-muted">({tracks.length})</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {tracks.map((track) => (
          <Link
            key={track.id}
            href={`/dashboard/interview-tracks?slug=${track.slug}`}
            className="group relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-indigo-500/25 bg-surface p-5 shadow-subtle transition-all duration-300 ease-out hover:-translate-y-1 hover:border-indigo-500/45 hover:shadow-card"
          >
            <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md ring-1 ring-inset ring-white/25 transition-transform duration-300 group-hover:scale-105">
                <Layers className="h-5 w-5" />
              </div>
              <div className="flex flex-col items-end gap-1">
                {track.for_your_branch && <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-3xs font-bold uppercase text-sky-600 dark:text-sky-300">For your branch</span>}
                {track.company && (
                  <span className="rounded-full border border-accent-secondary/25 bg-accent-secondary/10 px-2 py-0.5 text-3xs font-bold uppercase text-accent-secondary">
                    {track.company.name}
                  </span>
                )}
              </div>
            </div>
            <h3 className="text-sm font-extrabold text-primary leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">{track.title}</h3>
            {track.role_title && <p className="text-xs text-text-secondary">{track.role_title}</p>}
            <div className="mt-auto flex items-center justify-between border-t border-border-subtle pt-3 text-2xs text-text-muted">
              <span className="font-semibold">{track.round_count} rounds</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400 transition-transform group-hover:translate-x-0.5">
                {track.my_round1_status === "in_progress" ? "Continue →" : track.my_round1_status === "completed" ? "View progress →" : "Start →"}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function InterviewSection({
  title,
  interviews,
  accent,
}: {
  title: string;
  interviews: StudentInterviewSummary[];
  accent: "warning" | "primary" | "muted";
}) {
  return (
    <section className="space-y-4">
      <h2 className="text-base font-bold text-primary flex items-center gap-2">
        {accent === "warning" && <span className="w-2 h-2 rounded-full bg-status-warning animate-pulse" />}
        <span>{title}</span>
        <span className="text-xs font-normal text-text-muted">({interviews.length})</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {interviews.map((interview) => {
          const isCompleted = interview.my_session_status === "completed";
          const isInProgress = interview.my_session_status === "in_progress";
          return (
            <Link
              key={interview.id}
              href={`/dashboard/interviews/view?slug=${interview.slug}`}
              className={cn(
                "group relative flex flex-col gap-3 overflow-hidden rounded-2xl border bg-surface p-5 shadow-subtle transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-card",
                isCompleted ? "border-emerald-500/30" : isInProgress ? "border-amber-500/30" : "border-border-subtle hover:border-indigo-500/40"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-0 top-0 h-[3px] transition-opacity duration-300",
                  isCompleted
                    ? "bg-gradient-to-r from-emerald-400 to-teal-400"
                    : isInProgress
                      ? "bg-gradient-to-r from-amber-400 to-orange-400"
                      : "bg-gradient-to-r from-indigo-500/0 via-indigo-500/80 to-violet-500/0 opacity-0 group-hover:opacity-100"
                )}
              />
              <div className="flex items-start justify-between gap-2">
                <div className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-md ring-1 ring-inset ring-white/25 transition-transform duration-300 group-hover:scale-105",
                  isCompleted ? "bg-gradient-to-br from-emerald-500 to-teal-600" : isInProgress ? "bg-gradient-to-br from-amber-500 to-orange-600" : "bg-gradient-to-br from-indigo-500 to-violet-600"
                )}>
                  <Mic className="w-5 h-5" />
                </div>
                <div className="flex flex-col items-end gap-1">
                  {interview.for_your_branch && <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-3xs font-bold uppercase text-sky-600 dark:text-sky-300">For your branch</span>}
                  {interview.company && TYPE_BADGE[interview.interview_type] && (
                    <span className={cn("rounded-full border px-2 py-0.5 text-3xs font-bold uppercase", TYPE_BADGE[interview.interview_type].className)}>
                      {interview.company.name}
                    </span>
                  )}
                  {interview.interview_type === "tpo_mock" && (
                    <span className={cn("rounded-full border px-2 py-0.5 text-3xs font-bold uppercase", TYPE_BADGE.tpo_mock.className)}>Mock</span>
                  )}
                  {interview.is_mock && interview.interview_type !== "tpo_mock" && (
                    <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-3xs font-bold uppercase text-amber-500">
                      Practice Round
                    </span>
                  )}
                  {isCompleted && (
                    <span className="flex items-center gap-1 text-3xs font-bold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" />
                      Completed
                    </span>
                  )}
                </div>
              </div>

              <h3 className="text-sm font-extrabold text-primary leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">{interview.title}</h3>
              {interview.description && <p className="text-xs text-text-secondary leading-relaxed line-clamp-2">{interview.description}</p>}
              {(() => {
                const note = scheduleNote(interview);
                return note ? (
                  <p
                    className={cn(
                      "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-3xs font-bold",
                      note.tone === "info" && "border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-300",
                      note.tone === "success" && "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
                      note.tone === "danger" && "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                    )}
                  >
                    <CalendarClock className="h-3 w-3" aria-hidden /> {note.text}
                  </p>
                ) : null;
              })()}

              <div className="mt-auto flex items-center justify-between border-t border-border-subtle pt-3 text-2xs text-text-muted">
                <span className="font-semibold">{interview.question_count} questions</span>
                {isInProgress ? (
                  <span className="flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                    <PlayCircle className="w-3.5 h-3.5" />
                    Continue
                  </span>
                ) : !isCompleted ? (
                  canStartNow(interview) ? (
                    <span className="font-bold text-indigo-600 dark:text-indigo-400 transition-transform group-hover:translate-x-0.5">Start →</span>
                  ) : (
                    <span className="font-bold text-text-muted">{interview.schedule_state === "upcoming" ? "Not open yet" : "Closed"}</span>
                  )
                ) : null}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
