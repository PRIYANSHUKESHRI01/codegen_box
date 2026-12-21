"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, Power, Search, TriangleAlert, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { DISCIPLINE_LABEL } from "@/lib/core";
import { resetBranchCatalog, useBranchCatalog } from "@/lib/branches";
import type { CoverageCollege, CoverageDiscipline, CoverageSubject } from "@/types/core";
import { CorePilotColleges } from "./CorePilotColleges";
import { type ToastTrigger } from "@/lib/toast";
import { confirmDialog } from "@/lib/dialogs";

/** Colour a cell by how it compares with the bar a subject needs to carry tests. */
const cell = (n: number, bar: number) => (n === 0 ? "bg-status-danger/10 text-status-danger" : n < bar ? "bg-status-warning/10 text-status-warning" : "bg-status-success/10 text-status-success");

/**
 * Core Prep → Coverage: how much can we actually build tests from, per branch and subject — and the switch that
 * shows Core Prep to a branch's students.
 *
 * Only PUBLISHED questions count. Red/amber cells are the content to commission next. Going live refuses while a
 * branch is too thin (the bar is in config/core_prep.php); a superadmin can override that knowingly. Switching a
 * branch off hides Core Prep from its students again immediately. Before going live, a branch can be piloted at
 * chosen colleges (CorePilotColleges) — the stage badge says which of live / pilot / hidden a branch is in.
 */
