import { describe, expect, it } from "vitest";
import {
  applyDurationToStart,
  defaultContestSchedule,
  filterCatalogProblems,
  formatContestWindow,
  validateScheduleRange,
} from "@/lib/contestBuilder";

describe("contestBuilder helpers", () => {
  it("computes default schedule starting ~1 hour ahead rounded to 15 minutes", () => {
    const base = new Date(2026, 11, 21, 10, 7, 0);
    const schedule = defaultContestSchedule(90, base);
    expect(schedule.startAt).toBe("2026-12-21T11:15");
    expect(schedule.endAt).toBe("2026-12-21T12:45");
  });

  it("applies duration and validates start/end range", () => {
    expect(applyDurationToStart("2026-12-21T14:00", 90)).toBe("2026-12-21T15:30");
    expect(validateScheduleRange("2026-12-21T14:00", "2026-12-21T15:30")).toBeNull();
    expect(validateScheduleRange("2026-12-21T14:00", "2026-12-21T14:00")).toContain("after");
    expect(validateScheduleRange("", "2026-12-21T14:00")).toContain("both");
  });

  it("formats contest duration windows cleanly", () => {
    expect(formatContestWindow(45 * 60_000)).toBe("45m");
    expect(formatContestWindow(90 * 60_000)).toBe("1h 30m");
    expect(formatContestWindow(120 * 60_000)).toBe("2h");
  });

  it("filters catalog problems across track, difficulty, and search", () => {
    const sample = [
      { id: 1, slug: "two-sum", title: "Two Sum", difficulty: "easy", problem_type: "coding" as const, tags: ["Array"] },
      { id: 2, slug: "rank-scores", title: "Rank Scores", difficulty: "medium", problem_type: "sql" as const, tags: ["SQL", "Window"] },
      { id: 3, slug: "top-earners", title: "Top Earners", difficulty: "easy", problem_type: "sql" as const, tags: ["SQL", "Joins"], is_custom: true },
      { id: 4, slug: "lru-cache", title: "LRU Cache", difficulty: "medium", problem_type: "coding" as const, tags: ["Design"] },
    ];

    expect(filterCatalogProblems(sample, { track: "sql", difficulty: "all", search: "" }).map((p) => p.id)).toEqual([2, 3]);
    expect(filterCatalogProblems(sample, { track: "custom", difficulty: "easy", search: "earners" }).map((p) => p.id)).toEqual([3]);
    expect(filterCatalogProblems(sample, { track: "coding", difficulty: "medium", search: "" }).map((p) => p.id)).toEqual([4]);
  });
});
