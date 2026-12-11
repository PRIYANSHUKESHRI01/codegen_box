"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { subscribeToArrivals } from "@/lib/notifications";
import type { StudentCampusDrive } from "@/types/campusDrive";
import type { MyDriveApplication, UpcomingPlacementDrive } from "@/types/placement";

/** One drive as `GET /drives` sends it (snake_case); the student's own college, published drives only. */
export interface ApiDriveSummary {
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
}

/** A drive plus how far away it is, measured once when it was loaded (a ticking CountdownTimer must never be handed a fresh value per render). */
export interface DriveCard extends UpcomingPlacementDrive {
  minutesFromNow: number;
}

export function mapDriveFromApi(d: ApiDriveSummary, now: number = Date.now()): DriveCard {
  return {
    id: d.id,
    title: d.title,
    company: d.company,
    roleTitle: d.role_title,
    ctcRange: d.ctc_range,
    driveDate: d.drive_date,
    durationMinutes: d.duration_minutes,
    eligibility: {
      minCgpa: d.eligibility.min_cgpa !== null ? Number(d.eligibility.min_cgpa) : null,
      maxBacklogs: d.eligibility.max_backlogs,
      eligibleBranches: d.eligibility.eligible_branches,
    },
    studentEligibility: d.student_eligibility,
    myApplication: d.my_application,
    minutesFromNow: Math.round((new Date(d.drive_date).getTime() - now) / 60000),
  };
}

/** Where the student stands with a drive that is still ahead of them: an application they have not yet had rejected or withdrawn. */
export function isApplied(drive: Pick<DriveCard, "myApplication">): boolean {
  return !!drive.myApplication;
}

export interface DriveGroups {
  /** Still ahead of the student, soonest first. */
  upcoming: DriveCard[];
  /** Already happened, most recent first. */
  past: DriveCard[];
  /** The soonest upcoming one, if any. */
  next: DriveCard | null;
  /** Upcoming drives the student meets every requirement for. */
  eligible: number;
  /** Drives (any date) the student has an application in. */
  applied: number;
}

/** Splits drives into what is ahead and what is behind, and counts what the student can act on. */
export function groupDrives(drives: DriveCard[]): DriveGroups {
  const upcoming = drives.filter((d) => d.minutesFromNow > 0).sort((a, b) => a.minutesFromNow - b.minutesFromNow);
  const past = drives.filter((d) => d.minutesFromNow <= 0).sort((a, b) => b.minutesFromNow - a.minutesFromNow);

  return {
    upcoming,
    past,
    next: upcoming[0] ?? null,
    eligible: upcoming.filter((d) => d.studentEligibility.status === "eligible").length,
    applied: drives.filter(isApplied).length,
  };
}

export interface StudentDrivesState {
  drives: DriveCard[];
  /** False when the student's plan (or lack of a college) does not include drives; the server says so rather than sending an empty list silently. */
  access: boolean;
  loading: boolean;
  /** The request failed — different from "there are none", and the page says so. */
  failed: boolean;
  reload: () => void;
}

