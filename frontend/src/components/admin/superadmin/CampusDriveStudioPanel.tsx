"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Code2,
  Download,
  Filter,
  Layers,
  Loader2,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { addDaysIstDatetime, addMinutesIstDatetime, formatIstDateTime, istDatetimeInputToUtcIso } from "@/lib/datetime";
import { confirmDialog } from "@/lib/dialogs";
import type {
  CampusDriveBuilderOptions,
  CampusDriveCohortPreview,
  CampusDriveCollegeAnalytics,
  CampusDriveProblemOption,
  CampusDriveResultsResponse,
  CampusDriveSummary,
  CampusRoundType,
  CampusSetDistributionMode,
  CodingSetConfig,
} from "@/types/campusDrive";

interface Props {
  triggerToast: (msg: string, tone?: "success" | "error") => void;
}

interface RoundDraft {
  round_number: number;
  title: string;
  round_type: CampusRoundType;
  set_distribution_mode: CampusSetDistributionMode;
  max_marks: number;
  duration_minutes: number;
  scheduled_at: string;
  ends_at: string;
  shortlist_from_previous_round: boolean;
  min_previous_marks: number | "";
  question_set_ids: number[];
  coding_selection_mode: "random" | "manual";
  coding_sets: CodingSetConfig[];
  problem_ids: number[];
  curated_set_ids: string[];
}

function emptyCodingSets(count = 3): CodingSetConfig[] {
  return Array.from({ length: count }, (_, i) => ({
    set_number: i + 1,
    label: count === 1 ? "Unified Set" : `Set ${i + 1}`,
    easy_id: null,
    medium_id: null,
    hard_id: null,
  }));
}

function shuffleArr<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildRandomCodingSets(problems: CampusDriveProblemOption[], setCount: number): CodingSetConfig[] {
  const easy = shuffleArr(problems.filter((p) => p.difficulty?.toLowerCase() === "easy"));
  const medium = shuffleArr(problems.filter((p) => p.difficulty?.toLowerCase() === "medium"));
  const hard = shuffleArr(problems.filter((p) => p.difficulty?.toLowerCase() === "hard"));

  if (easy.length < setCount || medium.length < setCount || hard.length < setCount) {
    return emptyCodingSets(setCount);
  }

  return Array.from({ length: setCount }, (_, i) => ({
    set_number: i + 1,
    label: setCount === 1 ? "Unified Set" : `Set ${i + 1}`,
    easy_id: easy[i].id,
    medium_id: medium[i].id,
    hard_id: hard[i].id,
  }));
}

function buildCodingRoundConfig(r: RoundDraft): Record<string, unknown> {
  const setCount = r.set_distribution_mode === "single" ? 1 : 3;
  const activeSets = r.coding_sets.slice(0, setCount).map((s, idx) => ({
    set_number: idx + 1,
    label: setCount === 1 ? "Unified Set" : `Set ${idx + 1}`,
    easy_id: s.easy_id,
    medium_id: s.medium_id,
    hard_id: s.hard_id,
    problem_ids: [s.easy_id, s.medium_id, s.hard_id].filter((id): id is number => id !== null),
  }));
  const completeSets = activeSets.every((s) => s.easy_id && s.medium_id && s.hard_id);
  const flatIds = Array.from(
    new Set(
      activeSets.flatMap((s) => [s.easy_id, s.medium_id, s.hard_id].filter((id): id is number => id !== null))
    )
  );

  return {
    selection_mode: r.coding_selection_mode,
    coding_sets: completeSets ? activeSets : [],
    problem_ids: flatIds.length > 0 ? flatIds : r.problem_ids,
  };
}

