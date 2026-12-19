"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  GraduationCap,
  ListChecks,
  BookOpen,
  Code2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  FileText,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SessionLoader } from "@/components/ui/SessionLoader";
import { CountdownTimer } from "@/components/dashboard/student/CountdownTimer";
import { DifficultyBadge } from "@/components/problems/DifficultyBadge";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { useToast } from "@/lib/toast";
import { withReturnTo } from "@/lib/backNav";
import { codesAtAll } from "@/lib/departments";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import type { DriveStatus, MyDriveApplication, PlacementDriveDetail, PrepQuestionCategory } from "@/types/placement";
import { BranchChips } from "@/components/branches/BranchChips";
import { CampusDriveDetailContent } from "@/components/dashboard/drives/CampusDriveDetailContent";
import { UpcomingDrivesPage } from "@/components/dashboard/drives/UpcomingDrivesPage";

/** The way back from a single drive is the list it was opened from, not the Overview. */
const BACK_TO_LIST = { href: "/dashboard/drives", label: "Upcoming Drives" } as const;

interface ApiDriveDetailResponse {
  drive: {
    id: number;
    title: string;
    company: { id: number; name: string; slug: string; logo: string | null };
    role_title: string;
    ctc_range: string | null;
    drive_date: string;
    duration_minutes: number | null;
    eligibility: { min_cgpa: string | null; max_backlogs: number | null; eligible_branches: string[] | null };
    student_eligibility: { status: "eligible" | "not_eligible" | "unknown"; reasons: string[] };
    my_application: MyDriveApplication | null;
    status: DriveStatus;
    terms_and_conditions: string | null;
  };
  company: {
    id: number;
    name: string;
    slug: string;
    logo: string | null;
    overview: string | null;
    hiring_process: { name: string; description?: string }[] | null;
  };
  prep_questions: {
    id: number;
    asked_year: number;
    category: PrepQuestionCategory;
    round_name: string | null;
    question: string;
    answer_notes: string | null;
  }[];
  recommended_problems: {
    problem_slug: string;
    topic_tag: string | null;
    priority: number;
    title: string | null;
    difficulty: string | null;
    available: boolean;
  }[];
}

function mapDriveDetailFromApi(res: ApiDriveDetailResponse): PlacementDriveDetail {
  return {
    drive: {
      id: res.drive.id,
      title: res.drive.title,
      company: res.drive.company,
      roleTitle: res.drive.role_title,
      ctcRange: res.drive.ctc_range,
      driveDate: res.drive.drive_date,
      durationMinutes: res.drive.duration_minutes,
      eligibility: {
        minCgpa: res.drive.eligibility.min_cgpa !== null ? Number(res.drive.eligibility.min_cgpa) : null,
        maxBacklogs: res.drive.eligibility.max_backlogs,
        eligibleBranches: res.drive.eligibility.eligible_branches,
      },
      studentEligibility: res.drive.student_eligibility,
      myApplication: res.drive.my_application,
      status: res.drive.status,
      termsAndConditions: res.drive.terms_and_conditions,
    },
    company: {
      id: res.company.id,
      name: res.company.name,
      slug: res.company.slug,
      logo: res.company.logo,
      overview: res.company.overview,
      hiringProcess: res.company.hiring_process ?? [],
    },
    prepQuestions: res.prep_questions.map((q) => ({
      id: q.id,
      askedYear: q.asked_year,
      category: q.category,
      roundName: q.round_name,
      question: q.question,
      answerNotes: q.answer_notes,
    })),
    recommendedProblems: res.recommended_problems.map((p) => ({
      problemSlug: p.problem_slug,
      topicTag: p.topic_tag,
      priority: p.priority,
      title: p.title,
      difficulty: p.difficulty,
      available: p.available,
    })),
  };
}

type LoadState = "loading" | "ready" | "not_found" | "error";

const YEAR_FILTER_ALL = "All";
const CATEGORY_FILTER_ALL = "All";
const ROUND_FILTER_ALL = "All";

/**
 * /dashboard/drives is two screens on one address (a static export has no [id] segment, so a single drive is `?driveId=`):
 * without a drive id it is the Upcoming Drives list; with one it is that drive's prep pack. Notifications and old bookmarks
 * link to either form, so both keep working.
 */
export default function DrivesRoute() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <DrivesRouter />
    </Suspense>
  );
}

