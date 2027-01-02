"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Building2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileCheck2,
  GraduationCap,
  Loader2,
  LogIn,
  Radio,
  Search,
  Users,
} from "lucide-react";
import { api, ApiError, triggerBlobDownload } from "@/lib/api";
import { cn } from "@/lib/utils";
import type {
  AccountState,
  CollegeDirectory,
  CollegeRow,
  PeopleList,
} from "@/types/activity";
import { STATE_META, STATE_ORDER, ago, date, isAccountState, span } from "./format";
import { LivePanel } from "./LivePanel";
import { PersonDrawer } from "./PersonDrawer";
import { SignInsPanel } from "./SignInsPanel";
import { Empty, ErrorBox, LiveDot, Spinner, StateBadge, Th } from "./ui";
import { usePoll } from "./usePoll";

type View = "by_college" | "live" | "signins";
type StudentStateFilter = "all" | "online" | AccountState;

const POLL_MS = 10_000;

/**
 * Dedicated Read-Only workspace for `sa_college_students_activity`:
 * - College-wise picker with live online student counts & activation funnel
 * - Selected college's individual students list (with Live Online badge & current screen)
 * - 1-click drill-down into any student's full live visits, screens, scroll depth & readiness (`PersonDrawer`)
 * - Platform-wide College Students Live stream & Sign-in Log
 */
