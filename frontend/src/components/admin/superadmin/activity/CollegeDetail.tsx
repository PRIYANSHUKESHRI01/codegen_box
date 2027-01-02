"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BarChart3, BellOff, BellRing, Building2, Check, ChevronLeft, ChevronRight, Clock, Download, FileCheck2, FileSpreadsheet, KeyRound, Loader2, LogIn, Mail, Radio, Search, Users } from "lucide-react";
import { api, ApiError, triggerBlobDownload } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AccountState, CollegeDetail as Detail, PeopleList, RecentItem } from "@/types/activity";
import { EVENT_NAME, REASON_NAME, STATE_META, STATE_ORDER, ago, date, isAccountState, span, stamp } from "./format";
import { Bars, Card, DeviceIcon, Empty, ErrorBox, LiveDot, RoleChip, ScrollMeter, Segmented, Spinner, StateBadge, Th } from "./ui";
import { usePoll } from "./usePoll";

type Who = "all" | "user" | "admin_tpo" | "section_coordinator";
type DetailTab = "overview" | "usage" | "people" | "feed";

/**
 * One college in full. For each TPO / coordinator account: the road from "login issued" to "uses it daily", with the date of every
 * step (or "not yet"). Then its students' funnel, which screens its people open and how far down they read, the last month day by day,
 * and everything that happened lately. Click a person for their own visits.
 */
export function CollegeDetail({ collegeId, onBack, onOpenPerson, readOnly = false, peopleRoleLock = null }: { collegeId: number; onBack: () => void; onOpenPerson: (id: number) => void; readOnly?: boolean; peopleRoleLock?: "user" | "college_staff" | null }) {
  const [who, setWho] = useState<Who>("all");
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    const p = new URLSearchParams({ days: String(days) });
    if (who !== "all") p.set("role", who);
    api
      .get<Detail>(`/superadmin/activity/colleges/${collegeId}?${p.toString()}`)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Couldn't load this college."));
  }, [collegeId, who, days]);

  useEffect(() => {
    load();
  }, [load]);
  usePoll(load, 20_000, data !== null);

  return (
    <div className="min-w-0 space-y-5">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-bold text-text-secondary hover:text-primary">
        <ArrowLeft className="h-3.5 w-3.5" /> All colleges
      </button>

      {error && !data && <ErrorBox message={error} onRetry={load} />}
      {!data && !error && <Spinner label="Loading college…" />}
      {data && <Content data={data} setData={setData} who={who} setWho={setWho} days={days} setDays={setDays} collegeId={collegeId} onOpenPerson={onOpenPerson} readOnly={readOnly} peopleRoleLock={peopleRoleLock} />}
    </div>
  );
}