function DrivesRouter() {
  const searchParams = useSearchParams();
  const driveId = searchParams.get("driveId");
  const campusDrive = searchParams.get("campusDrive");
  if (campusDrive) return <CampusDriveDetailContent driveSlug={campusDrive} />;
  return driveId ? <PlacementDrivePreparePageContent driveId={driveId} /> : <UpcomingDrivesPage />;
}

function PlacementDrivePreparePageContent({ driveId }: { driveId: string }) {
  const router = useRouter();
  const triggerToast = useToast();
  const { status: authStatus, user: authUser } = useAuthGuard(["user"]);
  // The recommended problems are coding practice: a programme without it is not pointed at a Practice Arena it does not have.
  const codes = codesAtAll(authUser);

  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [detail, setDetail] = useState<PlacementDriveDetail | null>(null);
  const [yearFilter, setYearFilter] = useState<string>(YEAR_FILTER_ALL);
  const [categoryFilter, setCategoryFilter] = useState<string>(CATEGORY_FILTER_ALL);
  const [roundFilter, setRoundFilter] = useState<string>(ROUND_FILTER_ALL);
  // Computed once when the drive loads so CountdownTimer is never handed a
  // freshly-recomputed value on an unrelated re-render (which would reset its tick).
  const [minutesFromNow, setMinutesFromNow] = useState(0);

  const [registering, setRegistering] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const handleRegister = async () => {
    if (!detail) return;
    setRegistering(true);
    try {
      const res = await api.post<{ message: string; application: MyDriveApplication }>(
        `/drives/${detail.drive.id}/register`,
        {}
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              drive: {
                ...prev.drive,
                myApplication: res.application,
              },
            }
          : null
      );
      triggerToast.success(res.message || "You are now registered for this placement drive.", {
        title: "Registration Confirmed",
      });
    } catch (err) {
      triggerToast.error(err instanceof ApiError ? err.message : "Failed to register for drive.", {
        title: "Registration Failed",
      });
    } finally {
      setRegistering(false);
    }
  };

  const handleWithdraw = async () => {
    if (!detail) return;
    setWithdrawing(true);
    try {
      const res = await api.post<{ message: string; application: MyDriveApplication }>(
        `/drives/${detail.drive.id}/withdraw`,
        {}
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              drive: {
                ...prev.drive,
                myApplication: res.application,
              },
            }
          : null
      );
      triggerToast.info(res.message || "You have withdrawn your registration for this drive.", {
        title: "Registration Withdrawn",
      });
    } catch (err) {
      triggerToast.error(err instanceof ApiError ? err.message : "Failed to withdraw registration.", {
        title: "Withdrawal Failed",
      });
    } finally {
      setWithdrawing(false);
    }
  };

  useEffect(() => {
    if (authStatus !== "ready" || !driveId) return;
    let cancelled = false;
    setLoadState("loading");

    api
      .get<ApiDriveDetailResponse>(`/drives/${driveId}`)
      .then((res) => {
        if (cancelled) return;
        const mapped = mapDriveDetailFromApi(res);
        setDetail(mapped);
        setMinutesFromNow(Math.round((new Date(mapped.drive.driveDate).getTime() - Date.now()) / 60000));
        setLoadState("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadState(err instanceof ApiError && err.status === 404 ? "not_found" : "error");
      });

    return () => {
      cancelled = true;
    };
  }, [authStatus, driveId]);

  const years = useMemo(() => {
    if (!detail) return [];
    return Array.from(new Set(detail.prepQuestions.map((q) => q.askedYear))).sort((a, b) => b - a);
  }, [detail]);

  const categories = useMemo(() => {
    if (!detail) return [];
    return Array.from(new Set(detail.prepQuestions.map((q) => q.category)));
  }, [detail]);

  const rounds = useMemo(() => {
    if (!detail) return [];
    return Array.from(
      new Set(detail.prepQuestions.map((q) => q.roundName).filter(Boolean) as string[])
    );
  }, [detail]);

  const filteredQuestions = useMemo(() => {
    if (!detail) return [];
    return detail.prepQuestions.filter(
      (q) =>
        (yearFilter === YEAR_FILTER_ALL || q.askedYear === Number(yearFilter)) &&
        (categoryFilter === CATEGORY_FILTER_ALL || q.category === categoryFilter) &&
        (roundFilter === ROUND_FILTER_ALL || q.roundName === roundFilter)
    );
  }, [detail, yearFilter, categoryFilter, roundFilter]);

  const recommendedProblems = detail?.recommendedProblems ?? [];
  const availableRecommendedProblems = recommendedProblems.filter((p) => p.available);

  const currentDriveReturn = detail ? `/dashboard/drives?driveId=${detail.drive.id}` : null;
  const practiceHref = detail
    ? withReturnTo(
        `/dashboard/practice?slugs=${availableRecommendedProblems.map((p) => p.problemSlug).join(",")}&company=${encodeURIComponent(detail.company.name)}`,
        currentDriveReturn
      )
    : "/dashboard/practice";

  if (authStatus !== "ready" || loadState === "loading") {
    return <SessionLoader label={authStatus !== "ready" ? undefined : "Loading your prep pack..."} />;
  }

  if (loadState !== "ready" || !detail) {
    return (
      <DashboardShell role="user" title="Drive Unavailable" back={BACK_TO_LIST}>
        <div className="p-10 text-center rounded-panel bg-surface border border-border-subtle space-y-3">
          <AlertCircle className="w-8 h-8 text-text-muted mx-auto" />
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            {loadState === "not_found"
              ? "This drive is no longer available for your college — it may have been unmapped or hasn't been published yet."
              : "Something went wrong loading this drive. Please try again."}
          </p>
          <Link
            href="/dashboard/drives"
            className="inline-flex items-center gap-1.5 mt-2 text-xs font-bold text-accent-primary hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Upcoming Drives</span>
          </Link>
        </div>
      </DashboardShell>
    );
  }

  const { drive, company } = detail;
  const isPast = minutesFromNow <= 0;
  const isOpen = drive.status === "published" && !isPast;

  return (
    <DashboardShell
      role="user"
      title={`Prepare — ${company.name}`}
      subtitle={`${drive.roleTitle} · ${drive.ctcRange ?? "CTC not disclosed"}`}
      back={BACK_TO_LIST}
    >
      {/* Header */}
      <section className="p-5 sm:p-6 rounded-panel bg-surface border border-border-subtle shadow-subtle">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <CompanyLogo name={company.name} slug={company.slug} logo={company.logo} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h2 className="text-lg font-bold text-primary">{company.name}</h2>
                <span
                  className={cn(
                    "px-2 py-0.5 text-3xs font-bold uppercase rounded-full border inline-flex items-center gap-1",
                    isOpen
                      ? "bg-status-success/10 text-status-success border-status-success/25"
                      : "bg-elevated text-text-muted border-border-subtle"
                  )}
                >
                  {isOpen ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  {isOpen ? "Open for Applications" : isPast ? "Drive Concluded" : "Not Yet Open"}
                </span>
                {drive.myApplication && (
                  <span
                    className={cn(
                      "px-2 py-0.5 text-3xs font-bold uppercase rounded-full border inline-flex items-center gap-1",
                      drive.myApplication.stage === "offer_accepted"
                        ? "bg-status-success/10 text-status-success border-status-success/25"
                        : drive.myApplication.stage === "rejected" || drive.myApplication.stage === "withdrawn"
                        ? "bg-elevated text-text-muted border-border-subtle"
                        : "bg-accent-secondary/10 text-accent-secondary border-accent-secondary/25"
                    )}
                  >
                    Your Status: {drive.myApplication.stage_label}
                  </span>
                )}
              </div>
              <p className="text-sm text-text-secondary">{drive.roleTitle}</p>
              <p className="text-xs text-text-muted mt-1 flex items-center gap-1.5 flex-wrap">
                <Calendar className="w-3.5 h-3.5" />
                {new Date(drive.driveDate).toLocaleString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
                {drive.durationMinutes && (
                  <>
                    <Clock className="w-3.5 h-3.5 ml-2" />
                    {drive.durationMinutes} minutes
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="shrink-0 text-center lg:text-right">
            {isPast ? (
              <p className="text-sm font-bold text-text-muted">This drive has concluded</p>
            ) : (
              <>
                <span className="text-3xs uppercase tracking-wider text-text-muted font-semibold block mb-1.5">
                  Starts in
                </span>
                <CountdownTimer minutesFromNow={minutesFromNow} />
              </>
            )}
          </div>
        </div>
      </section>

      {/* Registration Gate & Status Card */}
      {drive.myApplication &&
      drive.myApplication.stage !== "withdrawn" &&
      drive.myApplication.stage !== "rejected" ? (
        <section className="p-4 sm:p-5 rounded-panel bg-status-success/10 border border-status-success/30 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-status-success shrink-0 mt-0.5" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-xs text-status-success">
                  You are registered for this drive
                </span>
                <span className="px-2 py-0.5 rounded-full text-3xs font-semibold uppercase bg-status-success/20 text-status-success">
                  Stage: {drive.myApplication.stage_label}
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-1">
                Your registration is active. You are cleared to take all linked online tests, coding contests, and technical interviews.
              </p>
            </div>
          </div>
          {isOpen && drive.myApplication.stage === "registered" && (
            <button
              type="button"
              onClick={handleWithdraw}
              disabled={withdrawing}
              className="text-xs text-text-muted hover:text-status-danger underline self-start sm:self-auto shrink-0 transition-colors disabled:opacity-50"
            >
              {withdrawing ? "Withdrawing..." : "Withdraw Registration"}
            </button>
          )}
        </section>
      ) : drive.studentEligibility.status === "eligible" ? (
        <section className="p-4 sm:p-5 rounded-panel bg-accent-primary/10 border border-accent-primary/30 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-accent-primary shrink-0 mt-0.5" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-xs text-accent-primary">
                  Registration Required for this Drive
                </span>
                <span className="px-2 py-0.5 rounded-full text-3xs font-semibold uppercase bg-accent-primary/20 text-accent-primary">
                  Eligible Candidate
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-1 max-w-xl">
                You meet all academic eligibility requirements for this role. Register now to participate in scheduled tests, coding rounds, and technical interviews.
              </p>
            </div>
          </div>
          {isOpen ? (
            <button
              type="button"
              onClick={handleRegister}
              disabled={registering}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-control bg-accent-primary text-text-inverse font-bold text-xs hover:bg-accent-primary-hover shadow-subtle shrink-0 transition-all disabled:opacity-50"
            >
              {registering ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Registering...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Register for Drive</span>
                </>
              )}
            </button>
          ) : (
            <span className="text-xs text-text-muted italic">
              {isPast ? "Registration has closed." : "Registration opens soon."}
            </span>
          )}
        </section>
      ) : (
        <section className="p-4 sm:p-5 rounded-panel bg-status-danger/10 border border-status-danger/30 shadow-subtle flex items-start gap-3">
          <XCircle className="w-5 h-5 text-status-danger shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-xs text-status-danger">
              Not Eligible to Register for this Drive
            </span>
            <p className="text-xs text-text-secondary mt-1">
              {drive.studentEligibility.reasons.length > 0
                ? drive.studentEligibility.reasons.join(" · ")
                : "You do not meet the academic criteria or eligible branches specified for this recruitment drive."}
            </p>
          </div>
        </section>
      )}

      {/* Overview + Eligibility */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-5 sm:p-6 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-5">
          <div>
            <h3 className="font-bold text-sm text-primary mb-2">About {company.name}</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              {company.overview ?? "No overview has been added for this company yet."}
            </p>
          </div>

          {company.hiringProcess.length > 0 && (
            <div>
              <h3 className="font-bold text-sm text-primary flex items-center gap-2 mb-3">
                <ListChecks className="w-4 h-4 text-accent-primary" />
                <span>Hiring Process</span>
              </h3>
              <div className="space-y-2.5">
                {company.hiringProcess.map((round, i) => (
                  <div key={round.name} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-accent-primary/10 border border-accent-primary/25 text-accent-primary text-2xs font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-primary">{round.name}</p>
                      {round.description && <p className="text-2xs text-text-muted mt-0.5">{round.description}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6 rounded-panel bg-surface border border-border-subtle shadow-subtle">
          <h3 className="font-bold text-sm text-primary flex items-center gap-2 mb-4">
            <GraduationCap className="w-4 h-4 text-accent-secondary" />
            <span>Eligibility Requirements</span>
          </h3>

          {drive.studentEligibility.status === "eligible" && (
            <div className="mb-4 p-3 rounded-control bg-status-success/10 border border-status-success/25 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-status-success shrink-0 mt-0.5" />
              <p className="text-xs font-bold text-status-success">You meet every requirement for this drive.</p>
            </div>
          )}
          {drive.studentEligibility.status === "not_eligible" && (
            <div className="mb-4 p-3 rounded-control bg-status-danger/10 border border-status-danger/25 space-y-1.5">
              <div className="flex items-start gap-2">
                <XCircle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
                <p className="text-xs font-bold text-status-danger">You don&apos;t currently meet every requirement.</p>
              </div>
              <ul className="pl-6 space-y-1 list-disc text-2xs text-text-secondary">
                {drive.studentEligibility.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
          {drive.studentEligibility.status === "unknown" && (
            <div className="mb-4 p-3 rounded-control bg-status-warning/10 border border-status-warning/25 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-status-warning shrink-0 mt-0.5" />
              <p className="text-2xs text-text-secondary">
                Part of your academic profile (CGPA/branch/backlogs) isn&apos;t on file yet, so we can&apos;t confirm your
                eligibility — check with your TPO.
              </p>
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Minimum CGPA</span>
              <span className="font-mono font-bold text-primary">
                {drive.eligibility.minCgpa !== null ? drive.eligibility.minCgpa.toFixed(2) : "No cutoff"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Max Active Backlogs</span>
              <span className="font-mono font-bold text-primary">
                {drive.eligibility.maxBacklogs !== null ? drive.eligibility.maxBacklogs : "No limit"}
              </span>
            </div>
            <div>
              <span className="text-text-muted block mb-1.5">Eligible Branches</span>
              <BranchChips
                tokens={drive.eligibility.eligibleBranches}
                chipClassName="px-2 py-0.5 rounded-full bg-elevated border border-border-subtle text-3xs font-bold text-text-secondary"
              />
            </div>
          </div>
          <p className="mt-4 pt-4 border-t border-border-subtle text-3xs text-text-muted leading-relaxed">
            Checked against the academic record your placement cell has on file for you. Spotted an error in your
            CGPA, branch or backlog count? Contact your TPO to get it corrected.
          </p>
        </div>
      </div>

      {/* Terms & Conditions */}
      <section className="p-5 sm:p-6 rounded-panel bg-surface border border-border-subtle shadow-subtle">
        <h3 className="font-bold text-sm text-primary flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4 text-accent-primary" />
          <span>Terms & Conditions</span>
        </h3>
        {drive.termsAndConditions ? (
          <p className="text-xs text-text-secondary leading-relaxed whitespace-pre-wrap">{drive.termsAndConditions}</p>
        ) : (
          <p className="text-xs text-text-muted">
            No specific terms have been published for this drive yet — your placement cell&apos;s standard policies apply.
          </p>
        )}
      </section>

      {/* Previous Year Questions */}
      <section className="p-5 sm:p-6 rounded-panel bg-surface border border-border-subtle shadow-subtle">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h3 className="font-bold text-sm sm:text-base text-primary flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-accent-primary" />
            <span>Previous Year Questions</span>
          </h3>
          <span className="text-3xs text-text-muted font-mono">{detail.prepQuestions.length} questions archived</span>
        </div>

        {detail.prepQuestions.length === 0 ? (
          <p className="text-xs text-text-muted">No previous-year questions have been added for {company.name} yet.</p>
        ) : (
          <>
            <div className="space-y-3 mb-5">
              {/* Round Filter */}
              {rounds.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-3xs font-bold text-text-muted uppercase tracking-wider mr-1">Round:</span>
                  <button
                    onClick={() => setRoundFilter(ROUND_FILTER_ALL)}
                    className={cn(
                      "px-2.5 py-1 rounded-control text-2xs font-bold border transition-colors",
                      roundFilter === ROUND_FILTER_ALL
                        ? "bg-accent-primary text-white border-accent-primary"
                        : "bg-elevated text-text-secondary border-border-subtle hover:text-primary"
                    )}
                  >
                    All Rounds
                  </button>
                  {rounds.map((r) => (
                    <button
                      key={r}
                      onClick={() => setRoundFilter(r)}
                      className={cn(
                        "px-2.5 py-1 rounded-control text-2xs font-bold border transition-colors",
                        roundFilter === r
                          ? "bg-accent-primary text-white border-accent-primary"
                          : "bg-elevated text-text-secondary border-border-subtle hover:text-primary"
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}

              {/* Year & Category Filters */}
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-3xs font-bold text-text-muted uppercase tracking-wider mr-1">Year:</span>
                  <button
                    onClick={() => setYearFilter(YEAR_FILTER_ALL)}
                    className={cn(
                      "px-2.5 py-1 rounded-control text-2xs font-bold border transition-colors",
                      yearFilter === YEAR_FILTER_ALL
                        ? "bg-accent-secondary text-white border-accent-secondary"
                        : "bg-elevated text-text-secondary border-border-subtle hover:text-primary"
                    )}
                  >
                    All Years
                  </button>
                  {years.map((y) => (
                    <button
                      key={y}
                      onClick={() => setYearFilter(String(y))}
                      className={cn(
                        "px-2.5 py-1 rounded-control text-2xs font-bold border transition-colors",
                        yearFilter === String(y)
                          ? "bg-accent-secondary text-white border-accent-secondary"
                          : "bg-elevated text-text-secondary border-border-subtle hover:text-primary"
                      )}
                    >
                      {y}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-3xs font-bold text-text-muted uppercase tracking-wider mr-1">Type:</span>
                  <button
                    onClick={() => setCategoryFilter(CATEGORY_FILTER_ALL)}
                    className={cn(
                      "px-2.5 py-1 rounded-control text-2xs font-bold border transition-colors",
                      categoryFilter === CATEGORY_FILTER_ALL
                        ? "bg-elevated font-semibold text-primary border-border-strong"
                        : "bg-elevated text-text-secondary border-border-subtle hover:text-primary"
                    )}
                  >
                    All Types
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCategoryFilter(c)}
                      className={cn(
                        "px-2.5 py-1 rounded-control text-2xs font-bold border transition-colors",
                        categoryFilter === c
                          ? "bg-elevated font-semibold text-primary border-border-strong"
                          : "bg-elevated text-text-secondary border-border-subtle hover:text-primary"
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3.5">
              {filteredQuestions.length === 0 ? (
                <div className="p-6 text-center rounded-control bg-elevated/40 border border-border-subtle text-xs text-text-muted">
                  No questions found matching your filter criteria. Try choosing &ldquo;All Rounds&rdquo; or &ldquo;All Years&rdquo;.
                </div>
              ) : (
                filteredQuestions.map((q) => (
                  <div key={q.id} className="p-4 sm:p-5 rounded-control bg-elevated/60 border border-border-subtle space-y-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {q.roundName && (
                        <span className="px-2 py-0.5 rounded-full bg-accent-primary/10 text-accent-primary border border-accent-primary/25 text-3xs font-bold">
                          {q.roundName}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-accent-secondary/10 text-accent-secondary border border-accent-secondary/25 text-3xs font-bold">
                        {q.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-elevated text-text-muted border border-border-subtle text-3xs font-bold">
                        {q.askedYear}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-primary leading-relaxed whitespace-pre-wrap font-sans">
                      {q.question}
                    </div>

                    {q.answerNotes && (
                      <div className="mt-2.5 p-3.5 rounded-control bg-surface/90 border border-border-subtle text-2xs text-text-secondary leading-relaxed whitespace-pre-wrap">
                        <div className="text-3xs font-bold uppercase tracking-wider text-accent-primary mb-1.5 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-accent-primary" />
                          <span>Answer & Solution Notes</span>
                        </div>
                        {q.answerNotes}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </section>

      {/* Recommended Practice — coding problems, so only for a programme that codes */}
      {codes && (
        <section>
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h3 className="text-base font-bold text-primary flex items-center gap-2">
              <Code2 className="w-4 h-4 text-accent-primary" />
              <span>Recommended Practice</span>
            </h3>
            {availableRecommendedProblems.length > 0 && (
              <button
                onClick={() => router.push(practiceHref)}
                className="text-2xs font-semibold text-accent-primary hover:underline flex items-center gap-1"
              >
                <span>Practice all {availableRecommendedProblems.length} recommended problems</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {recommendedProblems.length === 0 ? (
            <div className="p-8 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
              No practice problems have been mapped to {company.name} yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recommendedProblems.map((problem) => (
                <button
                  key={problem.problemSlug}
                  disabled={!problem.available}
                  onClick={() =>
                    problem.available &&
                    router.push(
                      withReturnTo(
                        `/dashboard/practice?slugs=${problem.problemSlug}&company=${encodeURIComponent(detail.company.name)}`,
                        currentDriveReturn
                      )
                    )
                  }
                  className={cn(
                    "text-left p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle transition-all space-y-3",
                    problem.available ? "hover:border-accent-primary/40 hover:shadow-card cursor-pointer" : "opacity-60 cursor-not-allowed"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    {problem.difficulty ? (
                      <DifficultyBadge difficulty={problem.difficulty} size="sm" />
                    ) : (
                      <span className="text-2xs text-text-muted">Difficulty TBD</span>
                    )}
                    {!problem.available && (
                      <span className="text-3xs font-bold px-2 py-0.5 rounded-full bg-elevated text-text-muted border border-border-subtle whitespace-nowrap">
                        Coming Soon
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-primary line-clamp-2">
                    {problem.title ?? problem.problemSlug}
                  </h4>
                  {problem.topicTag && (
                    <span className="inline-block text-2xs font-mono px-2 py-0.5 rounded-[5px] bg-elevated/80 border border-border-subtle text-text-muted">
                      {problem.topicTag}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </DashboardShell>
  );
}