/** The student's drives, loaded once `enabled` turns true. Shared by the Overview and the Upcoming Drives page. */
export function useStudentDrives(enabled: boolean): StudentDrivesState {
  const [drives, setDrives] = useState<DriveCard[]>([]);
  const [access, setAccess] = useState(true);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);

    api
      .get<{ drives: ApiDriveSummary[]; drive_access?: boolean }>("/drives")
      .then((res) => {
        if (cancelled) return;
        const now = Date.now();
        setDrives(res.drives.map((d) => mapDriveFromApi(d, now)));
        setAccess(res.drive_access ?? true);
      })
      .catch(() => {
        if (cancelled) return;
        setDrives([]);
        setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { drives, access, loading, failed, reload };
}

/** True when a Campus Drive has ended or all of its scheduled rounds have been submitted. */
export function isCampusDrivePast(cd: StudentCampusDrive, nowMs: number = Date.now()): boolean {
  if (cd.drive_ended) return true;
  if (cd.ends_at) {
    const endsMs = Date.parse(cd.ends_at);
    if (!Number.isNaN(endsMs) && nowMs >= endsMs) return true;
  }
  if (cd.rounds.length > 0 && cd.rounds.every((r) => r.marks_obtained !== null && !r.proctoring_locked)) {
    return true;
  }
  return false;
}

/**
 * Resolves exact registration state ("open" | "upcoming" | "closed") using server-synced
 * timestamps first when available, falling back to `registration_status` / `registration_open`.
 */
export function resolveCampusRegistrationStatus(
  cd: Pick<
    StudentCampusDrive,
    "registration_open" | "registration_status" | "registration_starts_at" | "registration_ends_at" | "ends_at"
  >,
  past: boolean,
  nowMs: number = Date.now()
): "open" | "upcoming" | "closed" {
  if (past) return "closed";

  const deadlineIso = cd.registration_ends_at ?? cd.ends_at ?? null;
  if (deadlineIso) {
    const deadlineMs = Date.parse(deadlineIso);
    if (!Number.isNaN(deadlineMs) && nowMs >= deadlineMs) {
      return "closed";
    }
  }

  if (cd.registration_starts_at) {
    const startsMs = Date.parse(cd.registration_starts_at);
    if (!Number.isNaN(startsMs)) {
      if (nowMs < startsMs) return "upcoming";
      // `registration_starts_at` has passed and `deadlineIso` has not; keep open unless server explicitly closed.
      if (cd.registration_status === "closed" && !deadlineIso) return "closed";
      return "open";
    }
  }

  if (cd.registration_status) return cd.registration_status;
  if (cd.registration_open) return "open";
  return "closed";
}

/**
 * Shared timing summary for a Campus Drive across Overview cards, Upcoming Drives tiles,
 * and the Campus Drive detail page so all views match backend timing identically.
 */
export function resolveCampusDriveTiming(cd: StudentCampusDrive, nowMs: number = Date.now()) {
  const past = isCampusDrivePast(cd, nowMs);
  const regStatus = resolveCampusRegistrationStatus(cd, past, nowMs);

  const nextRound =
    cd.rounds.find((r) => r.proctoring_locked && !r.drive_ended) ??
    cd.rounds.find((r) => r.status === "in_progress" && !r.proctoring_locked && !r.drive_ended && r.can_resume !== false) ??
    cd.rounds.find((r) => r.marks_obtained === null && !r.proctoring_locked && !r.drive_ended) ??
    cd.rounds[cd.rounds.length - 1] ??
    null;

  const startsAtMs = cd.starts_at ? Date.parse(cd.starts_at) : NaN;
  const driveNotStartedYet = !past && !Number.isNaN(startsAtMs) && startsAtMs > nowMs;

  const nextRoundScheduledMs = nextRound?.scheduled_at ? Date.parse(nextRound.scheduled_at) : NaN;
  const roundNotStartedYet =
    !past &&
    !driveNotStartedYet &&
    nextRound !== null &&
    !Number.isNaN(nextRoundScheduledMs) &&
    nextRoundScheduledMs > nowMs;

  const nextRoundEndsMs = nextRound?.ends_at ? Date.parse(nextRound.ends_at) : NaN;
  const driveEndsMs = cd.ends_at ? Date.parse(cd.ends_at) : NaN;

  const isLive =
    !past &&
    !driveNotStartedYet &&
    !roundNotStartedYet &&
    (cd.starts_at ? !Number.isNaN(startsAtMs) && startsAtMs <= nowMs : cd.drive_active !== false) &&
    (nextRound
      ? nextRound.window_open !== false || (!Number.isNaN(nextRoundScheduledMs) && nextRoundScheduledMs <= nowMs)
      : true);

  const nextStartIso = driveNotStartedYet
    ? cd.starts_at
    : roundNotStartedYet
      ? (nextRound?.scheduled_at ?? null)
      : null;

  const activeEndIso =
    !past && isLive
      ? (!Number.isNaN(nextRoundEndsMs) && nextRoundEndsMs > nowMs
          ? nextRound?.ends_at ?? null
          : !Number.isNaN(driveEndsMs) && driveEndsMs > nowMs
            ? cd.ends_at
            : null)
      : null;

  const transitionCandidates = [
    cd.registration_starts_at,
    cd.registration_ends_at,
    cd.starts_at,
    cd.ends_at,
    nextRound?.scheduled_at,
    nextRound?.ends_at,
  ]
    .filter((iso): iso is string => Boolean(iso))
    .map((iso) => Date.parse(iso))
    .filter((ms) => !Number.isNaN(ms) && ms > nowMs);

  const nextTransitionMs = transitionCandidates.length > 0 ? Math.min(...transitionCandidates) : null;

  return {
    past,
    regStatus,
    nextRound,
    driveNotStartedYet,
    roundNotStartedYet,
    isLive,
    nextStartIso,
    activeEndIso,
    nextTransitionMs,
  };
}

/**
 * Scheduled Campus Placement Drives for the logged-in student (shared between Overview and Upcoming Drives),
 * automatically refreshing in real time whenever a drive notification arrives.
 */
export function useCampusDrives(enabled: boolean) {
  const [campusDrives, setCampusDrives] = useState<StudentCampusDrive[]>([]);
  const [loading, setLoading] = useState(false);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const res = await api.get<{ server_now?: string; campus_drives: StudentCampusDrive[] }>("/campus-drives");
      if (res.server_now) {
        const serverMs = Date.parse(res.server_now);
        if (!Number.isNaN(serverMs)) {
          setClockOffsetMs(serverMs - Date.now());
        }
      }
      setCampusDrives(res.campus_drives ?? []);
    } catch {
      setCampusDrives([]);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!enabled) return;
    return subscribeToArrivals((items) => {
      if (items.some((n) => n.category === "drives" || n.type.startsWith("drive"))) {
        void reload();
      }
    });
  }, [enabled, reload]);

  return { campusDrives, loading, reload, clockOffsetMs };
}