export function CollegeStudentsActivityPanel({
  initialCollegeId = null,
  onCollegeChange,
}: {
  initialCollegeId?: number | null;
  onCollegeChange?: (id: number | null) => void;
}) {
  const [view, setView] = useState<View>("by_college");
  const [selectedCollegeId, setSelectedCollegeId] = useState<number | null>(initialCollegeId);
  const [personId, setPersonId] = useState<number | null>(null);

  const [collegeSearch, setCollegeSearch] = useState("");
  const [debouncedCollegeSearch, setDebouncedCollegeSearch] = useState("");
  const [collegesData, setCollegesData] = useState<CollegeDirectory | null>(null);
  const [collegesError, setCollegesError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedCollegeSearch(collegeSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [collegeSearch]);

  const loadColleges = useCallback(() => {
    const p = new URLSearchParams({ sort: "students", per_page: "60" });
    if (debouncedCollegeSearch) p.set("q", debouncedCollegeSearch);
    api
      .get<CollegeDirectory>(`/superadmin/activity/colleges?${p.toString()}`)
      .then((res) => {
        setCollegesData(res);
        setCollegesError(null);
        setSelectedCollegeId((prev) => {
          if (prev && res.rows.some((c) => c.id === prev)) return prev;
          const preferred =
            res.rows.find((c) => c.online_now > 0) ??
            res.rows.find((c) => c.students.total > 0) ??
            res.rows[0] ??
            null;
          return preferred?.id ?? null;
        });
      })
      .catch((err) =>
        setCollegesError(err instanceof ApiError ? err.message : "Could not load partner colleges.")
      );
  }, [debouncedCollegeSearch]);

  useEffect(() => {
    loadColleges();
  }, [loadColleges]);

  usePoll(loadColleges, 20_000, collegesData !== null && view === "by_college");

  const selectCollege = (id: number) => {
    setSelectedCollegeId(id);
    setView("by_college");
    onCollegeChange?.(id);
  };

  const selectedCollege: CollegeRow | null = useMemo(
    () => collegesData?.rows.find((c) => c.id === selectedCollegeId) ?? null,
    [collegesData, selectedCollegeId]
  );

  return (
    <div className="min-w-0 space-y-5">
      {/* Scope Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-primary">
          <GraduationCap className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>College-Wise Students &amp; Live Activity Tracker</span>
          <span className="hidden sm:inline font-normal text-text-muted">
            · Campus-by-campus student roster, live online presence, active screens &amp; session timelines
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wider text-amber-500">
          <Eye className="h-3 w-3" /> Read-Only Scope
        </span>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="College students activity views"
        className="flex w-fit max-w-full flex-wrap items-center gap-1 rounded-control border border-border-subtle bg-elevated p-1"
      >
        {(
          [
            { id: "by_college", label: "Students by College", icon: Building2 },
            { id: "live", label: "Live Online Students", icon: Activity },
            { id: "signins", label: "Student Sign-in Log", icon: LogIn },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={view === tab.id}
            onClick={() => setView(tab.id)}
            className={cn(
              "flex items-center gap-1.5 whitespace-nowrap rounded-control px-3 py-1.5 text-2xs font-bold transition-colors",
              view === tab.id
                ? "bg-accent-primary text-white shadow-subtle"
                : "text-text-secondary hover:text-primary"
            )}
          >
            <tab.icon className="h-3.5 w-3.5" aria-hidden />
            {tab.label}
          </button>
        ))}
      </div>

      {view === "by_college" && (
        <div className="space-y-5">
          {/* Campus Picker Strip */}
          <div className="rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-primary flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-accent-primary" />
                  <span>Select a Partner College ({collegesData?.total ?? 0})</span>
                </h3>
                <p className="text-2xs text-text-muted mt-0.5">
                  Click any campus to inspect every enrolled student and track who is online right now.
                </p>
              </div>
              <label className="relative block">
                <span className="sr-only">Search partner colleges</span>
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <input
                  value={collegeSearch}
                  onChange={(e) => setCollegeSearch(e.target.value)}
                  placeholder="Search college, city, code..."
                  className="h-8 w-60 rounded-control border border-border-subtle bg-elevated pl-8 pr-3 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
                />
              </label>
            </div>

            {collegesError && !collegesData ? (
              <ErrorBox message={collegesError} onRetry={loadColleges} />
            ) : !collegesData ? (
              <Spinner label="Loading partner colleges..." />
            ) : collegesData.rows.length === 0 ? (
              <Empty>No partner colleges match your search.</Empty>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 max-h-64 overflow-y-auto pr-1">
                {collegesData.rows.map((c) => {
                  const isSelected = c.id === selectedCollegeId;
                  const pct =
                    c.students.total > 0
                      ? Math.round((c.students.activated / c.students.total) * 100)
                      : 0;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectCollege(c.id)}
                      className={cn(
                        "rounded-control border p-3 text-left transition-all",
                        isSelected
                          ? "border-accent-primary bg-accent-primary/[0.08] shadow-subtle"
                          : "border-border-subtle bg-elevated/40 hover:border-accent-primary/40 hover:bg-elevated"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-primary" title={c.name}>
                            {c.name}
                          </div>
                          <div className="truncate text-3xs text-text-muted">
                            {[c.code, c.city].filter(Boolean).join(" · ") || "Campus"}
                          </div>
                        </div>
                        {c.online_now > 0 && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-3xs font-bold text-emerald-600 dark:text-emerald-300">
                            <LiveDot /> {c.online_now} live
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-3xs text-text-secondary tabular-nums">
                        <span>
                          <strong className="text-primary">{c.students.total}</strong> students
                        </span>
                        <span>
                          <strong className="text-emerald-600 dark:text-emerald-300">{c.students.active_7d}</strong> active 7d
                        </span>
                        <span>{pct}% active</span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-elevated">
                        <div
                          className="h-full rounded-full bg-accent-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected College's Student Roster & Live Activity */}
          {selectedCollege ? (
            <CollegeStudentLiveRoster
              college={selectedCollege}
              onOpenPerson={setPersonId}
            />
          ) : (
            <div className="rounded-panel border border-border-subtle bg-surface p-8 text-center text-xs text-text-muted">
              Select any college above to inspect its individual students and live activity.
            </div>
          )}
        </div>
      )}

      {view === "live" && (
        <LivePanel
          onOpenPerson={setPersonId}
          onOpenCollege={selectCollege}
          collegeScoped
          collegeStudentsOnly
        />
      )}

      {view === "signins" && (
        <SignInsPanel
          onOpenPerson={setPersonId}
          onOpenCollege={selectCollege}
        />
      )}

      {personId !== null && (
        <PersonDrawer userId={personId} onClose={() => setPersonId(null)} />
      )}
    </div>
  );
}

function CollegeStudentLiveRoster({
  college,
  onOpenPerson,
}: {
  college: CollegeRow;
  onOpenPerson: (id: number) => void;
}) {
  const [stateFilter, setStateFilter] = useState<StudentStateFilter>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PeopleList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<"pdf" | "csv" | null>(null);

  useEffect(() => {
    setPage(1);
  }, [college.id]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [search]);

  const loadRoster = useCallback(() => {
    const p = new URLSearchParams({
      role: "user",
      page: String(page),
      per_page: "20",
    });
    if (stateFilter !== "all") p.set("state", stateFilter);
    if (debouncedSearch) p.set("q", debouncedSearch);

    api
      .get<PeopleList>(`/superadmin/activity/colleges/${college.id}/people?${p.toString()}`)
      .then((res) => {
        setData(res);
        setError(null);
        setUpdatedAt(Date.now());
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load college students.")
      );
  }, [college.id, page, stateFilter, debouncedSearch]);

  useEffect(() => {
    setData(null);
    loadRoster();
  }, [loadRoster]);

  usePoll(loadRoster, POLL_MS, data !== null);

  const downloadReport = async (format: "pdf" | "csv") => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    try {
      const p = new URLSearchParams({ days: "30", format, role: "user" });
      const blob = await api.getFile(`/superadmin/activity/colleges/${college.id}/report?${p.toString()}`);
      const slug = (college.code || college.name || "college")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      triggerBlobDownload(blob, `aptrun-students-${slug}-activity.${format}`);
    } catch {
      // handled cleanly by UI button recovery
    } finally {
      setDownloadingFormat(null);
    }
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.per_page)) : 1;

  return (
    <div className="rounded-panel border border-border-subtle bg-surface p-4 sm:p-5 shadow-subtle space-y-4">
      {/* Selected Campus Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-border-subtle">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-extrabold text-primary">{college.name}</h3>
            {college.code && (
              <span className="rounded bg-elevated px-2 py-0.5 text-3xs font-mono font-bold text-text-secondary">
                {college.code}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-2xs text-text-muted">
              <LiveDot /> Auto-updates every {POLL_MS / 1000}s
              {updatedAt ? ` · synced ${ago(new Date(updatedAt).toISOString())}` : ""}
            </span>
          </div>
          <p className="mt-1 text-2xs text-text-muted">
            {college.students.total} total students · {college.students.activated} password set ·{" "}
            {college.students.ever_seen} ever signed in · {college.students.active_7d} active in last 7d
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadReport("pdf")}
            disabled={downloadingFormat !== null}
            className="inline-flex items-center gap-1.5 rounded-control border border-accent-primary/35 bg-accent-primary/10 px-2.5 py-1.5 text-2xs font-bold text-accent-primary hover:bg-accent-primary/20 disabled:opacity-50"
          >
            {downloadingFormat === "pdf" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileCheck2 className="h-3.5 w-3.5" />
            )}
            <span>Campus PDF</span>
          </button>
          <button
            type="button"
            onClick={() => downloadReport("csv")}
            disabled={downloadingFormat !== null}
            className="inline-flex items-center gap-1.5 rounded-control border border-border-strong bg-elevated px-2.5 py-1.5 text-2xs font-bold text-primary hover:border-accent-primary/40 disabled:opacity-50"
          >
            {downloadingFormat === "csv" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>CSV</span>
          </button>
          <label className="relative block">
            <span className="sr-only">Search students</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, roll no, branch, email..."
              className="h-8 w-56 rounded-control border border-border-subtle bg-elevated pl-8 pr-2.5 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
            />
          </label>
        </div>
      </div>

      {/* State & Live Online Filters */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter college students">
        <button
          type="button"
          onClick={() => {
            setStateFilter("all");
            setPage(1);
          }}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-2xs font-bold transition-colors",
            stateFilter === "all"
              ? "border-accent-primary bg-accent-primary/10 text-accent-primary"
              : "border-border-subtle text-text-secondary hover:text-primary"
          )}
        >
          <Users className="h-3 w-3" /> All students
        </button>

        <button
          type="button"
          onClick={() => {
            setStateFilter("online");
            setPage(1);
          }}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs font-bold transition-colors",
            stateFilter === "online"
              ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-border-subtle text-text-secondary hover:border-emerald-500/40 hover:text-emerald-600"
          )}
        >
          <Radio className="h-3 w-3 text-emerald-500" /> Online now
        </button>

        {STATE_ORDER.filter(isAccountState).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setStateFilter(s);
              setPage(1);
            }}
            className={cn(
              "rounded-full border px-2.5 py-1 text-2xs font-bold transition-colors",
              stateFilter === s
                ? "border-accent-primary bg-accent-primary/10 text-accent-primary"
                : "border-border-subtle text-text-secondary hover:text-primary"
            )}
          >
            {STATE_META[s].label}
          </button>
        ))}
      </div>

      {/* Students Table */}
      {error && !data ? (
        <ErrorBox message={error} onRetry={loadRoster} />
      ) : !data ? (
        <Spinner label="Loading college students & live status..." />
      ) : data.rows.length === 0 ? (
        <Empty>
          {stateFilter === "online"
            ? "No students from this college are actively online right this minute."
            : "No students match the selected filters."}
        </Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border-subtle bg-elevated/40">
                <Th className="pl-2">Live Status</Th>
                <Th>Student</Th>
                <Th>Branch &amp; Roll No.</Th>
                <Th>Account State</Th>
                <Th>Readiness &amp; Practice</Th>
                <Th>Activity</Th>
                <Th className="pr-2 text-right">Timeline</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {data.rows.map((r) => {
                const cohort = [
                  r.user.roll_number,
                  r.user.branch ?? r.user.department,
                  r.user.section ? `Sec ${r.user.section}` : null,
                  r.user.study_year ? `Yr ${r.user.study_year}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <tr key={r.user.id} className="hover:bg-elevated/50 transition-colors">
                    <td className="py-2.5 pl-2 pr-3 whitespace-nowrap">
                      {r.is_online ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                            <LiveDot /> LIVE NOW
                          </span>
                          {r.current_section && (
                            <div className="max-w-[140px] truncate text-3xs font-semibold text-primary" title={r.current_section}>
                              {r.current_section}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-3xs text-text-muted">
                          {r.last_seen_at ? `Seen ${ago(r.last_seen_at)}` : "Never active"}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 pr-3">
                      <button
                        type="button"
                        onClick={() => onOpenPerson(r.user.id)}
                        className="text-left group"
                      >
                        <div className="font-bold text-primary group-hover:text-accent-primary group-hover:underline">
                          {r.user.name}
                        </div>
                        <div className="text-2xs text-text-muted">{r.user.email}</div>
                        {r.user.phone && (
                          <div className="text-3xs text-text-muted">{r.user.phone}</div>
                        )}
                      </button>
                    </td>

                    <td className="py-2.5 pr-3 text-2xs">
                      <div className="text-text-secondary font-medium">{cohort || "—"}</div>
                      {r.user.cgpa != null && (
                        <div className="text-3xs text-text-muted">CGPA {r.user.cgpa}</div>
                      )}
                    </td>

                    <td className="py-2.5 pr-3">
                      <StateBadge state={r.state} label={r.state_label} />
                      <div className="mt-0.5 text-3xs text-text-muted">
                        {r.password_set_at ? `Pwd ${date(r.password_set_at)}` : "Password pending"}
                      </div>
                    </td>

                    <td className="py-2.5 pr-3 text-2xs tabular-nums">
                      <div className="text-primary">
                        Readiness: <strong>{r.user.readiness_score ?? "—"}</strong>
                        {r.user.vault_ai_score != null && (
                          <> · Vault: <strong>{r.user.vault_ai_score}%</strong></>
                        )}
                      </div>
                      <div className="text-3xs text-text-muted">
                        {r.interviews_count ?? 0} interviews · {r.submissions_count ?? 0} code runs
                      </div>
                    </td>

                    <td className="py-2.5 pr-3 text-2xs tabular-nums text-text-secondary">
                      <div className="font-semibold text-primary">{span(r.active_seconds)}</div>
                      <div className="text-3xs text-text-muted">
                        {r.visits} visits · {r.page_views} views
                      </div>
                    </td>

                    <td className="py-2.5 pr-2 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenPerson(r.user.id)}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1 text-3xs font-bold text-primary hover:border-accent-primary hover:text-accent-primary transition-colors"
                      >
                        <Activity className="h-3 w-3" />
                        <span>Live Activity</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && pages > 1 && (
        <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-2xs text-text-muted">
          <span>
            {data.total} students · page {data.page} of {pages}
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="Previous page"
              className="rounded-control border border-border-subtle p-1.5 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Next page"
              className="rounded-control border border-border-subtle p-1.5 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