function CodingRoundConfigurator({
  draft,
  problems,
  onChange,
}: {
  draft: RoundDraft;
  problems: CampusDriveProblemOption[];
  onChange: (patch: Partial<RoundDraft>) => void;
}) {
  const setCount = draft.set_distribution_mode === "single" ? 1 : 3;
  const sets = useMemo(() => {
    const base = draft.coding_sets.length >= setCount ? draft.coding_sets.slice(0, setCount) : emptyCodingSets(setCount);
    return base.map((s, idx) => ({
      ...s,
      set_number: idx + 1,
      label: setCount === 1 ? "Unified Set" : `Set ${idx + 1}`,
    }));
  }, [draft.coding_sets, setCount]);

  const byDiff = useMemo(
    () => ({
      easy: problems.filter((p) => p.difficulty?.toLowerCase() === "easy"),
      medium: problems.filter((p) => p.difficulty?.toLowerCase() === "medium"),
      hard: problems.filter((p) => p.difficulty?.toLowerCase() === "hard"),
    }),
    [problems]
  );

  const selectedIds = new Set(
    sets.flatMap((s) => [s.easy_id, s.medium_id, s.hard_id].filter((id): id is number => id !== null))
  );

  const handleSlotChange = (setIdx: number, slot: "easy_id" | "medium_id" | "hard_id", value: string) => {
    const num = value ? Number(value) : null;
    const nextSets = sets.map((s, idx) => (idx === setIdx ? { ...s, [slot]: num } : s));
    const flatIds = Array.from(
      new Set(nextSets.flatMap((s) => [s.easy_id, s.medium_id, s.hard_id].filter((id): id is number => id !== null)))
    );
    onChange({ coding_sets: nextSets, problem_ids: flatIds });
  };

  const fillEmptyOrReroll = (rerollAll: boolean) => {
    if (rerollAll) {
      const next = buildRandomCodingSets(problems, setCount);
      const flat = next.flatMap((s) => [s.easy_id, s.medium_id, s.hard_id].filter((id): id is number => id !== null));
      onChange({ coding_sets: next, problem_ids: flat });
      return;
    }

    const used = new Set(selectedIds);
    const pickUnused = (pool: CampusDriveProblemOption[]) => shuffleArr(pool.filter((p) => !used.has(p.id)))[0]?.id ?? null;
    const next = sets.map((s) => {
      const e = s.easy_id ?? pickUnused(byDiff.easy);
      if (e) used.add(e);
      const m = s.medium_id ?? pickUnused(byDiff.medium);
      if (m) used.add(m);
      const h = s.hard_id ?? pickUnused(byDiff.hard);
      if (h) used.add(h);
      return { ...s, easy_id: e, medium_id: m, hard_id: h };
    });
    onChange({ coding_sets: next, problem_ids: Array.from(used) });
  };

  const problemLookup = useMemo(() => new Map(problems.map((p) => [p.id, p])), [problems]);
  const totalNeeded = setCount * 3;
  const filledCount = selectedIds.size;

  return (
    <div className="space-y-3 rounded-control border border-border-subtle bg-surface p-3.5">
      <div className="space-y-1.5">
        <span className="block text-xs font-bold text-text-secondary">Coding Question Set Rotation Type</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              { id: "roll_rotate", title: "Roll-No Rotation (3×3 = 9 Qs)", desc: "Roll #1 Set 1, #2 Set 2, #3 Set 3, #4 Set 1…" },
              { id: "random", title: "Random Rotation (3×3 = 9 Qs)", desc: "Distributes 3 sets (E/M/H each) across students." },
              { id: "single", title: "Single Set (3 Qs)", desc: "Same 1 Easy, 1 Medium, 1 Hard for everyone." },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                const nextCount = mode.id === "single" ? 1 : 3;
                const nextSets =
                  draft.coding_selection_mode === "random"
                    ? buildRandomCodingSets(problems, nextCount)
                    : emptyCodingSets(nextCount).map((s, i) => draft.coding_sets[i] ?? s);
                onChange({
                  set_distribution_mode: mode.id,
                  coding_sets: nextSets,
                });
              }}
              className={cn(
                "rounded-control border p-2.5 text-left transition-colors",
                draft.set_distribution_mode === mode.id
                  ? "border-accent-primary bg-accent-primary/10"
                  : "border-border-subtle bg-elevated/60 hover:border-border-strong"
              )}
            >
              <div className="flex items-center justify-between text-2xs font-bold text-primary">
                <span>{mode.title}</span>
                {draft.set_distribution_mode === mode.id && <CheckCircle2 className="h-3.5 w-3.5 text-accent-primary" />}
              </div>
              <p className="mt-0.5 text-3xs text-text-muted">{mode.desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
        <div>
          <span className="text-xs font-bold text-text-secondary">
            Question Selector ({filledCount}/{totalNeeded} assigned · 1 Easy, 1 Medium, 1 Hard per set)
          </span>
          <p className="text-3xs text-text-muted">
            Choose Random auto-generation or pick specific Easy, Medium &amp; Hard questions manually for each set.
          </p>
        </div>
        <div className="inline-flex rounded-control border border-border-subtle bg-elevated p-0.5 text-2xs">
          <button
            type="button"
            onClick={() => {
              const next = buildRandomCodingSets(problems, setCount);
              onChange({
                coding_selection_mode: "random",
                coding_sets: next,
                problem_ids: next.flatMap((s) => [s.easy_id, s.medium_id, s.hard_id].filter((id): id is number => id !== null)),
              });
            }}
            className={cn(
              "rounded px-2.5 py-1 font-bold transition-colors",
              draft.coding_selection_mode === "random" ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
            )}
          >
            Random Selector
          </button>
          <button
            type="button"
            onClick={() => onChange({ coding_selection_mode: "manual" })}
            className={cn(
              "rounded px-2.5 py-1 font-bold transition-colors",
              draft.coding_selection_mode === "manual" ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
            )}
          >
            Manual Selector
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-3xs font-semibold text-indigo-600 dark:text-indigo-300">
          {draft.coding_selection_mode === "random"
            ? `Random mode picks ${setCount} Easy + ${setCount} Medium + ${setCount} Hard (${totalNeeded} unique questions).`
            : `Manual mode: select ${totalNeeded} unique questions across ${setCount} set${setCount > 1 ? "s" : ""}.`}
        </span>
        <div className="flex items-center gap-1.5">
          {draft.coding_selection_mode === "manual" && (
            <button
              type="button"
              onClick={() => fillEmptyOrReroll(false)}
              className="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2.5 py-1 text-3xs font-bold text-primary hover:border-accent-primary"
            >
              Auto-Fill Remaining
            </button>
          )}
          <button
            type="button"
            onClick={() => fillEmptyOrReroll(true)}
            className="inline-flex items-center gap-1 rounded border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-3xs font-bold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20"
          >
            <RefreshCw className="h-3 w-3" />
            Pick Random {totalNeeded} Qs
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
        {sets.map((s, setIdx) => (
          <div key={s.set_number} className="rounded-control border border-border-subtle bg-elevated/50 p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-primary">
              <span>{s.label}</span>
              <span className="text-3xs font-semibold text-text-muted">E · M · H</span>
            </div>

            {draft.coding_selection_mode === "random" ? (
              <div className="space-y-1.5 text-2xs">
                {(
                  [
                    { label: "Easy", id: s.easy_id, tone: "text-emerald-600 dark:text-emerald-300" },
                    { label: "Medium", id: s.medium_id, tone: "text-amber-600 dark:text-amber-300" },
                    { label: "Hard", id: s.hard_id, tone: "text-rose-600 dark:text-rose-300" },
                  ] as const
                ).map((slot) => (
                  <div key={slot.label} className="rounded border border-border-subtle bg-surface px-2 py-1.5">
                    <span className={cn("mr-1.5 text-3xs font-bold uppercase", slot.tone)}>{slot.label}:</span>
                    <span className="text-primary">
                      {slot.id ? (problemLookup.get(slot.id)?.title ?? `Problem #${slot.id}`) : "Auto-picked on schedule"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5 text-2xs">
                {(
                  [
                    { slot: "easy_id" as const, label: "Easy", pool: byDiff.easy },
                    { slot: "medium_id" as const, label: "Medium", pool: byDiff.medium },
                    { slot: "hard_id" as const, label: "Hard", pool: byDiff.hard },
                  ] as const
                ).map(({ slot, label, pool }) => {
                  const currentVal = s[slot];
                  return (
                    <label key={slot} className="block">
                      <span className="mb-0.5 block text-3xs font-bold text-text-muted">{label} Question</span>
                      <select
                        value={currentVal ?? ""}
                        aria-label={`${s.label} ${label} question`}
                        onChange={(e) => handleSlotChange(setIdx, slot, e.target.value)}
                        className="h-7 w-full rounded border border-border-subtle bg-surface px-2 text-2xs text-primary focus:border-accent-primary focus:outline-none"
                      >
                        <option value="">Select {label}...</option>
                        {pool.map((p) => {
                          const usedElsewhere = selectedIds.has(p.id) && p.id !== currentVal;
                          return (
                            <option key={p.id} value={p.id} disabled={usedElsewhere}>
                              {p.title}
                              {usedElsewhere ? " (used)" : ""}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const DEFAULT_ROUND_1 = (): RoundDraft => ({
  round_number: 1,
  title: "Round 1 · Soft Skills & Aptitude Paper",
  round_type: "soft_skills",
  set_distribution_mode: "roll_rotate",
  max_marks: 100,
  duration_minutes: 45,
  scheduled_at: "",
  ends_at: "",
  shortlist_from_previous_round: false,
  min_previous_marks: "",
  question_set_ids: [],
  coding_selection_mode: "random",
  coding_sets: emptyCodingSets(3),
  problem_ids: [],
  curated_set_ids: [],
});

type StudioView = "drives" | "builder" | "results";

export function CampusDriveStudioPanel({ triggerToast }: Props) {
  const [view, setView] = useState<StudioView>("drives");
  const [options, setOptions] = useState<CampusDriveBuilderOptions | null>(null);
  const [drives, setDrives] = useState<CampusDriveSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Drives list filters + college analytics
  const [listCollegeFilter, setListCollegeFilter] = useState<string>("");
  const [listSearch, setListSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [collegeAnalytics, setCollegeAnalytics] = useState<CampusDriveCollegeAnalytics | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [resumingAssignmentId, setResumingAssignmentId] = useState<number | null>(null);

  // Create Drive builder state
  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("AptRun Campus Hiring");
  const [description, setDescription] = useState("");
  const [publishNow, setPublishNow] = useState(true);
  const [enforceSequence, setEnforceSequence] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [regStartsAt, setRegStartsAt] = useState("");
  const [regEndsAt, setRegEndsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");

  // Searchable college selector
  const [collegeId, setCollegeId] = useState<number | null>(null);
  const [collegeDropdownOpen, setCollegeDropdownOpen] = useState(false);
  const [collegeQuery, setCollegeQuery] = useState("");

  // Department + Branch + Study Year selectors
  const [departmentCodes, setDepartmentCodes] = useState<string[]>(["engineering"]);
  const [branchCodes, setBranchCodes] = useState<string[]>([]);
  const [studyYears, setStudyYears] = useState<number[]>([4]);

  // Round-wise builder
  const [rounds, setRounds] = useState<RoundDraft[]>([DEFAULT_ROUND_1()]);
  const [activeRoundIdx, setActiveRoundIdx] = useState(0);
  const [setSearch, setSetSearch] = useState("");

  // Cohort + roll-rotation preview
  const [cohortPreview, setCohortPreview] = useState<CampusDriveCohortPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  // Add subsequent round modal state
  const [addingRoundToDrive, setAddingRoundToDrive] = useState<CampusDriveSummary | null>(null);
  const [nextRoundDraft, setNextRoundDraft] = useState<RoundDraft>(DEFAULT_ROUND_1());
  const [savingNextRound, setSavingNextRound] = useState(false);

  // Results & CSV Export state
  const [resultsData, setResultsData] = useState<CampusDriveResultsResponse | null>(null);
  const [loadingResults, setLoadingResults] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [resCollegeId, setResCollegeId] = useState<string>("");
  const [resDriveId, setResDriveId] = useState<string>("");
  const [resRoundNumber, setResRoundNumber] = useState<string>("");
  const [resStudyYear, setResStudyYear] = useState<string>("");
  const [resBranchCode, setResBranchCode] = useState<string>("");
  const [resMinMarks, setResMinMarks] = useState<string>("");
  const [resStatus, setResStatus] = useState<string>("");
  const [resSort, setResSort] = useState<string>("marks_desc");
  const [resSearch, setResSearch] = useState<string>("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [optRes, drvRes] = await Promise.all([
        api.get<CampusDriveBuilderOptions>("/superadmin/campus-drives/builder-options"),
        api.get<{ drives: CampusDriveSummary[] }>("/superadmin/campus-drives"),
      ]);
      setOptions(optRes);
      setDrives(drvRes.drives ?? []);
      setCollegeId((prev) => prev ?? optRes.colleges[0]?.id ?? null);
      // Pre-select Sets 1, 2, 3 by default on Round 1 for instant Roll-No Rotation UX
      setRounds((prev) => {
        if (prev.length > 0 && prev[0].question_set_ids.length === 0) {
          const defaultThree = optRes.soft_skill_sets.slice(0, 3).map((s) => s.id);
          if (defaultThree.length > 0) {
            const copy = [...prev];
            copy[0] = { ...copy[0], question_set_ids: defaultThree };
            return copy;
          }
        }
        return prev;
      });
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load Campus Drive Studio.", "error");
    } finally {
      setLoading(false);
    }
  }, [triggerToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadAnalytics = useCallback(async (cid: string) => {
    setLoadingAnalytics(true);
    try {
      const qs = cid ? `?college_id=${encodeURIComponent(cid)}` : "";
      const res = await api.get<CampusDriveCollegeAnalytics>(`/superadmin/campus-drives/analytics${qs}`);
      setCollegeAnalytics(res);
    } catch {
      setCollegeAnalytics(null);
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  useEffect(() => {
    if (view === "drives") {
      loadAnalytics(listCollegeFilter);
    }
  }, [view, listCollegeFilter, loadAnalytics]);

  const selectedCollege = useMemo(
    () => options?.colleges.find((c) => c.id === collegeId) ?? null,
    [options, collegeId]
  );

  const filteredCollegeOptions = useMemo(() => {
    if (!options) return [];
    const q = collegeQuery.trim().toLowerCase();
    if (!q) return options.colleges;
    return options.colleges.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.short_code ?? "").toLowerCase().includes(q) ||
        (c.city ?? "").toLowerCase().includes(q)
    );
  }, [options, collegeQuery]);

  const availableBranches = useMemo(() => {
    if (!options) return [];
    if (departmentCodes.length === 0) return options.branches;
    return options.branches.filter((b) => departmentCodes.includes(b.department_code));
  }, [options, departmentCodes]);

  const activeRound = rounds[activeRoundIdx] ?? rounds[0];

  // Auto-refresh live Roll-No -> Set Rotation preview whenever builder targeting or sets change
  useEffect(() => {
    if (view !== "builder" || !collegeId) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingPreview(true);
      try {
        const p = new URLSearchParams({ college_id: String(collegeId) });
        departmentCodes.forEach((d) => p.append("department_codes[]", d));
        branchCodes.forEach((b) => p.append("branch_codes[]", b));
        studyYears.forEach((y) => p.append("study_years[]", String(y)));
        if (activeRound?.round_type === "soft_skills") {
          p.set("round_type", "soft_skills");
          p.set("set_distribution_mode", activeRound.set_distribution_mode);
          activeRound.question_set_ids.forEach((sid) => p.append("question_set_ids[]", String(sid)));
        } else if (activeRound?.round_type === "coding") {
          p.set("round_type", "coding");
          p.set("set_distribution_mode", activeRound.set_distribution_mode);
          p.set("set_count", activeRound.set_distribution_mode === "single" ? "1" : "3");
        }
        const res = await api.get<CampusDriveCohortPreview>(`/superadmin/campus-drives/cohort-preview?${p.toString()}`);
        if (!cancelled) setCohortPreview(res);
      } catch {
        if (!cancelled) setCohortPreview(null);
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [view, collegeId, departmentCodes, branchCodes, studyYears, activeRound]);

  const buildResultsParams = useCallback(
    (over?: Partial<{ collegeId: string; driveId: string; roundNum: string; studyYear: string; branchCode: string; minMarks: string; status: string; sort: string; q: string }>) => {
      const p = new URLSearchParams();
      const cid = over?.collegeId ?? resCollegeId;
      const did = over?.driveId ?? resDriveId;
      const rn = over?.roundNum ?? resRoundNumber;
      const sy = over?.studyYear ?? resStudyYear;
      const bc = over?.branchCode ?? resBranchCode;
      const mm = over?.minMarks ?? resMinMarks;
      const st = over?.status ?? resStatus;
      const sr = over?.sort ?? resSort;
      const qq = over?.q ?? resSearch;

      if (cid) p.set("college_id", cid);
      if (did) p.set("campus_drive_id", did);
      if (rn) p.set("round_number", rn);
      if (sy) p.set("study_year", sy);
      if (bc) p.set("branch_code", bc);
      if (mm !== "") p.set("min_marks", mm);
      if (st) p.set("status", st);
      if (sr) p.set("sort", sr);
      if (qq.trim()) p.set("q", qq.trim());
      return p;
    },
    [resCollegeId, resDriveId, resRoundNumber, resStudyYear, resBranchCode, resMinMarks, resStatus, resSort, resSearch]
  );

  const loadResults = useCallback(
    async (over?: Parameters<typeof buildResultsParams>[0]) => {
      setLoadingResults(true);
      try {
        const qs = buildResultsParams(over).toString();
        const res = await api.get<CampusDriveResultsResponse>(`/superadmin/campus-drives/results${qs ? `?${qs}` : ""}`);
        setResultsData(res);
      } catch (err) {
        triggerToast(err instanceof ApiError ? err.message : "Failed to load placement drive results.", "error");
      } finally {
        setLoadingResults(false);
      }
    },
    [buildResultsParams, triggerToast]
  );

  useEffect(() => {
    if (view === "results") {
      loadResults();
    }
  }, [view, loadResults]);

  const handleCreateDrive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      triggerToast("Enter a name for the placement drive.", "error");
      return;
    }
    if (!collegeId) {
      triggerToast("Select a target college.", "error");
      return;
    }
    if (rounds.length === 0) {
      triggerToast("Configure at least Round 1.", "error");
      return;
    }

    for (const r of rounds) {
      if (r.round_type === "soft_skills" && r.question_set_ids.length === 0) {
        triggerToast(`Pick at least one Soft Skill Question Set for ${r.title}.`, "error");
        return;
      }
      if (r.round_type === "coding" && r.coding_selection_mode === "manual") {
        const needed = r.set_distribution_mode === "single" ? 1 : 3;
        const ok = r.coding_sets.slice(0, needed).every((s) => s.easy_id && s.medium_id && s.hard_id);
        if (!ok && r.problem_ids.length === 0) {
          triggerToast(`Select 1 Easy, 1 Medium, and 1 Hard question per set for ${r.title} (or switch to Random Selector).`, "error");
          return;
        }
      }
    }

    const regStartIso = istDatetimeInputToUtcIso(regStartsAt);
    const regEndIso = istDatetimeInputToUtcIso(regEndsAt);
    const startIso = istDatetimeInputToUtcIso(startsAt);
    const endIso = istDatetimeInputToUtcIso(endsAt);

    if (regStartIso && regEndIso && new Date(regEndIso) <= new Date(regStartIso)) {
      triggerToast("Registration Deadline (IST) must be after Registration Opens At (IST).", "error");
      return;
    }
    if (regEndIso && new Date(regEndIso).getTime() <= Date.now()) {
      triggerToast("Registration Deadline (IST) is already in the past. Pick a future IST time.", "error");
      return;
    }
    if (startIso && endIso && new Date(endIso) <= new Date(startIso)) {
      triggerToast("Drive Window Ends At (IST) must be after Drive Window Starts At (IST).", "error");
      return;
    }
    if (regEndIso && endIso && new Date(regEndIso) > new Date(endIso)) {
      triggerToast("Registration Deadline (IST) cannot be after Drive Window Ends At (IST).", "error");
      return;
    }
    for (const r of rounds) {
      const rStart = istDatetimeInputToUtcIso(r.scheduled_at);
      const rEnd = istDatetimeInputToUtcIso(r.ends_at);
      if (rStart && rEnd && new Date(rEnd) <= new Date(rStart)) {
        triggerToast(`${r.title}: Round Closes At (IST) must be after Scheduled Opens At (IST).`, "error");
        return;
      }
      if (rEnd && endIso && new Date(rEnd) > new Date(endIso)) {
        triggerToast(`${r.title}: Round Closes At (IST) cannot be after Drive Window Ends At (IST).`, "error");
        return;
      }
    }

    setSaving(true);
    try {
      await api.post("/superadmin/campus-drives", {
        title: title.trim(),
        company_name: companyName.trim() || null,
        description: description.trim() || null,
        college_id: collegeId,
        department_codes: departmentCodes,
        branch_codes: branchCodes,
        study_years: studyYears,
        passing_marks: 0,
        enforce_round_sequence: enforceSequence,
        starts_at: startIso,
        registration_starts_at: regStartIso,
        registration_ends_at: regEndIso,
        ends_at: endIso,
        publish_now: publishNow,
        rounds: rounds.map((r, i) => ({
          round_number: i + 1,
          title: r.title.trim() || `Round ${i + 1}`,
          round_type: r.round_type,
          set_distribution_mode: r.set_distribution_mode,
          max_marks: r.max_marks,
          pass_marks: 0,
          duration_minutes: r.duration_minutes,
          scheduled_at: istDatetimeInputToUtcIso(r.scheduled_at),
          ends_at: istDatetimeInputToUtcIso(r.ends_at),
          shortlist_from_previous_round: r.shortlist_from_previous_round,
          min_previous_marks: r.min_previous_marks === "" ? null : Number(r.min_previous_marks),
          config:
            r.round_type === "soft_skills"
              ? { question_set_ids: r.question_set_ids }
              : r.round_type === "coding"
                ? buildCodingRoundConfig(r)
                : { curated_set_ids: r.curated_set_ids },
        })),
      });
      triggerToast(
        publishNow
          ? "Campus placement drive scheduled, rotating sets assigned & emails dispatched to cohort students!"
          : "Campus placement drive saved as draft & rotating sets assigned.",
        "success"
      );
      setTitle("");
      setDescription("");
      setRegStartsAt("");
      setRegEndsAt("");
      setStartsAt("");
      setEndsAt("");
      setRounds([
        {
          ...DEFAULT_ROUND_1(),
          question_set_ids: options?.soft_skill_sets.slice(0, 3).map((s) => s.id) ?? [],
        },
      ]);
      setActiveRoundIdx(0);
      await loadAll();
      setView("drives");
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to create campus drive.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleAddNextRound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingRoundToDrive) return;
    if (nextRoundDraft.round_type === "soft_skills" && nextRoundDraft.question_set_ids.length === 0) {
      triggerToast("Pick at least one Soft Skill Question Set.", "error");
      return;
    }
    if (nextRoundDraft.round_type === "coding" && nextRoundDraft.coding_selection_mode === "manual") {
      const needed = nextRoundDraft.set_distribution_mode === "single" ? 1 : 3;
      const ok = nextRoundDraft.coding_sets.slice(0, needed).every((s) => s.easy_id && s.medium_id && s.hard_id);
      if (!ok && nextRoundDraft.problem_ids.length === 0) {
        triggerToast("Select 1 Easy, 1 Medium, and 1 Hard question for every coding set (or switch to Random Selector).", "error");
        return;
      }
    }

    setSavingNextRound(true);
    try {
      await api.post(`/superadmin/campus-drives/${addingRoundToDrive.slug}/rounds`, {
        round_number: nextRoundDraft.round_number,
        title: nextRoundDraft.title.trim() || `Round ${nextRoundDraft.round_number}`,
        round_type: nextRoundDraft.round_type,
        set_distribution_mode: nextRoundDraft.set_distribution_mode,
        max_marks: nextRoundDraft.max_marks,
        pass_marks: 0,
        duration_minutes: nextRoundDraft.duration_minutes,
        scheduled_at: istDatetimeInputToUtcIso(nextRoundDraft.scheduled_at),
        ends_at: istDatetimeInputToUtcIso(nextRoundDraft.ends_at),
        shortlist_from_previous_round: nextRoundDraft.shortlist_from_previous_round,
        min_previous_marks: nextRoundDraft.min_previous_marks === "" ? null : Number(nextRoundDraft.min_previous_marks),
        publish_now: true,
        config:
          nextRoundDraft.round_type === "soft_skills"
            ? { question_set_ids: nextRoundDraft.question_set_ids }
            : nextRoundDraft.round_type === "coding"
              ? buildCodingRoundConfig(nextRoundDraft)
              : { curated_set_ids: nextRoundDraft.curated_set_ids },
      });
      triggerToast(
        `Round ${nextRoundDraft.round_number} scheduled for ${addingRoundToDrive.title} & student emails dispatched!`,
        "success"
      );
      setAddingRoundToDrive(null);
      await loadAll();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to schedule round.", "error");
    } finally {
      setSavingNextRound(false);
    }
  };

  const handleResumeStudentTest = async (assignmentId: number) => {
    setResumingAssignmentId(assignmentId);
    try {
      const res = await api.post<{ message: string }>(`/superadmin/campus-drives/assignments/${assignmentId}/resume-test`, {});
      triggerToast(res.message || "Student test resumed!", "success");
      await Promise.all([
        view === "drives" ? loadAnalytics(listCollegeFilter) : Promise.resolve(),
        view === "results" ? loadResults() : Promise.resolve(),
        loadAll(),
      ]);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to resume student test.", "error");
    } finally {
      setResumingAssignmentId(null);
    }
  };

  const handleExportCsv = async (includeScores: boolean) => {
    setExportingCsv(true);
    try {
      const params = buildResultsParams();
      params.set("include_scores", includeScores ? "1" : "0");
      const qs = params.toString();
      const blob = await api.getFile(`/superadmin/campus-drives/results/export${qs ? `?${qs}` : ""}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const minLabel = resMinMarks !== "" ? `-min${resMinMarks}marks` : "";
      const modeLabel = includeScores ? "" : "-roster-only";
      a.download = `campus-drive-results${minLabel}${modeLabel}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      triggerToast(
        resMinMarks !== ""
          ? `CSV (${includeScores ? "with scores" : "roster only"}) exported for students scoring ${resMinMarks}+ marks.`
          : `CSV (${includeScores ? "with scores" : "without scores"}) downloaded.`,
        "success"
      );
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "CSV export failed.", "error");
    } finally {
      setExportingCsv(false);
    }
  };

  // Real-time client filtering by minimum score so Superadmin sees qualifying students immediately while typing
  const liveFilteredRows = useMemo(() => {
    const rows = resultsData?.rows ?? [];
    if (resMinMarks.trim() === "") return rows;
    const min = Number(resMinMarks);
    if (Number.isNaN(min)) return rows;
    return rows.filter((r) => r.marks_obtained !== null && r.marks_obtained >= min);
  }, [resultsData, resMinMarks]);

  const filteredDrives = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return drives.filter((d) => {
      if (listCollegeFilter && String(d.college_id) !== listCollegeFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        (d.college?.name ?? "").toLowerCase().includes(q) ||
        (d.college?.short_code ?? "").toLowerCase().includes(q)
      );
    });
  }, [drives, listCollegeFilter, listSearch]);

  const filteredSoftSkillSets = useMemo(() => {
    if (!options) return [];
    const q = setSearch.trim().toLowerCase();
    if (!q) return options.soft_skill_sets;
    return options.soft_skill_sets.filter(
      (s) =>
        s.set_label.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        String(s.set_number ?? "").includes(q)
    );
  }, [options, setSearch]);

  const toggleArr = <T extends string | number>(arr: T[], val: T, setter: (next: T[]) => void) => {
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const updateActiveRound = (patch: Partial<RoundDraft>) => {
    setRounds((prev) => prev.map((r, i) => (i === activeRoundIdx ? { ...r, ...patch } : r)));
  };

  const addBuilderRound = (type: CampusRoundType) => {
    const nextNum = rounds.length + 1;
    const defaultTitle =
      type === "soft_skills"
        ? `Round ${nextNum} · Soft Skills Paper`
        : type === "coding"
          ? `Round ${nextNum} · Coding Assessment`
          : `Round ${nextNum} · AI Technical Interview`;
    setRounds((prev) => [
      ...prev,
      {
        round_number: nextNum,
        title: defaultTitle,
        round_type: type,
        set_distribution_mode: "roll_rotate",
        max_marks: 100,
        duration_minutes: type === "coding" ? 60 : 45,
        scheduled_at: "",
        ends_at: "",
        shortlist_from_previous_round: false,
        min_previous_marks: "",
        question_set_ids: type === "soft_skills" ? options?.soft_skill_sets.slice(0, 3).map((s) => s.id) ?? [] : [],
        coding_selection_mode: "random",
        coding_sets: type === "coding" && options ? buildRandomCodingSets(options.problems, 3) : emptyCodingSets(3),
        problem_ids: [],
        curated_set_ids: [],
      },
    ]);
    setActiveRoundIdx(rounds.length);
  };

  if (loading && !options) {
    return (
      <div className="flex items-center justify-center rounded-panel border border-border-subtle bg-surface p-16 text-xs text-text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-accent-primary" /> Loading Campus Drive Studio...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col gap-3 rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-control bg-indigo-500/15 text-indigo-500">
              <Briefcase className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-primary">Campus Drive Studio</h2>
              <p className="text-xs text-text-muted">
                Conduct round-wise college placement drives with roll-number rotating question sets (Set 1, Set 2, Set 3 → repeat), live results &amp; threshold CSV exports.
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 rounded-control border border-border-subtle bg-elevated p-1">
          {(
            [
              { id: "drives", label: `Scheduled Drives (${drives.length})`, icon: Layers },
              { id: "builder", label: "Conduct New Drive", icon: Plus },
              { id: "results", label: "Results & CSV Export", icon: Award },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setView(t.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-2xs font-bold transition-colors",
                  view === t.id ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* VIEW 1: SCHEDULED DRIVES */}
      {view === "drives" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-subtle bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <input
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  placeholder="Search drive or college..."
                  className="h-8 w-56 rounded-control border border-border-subtle bg-elevated pl-8 pr-2 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
                />
              </div>
              <select
                value={listCollegeFilter}
                onChange={(e) => setListCollegeFilter(e.target.value)}
                aria-label="Filter drives by college"
                className="h-8 rounded-control border border-border-subtle bg-elevated px-2.5 text-xs text-primary focus:border-accent-primary focus:outline-none"
              >
                <option value="">All colleges (Overview)</option>
                {options?.colleges.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} ({c.short_code})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setView("builder")}
              className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-primary-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              Conduct New Placement Drive
            </button>
          </div>

          {/* College Ongoing Placement Drive Analytics & Blocked Student Resume */}
          {collegeAnalytics && collegeAnalytics.total_drives > 0 && (
            <div className="rounded-panel border border-indigo-500/25 bg-surface p-4 shadow-subtle space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-primary">
                  <BarChart3 className="h-4 w-4 text-indigo-500" />
                  {listCollegeFilter
                    ? `${options?.colleges.find((c) => String(c.id) === listCollegeFilter)?.name ?? "College"} · Ongoing Placement Analytics`
                    : "Platform Placement Drive Analytics"}
                </h3>
                {loadingAnalytics && <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-primary" />}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {[
                  { label: "Ongoing Drives", value: collegeAnalytics.ongoing_drives },
                  { label: "Cohort Students", value: collegeAnalytics.total_candidates },
                  { label: "Registered", value: collegeAnalytics.registered_candidates },
                  { label: "Active / In Progress", value: collegeAnalytics.in_progress_count },
                  { label: "Evaluated", value: collegeAnalytics.completed_count },
                  { label: "Shortlisted", value: collegeAnalytics.passed_count },
                  { label: "Proctoring Blocked", value: collegeAnalytics.blocked_count, danger: collegeAnalytics.blocked_count > 0 },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className={cn(
                      "rounded-control border p-2.5",
                      kpi.danger ? "border-rose-500/35 bg-rose-500/10" : "border-border-subtle bg-elevated/50"
                    )}
                  >
                    <span className="block text-3xs font-bold uppercase text-text-muted">{kpi.label}</span>
                    <span className={cn("mt-0.5 block font-mono text-base font-black", kpi.danger ? "text-rose-600 dark:text-rose-300" : "text-primary")}>
                      {kpi.value}
                    </span>
                  </div>
                ))}
              </div>

              {(collegeAnalytics.branch_breakdown.length > 0 || collegeAnalytics.set_breakdown.length > 0) && (
                <div className="flex flex-wrap items-center gap-2 text-3xs">
                  {collegeAnalytics.branch_breakdown.map((b) => (
                    <span key={b.branch} className="rounded-full border border-border-subtle bg-elevated px-2.5 py-1 font-semibold text-text-secondary">
                      {b.branch}: {b.completed}/{b.assigned} done · {b.passed} pass{b.avg_marks !== null ? ` · avg ${b.avg_marks}` : ""}
                    </span>
                  ))}
                  {collegeAnalytics.set_breakdown.map((s) => (
                    <span key={s.set_label} className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 font-bold text-indigo-700 dark:text-indigo-300">
                      {s.set_label}: {s.assigned} students{s.avg_marks !== null ? ` · avg ${s.avg_marks}` : ""}
                    </span>
                  ))}
                </div>
              )}

              {collegeAnalytics.blocked_students.some((b) => !b.drive_ended && b.can_resume !== false) && (
                <div className="rounded-control border border-rose-500/30 bg-rose-500/5 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-rose-700 dark:text-rose-300">
                    <span className="flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4" />
                      Students Blocked by Proctoring ({collegeAnalytics.blocked_students.filter((b) => !b.drive_ended && b.can_resume !== false).length}) — Instant Resume
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {collegeAnalytics.blocked_students
                      .filter((b) => !b.drive_ended && b.can_resume !== false)
                      .map((bs) => (
                      <div key={bs.assignment_id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-primary">{bs.roll_number || `#${bs.user_id}`}</span>
                          <span>·</span>
                          <span className="font-bold text-primary">{bs.name}</span>
                          <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-3xs font-extrabold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                            Round {bs.round_number}
                          </span>
                          <span className="text-2xs text-text-muted">
                            ({bs.drive_title}{bs.assigned_set_label ? ` · ${bs.assigned_set_label}` : ""})
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={resumingAssignmentId === bs.assignment_id}
                          onClick={() => handleResumeStudentTest(bs.assignment_id)}
                          className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3 py-1 text-2xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {resumingAssignmentId === bs.assignment_id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                          Resume Test
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {filteredDrives.length === 0 ? (
            <div className="rounded-panel border border-dashed border-border-subtle bg-surface p-12 text-center">
              <Briefcase className="mx-auto h-9 w-9 text-text-muted/60" />
              <p className="mt-2 text-sm font-bold text-primary">No campus drives match</p>
              <p className="mt-1 text-xs text-text-muted">Click &ldquo;Conduct New Placement Drive&rdquo; to schedule Round 1 for a college cohort.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredDrives.map((drive) => (
                <div key={drive.id} className="rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-primary">{drive.title}</h3>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-3xs font-bold uppercase",
                            drive.status === "published"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                              : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300"
                          )}
                        >
                          {drive.status}
                        </span>
                        {drive.company_name && (
                          <span className="rounded-full bg-elevated px-2 py-0.5 text-3xs font-semibold text-text-secondary">
                            {drive.company_name}
                          </span>
                        )}
                        {drive.status === "published" && (
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-3xs font-bold",
                              drive.registration_status === "open" || drive.registration_open
                                ? "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300"
                                : drive.registration_status === "upcoming"
                                  ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"
                                  : "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                            )}
                          >
                            {drive.registration_status === "open" || drive.registration_open
                              ? "Reg Open"
                              : drive.registration_status === "upcoming"
                                ? "Reg Upcoming"
                                : "Reg Closed"}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-2xs text-text-muted">
                        <span className="inline-flex items-center gap-1 font-semibold text-text-secondary">
                          <Building2 className="h-3.5 w-3.5 text-indigo-500" />
                          {drive.college?.name ?? "Unknown College"} {drive.college?.short_code ? `(${drive.college.short_code})` : ""}
                        </span>
                        <span>· Dept: {drive.department_codes.length ? drive.department_codes.join(", ").toUpperCase() : "All"}</span>
                        <span>· Branch: {drive.branch_codes.length ? drive.branch_codes.join(", ").toUpperCase() : "All"}</span>
                        <span>· Year: {drive.study_years.length ? drive.study_years.map((y) => `${y}th/${y}`).join(", ") : "All"}</span>
                        <span>· Registered: {drive.registered_count ?? 0}/{drive.candidates_count}</span>
                        {drive.registration_starts_at && (
                          <span className="font-semibold text-indigo-600 dark:text-indigo-300">
                            · Reg opens {formatIstDateTime(drive.registration_starts_at, true)}
                          </span>
                        )}
                        {drive.registration_ends_at && (
                          <span className="font-semibold text-amber-600 dark:text-amber-300">
                            · Reg closes {formatIstDateTime(drive.registration_ends_at, true)}
                          </span>
                        )}
                        {drive.starts_at && (
                          <span className="font-semibold text-emerald-600 dark:text-emerald-300">
                            · Starts {formatIstDateTime(drive.starts_at, true)}
                          </span>
                        )}
                        {drive.ends_at && (
                          <span className="text-text-secondary">
                            · Ends {formatIstDateTime(drive.ends_at, true)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {drive.status !== "published" && (
                        <button
                          type="button"
                          disabled={busyId === drive.id}
                          onClick={async () => {
                            setBusyId(drive.id);
                            try {
                              await api.post(`/superadmin/campus-drives/${drive.slug}/publish`, {});
                              triggerToast("Drive published to assigned students.", "success");
                              await loadAll();
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="rounded-control bg-emerald-600 px-3 py-1.5 text-2xs font-bold text-white hover:bg-emerald-700"
                        >
                          Publish
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setResCollegeId(String(drive.college_id));
                          setResDriveId(String(drive.id));
                          setResRoundNumber("");
                          setView("results");
                        }}
                        className="inline-flex items-center gap-1 rounded-control border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-2xs font-bold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20"
                      >
                        <Award className="h-3.5 w-3.5" />
                        View Results ({drive.completed_count}/{drive.candidates_count})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextNum = (drive.rounds[drive.rounds.length - 1]?.round_number ?? 0) + 1;
                          setAddingRoundToDrive(drive);
                          setNextRoundDraft({
                            round_number: nextNum,
                            title: `Round ${nextNum} · ${nextNum === 2 ? "Coding Assessment" : "AI Interview"}`,
                            round_type: nextNum === 2 ? "coding" : "ai_interview",
                            set_distribution_mode: "roll_rotate",
                            max_marks: 100,
                            duration_minutes: 60,
                            scheduled_at: addDaysIstDatetime(3),
                            ends_at: "",
                            shortlist_from_previous_round: false,
                            min_previous_marks: "",
                            question_set_ids: options?.soft_skill_sets.slice(0, 3).map((s) => s.id) ?? [],
                            coding_selection_mode: "random",
                            coding_sets: options ? buildRandomCodingSets(options.problems, 3) : emptyCodingSets(3),
                            problem_ids: options?.problems.slice(0, 2).map((p) => p.id) ?? [],
                            curated_set_ids: [],
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-3 py-1.5 text-2xs font-bold text-primary hover:border-accent-primary"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Round
                      </button>
                      <button
                        type="button"
                        disabled={busyId === drive.id}
                        onClick={async () => {
                          setBusyId(drive.id);
                          try {
                            const r = await api.post<{ message: string }>(`/superadmin/campus-drives/${drive.slug}/sync-assignments`, {});
                            triggerToast(r.message, "success");
                            await loadAll();
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1.5 text-2xs font-semibold text-text-secondary hover:text-primary"
                        title="Sync newly added college students"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmDialog({
                            title: "Delete Campus Drive?",
                            message: `Delete "${drive.title}" and all round assignments?`,
                            confirmLabel: "Delete Drive",
                            tone: "danger",
                          });
                          if (!ok) return;
                          await api.delete(`/superadmin/campus-drives/${drive.slug}`);
                          triggerToast("Campus drive deleted.", "success");
                          await loadAll();
                        }}
                        className="rounded-control border border-border-subtle p-1.5 text-text-muted hover:border-rose-500/40 hover:text-rose-500"
                        aria-label={`Delete ${drive.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Rounds Strip */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-3">
                    {drive.rounds.map((r) => (
                      <div key={r.id} className="rounded-control border border-border-subtle bg-elevated/50 p-3">
                        <div className="flex items-center justify-between text-xs font-bold text-primary">
                          <span>{r.title}</span>
                          <span className="rounded bg-surface px-1.5 py-0.5 text-3xs uppercase text-text-secondary">
                            {r.round_type.replace("_", " ")}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-3xs text-text-muted">
                          {(r.round_type === "soft_skills" || r.round_type === "coding") && (
                            <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-300">
                              <Repeat className="h-3 w-3" />
                              {r.round_type === "coding"
                                ? r.set_distribution_mode === "single"
                                  ? "Unified 3 Qs (E/M/H)"
                                  : `${r.set_distribution_mode === "random" ? "Random" : "Roll"} Rotate (${r.coding_sets?.length || 3} sets · 9 Qs)`
                                : r.set_distribution_mode === "roll_rotate"
                                  ? `Roll Rotate (${r.question_set_ids.length} sets)`
                                  : r.set_distribution_mode === "random"
                                    ? `Random (${r.question_set_ids.length} sets)`
                                    : "Single Unified Paper"}
                            </span>
                          )}
                          <span>· {r.duration_minutes}m · Max {r.max_marks} marks</span>
                          {r.scheduled_at && (
                            <span className="text-indigo-600 dark:text-indigo-300 font-semibold">
                              · Opens {formatIstDateTime(r.scheduled_at, true)}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-2xs">
                          <span className="text-text-secondary">
                            {r.assignments_count} assigned · {r.completed_count} attempted
                          </span>
                          {r.min_previous_marks != null && (
                            <span className="font-semibold text-text-muted">Shortlisted ≥ {r.min_previous_marks}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: CONDUCT NEW DRIVE BUILDER */}
      {view === "builder" && options && (
        <form onSubmit={handleCreateDrive} className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="space-y-5 xl:col-span-2">
            {/* Step 1: Drive Name + Searchable College + Cohort Filters */}
            <div className="rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle space-y-4">
              <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                <h3 className="text-sm font-extrabold text-primary">1. Drive Name, College &amp; Student Cohort</h3>
                <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">Step 1 of 2</span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <label className="block text-xs">
                  <span className="mb-1 block font-bold text-text-secondary">Placement Drive Name *</span>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. B.Tech 4th Year Campus Drive 2026"
                    className="h-9 w-full rounded-control border border-border-subtle bg-elevated px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-bold text-text-secondary">Company / Conducting Label</span>
                  <input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="AptRun Campus Hiring"
                    className="h-9 w-full rounded-control border border-border-subtle bg-elevated px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                  />
                </label>
              </div>

              {/* Searchable College Dropdown */}
              <div className="relative">
                <span className="mb-1 block text-xs font-bold text-text-secondary">Select College (Searchable) *</span>
                <button
                  type="button"
                  onClick={() => setCollegeDropdownOpen((o) => !o)}
                  aria-haspopup="listbox"
                  aria-expanded={collegeDropdownOpen}
                  className="flex h-10 w-full items-center justify-between rounded-control border border-border-subtle bg-elevated px-3 text-left text-xs text-primary hover:border-accent-primary"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Building2 className="h-4 w-4 shrink-0 text-indigo-500" />
                    {selectedCollege ? (
                      <span>
                        <strong>{selectedCollege.name}</strong> ({selectedCollege.short_code})
                        {selectedCollege.city ? ` · ${selectedCollege.city}` : ""} — {selectedCollege.students_count} students
                      </span>
                    ) : (
                      <span className="text-text-muted">Choose a college...</span>
                    )}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-text-muted" />
                </button>

                {collegeDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full rounded-control border border-border-strong bg-surface p-2 shadow-xl">
                    <div className="relative mb-2">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                      <input
                        autoFocus
                        value={collegeQuery}
                        onChange={(e) => setCollegeQuery(e.target.value)}
                        placeholder="Search college by name, code, or city..."
                        className="h-8 w-full rounded-control border border-border-subtle bg-elevated pl-8 pr-2 text-xs text-primary focus:border-accent-primary focus:outline-none"
                      />
                    </div>
                    <ul role="listbox" className="max-h-56 overflow-y-auto divide-y divide-border-subtle">
                      {filteredCollegeOptions.length === 0 ? (
                        <li className="p-3 text-center text-xs text-text-muted">No matching college found.</li>
                      ) : (
                        filteredCollegeOptions.map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setCollegeId(c.id);
                                setCollegeDropdownOpen(false);
                              }}
                              className={cn(
                                "flex w-full items-center justify-between px-2.5 py-2 text-left text-xs hover:bg-elevated",
                                c.id === collegeId && "bg-accent-primary/10 font-bold text-accent-primary"
                              )}
                            >
                              <span>
                                {c.name} <span className="text-2xs text-text-muted">({c.short_code})</span>
                                {c.city && <span className="ml-1 text-2xs text-text-muted">· {c.city}</span>}
                              </span>
                              <span className="text-2xs font-mono text-text-muted">{c.students_count} students</span>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                )}
              </div>

              {/* Department + Study Year + Branch Pickers */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-bold text-text-secondary">Departments (Degree / Stream)</span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDepartmentCodes([]);
                        setBranchCodes([]);
                      }}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-2xs font-bold",
                        departmentCodes.length === 0 ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle text-text-secondary"
                      )}
                    >
                      All Departments
                    </button>
                    {options.departments.map((d) => {
                      const active = departmentCodes.includes(d.code);
                      return (
                        <button
                          key={d.code}
                          type="button"
                          onClick={() => {
                            const next = active ? departmentCodes.filter((x) => x !== d.code) : [...departmentCodes, d.code];
                            setDepartmentCodes(next);
                          }}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-2xs font-bold",
                            active ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle text-text-secondary"
                          )}
                        >
                          {d.short} ({d.name})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-bold text-text-secondary">Study Year(s)</span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStudyYears([])}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-2xs font-bold",
                        studyYears.length === 0 ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle text-text-secondary"
                      )}
                    >
                      All Years
                    </button>
                    {options.study_years.map((y) => {
                      const active = studyYears.includes(y.year);
                      return (
                        <button
                          key={y.year}
                          type="button"
                          onClick={() => toggleArr(studyYears, y.year, setStudyYears)}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-2xs font-bold",
                            active ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle text-text-secondary"
                          )}
                        >
                          {y.label} <span className="text-3xs opacity-75">({y.graduation_year})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold text-text-secondary">Branches</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBranchCodes([])}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-2xs font-bold",
                      branchCodes.length === 0 ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle text-text-secondary"
                    )}
                  >
                    All Matching Branches
                  </button>
                  {availableBranches.map((b) => {
                    const active = branchCodes.includes(b.code);
                    return (
                      <button
                        key={b.code}
                        type="button"
                        onClick={() => toggleArr(branchCodes, b.code, setBranchCodes)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-2xs font-bold",
                          active ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle text-text-secondary"
                        )}
                      >
                        {b.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 rounded-control border border-border-subtle bg-elevated/40 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                    <CalendarClock className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Schedule &amp; Registration Timing (Exact IST · UTC+05:30)</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-border-subtle bg-surface px-2 py-0.5 text-3xs font-semibold text-text-muted">
                      Now: {formatIstDateTime(new Date(), true)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRegStartsAt("");
                        setRegEndsAt(addMinutesIstDatetime(15));
                        setStartsAt(addMinutesIstDatetime(15));
                        setEndsAt(addMinutesIstDatetime(120));
                      }}
                      className="rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20"
                    >
                      Quick: Open Now · Start +15m
                    </button>
                    {(regStartsAt || regEndsAt || startsAt || endsAt) && (
                      <button
                        type="button"
                        onClick={() => {
                          setRegStartsAt("");
                          setRegEndsAt("");
                          setStartsAt("");
                          setEndsAt("");
                        }}
                        className="rounded border border-border-subtle bg-surface px-2 py-0.5 text-3xs font-semibold text-text-muted hover:text-primary"
                      >
                        Clear Times
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1 block font-bold text-text-secondary">Registration Opens At (IST · Optional — blank = open now)</span>
                    <input
                      type="datetime-local"
                      value={regStartsAt}
                      onChange={(e) => setRegStartsAt(e.target.value)}
                      className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-bold text-text-secondary">Registration Deadline (IST · Optional — blank = until drive ends)</span>
                    <input
                      type="datetime-local"
                      value={regEndsAt}
                      onChange={(e) => setRegEndsAt(e.target.value)}
                      className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1 block font-bold text-text-secondary">Drive Window Starts At (IST · Optional — blank = live now)</span>
                    <input
                      type="datetime-local"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                      className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-bold text-text-secondary">Drive Window Ends At (IST · Optional)</span>
                    <input
                      type="datetime-local"
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                      className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                    />
                  </label>
                </div>
                <p className="text-3xs text-text-muted">
                  {regStartsAt
                    ? `Registration opens ${formatIstDateTime(istDatetimeInputToUtcIso(regStartsAt) || "", true)}`
                    : "Registration opens immediately upon publish"}
                  {regEndsAt
                    ? ` · closes ${formatIstDateTime(istDatetimeInputToUtcIso(regEndsAt) || "", true)}`
                    : endsAt
                      ? ` · closes when drive ends (${formatIstDateTime(istDatetimeInputToUtcIso(endsAt) || "", true)})`
                      : " · no fixed registration cutoff"}
                  {startsAt
                    ? ` · Drive starts ${formatIstDateTime(istDatetimeInputToUtcIso(startsAt) || "", true)}`
                    : " · Drive window active immediately"}
                </p>
              </div>
            </div>

            {/* Step 2: Round-Wise Builder (Round 1 Soft Skills + Rotating Sets!) */}
            <div className="rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-primary">2. Round-Wise Placement Schedule &amp; Question Set Format</h3>
                  <p className="text-2xs text-text-muted">Start by configuring Round 1 (Soft Skills Paper) and optionally add Round 2/3 or schedule subsequent rounds later.</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => addBuilderRound("soft_skills")}
                    className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1 text-2xs font-bold text-primary hover:border-accent-primary"
                  >
                    <Plus className="h-3 w-3" /> Soft Skills Round
                  </button>
                  <button
                    type="button"
                    onClick={() => addBuilderRound("coding")}
                    className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1 text-2xs font-bold text-primary hover:border-accent-primary"
                  >
                    <Code2 className="h-3 w-3" /> Coding Round
                  </button>
                  <button
                    type="button"
                    onClick={() => addBuilderRound("ai_interview")}
                    className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1 text-2xs font-bold text-primary hover:border-accent-primary"
                  >
                    <Mic className="h-3 w-3" /> AI Interview Round
                  </button>
                </div>
              </div>

              {/* Round Tabs */}
              <div className="flex flex-wrap gap-2">
                {rounds.map((r, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveRoundIdx(idx)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-xs font-bold transition-colors",
                      activeRoundIdx === idx
                        ? "border-accent-primary bg-accent-primary/10 text-accent-primary"
                        : "border-border-subtle bg-elevated text-text-secondary hover:text-primary"
                    )}
                  >
                    <span>Round {idx + 1}:</span>
                    <span className="capitalize">{r.round_type.replace("_", " ")}</span>
                    {rounds.length > 1 && idx > 0 && (
                      <X
                        className="ml-1 h-3.5 w-3.5 text-text-muted hover:text-rose-500"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setRounds((prev) => prev.filter((_, j) => j !== idx));
                          setActiveRoundIdx(Math.max(0, activeRoundIdx - 1));
                        }}
                      />
                    )}
                  </button>
                ))}
              </div>

              {activeRound && (
                <div className="space-y-4 rounded-control border border-border-subtle bg-elevated/40 p-4">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                    <label className="block text-xs md:col-span-2">
                      <span className="mb-1 block font-bold text-text-secondary">Round Title</span>
                      <input
                        value={activeRound.title}
                        onChange={(e) => updateActiveRound({ title: e.target.value })}
                        className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block font-bold text-text-secondary">Duration (min)</span>
                      <input
                        type="number"
                        min={5}
                        max={300}
                        value={activeRound.duration_minutes}
                        onChange={(e) => updateActiveRound({ duration_minutes: Number(e.target.value) || 45 })}
                        className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block font-bold text-text-secondary">Max Marks</span>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        value={activeRound.max_marks}
                        onChange={(e) => updateActiveRound({ max_marks: Number(e.target.value) || 100 })}
                        className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="block text-xs">
                      <span className="mb-1 block font-bold text-text-secondary">Scheduled Opens At (IST · Optional — leave blank to open immediately)</span>
                      <input
                        type="datetime-local"
                        value={activeRound.scheduled_at}
                        onChange={(e) => updateActiveRound({ scheduled_at: e.target.value })}
                        className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block font-bold text-text-secondary">Round Closes At (IST · Optional)</span>
                      <input
                        type="datetime-local"
                        value={activeRound.ends_at}
                        onChange={(e) => updateActiveRound({ ends_at: e.target.value })}
                        className="h-9 w-full rounded-control border border-border-subtle bg-surface px-3 text-xs text-primary focus:border-accent-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  {activeRound.round_type === "soft_skills" && (
                    <div className="space-y-3">
                      <div>
                        <span className="mb-1.5 block text-xs font-bold text-text-secondary">Question Set Format (Paper Distribution)</span>
                        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                          {(
                            [
                              {
                                id: "roll_rotate",
                                title: "Roll-Number Rotating Sets",
                                desc: "Roll #1 → Set 1, Roll #2 → Set 2, Roll #3 → Set 3, Roll #4 → Set 1…",
                              },
                              {
                                id: "single",
                                title: "Uniform Single Paper",
                                desc: "Every student receives the exact same question paper.",
                              },
                              {
                                id: "random",
                                title: "Random Set Distribution",
                                desc: "Distributes chosen Question Sets across students.",
                              },
                            ] as const
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => updateActiveRound({ set_distribution_mode: mode.id })}
                              className={cn(
                                "rounded-control border p-3 text-left transition-colors",
                                activeRound.set_distribution_mode === mode.id
                                  ? "border-accent-primary bg-accent-primary/10"
                                  : "border-border-subtle bg-surface hover:border-border-strong"
                              )}
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-primary">
                                <span>{mode.title}</span>
                                {activeRound.set_distribution_mode === mode.id && <CheckCircle2 className="h-3.5 w-3.5 text-accent-primary" />}
                              </div>
                              <p className="mt-1 text-3xs text-text-muted">{mode.desc}</p>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Question Sets Picker */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-text-secondary">
                            Select Soft Skills Question Sets ({activeRound.question_set_ids.length} selected)
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateActiveRound({ question_set_ids: options.soft_skill_sets.slice(0, 3).map((s) => s.id) })}
                              className="rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold text-indigo-600 dark:text-indigo-300"
                            >
                              Quick: Sets 1–3
                            </button>
                            <button
                              type="button"
                              onClick={() => updateActiveRound({ question_set_ids: options.soft_skill_sets.slice(0, 5).map((s) => s.id) })}
                              className="rounded border border-border-subtle bg-surface px-2 py-0.5 text-3xs font-bold text-text-secondary hover:text-primary"
                            >
                              Sets 1–5
                            </button>
                            <div className="relative">
                              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-text-muted" />
                              <input
                                value={setSearch}
                                onChange={(e) => setSetSearch(e.target.value)}
                                placeholder="Search sets..."
                                className="h-7 w-36 rounded-control border border-border-subtle bg-surface pl-6 pr-2 text-2xs text-primary focus:border-accent-primary focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid max-h-56 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                          {filteredSoftSkillSets.map((s) => {
                            const selected = activeRound.question_set_ids.includes(s.id);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() =>
                                  updateActiveRound({
                                    question_set_ids: selected
                                      ? activeRound.question_set_ids.filter((id) => id !== s.id)
                                      : [...activeRound.question_set_ids, s.id],
                                  })
                                }
                                className={cn(
                                  "rounded-control border p-2.5 text-left transition-colors",
                                  selected
                                    ? "border-accent-primary bg-accent-primary/10 text-primary"
                                    : "border-border-subtle bg-surface text-text-secondary hover:border-border-strong"
                                )}
                              >
                                <div className="flex items-center justify-between text-xs font-bold">
                                  <span>{s.set_label}</span>
                                  <span className="font-mono text-3xs text-text-muted">{s.questions_count} Qs</span>
                                </div>
                                <div className="mt-0.5 truncate text-3xs text-text-muted">{s.title}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeRound.round_type === "coding" && (
                    <CodingRoundConfigurator
                      draft={activeRound}
                      problems={options.problems}
                      onChange={updateActiveRound}
                    />
                  )}

                  {activeRound.round_type === "ai_interview" && (
                    <div className="space-y-2">
                      <span className="block text-xs font-bold text-text-secondary">
                        Curated AI Interview Sets ({activeRound.curated_set_ids.length} selected, blank = general tech bank)
                      </span>
                      <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                        {options.curated_interview_sets.slice(0, 30).map((cs) => {
                          const selected = activeRound.curated_set_ids.includes(cs.id);
                          return (
                            <button
                              key={cs.id}
                              type="button"
                              onClick={() =>
                                updateActiveRound({
                                  curated_set_ids: selected
                                    ? activeRound.curated_set_ids.filter((id) => id !== cs.id)
                                    : [...activeRound.curated_set_ids, cs.id],
                                })
                              }
                              className={cn(
                                "flex items-center justify-between rounded-control border px-2.5 py-2 text-left text-2xs",
                                selected ? "border-accent-primary bg-accent-primary/10 font-bold text-primary" : "border-border-subtle bg-surface text-text-secondary"
                              )}
                            >
                              <span className="truncate">{cs.title}</span>
                              <span className="ml-2 shrink-0 text-3xs text-text-muted">{cs.question_count} Qs</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} className="rounded border-border-strong" />
                    <span>Publish drive immediately</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={enforceSequence} onChange={(e) => setEnforceSequence(e.target.checked)} className="rounded border-border-strong" />
                    <span>Enforce sequential rounds</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-control bg-accent-primary px-5 py-2.5 text-xs font-bold text-white shadow-subtle hover:bg-accent-primary-hover disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {publishNow ? "Schedule & Publish Drive" : "Save Drive as Draft"}
                </button>
              </div>
            </div>
          </div>

          {/* Live Roll-No -> Question Set Rotation Preview Sidebar */}
          <div className="rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle space-y-3 h-fit">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-primary">
                  <Users className="h-4 w-4 text-indigo-500" />
                  Live Roll-No Set Preview
                </h3>
                <p className="text-2xs text-text-muted">Exact student distribution sorted by roll number</p>
              </div>
              {loadingPreview && <Loader2 className="h-4 w-4 animate-spin text-accent-primary" />}
            </div>

            {cohortPreview ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-elevated p-3 text-xs">
                  <span className="font-bold text-primary">{cohortPreview.total} matched students</span>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(cohortPreview.rotation_summary).map(([label, count]) => (
                      <span key={label} className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold text-indigo-600 dark:text-indigo-300">
                        {label}: {count}
                      </span>
                    ))}
                  </div>
                </div>

                {cohortPreview.students.length === 0 ? (
                  <p className="py-6 text-center text-xs text-text-muted">No students match the selected college, department, branch, and study year yet.</p>
                ) : (
                  <div className="max-h-[460px] overflow-y-auto">
                    <table className="w-full text-2xs">
                      <thead>
                        <tr className="border-b border-border-subtle text-left text-text-muted">
                          <th className="py-1.5 pr-2">Roll No.</th>
                          <th className="py-1.5 pr-2">Student</th>
                          <th className="py-1.5 text-right">Assigned Paper</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {cohortPreview.students.map((st) => (
                          <tr key={st.id}>
                            <td className="py-1.5 pr-2 font-mono font-bold text-primary">{st.roll_number || `#${st.id}`}</td>
                            <td className="py-1.5 pr-2">
                              <span className="block font-semibold text-primary truncate max-w-[140px]">{st.name}</span>
                              <span className="block text-3xs text-text-muted">{[st.branch_code?.toUpperCase(), st.study_year ? `Yr ${st.study_year}` : null].filter(Boolean).join(" · ")}</span>
                            </td>
                            <td className="py-1.5 text-right">
                              {st.assigned_set_label ? (
                                <span className="inline-block rounded-full bg-emerald-500/15 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                                  {st.assigned_set_label}
                                </span>
                              ) : (
                                <span className="text-text-muted">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <p className="py-6 text-center text-xs text-text-muted">Select a college to preview students and set rotation.</p>
            )}
          </div>
        </form>
      )}

      {/* VIEW 3: RESULTS (COLLEGE / YEAR / BRANCH / >= 70 MARKS) & CSV EXPORT */}
      {view === "results" && (
        <div className="space-y-4">
          <div className="rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-primary">
                <Filter className="h-4 w-4 text-indigo-500" />
                Filter Drive Results (College · Year · Branch · Marks Cutoff)
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {["60", "70", "80"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setResMinMarks((prev) => (prev === preset ? "" : preset))}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-2xs font-bold transition-colors",
                      resMinMarks === preset
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-border-subtle bg-elevated text-text-secondary hover:border-emerald-500/40"
                    )}
                  >
                    {preset}+ Marks
                  </button>
                ))}
                <button
                  type="button"
                  disabled={exportingCsv}
                  onClick={() => handleExportCsv(true)}
                  className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {exportingCsv ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  {resMinMarks !== "" ? `Export CSV · With Scores (${resMinMarks}+)` : "Export CSV (With Scores)"}
                </button>
                <button
                  type="button"
                  disabled={exportingCsv}
                  onClick={() => handleExportCsv(false)}
                  className="inline-flex items-center gap-1.5 rounded-control border border-emerald-600/40 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                >
                  {exportingCsv ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  {resMinMarks !== "" ? `Export CSV · Without Scores (${resMinMarks}+)` : "Export CSV (Without Scores)"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
              <select
                value={resCollegeId}
                onChange={(e) => setResCollegeId(e.target.value)}
                aria-label="Filter results by college"
                className="h-8 rounded-control border border-border-subtle bg-elevated px-2 text-xs text-primary"
              >
                <option value="">All Colleges</option>
                {options?.colleges.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} ({c.short_code})
                  </option>
                ))}
              </select>

              <select
                value={resDriveId}
                onChange={(e) => setResDriveId(e.target.value)}
                aria-label="Filter results by drive"
                className="h-8 rounded-control border border-border-subtle bg-elevated px-2 text-xs text-primary"
              >
                <option value="">All Drives</option>
                {drives.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.title}
                  </option>
                ))}
              </select>

              <select
                value={resRoundNumber}
                onChange={(e) => setResRoundNumber(e.target.value)}
                aria-label="Filter results by round"
                className="h-8 rounded-control border border-border-subtle bg-elevated px-2 text-xs text-primary"
              >
                <option value="">All Rounds</option>
                {[1, 2, 3, 4].map((rn) => (
                  <option key={rn} value={String(rn)}>
                    Round {rn}
                  </option>
                ))}
              </select>

              <select
                value={resStudyYear}
                onChange={(e) => setResStudyYear(e.target.value)}
                aria-label="Filter results by year"
                className="h-8 rounded-control border border-border-subtle bg-elevated px-2 text-xs text-primary"
              >
                <option value="">All Years</option>
                {options?.study_years.map((y) => (
                  <option key={y.year} value={String(y.year)}>
                    {y.label}
                  </option>
                ))}
              </select>

              <select
                value={resBranchCode}
                onChange={(e) => setResBranchCode(e.target.value)}
                aria-label="Filter results by branch"
                className="h-8 rounded-control border border-border-subtle bg-elevated px-2 text-xs text-primary"
              >
                <option value="">All Branches</option>
                {options?.branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.short} ({b.name})
                  </option>
                ))}
              </select>

              <input
                type="number"
                min={0}
                max={1000}
                value={resMinMarks}
                onChange={(e) => setResMinMarks(e.target.value)}
                placeholder="Enter score cutoff (e.g. 70)"
                aria-label="Minimum marks threshold"
                className="h-8 rounded-control border border-border-subtle bg-elevated px-2.5 text-xs text-primary placeholder:text-text-muted"
              />

              <select
                value={resStatus}
                onChange={(e) => setResStatus(e.target.value)}
                aria-label="Filter results by status"
                className="h-8 rounded-control border border-border-subtle bg-elevated px-2 text-xs text-primary"
              >
                <option value="">All Statuses</option>
                <option value="proctoring_locked">Blocked by Proctoring</option>
                <option value="completed">Completed</option>
                <option value="in_progress">In Progress</option>
                <option value="assigned">Assigned (Pending)</option>
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <input
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                  placeholder="Roll no, name..."
                  className="h-8 w-full rounded-control border border-border-subtle bg-elevated pl-7 pr-2 text-xs text-primary"
                />
              </div>
            </div>

            {resultsData && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-3 text-2xs">
                <div className="flex flex-wrap items-center gap-4">
                  <span>
                    Showing: <strong className="text-primary">{liveFilteredRows.length}</strong>
                    {resMinMarks.trim() !== "" && (
                      <span className="ml-1 text-emerald-600 dark:text-emerald-300 font-semibold">
                        (Score ≥ {resMinMarks})
                      </span>
                    )}
                  </span>
                  <span>Evaluated: <strong className="text-primary">{resultsData.summary.completed}</strong></span>
                  <span>Avg Marks: <strong className="text-primary">{resultsData.summary.avg_marks ?? "—"}</strong></span>
                  {loadingResults && (
                    <span className="inline-flex items-center gap-1 text-text-muted">
                      <Loader2 className="h-3 w-3 animate-spin text-accent-primary" /> Syncing…
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {resultsData.summary.set_breakdown.map((sb) => (
                    <span key={sb.set_label} className="rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-3xs font-semibold text-text-secondary">
                      {sb.set_label}: {sb.assigned} ({sb.completed} done{sb.avg_marks !== null ? `, avg ${sb.avg_marks}` : ""})
                    </span>
                  ))}
                  <select
                    value={resSort}
                    onChange={(e) => setResSort(e.target.value)}
                    aria-label="Sort results"
                    className="h-7 rounded border border-border-subtle bg-elevated px-2 text-3xs text-primary"
                  >
                    <option value="marks_desc">Highest Marks</option>
                    <option value="marks_asc">Lowest Marks</option>
                    <option value="roll_asc">Roll Number</option>
                    <option value="recent">Most Recent</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="overflow-x-auto rounded-panel border border-border-subtle bg-surface shadow-subtle">
            {loadingResults && !resultsData ? (
              <div className="flex items-center justify-center p-12 text-xs text-text-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-accent-primary" /> Loading results...
              </div>
            ) : !resultsData || liveFilteredRows.length === 0 ? (
              <div className="p-12 text-center text-xs text-text-muted">No student results match the selected filters and score requirement.</div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border-subtle bg-elevated/60 text-left text-2xs text-text-muted">
                    <th className="py-2.5 pl-4 pr-3">Roll No.</th>
                    <th className="py-2.5 pr-3">Student</th>
                    <th className="py-2.5 pr-3">College · Branch · Year</th>
                    <th className="py-2.5 pr-3">Drive &amp; Round</th>
                    <th className="py-2.5 pr-3">Assigned Set</th>
                    <th className="py-2.5 pr-3">Marks</th>
                    <th className="py-2.5 pr-4">Status / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {liveFilteredRows.map((r) => (
                    <tr key={r.id} className="hover:bg-elevated/50">
                      <td className="py-2.5 pl-4 pr-3 font-mono font-bold text-primary">
                        {r.student.roll_number || "—"}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="block font-bold text-primary">{r.student.name}</span>
                        <span className="block text-2xs text-text-muted">{r.student.email}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-2xs">
                        <span className="block font-semibold text-primary">{r.college?.name ?? "—"}</span>
                        <span className="block text-3xs text-text-muted">
                          {[r.student.branch_code?.toUpperCase() || r.student.branch, r.student.study_year_label].filter(Boolean).join(" · ") || "—"}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-2xs">
                        <span className="block font-semibold text-primary">{r.drive.title}</span>
                        <span className="block text-3xs text-text-muted">{r.round.title}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        {r.assigned_set_label ? (
                          <span className="inline-block rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold text-indigo-600 dark:text-indigo-300">
                            {r.assigned_set_label}
                          </span>
                        ) : (
                          <span className="text-text-muted">—</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold tabular-nums">
                        {r.marks_obtained !== null ? (
                          <span className={resMinMarks !== "" && r.marks_obtained >= Number(resMinMarks) ? "text-emerald-600 dark:text-emerald-300" : "text-primary"}>
                            {r.marks_obtained} / {r.round.max_marks}
                          </span>
                        ) : (
                          <span className="font-normal text-text-muted">Pending</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {r.is_proctoring_locked ? (
                            <>
                              <span className="rounded-full border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-3xs font-bold text-rose-700 dark:text-rose-300">
                                Blocked ({r.violation_count ?? 3} strikes)
                              </span>
                              {r.drive_ended || r.can_resume === false ? (
                                <>
                                  <span className="rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-3xs font-semibold text-text-muted">
                                    Drive Ended
                                  </span>
                                  <button
                                    type="button"
                                    disabled
                                    title={r.resume_disabled_reason ?? "Drive has ended — Resume Test is disabled"}
                                    className="inline-flex cursor-not-allowed items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1 text-3xs font-bold text-text-muted opacity-55"
                                  >
                                    <Play className="h-3 w-3" />
                                    Resume Test
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={resumingAssignmentId === r.id}
                                  onClick={() => handleResumeStudentTest(r.id)}
                                  className="inline-flex items-center gap-1 rounded-control bg-emerald-600 px-2.5 py-1 text-3xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  {resumingAssignmentId === r.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                                  Resume Test
                                </button>
                              )}
                            </>
                          ) : r.marks_obtained === null ? (
                            <span className="rounded-full bg-elevated px-2 py-0.5 text-3xs font-semibold capitalize text-text-muted">
                              {r.status.replace(/_/g, " ")}
                            </span>
                          ) : resMinMarks !== "" ? (
                            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                              Qualifies (≥ {resMinMarks})
                            </span>
                          ) : (
                            <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold text-indigo-700 dark:text-indigo-300">
                              Evaluated
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ADD NEXT ROUND MODAL */}
      {addingRoundToDrive && options && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleAddNextRound} className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-panel border border-border-subtle bg-surface p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-primary">Schedule Round {nextRoundDraft.round_number}</h3>
                <p className="text-2xs text-text-muted">{addingRoundToDrive.title} · {addingRoundToDrive.college?.name}</p>
              </div>
              <button type="button" onClick={() => setAddingRoundToDrive(null)} className="rounded p-1 text-text-muted hover:text-primary">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="mb-1 block font-bold text-text-secondary">Round Type</span>
                <select
                  value={nextRoundDraft.round_type}
                  onChange={(e) => {
                    const t = e.target.value as CampusRoundType;
                    setNextRoundDraft((prev) => ({
                      ...prev,
                      round_type: t,
                      title: `Round ${prev.round_number} · ${t === "soft_skills" ? "Soft Skills Paper" : t === "coding" ? "Coding Assessment" : "AI Interview"}`,
                    }));
                  }}
                  className="h-9 w-full rounded-control border border-border-subtle bg-elevated px-2.5 text-xs text-primary"
                >
                  <option value="soft_skills">Soft Skills Paper (Rotating Sets)</option>
                  <option value="coding">Coding Test</option>
                  <option value="ai_interview">AI Interview</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-bold text-text-secondary">Round Title</span>
                <input
                  value={nextRoundDraft.title}
                  onChange={(e) => setNextRoundDraft((p) => ({ ...p, title: e.target.value }))}
                  className="h-9 w-full rounded-control border border-border-subtle bg-elevated px-3 text-xs text-primary"
                />
              </label>
            </div>

            <div className="space-y-2 rounded-control border border-border-subtle bg-elevated/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-text-secondary">Schedule When This Round Runs (e.g. 3 days after Round 1)</span>
                <div className="flex flex-wrap gap-1">
                  {[
                    { label: "Now", days: 0 },
                    { label: "+1 Day", days: 1 },
                    { label: "+3 Days", days: 3 },
                    { label: "+7 Days", days: 7 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setNextRoundDraft((prev) => ({ ...prev, scheduled_at: p.days === 0 ? "" : addDaysIstDatetime(p.days) }))}
                      className="rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <label className="block text-xs sm:col-span-2">
                  <span className="mb-1 block text-2xs text-text-muted">Round Opens At (IST · blank = live now)</span>
                  <input
                    type="datetime-local"
                    value={nextRoundDraft.scheduled_at}
                    onChange={(e) => setNextRoundDraft((p) => ({ ...p, scheduled_at: e.target.value }))}
                    className="h-8 w-full rounded-control border border-border-subtle bg-surface px-2.5 text-xs text-primary"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block text-2xs text-text-muted">Duration (min)</span>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={nextRoundDraft.duration_minutes}
                    onChange={(e) => setNextRoundDraft((p) => ({ ...p, duration_minutes: Number(e.target.value) || 60 }))}
                    className="h-8 w-full rounded-control border border-border-subtle bg-surface px-2.5 text-xs text-primary"
                  />
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block text-2xs text-text-muted">Max Marks</span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={nextRoundDraft.max_marks}
                    onChange={(e) => setNextRoundDraft((p) => ({ ...p, max_marks: Number(e.target.value) || 100 }))}
                    className="h-8 w-full rounded-control border border-border-subtle bg-surface px-2.5 text-xs text-primary"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-control border border-border-subtle bg-elevated/40 p-3 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={nextRoundDraft.shortlist_from_previous_round}
                  onChange={(e) => setNextRoundDraft((p) => ({ ...p, shortlist_from_previous_round: e.target.checked }))}
                />
                <span>Invite only students from Round {nextRoundDraft.round_number - 1} meeting custom score cutoff</span>
              </label>
              {nextRoundDraft.shortlist_from_previous_round && (
                <label className="block text-2xs text-text-secondary">
                  Minimum marks from Round {nextRoundDraft.round_number - 1}:
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    placeholder="e.g. 70"
                    value={nextRoundDraft.min_previous_marks}
                    onChange={(e) => setNextRoundDraft((p) => ({ ...p, min_previous_marks: e.target.value === "" ? "" : Number(e.target.value) }))}
                    className="ml-2 h-7 w-24 rounded border border-border-subtle bg-surface px-2 text-xs text-primary"
                  />
                </label>
              )}
            </div>

            {nextRoundDraft.round_type === "soft_skills" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-text-secondary">
                  <span>Question Sets ({nextRoundDraft.question_set_ids.length} selected · Roll-Number Rotate)</span>
                  <button
                    type="button"
                    onClick={() => setNextRoundDraft((p) => ({ ...p, question_set_ids: options.soft_skill_sets.slice(0, 3).map((s) => s.id) }))}
                    className="text-3xs text-indigo-600 dark:text-indigo-300 hover:underline"
                  >
                    Quick: Sets 1–3
                  </button>
                </div>
                <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
                  {options.soft_skill_sets.slice(0, 30).map((s) => {
                    const sel = nextRoundDraft.question_set_ids.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          setNextRoundDraft((prev) => ({
                            ...prev,
                            question_set_ids: sel ? prev.question_set_ids.filter((x) => x !== s.id) : [...prev.question_set_ids, s.id],
                          }))
                        }
                        className={cn(
                          "rounded-control border px-2.5 py-1.5 text-left text-2xs",
                          sel ? "border-accent-primary bg-accent-primary/10 font-bold text-primary" : "border-border-subtle bg-elevated text-text-secondary"
                        )}
                      >
                        {s.set_label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {nextRoundDraft.round_type === "coding" && (
              <CodingRoundConfigurator
                draft={nextRoundDraft}
                problems={options.problems}
                onChange={(patch) => setNextRoundDraft((p) => ({ ...p, ...patch }))}
              />
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddingRoundToDrive(null)} className="rounded-control border border-border-subtle px-4 py-2 text-xs font-bold text-text-secondary">
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNextRound}
                className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary px-4 py-2 text-xs font-bold text-white"
              >
                {savingNextRound && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Schedule Round {nextRoundDraft.round_number}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
