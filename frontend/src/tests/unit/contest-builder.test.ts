import { describe, expect, it } from "vitest";
import {
  applyDurationToStart,
  defaultContestSchedule,
  filterCatalogProblems,
  formatContestWindow,
  validateScheduleRange,
} from "@/lib/contestBuilder";
import { matchesProblemSearch } from "@/lib/problemSearch";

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

  it("filters catalog problems across track, difficulty, number, company, typo tolerance, and search", () => {
    const sample = [
      { id: 1, serial_number: 101, slug: "two-sum", title: "Two Sum", difficulty: "easy", problem_type: "coding" as const, tags: ["Array"], companies: ["Google", "TCS"] },
      { id: 2, serial_number: 102, slug: "rank-scores", title: "Rank Scores", difficulty: "medium", problem_type: "sql" as const, tags: ["SQL", "Window"], companies: ["Amazon", "Accenture"] },
      { id: 3, serial_number: 103, slug: "top-earners", title: "Top Earners", difficulty: "easy", problem_type: "sql" as const, tags: ["SQL", "Joins"], companies: ["Cognizant"], is_custom: true },
      { id: 4, serial_number: 104, slug: "lru-cache", title: "LRU Cache", difficulty: "hard", problem_type: "coding" as const, tags: ["Design"], companies: ["Google", "Microsoft"] },
      { id: 5, serial_number: 1010, slug: "capgemini-string-compression", title: "String Compression", difficulty: "easy", problem_type: "coding" as const, tags: ["String"], companies: ["Capgemini"] },
    ];

    expect(filterCatalogProblems(sample, { track: "sql", difficulty: "all", search: "" }).map((p) => p.id)).toEqual([2, 3]);
    expect(filterCatalogProblems(sample, { track: "custom", difficulty: "easy", search: "earners" }).map((p) => p.id)).toEqual([3]);
    expect(filterCatalogProblems(sample, { track: "coding", difficulty: "hard", search: "" }).map((p) => p.id)).toEqual([4]);

    // By problem number (#serial_number or raw digits)
    expect(filterCatalogProblems(sample, { track: "all", difficulty: "all", search: "1010" }).map((p) => p.id)).toEqual([5]);
    expect(filterCatalogProblems(sample, { track: "all", difficulty: "all", search: "#104" }).map((p) => p.id)).toEqual([4]);

    // By company name (exact + typo tolerance like "capegemni" + combined "capgemini easy")
    expect(filterCatalogProblems(sample, { track: "all", difficulty: "all", search: "Capgemini" }).map((p) => p.id)).toEqual([5]);
    expect(filterCatalogProblems(sample, { track: "all", difficulty: "all", search: "capegemni" }).map((p) => p.id)).toEqual([5]);
    expect(filterCatalogProblems(sample, { track: "all", difficulty: "all", search: "capgemini easy" }).map((p) => p.id)).toEqual([5]);
    expect(filterCatalogProblems(sample, { track: "all", difficulty: "all", company: "TCS", search: "" }).map((p) => p.id)).toEqual([1]);

    // Difficulty lookup via search query
    expect(filterCatalogProblems(sample, { track: "all", difficulty: "all", search: "hard" }).map((p) => p.id)).toEqual([4]);
    expect(matchesProblemSearch(sample[1], "acenture medium")).toBe(true);
    expect(matchesProblemSearch(sample[2], "cogizant")).toBe(true);
  });
});
