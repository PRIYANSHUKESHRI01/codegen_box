import { utcIsoToLocalDatetimeInput } from "@/lib/datetime";
import { matchesProblemSearch } from "@/lib/problemSearch";

export const DURATION_PRESETS = [
  { minutes: 60, label: "1h" },
  { minutes: 90, label: "90m" },
  { minutes: 120, label: "2h" },
] as const;

export type TrackFilterId = "all" | "coding" | "sql" | "custom";
export type DifficultyFilterId = "all" | "easy" | "medium" | "hard";

/**
 * Returns default local `datetime-local` values (starts ~1 hour from now rounded to 15 min).
 */
export function defaultContestSchedule(
  durationMinutes = 90,
  now: Date = new Date()
): { startAt: string; endAt: string } {
  const start = new Date(now.getTime());
  start.setSeconds(0, 0);
  start.setMinutes(start.getMinutes() + 60);
  const rem = start.getMinutes() % 15;
  if (rem !== 0) {
    start.setMinutes(start.getMinutes() + (15 - rem));
  }
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return {
    startAt: utcIsoToLocalDatetimeInput(start.toISOString()),
    endAt: utcIsoToLocalDatetimeInput(end.toISOString()),
  };
}

/** Shifts a `datetime-local` start timestamp forward by `durationMinutes`. */
export function applyDurationToStart(startAtLocal: string, durationMinutes: number): string {
  if (!startAtLocal) return "";
  const start = new Date(startAtLocal);
  if (Number.isNaN(start.getTime())) return "";
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return utcIsoToLocalDatetimeInput(end.toISOString());
}

/** Returns a concise validation error when start/end bounds are invalid, or null if valid. */
export function validateScheduleRange(startAtLocal: string, endAtLocal: string): string | null {
  if (!startAtLocal || !endAtLocal) return "Please choose both a start and end time.";
  const startMs = new Date(startAtLocal).getTime();
  const endMs = new Date(endAtLocal).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return "Enter valid start and end dates.";
  if (endMs <= startMs) return "End time must be after the start time.";
  return null;
}

/** Formats a positive millisecond duration cleanly (e.g. "1h 30m", "2h", "45m"). */
export function formatContestWindow(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const totalMinutes = Math.round(ms / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
  }
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export interface FilterableCatalogProblem {
  id: number;
  slug: string;
  title: string;
  serial_number?: number | null;
  difficulty: string;
  problem_type?: "coding" | "sql";
  tags?: string[];
  companies?: string[] | null;
  is_custom?: boolean;
  uploaded_by?: {
    label: string;
    college_name?: string | null;
    college_short_code?: string | null;
    user_name: string;
  } | null;
}

export function filterCatalogProblems<T extends FilterableCatalogProblem>(
  catalog: T[],
  {
    track,
    difficulty,
    company = "all",
    search,
  }: { track: TrackFilterId; difficulty: DifficultyFilterId; company?: string; search: string }
): T[] {
  return catalog.filter((p) => {
    if (track === "sql" && p.problem_type !== "sql") return false;
    if (track === "coding" && p.problem_type === "sql") return false;
    if (track === "custom" && !p.is_custom) return false;
    if (difficulty !== "all" && p.difficulty.toLowerCase() !== difficulty) return false;
    if (company !== "all" && !(p.companies?.includes(company) ?? false)) return false;
    return matchesProblemSearch(p, search);
  });
}