function Content({ data, setData, who, setWho, days, setDays, collegeId, onOpenPerson, readOnly, peopleRoleLock }: { data: Detail; setData: React.Dispatch<React.SetStateAction<Detail | null>>; who: Who; setWho: (w: Who) => void; days: number; setDays: (d: number) => void; collegeId: number; onOpenPerson: (id: number) => void; readOnly: boolean; peopleRoleLock?: "user" | "college_staff" | null }) {
  const { college, students } = data;
  const [tab, setTab] = useState<DetailTab>("overview");
  const [togglingPush, setTogglingPush] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<"pdf" | "csv" | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const collegePushEnabled = college.push_mail_enabled ?? true;
  const globalPushEnabled = data.push_mail_global_enabled ?? true;

  const downloadReport = async (format: "pdf" | "csv") => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    setDownloadError(null);
    try {
      const p = new URLSearchParams({ days: String(days), format });
      if (who !== "all") p.set("role", who);
      const blob = await api.getFile(`/superadmin/activity/colleges/${collegeId}/report?${p.toString()}`);
      const slug = (college.code || college.name || "college").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      triggerBlobDownload(blob, `aptrun-verified-${slug}-activity.${format}`);
    } catch (err) {
      setDownloadError(err instanceof ApiError ? err.message : "Could not generate campus report.");
    } finally {
      setDownloadingFormat(null);
    }
  };

  const toggleCollegePushMail = async () => {
    if (togglingPush) return;
    setTogglingPush(true);
    setPushError(null);
    try {
      const res = await api.post<{ college_id: number; push_mail_enabled: boolean }>(`/superadmin/colleges/${collegeId}/push-mail/toggle`);
      setData((prev) => (prev ? { ...prev, college: { ...prev.college, push_mail_enabled: res.push_mail_enabled } } : prev));
    } catch (err) {
      setPushError(err instanceof ApiError ? err.message : "Couldn't update push mail setting.");
    } finally {
      setTogglingPush(false);
    }
  };
  const funnel = [
    { label: "Students on file", value: students.total },
    { label: "Chose their password", value: students.activated },
    { label: "Ever signed in", value: students.ever_seen },
    { label: "Active in the last 7 days", value: students.active_7d },
  ];

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-primary">{college.name}</h2>
            <StateBadge state={data.status} label={data.status_label} />
            {data.online_now > 0 && (
              <span className="inline-flex items-center gap-1.5 text-2xs font-bold text-emerald-600 dark:text-emerald-300">
                <LiveDot /> {data.online_now} online now
              </span>
            )}
            {!college.is_active && <span className="rounded-full border border-border-strong bg-elevated px-2 py-0.5 text-3xs font-bold text-text-muted">Inactive</span>}
          </div>
          <p className="mt-1 text-xs text-text-muted">
            {[college.city, college.state, college.code].filter(Boolean).join(" · ")}
            {college.plan && (
              <>
                {" · "}
                {college.plan.name}
                {college.plan.is_demo ? ` (demo${college.plan.days_left !== null ? `, ${college.plan.days_left >= 0 ? `${college.plan.days_left} days left` : "ended"}` : ""})` : college.plan.ends_at ? ` until ${date(college.plan.ends_at)}` : ""}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <button
              type="button"
              onClick={toggleCollegePushMail}
              disabled={togglingPush}
              title={globalPushEnabled ? "Toggle automatic 24-hour (up to 7 days) login push mail for this college" : "Auto Push Mail is currently deactivated globally in Colleges & logins"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-2xs font-bold transition-colors disabled:opacity-50",
                collegePushEnabled
                  ? "border-rose-500/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
              )}
            >
              {togglingPush ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : collegePushEnabled ? (
                <BellOff className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <BellRing className="h-3.5 w-3.5" aria-hidden />
              )}
              {collegePushEnabled ? "Deactivate Push Mail" : "Activate Push Mail"}
            </button>
          )}
          <button
            type="button"
            onClick={() => downloadReport("pdf")}
            disabled={downloadingFormat !== null}
            title="Download official Verified AptRun Campus Report (PDF)"
            className="inline-flex items-center gap-1.5 rounded-control border border-accent-primary/35 bg-accent-primary/10 px-2.5 py-1.5 text-2xs font-bold text-accent-primary transition-colors hover:bg-accent-primary/20 disabled:opacity-50"
          >
            {downloadingFormat === "pdf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileCheck2 className="h-3.5 w-3.5" aria-hidden />}
            <span>Verified Report (PDF)</span>
          </button>
          <button
            type="button"
            onClick={() => downloadReport("csv")}
            disabled={downloadingFormat !== null}
            title="Export detailed campus tracking report (CSV)"
            className="inline-flex items-center gap-1.5 rounded-control border border-border-strong bg-surface px-2.5 py-1.5 text-2xs font-bold text-primary transition-colors hover:border-accent-primary/40 hover:text-accent-primary disabled:opacity-50"
          >
            {downloadingFormat === "csv" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Download className="h-3.5 w-3.5" aria-hidden />}
            <span>CSV</span>
          </button>
          <Segmented
            value={String(days) as "7" | "30" | "90"}
            onChange={(v) => setDays(Number(v))}
            label="Period"
            options={[{ id: "7", label: "7 days" }, { id: "30", label: "30 days" }, { id: "90", label: "90 days" }]}
          />
        </div>
      </header>
      {pushError && <p className="text-2xs font-semibold text-rose-600 dark:text-rose-300">{pushError}</p>}
      {downloadError && <p className="text-2xs font-semibold text-rose-600 dark:text-rose-300">{downloadError}</p>}

      {/* Executive Summary KPI Strip — always visible above tabs */}
      {(() => {
        const activeAccounts = data.accounts.filter((a) => a.state === "active" || (a.sign_ins ?? 0) > 0).length;
        const activatedPct = students.total > 0 ? Math.round((students.activated / students.total) * 100) : 0;
        const importBatches = data.imports?.length ?? 0;
        const topSection = data.sections[0];
        return (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-panel border border-border-subtle bg-surface p-3.5 shadow-subtle">
              <div className="text-3xs font-bold uppercase tracking-wider text-text-muted">TPO &amp; Coord Logins</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black tabular-nums text-primary">{activeAccounts}</span>
                <span className="text-xs text-text-muted">/ {data.accounts.length} signed in</span>
              </div>
              <div className="mt-1 text-3xs text-text-secondary">
                {data.online_now > 0 ? `${data.online_now} online now` : data.accounts[0]?.last_seen_at ? `Last seen ${ago(data.accounts[0].last_seen_at)}` : "Awaiting first login"}
              </div>
            </div>

            <div className="rounded-panel border border-border-subtle bg-surface p-3.5 shadow-subtle">
              <div className="text-3xs font-bold uppercase tracking-wider text-text-muted">Student Activation</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black tabular-nums text-primary">{students.activated.toLocaleString()}</span>
                <span className="text-xs text-text-muted">/ {students.total.toLocaleString()} ({activatedPct}%)</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                <div className="h-full rounded-full bg-indigo-500" style={{ width: `${activatedPct}%` }} />
              </div>
            </div>

            <div className="rounded-panel border border-border-subtle bg-surface p-3.5 shadow-subtle">
              <div className="text-3xs font-bold uppercase tracking-wider text-text-muted">Active (7 Days)</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-300">{students.active_7d.toLocaleString()}</span>
                <span className="text-xs text-text-muted">students</span>
              </div>
              <div className="mt-1 text-3xs text-text-secondary">
                {importBatches > 0 ? `${importBatches} CSV batch${importBatches === 1 ? "" : "es"} uploaded` : "No CSV imports yet"}
              </div>
            </div>

            <div className="rounded-panel border border-border-subtle bg-surface p-3.5 shadow-subtle">
              <div className="text-3xs font-bold uppercase tracking-wider text-text-muted">Top Screen ({data.days}d)</div>
              <div className="mt-1 truncate text-sm font-extrabold text-primary" title={topSection?.section}>
                {topSection ? topSection.section : "No activity yet"}
              </div>
              <div className="mt-1 text-3xs text-text-secondary">
                {topSection ? `${topSection.views} opens · ${topSection.users} users` : "Appears once users browse"}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Structured 4-Tab Bar — eliminates endless vertical scrolling */}
      <div role="tablist" aria-label="College activity sections" className="flex w-fit max-w-full flex-wrap items-center gap-1 rounded-control border border-border-subtle bg-elevated p-1">
        {(
          [
            { id: "overview", label: "Overview & TPO Logins", icon: Building2 },
            { id: "usage", label: `Screens & Usage (${data.sections.length})`, icon: BarChart3 },
            { id: "people", label: `Students & People (${students.total})`, icon: Users },
            { id: "feed", label: `Recent Feed & CSV (${data.imports?.length ?? 0})`, icon: FileSpreadsheet },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex items-center gap-1.5 whitespace-nowrap rounded-control px-3 py-1.5 text-2xs font-bold transition-colors",
                tab === t.id ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary"
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "overview" && (
        <div className="space-y-5">
          <Card title="Logins we gave this college" subtitle="Where each account stands, step by step. A step with a date has happened; “not yet” has not.">
            {data.accounts.length === 0 ? (
              <Empty>This college has no TPO or coordinator account yet.</Empty>
            ) : (
              <ul className="space-y-4">
                {data.accounts.map((a) => (
                  <li key={a.user.id} className="rounded-control border border-border-subtle bg-elevated/40 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <button type="button" onClick={() => onOpenPerson(a.user.id)} className="min-w-0 text-left">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-primary hover:underline">{a.user.name}</span>
                          <RoleChip role={a.user.role} />
                          <StateBadge state={a.state} label={a.state_label} />
                        </span>
                        <span className="mt-0.5 block text-2xs text-text-muted">{a.user.email}</span>
                      </button>
                      <span className="flex items-center gap-2 text-2xs text-text-muted">
                        {a.device && <DeviceIcon device={a.device} />}
                        {[a.browser, a.os].filter(Boolean).join(" · ")}
                      </span>
                    </div>

                    <ol className="mt-4 grid gap-3 sm:grid-cols-5">
                      <Step icon={KeyRound} label="Login issued" at={a.created_at} />
                      <Step icon={LogIn} label="Opened the login" at={a.first_tried_at} />
                      <Step icon={Check} label="Chose a password" at={a.password_set_at} />
                      <Step icon={LogIn} label="First signed in" at={a.first_signin_at} />
                      <Step icon={Clock} label="Last seen" at={a.last_seen_at} />
                    </ol>

                    <p className="mt-3 text-2xs text-text-muted">
                      {a.sign_ins} sign-in{a.sign_ins === 1 ? "" : "s"} · {a.visits} visit{a.visits === 1 ? "" : "s"} · {a.page_views} screen{a.page_views === 1 ? "" : "s"} · {span(a.active_seconds)} on AptRun
                      {a.failed_attempts > 0 && <span className="text-rose-600 dark:text-rose-300"> · {a.failed_attempts} failed sign-in attempt{a.failed_attempts === 1 ? "" : "s"}</span>}
                      {a.state === "not_opened" && <span> · {STATE_META.not_opened.hint}</span>}
                      {(a.reminder_count ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-300">
                          {" · "}
                          <Mail className="h-3 w-3" />
                          {a.reminder_count} 24h reminder mail{a.reminder_count === 1 ? "" : "s"} sent
                          {a.reminded_at ? ` (last ${ago(a.reminded_at)})` : ""}
                        </span>
                      )}
                      {a.user.role === "admin_tpo" && (a.must_change_password ?? !a.password_set_at) && (
                        a.reminder_window_expired ? (
                          <span className="text-text-muted"> · 7-day reminder window ended (auto-stopped)</span>
                        ) : !globalPushEnabled || !collegePushEnabled ? (
                          <span className="text-amber-600 dark:text-amber-300"> · 24h auto-reminder paused</span>
                        ) : (a.reminder_count ?? 0) === 0 ? (
                          <span className="text-amber-600 dark:text-amber-300"> · awaiting password setup (24h auto-reminder armed)</span>
                        ) : null
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <Card title="Students" subtitle="How far the roster has come" className="xl:col-span-1">
              <ul className="space-y-3">
                {funnel.map((f) => (
                  <li key={f.label}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-text-secondary">{f.label}</span>
                      <span className="font-mono font-bold text-primary">
                        {f.value}
                        {students.total > 0 && <span className="ml-1 font-normal text-text-muted">{Math.round((f.value / students.total) * 100)}%</span>}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-elevated">
                      <div className="h-full rounded-full bg-indigo-500" style={{ width: `${students.total ? (f.value / students.total) * 100 : 0}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Daily active people" subtitle={`This college, last ${data.days} days`} className="xl:col-span-2">
              <Bars
                ariaLabel="Daily active people at this college"
                points={data.daily.map((d) => ({ label: new Date(d.day).toLocaleDateString("en-IN", { day: "numeric", month: "short" }), value: d.users, title: `${d.day}: ${d.users} people · ${d.visits} visits · ${d.minutes} min` }))}
                labelEvery={Math.max(1, Math.round(data.daily.length / 7))}
                height={120}
              />
            </Card>
          </div>
        </div>
      )}

      {tab === "usage" && (
        <Card
          title="Screens they use"
          subtitle="Opened = times opened · Time = average on the screen · Scroll = how far down they read, on average"
          action={
            <Segmented value={who} onChange={setWho} label="Whose usage" options={[{ id: "all", label: "Everyone" }, { id: "user", label: "Students" }, { id: "admin_tpo", label: "TPOs" }, { id: "section_coordinator", label: "Coordinators" }]} />
          }
        >
          {data.sections.length === 0 ? (
            <Empty>No screens recorded for this period yet. They appear a minute after someone opens AptRun.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border-subtle">
                    <Th>Section</Th>
                    <Th>Opened</Th>
                    <Th>People</Th>
                    <Th>Time</Th>
                    <Th>Scroll</Th>
                    <Th>Last</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.sections.map((s) => (
                    <tr key={s.section} className="border-b border-border-subtle last:border-0">
                      <td className="py-2.5 pr-3 font-semibold text-primary">{s.section}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{s.views}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{s.users}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{span(s.avg_seconds)}</td>
                      <td className="py-2.5 pr-3">
                        <ScrollMeter value={s.avg_scroll} />
                      </td>
                      <td className="py-2.5 text-text-muted">{ago(s.last_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "people" && <People collegeId={collegeId} onOpenPerson={onOpenPerson} peopleRoleLock={peopleRoleLock} />}

      {tab === "feed" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Card title="CSV Student Imports" subtitle="Bulk student upload batches by this college">
            {!data.imports || data.imports.length === 0 ? (
              <Empty>No CSV student imports recorded for this college yet.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border-subtle">
                      <Th>File &amp; Cohort</Th>
                      <Th>Imported</Th>
                      <Th>Uploaded by</Th>
                      <Th>Status</Th>
                      <Th>When</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.imports.map((imp) => (
                      <tr key={imp.id} className="border-b border-border-subtle last:border-0">
                        <td className="py-2.5 pr-3">
                          <span className="flex items-center gap-1.5 font-semibold text-primary">
                            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                            <span className="max-w-[180px] truncate">{imp.original_filename}</span>
                          </span>
                          <span className="block text-3xs text-text-muted">
                            {[imp.department_code, imp.study_year ? `Year ${imp.study_year}` : null, imp.branch_code].filter(Boolean).join(" · ") || "General cohort"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums">
                          <span className="font-bold text-primary">{imp.successful_rows}</span>
                          <span className="text-text-muted">/{imp.total_rows}</span>
                          {imp.failed_rows > 0 && <span className="ml-1 text-rose-600 dark:text-rose-300">({imp.failed_rows} err)</span>}
                        </td>
                        <td className="py-2.5 pr-3 text-2xs text-text-secondary">{imp.uploaded_by_name ?? "—"}</td>
                        <td className="py-2.5 pr-3">
                          <span className={cn(
                            "inline-block rounded-full px-2 py-0.5 text-3xs font-bold capitalize",
                            imp.status === "completed"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : imp.status === "failed"
                                ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          )}>
                            {imp.status.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-2.5 text-2xs text-text-muted">{ago(imp.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card title="What just happened" subtitle="Screens opened and sign-ins, newest first">
            {data.recent.length === 0 ? <Empty>Nothing yet.</Empty> : <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">{data.recent.map((r, i) => <RecentRow key={`${r.at}-${i}`} item={r} onOpenPerson={onOpenPerson} />)}</ul>}
          </Card>
        </div>
      )}
    </>
  );
}

function Step({ icon: Icon, label, at }: { icon: typeof Clock; label: string; at: string | null }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full", at ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-amber-500/10 text-amber-600")}>
        <Icon className="h-3 w-3" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xs font-bold text-primary">{label}</span>
        <span className={cn("block text-2xs", at ? "text-text-secondary" : "font-semibold text-amber-600 dark:text-amber-300")}>{at ? stamp(at) : "not yet"}</span>
        {at && <span className="block text-3xs text-text-muted">{ago(at)}</span>}
      </span>
    </li>
  );
}

function RecentRow({ item, onOpenPerson }: { item: RecentItem; onOpenPerson: (id: number) => void }) {
  const what = item.kind === "auth" ? `${EVENT_NAME[item.what] ?? item.what}${item.reason ? ` (${REASON_NAME[item.reason] ?? item.reason})` : ""}` : item.what;

  return (
    <li className="flex items-start justify-between gap-3 text-xs">
      <span className="min-w-0">
        {item.user_id ? (
          <button type="button" onClick={() => onOpenPerson(item.user_id as number)} className="font-bold text-primary hover:underline">
            {item.name ?? "Unknown"}
          </button>
        ) : (
          <span className="font-bold text-primary">{item.name ?? "Unknown address"}</span>
        )}{" "}
        <RoleChip role={item.role} />
        <span className={cn("mt-0.5 block text-2xs", item.kind === "auth" ? "font-semibold text-cyan-700 dark:text-cyan-300" : "text-text-secondary")}>
          {what}
          {item.kind === "page" && item.seconds ? <span className="text-text-muted"> · {span(item.seconds)}</span> : null}
          {item.kind === "page" && item.scroll ? <span className="text-text-muted"> · read {item.scroll}%</span> : null}
        </span>
      </span>
      <span className="shrink-0 text-2xs tabular-nums text-text-muted">{ago(item.at)}</span>
    </li>
  );
}

function People({ collegeId, onOpenPerson, peopleRoleLock = null }: { collegeId: number; onOpenPerson: (id: number) => void; peopleRoleLock?: "user" | "college_staff" | null }) {
  const [role, setRole] = useState<Who>(peopleRoleLock === "user" ? "user" : peopleRoleLock === "college_staff" ? "admin_tpo" : "all");
  const [stateFilter, setStateFilter] = useState<AccountState | "online" | "all">("all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PeopleList | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const p = new URLSearchParams({ page: String(page), per_page: "15" });
    if (role !== "all") p.set("role", role);
    if (stateFilter !== "all") p.set("state", stateFilter);
    if (debounced) p.set("q", debounced);
    api
      .get<PeopleList>(`/superadmin/activity/colleges/${collegeId}/people?${p.toString()}`)
      .then(setData)
      .catch(() => setData(null));
  }, [collegeId, role, stateFilter, debounced, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.per_page)) : 1;
  const roleOptions: { id: Who; label: string }[] =
    peopleRoleLock === "college_staff"
      ? [{ id: "admin_tpo", label: "TPOs" }, { id: "section_coordinator", label: "Coordinators" }]
      : peopleRoleLock === "user"
        ? [{ id: "user", label: "Students" }]
        : [{ id: "all", label: "All" }, { id: "user", label: "Students" }, { id: "admin_tpo", label: "TPOs" }, { id: "section_coordinator", label: "Coordinators" }];

  return (
    <Card
      title="People & Individual Student Data"
      subtitle="Every student, TPO, and coordinator — click any person for full session timelines"
      action={
        <label className="relative block">
          <span className="sr-only">Search people</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, e-mail, roll no." className="h-8 w-52 rounded-control border border-border-subtle bg-elevated pl-8 pr-2 text-xs text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none" />
        </label>
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Segmented value={role} onChange={(v) => { setRole(v); setPage(1); }} label="Role" options={roleOptions} />
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Account status">
          <button
            type="button"
            onClick={() => { setStateFilter("all"); setPage(1); }}
            className={cn("rounded-full border px-2.5 py-1 text-2xs font-bold", stateFilter === "all" ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle text-text-secondary")}
          >
            All states
          </button>
          <button
            type="button"
            onClick={() => { setStateFilter("online"); setPage(1); }}
            className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-2xs font-bold", stateFilter === "online" ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "border-border-subtle text-text-secondary hover:text-emerald-600")}
          >
            <Radio className="h-3 w-3 text-emerald-500" /> Online now
          </button>
          {STATE_ORDER.filter(isAccountState).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => { setStateFilter(s); setPage(1); }}
              className={cn("rounded-full border px-2.5 py-1 text-2xs font-bold", stateFilter === s ? "border-accent-primary bg-accent-primary/10 text-accent-primary" : "border-border-subtle text-text-secondary")}
            >
              {STATE_META[s].label}
            </button>
          ))}
        </div>
      </div>
      {!data ? (
        <Spinner />
      ) : data.rows.length === 0 ? (
        <Empty>Nobody matches.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border-subtle bg-elevated/40">
                <Th className="pl-2">Person</Th>
                <Th>Cohort &amp; Academics</Th>
                <Th>Status</Th>
                <Th>Password Set</Th>
                <Th>Sign-ins</Th>
                <Th>Readiness / Vault</Th>
                <Th className="pr-2">Activity</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {data.rows.map((r) => {
                const pwdSet = r.has_set_password ?? Boolean(r.password_set_at);
                const cohort = [
                  r.user.roll_number,
                  r.user.branch ?? r.user.department,
                  r.user.section ? `Sec ${r.user.section}` : null,
                  r.user.study_year ? `Yr ${r.user.study_year}` : null,
                  r.user.graduation_year ? `'${String(r.user.graduation_year).slice(-2)}` : null,
                ].filter(Boolean).join(" · ");
                const academics = [
                  r.user.cgpa != null ? `CGPA ${r.user.cgpa}` : null,
                  r.user.tenth_percentage != null ? `10th ${r.user.tenth_percentage}%` : null,
                  r.user.twelfth_percentage != null ? `12th ${r.user.twelfth_percentage}%` : null,
                  r.user.backlogs != null && r.user.backlogs > 0 ? `${r.user.backlogs} backlog` : null,
                ].filter(Boolean).join(" · ");

                return (
                  <tr key={r.user.id} className="hover:bg-elevated/50">
                    <td className="py-2.5 pl-2 pr-3">
                      <button type="button" onClick={() => onOpenPerson(r.user.id)} className="text-left">
                        <span className="flex flex-wrap items-center gap-1.5 font-bold text-primary hover:underline">
                          {r.user.name}
                          <RoleChip role={r.user.role} />
                          {r.is_online && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-px text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                              <LiveDot /> {r.current_section ? `Live · ${r.current_section}` : "Live"}
                            </span>
                          )}
                        </span>
                        <span className="block text-2xs text-text-muted">{r.user.email}</span>
                        {r.user.phone && <span className="block text-3xs text-text-muted">{r.user.phone}</span>}
                      </button>
                    </td>
                    <td className="py-2.5 pr-3 text-2xs">
                      <span className="block text-text-secondary">{cohort || "—"}</span>
                      {academics && <span className="block text-3xs text-text-muted">{academics}</span>}
                      {r.user.placement_status && (
                        <span className="mt-0.5 inline-block rounded bg-elevated px-1.5 py-px text-3xs font-medium capitalize text-text-secondary">
                          {r.user.placement_status.replace(/_/g, " ")}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StateBadge state={r.state} label={r.state_label} />
                    </td>
                    <td className="py-2.5 pr-3 text-2xs">
                      {pwdSet ? (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-300">
                          {r.password_set_at ? date(r.password_set_at) : "Set"}
                        </span>
                      ) : (
                        <span className="font-semibold text-amber-600 dark:text-amber-300">Not set</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-2xs tabular-nums">
                      <span className="block font-semibold text-primary">{r.sign_ins}</span>
                      <span className="block text-3xs text-text-muted">seen {ago(r.last_seen_at)}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-2xs tabular-nums">
                      {r.user.role === "user" ? (
                        <>
                          <span className="block text-primary">
                            Readiness: <strong>{r.user.readiness_score ?? "—"}</strong>
                            {r.user.vault_ai_score != null && <> · Vault: <strong>{r.user.vault_ai_score}%</strong></>}
                          </span>
                          <span className="block text-3xs text-text-muted">
                            {r.interviews_count ?? 0} interviews · {r.submissions_count ?? 0} code runs
                          </span>
                        </>
                      ) : (
                        <span className="text-text-muted">—</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-2 text-2xs tabular-nums text-text-secondary">
                      <span className="block">{span(r.active_seconds)}</span>
                      <span className="block text-3xs text-text-muted">{r.visits} visits · {r.page_views} views</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {data && pages > 1 && (
        <div className="mt-3 flex items-center justify-between text-2xs text-text-muted">
          <span>
            {data.total} people · page {data.page} of {pages}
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
    </Card>
  );
}
