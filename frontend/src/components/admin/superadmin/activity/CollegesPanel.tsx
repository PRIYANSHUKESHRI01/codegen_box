"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, BellOff, BellRing, Building2, CheckCircle2, ChevronLeft, ChevronRight, Download, FileCheck2, Loader2, Radio, Search } from "lucide-react";
import { api, ApiError, triggerBlobDownload } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CollegeDirectory, CollegeStatus } from "@/types/activity";
import { STATE_META, STATE_ORDER, ago, date } from "./format";
import { Empty, ErrorBox, LiveDot, Spinner, StateBadge, Th } from "./ui";
import { usePoll } from "./usePoll";

const SORTS = [
  { id: "attention", label: "Needs a call first" },
  { id: "recent", label: "Most recently active" },
  { id: "students", label: "Most students" },
  { id: "imports", label: "CSV imports" },
  { id: "name", label: "Name" },
];

/**
 * Every college with where its login stands: not opened, tried but no password yet, password set, active, gone quiet. This is the screen
 * for "we gave them a demo login — did they use it?". Colleges that need a call are at the top.
 */
export function CollegesPanel({ onOpenCollege, readOnly = false }: { onOpenCollege: (id: number) => void; readOnly?: boolean }) {
  const [status, setStatus] = useState<CollegeStatus | "all">("all");
  const [sort, setSort] = useState("attention");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CollegeDirectory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [togglingPushMail, setTogglingPushMail] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<"pdf" | "csv" | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const downloadReport = async (format: "pdf" | "csv") => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    setDownloadError(null);
    try {
      const p = new URLSearchParams({ sort, format });
      if (status !== "all") p.set("status", status);
      if (debounced) p.set("q", debounced);
      const blob = await api.getFile(`/superadmin/activity/colleges/report?${p.toString()}`);
      triggerBlobDownload(blob, `aptrun-verified-college-activity.${format}`);
    } catch (err) {
      setDownloadError(err instanceof ApiError ? err.message : "Could not generate report.");
    } finally {
      setDownloadingFormat(null);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    const p = new URLSearchParams({ sort, page: String(page) });
    if (status !== "all") p.set("status", status);
    if (debounced) p.set("q", debounced);
    api
      .get<CollegeDirectory>(`/superadmin/activity/colleges?${p.toString()}`)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Couldn't load the colleges."));
  }, [status, sort, page, debounced]);

  useEffect(() => {
    load();
  }, [load]);
  usePoll(load, 30_000, data !== null);

  const handleToggleGlobalPushMail = async () => {
    if (togglingPushMail) return;
    setTogglingPushMail(true);
    setToggleError(null);
    try {
      const res = await api.post<{ enabled: boolean }>("/superadmin/tpo-push-mail/toggle");
      setData((prev) => (prev ? { ...prev, push_mail_global_enabled: res.enabled } : prev));
    } catch (err) {
      setToggleError(err instanceof ApiError ? err.message : "Couldn't update Auto Push Mail status.");
    } finally {
      setTogglingPushMail(false);
    }
  };

  if (error && !data) return <ErrorBox message={error} onRetry={load} />;
  if (!data) return <Spinner label="Loading colleges…" />;

  const counts = data.counts;
  const all = Object.values(counts).reduce((a, n) => a + (n ?? 0), 0);
  const needsFollowUpCount = (counts.not_opened ?? 0) + (counts.tried ?? 0) + (counts.dormant ?? 0);
  const activeCollegesCount = counts.active ?? 0;
  const onlineCollegesOnPage = data.rows.filter((r) => r.online_now > 0).length;
  const onlinePeopleOnPage = data.rows.reduce((sum, r) => sum + (r.online_now ?? 0), 0);
  const pages = Math.max(1, Math.ceil(data.total / data.per_page));
  const globalPushEnabled = data.push_mail_global_enabled ?? true;

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => { setStatus("all"); setPage(1); }}
          className={cn(
            "group relative overflow-hidden rounded-2xl border bg-surface p-4 text-left shadow-[0_10px_28px_-16px_rgba(15,23,42,0.12)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_-14px_rgba(79,70,229,0.24)]",
            status === "all" ? "border-indigo-500/60 bg-indigo-500/[0.04]" : "border-border-subtle hover:border-indigo-500/40"
          )}
        >
          <div className="flex items-center justify-between text-3xs font-bold uppercase tracking-wider text-text-muted">
            <span>Onboarded Campuses</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 transition-transform duration-300 group-hover:scale-110">
              <Building2 className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
          <div className="mt-2 text-2xl font-black tabular-nums text-primary">{all}</div>
          <div className="mt-0.5 text-3xs text-text-secondary">
            {counts.no_tpo ? `${counts.no_tpo} awaiting TPO account` : "All have TPO assigned"}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            const target: CollegeStatus = (counts.not_opened ?? 0) > 0 ? "not_opened" : (counts.tried ?? 0) > 0 ? "tried" : "dormant";
            setStatus(target);
            setSort("attention");
            setPage(1);
          }}
          className={cn(
            "group relative overflow-hidden rounded-2xl border bg-surface p-4 text-left shadow-[0_10px_28px_-16px_rgba(15,23,42,0.12)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_-14px_rgba(245,158,11,0.24)]",
            status === "not_opened" || status === "tried" || status === "dormant"
              ? "border-amber-500/60 bg-amber-500/[0.05]"
              : "border-border-subtle hover:border-amber-500/45"
          )}
        >
          <div className="flex items-center justify-between text-3xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
            <span>Needs Follow-Up Call</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-300 transition-transform duration-300 group-hover:scale-110">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
          <div className="mt-2 text-2xl font-black tabular-nums text-primary">{needsFollowUpCount}</div>
          <div className="mt-0.5 text-3xs text-text-secondary">
            {counts.not_opened ?? 0} unopened · {counts.tried ?? 0} no pwd · {counts.dormant ?? 0} quiet
          </div>
        </button>

        <button
          type="button"
          onClick={() => { setStatus("active"); setSort("recent"); setPage(1); }}
          className={cn(
            "group relative overflow-hidden rounded-2xl border bg-surface p-4 text-left shadow-[0_10px_28px_-16px_rgba(15,23,42,0.12)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_-14px_rgba(16,185,129,0.24)]",
            status === "active" ? "border-emerald-500/60 bg-emerald-500/[0.05]" : "border-border-subtle hover:border-emerald-500/45"
          )}
        >
          <div className="flex items-center justify-between text-3xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
            <span>Actively Using</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 transition-transform duration-300 group-hover:scale-110">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
          <div className="mt-2 text-2xl font-black tabular-nums text-primary">{activeCollegesCount}</div>
          <div className="mt-0.5 text-3xs text-text-secondary">
            {counts.password_set ? `${counts.password_set} set pwd (not signed in)` : "TPO actively logging in"}
          </div>
        </button>

        <div className="group rounded-2xl border border-border-subtle bg-surface p-4 shadow-[0_10px_28px_-16px_rgba(15,23,42,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-emerald-500/35 hover:shadow-[0_18px_36px_-14px_rgba(16,185,129,0.2)]">
          <div className="flex items-center justify-between text-3xs font-bold uppercase tracking-wider text-text-muted">
            <span>Online Right Now</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500 transition-transform duration-300 group-hover:scale-110">
              <Radio className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
          <div className="mt-2 text-2xl font-black tabular-nums text-primary">{onlinePeopleOnPage}</div>
          <div className="mt-0.5 text-3xs text-text-secondary">
            Across {onlineCollegesOnPage} campus{onlineCollegesOnPage === 1 ? "" : "es"} on this page
          </div>
        </div>
      </div>

      {!readOnly && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-subtle bg-surface px-4 py-3 shadow-subtle">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-primary">Auto Push Mail (24h–7d)</span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-3xs font-bold",
                globalPushEnabled
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                  : "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300"
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", globalPushEnabled ? "bg-emerald-500" : "bg-rose-500")} aria-hidden />
              {globalPushEnabled ? "Active" : "Deactivated"}
            </span>
          </div>
          <p className="mt-0.5 text-2xs text-text-muted">
            Emails onboarded college TPOs every 24 hours if they have not logged in yet — stops automatically after 7 days.
          </p>
          {toggleError && <p className="mt-1 text-2xs font-semibold text-rose-600 dark:text-rose-300">{toggleError}</p>}
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={handleToggleGlobalPushMail}
            disabled={togglingPushMail}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-control border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50",
              globalPushEnabled
                ? "border-rose-500/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
            )}
          >
            {togglingPushMail ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : globalPushEnabled ? (
              <BellOff className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <BellRing className="h-3.5 w-3.5" aria-hidden />
            )}
            {globalPushEnabled ? "Deactivate Push Mail" : "Activate Push Mail"}
          </button>
        )}
      </div>
      )}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by login status">
        <Chip active={status === "all"} onClick={() => { setStatus("all"); setPage(1); }}>
          All <b className="ml-1 font-mono">{all}</b>
        </Chip>
        {STATE_ORDER.filter((s) => (counts[s] ?? 0) > 0 || status === s).map((s) => (
          <Chip key={s} active={status === s} onClick={() => { setStatus(s); setPage(1); }} dot={STATE_META[s].dot} title={STATE_META[s].hint}>
            {STATE_META[s].label} <b className="ml-1 font-mono">{counts[s] ?? 0}</b>
          </Chip>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative block">
          <span className="sr-only">Search colleges</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search a college, city or code"
            className="h-9 w-64 rounded-control border border-border-subtle bg-surface pl-8 pr-2 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-2xs text-text-muted">
            Sort
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="h-9 rounded-control border border-border-subtle bg-surface px-2 text-xs text-primary">
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => downloadReport("pdf")}
            disabled={downloadingFormat !== null}
            title="Download official Verified AptRun PDF tracking report (respects active filter and search)"
            className="inline-flex h-9 items-center gap-1.5 rounded-control border border-accent-primary/35 bg-accent-primary/10 px-3 text-xs font-bold text-accent-primary transition-colors hover:bg-accent-primary/20 disabled:opacity-50"
          >
            {downloadingFormat === "pdf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileCheck2 className="h-3.5 w-3.5" aria-hidden />}
            <span>Verified Report (PDF)</span>
          </button>
          <button
            type="button"
            onClick={() => downloadReport("csv")}
            disabled={downloadingFormat !== null}
            title="Export detailed college tracking spreadsheet (CSV)"
            className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-xs font-bold text-primary transition-colors hover:border-accent-primary/40 hover:text-accent-primary disabled:opacity-50"
          >
            {downloadingFormat === "csv" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Download className="h-3.5 w-3.5" aria-hidden />}
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {downloadError && <p className="text-2xs font-semibold text-rose-600 dark:text-rose-300">{downloadError}</p>}

      {data.rows.length === 0 ? (
        <Empty>No college matches.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface shadow-[0_12px_32px_-16px_rgba(15,23,42,0.12)]">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border-subtle bg-elevated/50">
                <Th className="pl-4">College</Th>
                <Th>TPO login</Th>
                <Th>Plan</Th>
                <Th>Students &amp; Activation</Th>
                <Th>Last seen</Th>
                <Th>Online</Th>
                <Th className="pr-4 text-right">Details</Th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((c) => (
                <tr key={c.id} onClick={() => onOpenCollege(c.id)} className="cursor-pointer border-b border-border-subtle last:border-0 hover:bg-elevated/60">
                  <td className="py-3 pl-4 pr-3">
                    <button type="button" onClick={(e) => { e.stopPropagation(); onOpenCollege(c.id); }} className="text-left">
                      <span className="block font-bold text-primary">{c.name}</span>
                      <span className="block text-2xs text-text-muted">{[c.city, c.code].filter(Boolean).join(" · ") || "—"}</span>
                    </button>
                  </td>
                  <td className="py-3 pr-3">
                    <StateBadge state={c.status} label={c.status_label} />
                    {c.tpos.slice(0, 2).map((t) => {
                      const passwordSet = t.has_set_password ?? (t.state === "password_set" || t.state === "active" || t.state === "dormant");
                      const loggedIn = t.has_logged_in ?? ((t.sign_ins ?? 0) > 0 || t.state === "active" || t.state === "dormant");
                      const reminders = t.reminder_count ?? 0;
                      return (
                        <div key={t.id} className="mt-1 space-y-0.5 text-2xs text-text-muted">
                          <div>
                            {t.email}
                            {t.state !== "active" && <span> · issued {ago(t.issued_at)}</span>}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-3xs">
                            <span className={cn("font-semibold", passwordSet ? "text-emerald-600 dark:text-emerald-300" : "text-amber-600 dark:text-amber-300")}>
                              {passwordSet ? `Password set${t.password_set_at ? ` (${date(t.password_set_at)})` : ""}` : "Password not set"}
                            </span>
                            <span>·</span>
                            <span className={loggedIn ? "text-text-secondary" : "text-text-muted"}>
                              {loggedIn ? `${t.sign_ins ?? 1} sign-in${t.sign_ins === 1 ? "" : "s"}` : "Never logged in"}
                            </span>
                            {reminders > 0 && (
                              <>
                                <span>·</span>
                                <span className="font-medium text-indigo-600 dark:text-indigo-300" title={t.reminded_at ? `Last push mail ${ago(t.reminded_at)}` : undefined}>
                                  {reminders} push mail{reminders === 1 ? "" : "s"}
                                </span>
                              </>
                            )}
                            {t.reminder_window_expired && (
                              <>
                                <span>·</span>
                                <span className="text-text-muted">7d cap reached</span>
                              </>
                            )}
                            {c.push_mail_enabled === false && (
                              <>
                                <span>·</span>
                                <span className="font-medium text-amber-600 dark:text-amber-300">Push mail paused</span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </td>
                  <td className="py-3 pr-3">
                    {c.plan ? (
                      <div>
                        <span className="block font-semibold text-primary">{c.plan.name}</span>
                        {c.plan.is_demo && (
                          <span className="inline-block rounded-full border border-violet-500/25 bg-violet-500/10 px-1.5 py-px text-3xs font-bold text-violet-600 dark:text-violet-300">
                            Demo{c.plan.days_left !== null ? ` · ${c.plan.days_left >= 0 ? `${c.plan.days_left} d left` : "ended"}` : ""}
                          </span>
                        )}
                        {!c.plan.is_demo && c.plan.ends_at && <span className="block text-2xs text-text-muted">until {date(c.plan.ends_at)}</span>}
                      </div>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono font-bold text-primary">{c.students.total}</span>
                      {c.students.total > 0 && (
                        <span className="text-3xs font-semibold text-indigo-500">
                          {Math.round((c.students.activated / c.students.total) * 100)}% activated
                        </span>
                      )}
                    </div>
                    {c.students.total > 0 && (
                      <>
                        <div className="mt-1 h-1 w-28 overflow-hidden rounded-full bg-elevated">
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{ width: `${Math.min(100, Math.round((c.students.activated / c.students.total) * 100))}%` }}
                          />
                        </div>
                        <span className="mt-1 block text-2xs text-text-muted">
                          {c.students.activated} set pwd · {c.students.active_7d} active 7d
                        </span>
                      </>
                    )}
                    {c.imports && c.imports.batches > 0 ? (
                      <span className="mt-0.5 block text-3xs font-medium text-indigo-600 dark:text-indigo-300">
                        {c.imports.batches} CSV batch{c.imports.batches === 1 ? "" : "es"} · {c.imports.successful_rows} imported
                        {c.imports.latest_at ? ` (${ago(c.imports.latest_at)})` : ""}
                      </span>
                    ) : c.imports ? (
                      <span className="mt-0.5 block text-3xs text-text-muted">No CSV imports</span>
                    ) : null}
                  </td>
                  <td className="py-3 pr-3 text-text-secondary">{ago(c.last_activity_at)}</td>
                  <td className="py-3 pr-3">
                    {c.online_now > 0 ? (
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-300">
                        <LiveDot /> {c.online_now}
                      </span>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onOpenCollege(c.id); }}
                      className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-elevated px-2.5 py-1 text-2xs font-bold text-primary transition-colors hover:border-accent-primary/40 hover:bg-accent-primary/10 hover:text-accent-primary"
                    >
                      <span>View</span>
                      <ArrowRight className="h-3 w-3" aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between text-2xs text-text-muted">
          <span>
            Page {data.page} of {pages} · {data.total} colleges
          </span>
          <div className="flex gap-1">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page" className="rounded-control border border-border-subtle p-1.5 disabled:opacity-40">
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page" className="rounded-control border border-border-subtle p-1.5 disabled:opacity-40">
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, children, dot, title }: { active: boolean; onClick: () => void; children: React.ReactNode; dot?: string; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-2xs font-semibold transition-colors",
        active ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden />}
      {children}
    </button>
  );
}