export function CoreCoveragePanel({ isSuperadmin, onToast }: { isSuperadmin: boolean; onToast: ToastTrigger }) {
  const catalog = useBranchCatalog();
  const [data, setData] = useState<CoverageDiscipline[] | null>(null);
  const [colleges, setColleges] = useState<CoverageCollege[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState<"all" | "live" | "pilot" | "off">("all");

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.get<{ disciplines: CoverageDiscipline[]; colleges?: CoverageCollege[] }>("/admin/core/coverage");
      setData(res.disciplines);
      setColleges(res.colleges ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't load coverage.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const departmentOf = useCallback(
    (d: CoverageDiscipline) => d.department ?? catalog?.disciplines.find((cd) => cd.code === d.discipline)?.department ?? null,
    [catalog]
  );

  const departmentName = useCallback(
    (code: string) => catalog?.departments?.find((dept) => dept.code === code)?.name ?? code.charAt(0).toUpperCase() + code.slice(1),
    [catalog]
  );

  const departmentOptions = useMemo(() => {
    if (!data) return [];
    const seen = new Set<string>();
    for (const d of data) {
      const dept = departmentOf(d);
      if (dept) seen.add(dept);
    }
    return Array.from(seen).map((code) => ({ code, name: departmentName(code) }));
  }, [data, departmentName, departmentOf]);

  const branchOptions = useMemo(() => {
    if (!data) return [];
    return data
      .filter((d) => departmentFilter === "all" || departmentOf(d) === departmentFilter)
      .map((d) => ({
        code: d.discipline,
        label: d.name || DISCIPLINE_LABEL[d.discipline] || d.discipline,
        stage: d.stage,
      }));
  }, [data, departmentFilter, departmentOf]);

  const filteredData = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.filter((d) => {
      if (departmentFilter !== "all" && departmentOf(d) !== departmentFilter) return false;
      if (branchFilter !== "all" && d.discipline !== branchFilter) return false;
      if (stageFilter !== "all" && d.stage !== stageFilter) return false;
      if (!q) return true;

      const label = (d.name || DISCIPLINE_LABEL[d.discipline] || d.discipline).toLowerCase();
      const dept = departmentOf(d);
      const deptLabel = dept ? departmentName(dept).toLowerCase() : "";
      const catalogBranches = (catalog?.branches ?? [])
        .filter((b) => b.discipline === d.discipline)
        .map((b) => `${b.name} ${b.code}`.toLowerCase());
      const subjectNames = d.subjects.map((s) => `${s.name} ${s.code}`.toLowerCase());

      return (
        d.discipline.toLowerCase().includes(q) ||
        label.includes(q) ||
        deptLabel.includes(q) ||
        catalogBranches.some((b) => b.includes(q)) ||
        subjectNames.some((s) => s.includes(q))
      );
    });
  }, [branchFilter, catalog?.branches, data, departmentFilter, departmentName, departmentOf, search, stageFilter]);

  const hasActiveFilter = search.trim() !== "" || departmentFilter !== "all" || branchFilter !== "all" || stageFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setDepartmentFilter("all");
    setBranchFilter("all");
    setStageFilter("all");
  };

  const setLive = async (d: CoverageDiscipline, live: boolean, force = false) => {
    setBusy(d.discipline);
    try {
      await api.post(`/superadmin/core/disciplines/${d.discipline}/live`, { live, force });
      resetBranchCatalog();
      onToast(live ? `Core Prep is now live for ${DISCIPLINE_LABEL[d.discipline]} students.` : `Core Prep is hidden from ${DISCIPLINE_LABEL[d.discipline]} students.`);
      await load();
    } catch (err) {
      const reasons = err instanceof ApiError ? err.errors?.live : undefined;
      if (live && !force && reasons && (await confirmDialog({ title: "Switch it on anyway?", message: "Students would see a thin bank.", items: reasons, tone: "warning", confirmLabel: "Switch on anyway" }))) {
        setBusy(null);
        return setLive(d, true, true);
      }
      if (!reasons) onToast(err instanceof ApiError ? err.message : "That didn't work.", "error");
    } finally {
      setBusy(null);
    }
  };

  if (error) return <div role="alert" className="rounded-panel border border-status-danger/30 bg-status-danger/10 p-4 text-xs text-status-danger">{error} <button onClick={() => void load()} className="font-bold underline">Retry</button></div>;
  if (!data) return <div className="h-64 animate-pulse rounded-panel bg-elevated" aria-busy="true" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-panel border border-border-subtle bg-surface p-4">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search branch, department, subject, or code (e.g. ECE, Mechanical)..."
              aria-label="Search branch or department"
              className="w-full rounded-control border border-border-subtle bg-elevated/60 py-2 pl-8 pr-3 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => {
              const nextDept = e.target.value;
              setDepartmentFilter(nextDept);
              setBranchFilter("all");
            }}
            aria-label="Filter by department"
            className="rounded-control border border-border-subtle bg-elevated/60 px-3 py-2 text-xs text-primary focus:border-accent-primary focus:outline-none md:col-span-3"
          >
            <option value="all">All departments</option>
            {departmentOptions.map((dept) => (
              <option key={dept.code} value={dept.code}>
                {dept.name}
              </option>
            ))}
          </select>

          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            aria-label="Select branch"
            className="rounded-control border border-border-subtle bg-elevated/60 px-3 py-2 text-xs text-primary focus:border-accent-primary focus:outline-none md:col-span-2"
          >
            <option value="all">All branches</option>
            {branchOptions.map((b) => (
              <option key={b.code} value={b.code}>
                {b.label} ({b.stage === "live" ? "Live" : b.stage === "pilot" ? "Pilot" : "Off"})
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as "all" | "live" | "pilot" | "off")}
            aria-label="Filter by go-live status"
            className="rounded-control border border-border-subtle bg-elevated/60 px-3 py-2 text-xs text-primary focus:border-accent-primary focus:outline-none md:col-span-2"
          >
            <option value="all">All statuses</option>
            <option value="live">Live to students</option>
            <option value="pilot">Pilot only</option>
            <option value="off">Hidden / Off</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-2xs text-text-muted">
          <span>
            Showing <strong className="tabular text-primary">{filteredData.length}</strong> of <strong className="tabular text-primary">{data.length}</strong> branch families
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-semibold text-accent-primary hover:underline"
            >
              <X className="h-3 w-3" />
              Reset filters
            </button>
          )}
        </div>
      </div>

      {filteredData.length === 0 ? (
        <div className="rounded-panel border border-border-subtle bg-surface p-8 text-center">
          <p className="text-xs font-semibold text-primary">No branch matches your current filter.</p>
          <p className="mt-1 text-2xs text-text-muted">Try clearing the search box or choosing another department/branch.</p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 rounded-control border border-border-strong bg-elevated px-3 py-1.5 text-2xs font-bold text-primary hover:bg-surface-hover"
            >
              Show all branches
            </button>
          )}
        </div>
      ) : (
        filteredData.map((d) => {
          const bar = d.go_live.rules.min_per_subject;
          const deptCode = departmentOf(d);
          return (
            <section key={d.discipline} className="overflow-hidden rounded-panel border border-border-subtle bg-surface">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-elevated/50 px-5 py-4">
                <div>
                  <h3 className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-primary">
                    {d.name || DISCIPLINE_LABEL[d.discipline]}
                    {deptCode && (
                      <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-3xs font-semibold text-text-secondary">
                        {departmentName(deptCode)}
                      </span>
                    )}
                    <span className={cn("rounded-full px-2 py-0.5 text-3xs font-bold uppercase tracking-wide", d.stage === "live" ? "bg-status-success/15 text-status-success" : d.stage === "pilot" ? "bg-status-warning/15 text-status-warning" : "bg-elevated text-text-muted")}>
                      {d.stage === "live" ? "Live to students" : d.stage === "pilot" ? `Pilot · ${d.pilots.length} ${d.pilots.length === 1 ? "college" : "colleges"}` : "Hidden from students"}
                    </span>
                  </h3>
                <p className="mt-0.5 text-2xs text-text-muted">
                  <strong className="tabular text-primary">{d.totals.test}</strong> published test questions · <strong className="tabular text-primary">{d.totals.practice}</strong> for practice · {d.totals.in_review} in review · {d.totals.draft} drafts
                </p>
              </div>
              {isSuperadmin ? (
                <button onClick={() => setLive(d, !d.is_live)} disabled={busy === d.discipline} className={cn("inline-flex items-center gap-1.5 rounded-control px-3.5 py-2 text-2xs font-bold disabled:opacity-50", d.is_live ? "border border-border-strong bg-elevated text-primary" : "bg-accent-primary text-white")}>
                  {busy === d.discipline ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />} {d.is_live ? "Hide from students" : "Go live"}
                </button>
              ) : (
                <span className="text-2xs text-text-muted">Only a superadmin can switch a branch on or off.</span>
              )}
            </header>

            <CorePilotColleges discipline={d} colleges={colleges} editable={isSuperadmin} onSaved={load} onToast={onToast} />

            {!d.is_live && (
              <div className={cn("flex items-start gap-2 px-5 py-2.5 text-2xs", d.go_live.ready ? "bg-status-success/5 text-status-success" : "bg-status-warning/5 text-text-secondary")}>
                {d.go_live.ready ? <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden /> : <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0 text-status-warning" aria-hidden />}
                <span>{d.go_live.ready ? "Enough published questions to go live." : d.go_live.reasons.join(" ")}</span>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-2xs">
                <thead className="text-3xs uppercase tracking-wide text-text-muted">
                  <tr className="border-b border-border-subtle">
                    <th className="px-5 py-2">Subject</th><th className="px-3 py-2 text-center">Easy</th><th className="px-3 py-2 text-center">Medium</th><th className="px-3 py-2 text-center">Hard</th>
                    <th className="px-3 py-2 text-center">Practice</th><th className="px-3 py-2 text-center">Tests</th><th className="px-3 py-2 text-center">Topics covered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {d.subjects.map((s: CoverageSubject) => (
                    <tr key={s.id}>
                      <td className="px-5 py-2 font-semibold text-primary">{s.name}</td>
                      {[s.easy, s.medium, s.hard].map((n, i) => <td key={i} className="px-3 py-1.5 text-center"><span className={cn("tabular inline-block min-w-[2.5rem] rounded px-2 py-0.5 font-bold", cell(n, Math.ceil(bar / 3)))}>{n}</span></td>)}
                      <td className="px-3 py-1.5 text-center"><span className={cn("tabular inline-block min-w-[2.5rem] rounded px-2 py-0.5 font-bold", cell(s.practice, bar))}>{s.practice}</span></td>
                      <td className="px-3 py-1.5 text-center"><span className={cn("tabular inline-block min-w-[2.5rem] rounded px-2 py-0.5 font-bold", cell(s.test, bar))}>{s.test}</span></td>
                      <td className="tabular px-3 py-1.5 text-center text-text-secondary">{s.topics_covered}/{s.topics_total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border-subtle px-5 py-2 text-3xs text-text-muted">Green = at least {bar} (a third of that per difficulty). Only published questions count.</p>
          </section>
        );
      })
      )}
    </div>
  );
}
