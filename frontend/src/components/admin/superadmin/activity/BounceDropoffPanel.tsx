"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  DoorOpen,
  Flame,
  Gauge,
  LogOut,
  MousePointerClick,
  RefreshCw,
  Timer,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { BounceInsightsResponse } from "@/types/activity";
import { ago, span } from "./format";
import { Card, DeviceIcon, Empty, ErrorBox, ScrollMeter, Segmented, Spinner, Stat, Th } from "./ui";

type Who = "all" | "user" | "admin_tpo" | "section_coordinator" | "admin_company";
type ExitMode = "pages" | "sections";

/**
 * Superadmin -> Live Activity -> Bounce & Drop-off:
 * Answers: Where do users leave AptRun most (exact exit pages & sections), which landing pages bounce immediately,
 * which screens trigger UI friction (rage clicks, <8s quick-backs, zero-scroll exits), mobile vs desktop drop-off,
 * and key conversion funnel leaks across coding, interviews, drives, and billing.
 */
export function BounceDropoffPanel() {
  const [who, setWho] = useState<Who>("user");
  const [days, setDays] = useState(14);
  const [exitMode, setExitMode] = useState<ExitMode>("pages");
  const [data, setData] = useState<BounceInsightsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    (silent = false) => {
      if (silent) setRefreshing(true);
      const p = new URLSearchParams({ days: String(days) });
      if (who !== "all") p.set("role", who);
      api
        .get<BounceInsightsResponse>(`/superadmin/activity/bounce-insights?${p.toString()}`)
        .then((res) => {
          setData(res);
          setError(null);
        })
        .catch((err) => setError(err instanceof ApiError ? err.message : "Couldn't load bounce & drop-off insights."))
        .finally(() => setRefreshing(false));
    },
    [who, days]
  );

  useEffect(() => {
    load();
  }, [load]);

  if (error && !data) return <ErrorBox message={error} onRetry={() => load()} />;
  if (!data) return <Spinner label="Analyzing user bounces, exit pages & conversion drop-offs…" />;

  const s = data.summary;

  return (
    <div className="min-w-0 space-y-5">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            value={who}
            onChange={setWho}
            label="Role filter"
            options={[
              { id: "user", label: "Students" },
              { id: "all", label: "Everyone" },
              { id: "admin_tpo", label: "TPOs" },
              { id: "section_coordinator", label: "Coordinators" },
              { id: "admin_company", label: "Hiring Partners" },
            ]}
          />
          <Segmented
            value={String(days) as "7" | "14" | "30"}
            onChange={(v) => setDays(Number(v))}
            label="Period"
            options={[
              { id: "7", label: "7 days" },
              { id: "14", label: "14 days" },
              { id: "30", label: "30 days" },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 py-1.5 text-2xs font-bold text-text-secondary hover:text-primary disabled:opacity-60"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} /> Refresh
        </button>
      </div>

      {/* Headline Bounce & Exit KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat
          label="Bounce Rate"
          value={`${s.overall_bounce_rate}%`}
          sub={`${s.bounced_visits} single-page of ${s.completed_visits} ended visits`}
          icon={LogOut}
          tone={s.overall_bounce_rate >= 50 ? "bg-status-danger/15 text-status-danger" : "bg-amber-500/15 text-amber-600 dark:text-amber-300"}
        />
        <Stat
          label="Top Exit Page"
          value={<span className="text-base truncate block max-w-[190px]">{s.top_exit_section ?? "—"}</span>}
          sub={s.top_exit_path ? `${s.top_exit_path} · ${s.top_exit_count} exits` : "No completed exits yet"}
          icon={DoorOpen}
          tone="bg-rose-500/15 text-rose-600 dark:text-rose-300"
        />
        <Stat
          label="Quick Exits (<15s)"
          value={`${s.quick_exit_rate}%`}
          sub={`${s.quick_exit_visits} left within 15 seconds`}
          icon={Timer}
          tone="bg-orange-500/15 text-orange-600 dark:text-orange-300"
        />
        <Stat
          label="Depth / Visit"
          value={`${s.avg_pages_per_visit} pages`}
          sub={`Avg active session: ${span(s.avg_visit_seconds)}`}
          icon={Gauge}
          tone="bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
        />
        <Stat
          label="UI Friction Signals"
          value={s.total_rage_clicks + s.total_quick_backs}
          sub={`${s.total_rage_clicks} rage clicks · ${s.total_quick_backs} quick-backs`}
          icon={MousePointerClick}
          tone={s.total_rage_clicks > 0 ? "bg-status-danger/15 text-status-danger" : "bg-emerald-500/15 text-emerald-600"}
        />
      </div>

      {/* Top Exit Pages ("Where Users Leave Most") */}
      <Card
        title="Where users leave AptRun most (Exit Check)"
        subtitle={`Last ${days} days across finished visits. Exits = users closed/left AptRun from this exact screen · Quick Exits = left in under 15 seconds.`}
        action={
          <Segmented
            value={exitMode}
            onChange={setExitMode}
            label="Group by"
            options={[
              { id: "pages", label: "Exact Paths" },
              { id: "sections", label: "Feature Sections" },
            ]}
          />
        }
      >
        {(exitMode === "pages" ? data.exit_pages : data.exit_sections).length === 0 ? (
          <Empty>No completed visit exits recorded in the selected window yet.</Empty>
        ) : exitMode === "pages" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border-subtle">
                  <Th>Screen &amp; Path</Th>
                  <Th>Exits</Th>
                  <Th>Exit Rate</Th>
                  <Th>Views</Th>
                  <Th>Time Before Leaving</Th>
                  <Th>Scroll</Th>
                  <Th>Friction</Th>
                  <Th>Last Exit</Th>
                </tr>
              </thead>
              <tbody>
                {data.exit_pages.map((p) => (
                  <tr key={p.path} className="border-b border-border-subtle last:border-0 hover:bg-surface-hover/30">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-primary">{p.section}</div>
                      <div className="font-mono text-[11px] text-text-muted">{p.path}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-extrabold text-status-danger tabular-nums">
                      {p.exits.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-elevated">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              p.exit_rate >= 50 ? "bg-status-danger" : p.exit_rate >= 25 ? "bg-status-warning" : "bg-accent-primary"
                            )}
                            style={{ width: `${Math.min(100, p.exit_rate)}%` }}
                          />
                        </div>
                        <span className="font-mono text-2xs font-bold tabular-nums">{p.exit_rate}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-text-secondary">
                      {p.views.toLocaleString()} ({p.users} users)
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{span(p.avg_seconds)}</td>
                    <td className="py-2.5 pr-3">
                      <ScrollMeter value={p.avg_scroll} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {p.quick_exits > 0 && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            {p.quick_exits} &lt;15s
                          </span>
                        )}
                        {p.quick_backs > 0 && (
                          <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 dark:text-orange-300">
                            {p.quick_backs} back
                          </span>
                        )}
                        {p.rage_clicks > 0 && (
                          <span className="rounded bg-status-danger/15 px-1.5 py-0.5 text-[10px] font-bold text-status-danger">
                            {p.rage_clicks} rage
                          </span>
                        )}
                        {p.quick_exits === 0 && p.quick_backs === 0 && p.rage_clicks === 0 && (
                          <span className="text-[11px] text-text-muted">—</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 text-text-muted">{ago(p.last_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border-subtle">
                  <Th>Feature Section</Th>
                  <Th>Exits</Th>
                  <Th>Exit Rate</Th>
                  <Th>Views</Th>
                  <Th>Avg Time</Th>
                  <Th>Scroll</Th>
                  <Th>Quick Exits</Th>
                </tr>
              </thead>
              <tbody>
                {data.exit_sections.map((sec) => (
                  <tr key={sec.section} className="border-b border-border-subtle last:border-0">
                    <td className="py-2.5 pr-3 font-bold text-primary">{sec.section}</td>
                    <td className="py-2.5 pr-3 font-mono font-extrabold text-status-danger tabular-nums">{sec.exits}</td>
                    <td className="py-2.5 pr-3 font-mono font-bold tabular-nums">{sec.exit_rate}%</td>
                    <td className="py-2.5 pr-3 tabular-nums text-text-secondary">
                      {sec.views} ({sec.users} users)
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{span(sec.avg_seconds)}</td>
                    <td className="py-2.5 pr-3">
                      <ScrollMeter value={sec.avg_scroll} />
                    </td>
                    <td className="py-2.5 font-mono text-2xs text-text-muted">
                      {sec.quick_exits} &lt;15s · {sec.rage_clicks} rage
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Conversion Funnels & Friction Hotspots */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="Product Conversion Drop-off Funnels"
          subtitle="Tracks visitors who opened a key workflow vs. users who completed an action inside it."
        >
          <div className="space-y-3.5">
            {data.funnels.map((f) => (
              <div key={f.id} className="rounded-control border border-border-subtle bg-elevated/40 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-primary">{f.name}</span>
                  <div className="flex items-center gap-2 text-2xs">
                    <span className="font-mono font-bold text-status-success">{f.conversion_rate}% converted</span>
                    <span className="rounded-full bg-status-danger/10 px-2 py-0.5 font-mono text-[10px] font-bold text-status-danger">
                      {f.dropoff_rate}% drop-off
                    </span>
                  </div>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface border border-border-subtle">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all"
                    style={{ width: `${Math.min(100, f.conversion_rate)}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
                  <span>
                    <strong className="text-primary">{f.visitors}</strong> visited
                    {f.started !== null ? ` → ${f.started} started` : ""} → <strong className="text-primary">{f.converted}</strong> {f.step_label.toLowerCase()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="UX Friction & Confusion Hotspots"
          subtitle="Auto-detected pages with rage clicks, immediate quick-backs (<8s), or zero-scroll early abandon."
        >
          {data.friction_hotspots.length === 0 ? (
            <Empty>No major UX friction hotspots detected in this window.</Empty>
          ) : (
            <div className="space-y-2.5">
              {data.friction_hotspots.map((h) => (
                <div
                  key={h.path}
                  className={cn(
                    "rounded-control border p-3 space-y-1",
                    h.severity === "high" ? "border-status-danger/35 bg-status-danger/[0.04]" : "border-border-subtle bg-elevated/40"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                        {h.severity === "high" ? (
                          <Flame className="h-3.5 w-3.5 shrink-0 text-status-danger" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-status-warning" />
                        )}
                        <span className="truncate">{h.section}</span>
                      </div>
                      <p className="font-mono text-[10px] text-text-muted truncate">{h.path}</p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase",
                        h.severity === "high" ? "bg-status-danger/15 text-status-danger" : "bg-status-warning/15 text-status-warning"
                      )}
                    >
                      {h.severity} friction
                    </span>
                  </div>
                  <p className="text-2xs text-text-secondary">{h.diagnosis}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Entry Bounces, Exit Transitions & Device Comparison */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Entry Bounce Rate" subtitle="First screen opened in a visit where users bounced without opening a 2nd screen.">
          {data.entry_bounces.length === 0 ? (
            <Empty>No single-page bounces recorded yet.</Empty>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {data.entry_bounces.slice(0, 8).map((e) => (
                <li key={e.entry_path} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-primary">{e.entry_section}</div>
                    <div className="truncate font-mono text-[10px] text-text-muted">{e.entry_path}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono font-extrabold text-status-danger">{e.bounce_rate}%</div>
                    <div className="text-[10px] text-text-muted">
                      {e.bounces}/{e.entries} · {span(e.avg_seconds)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Last Path Before Leaving" subtitle="Previous screen → final screen where the user ended their visit.">
          {data.top_dropoff_flows.length === 0 ? (
            <Empty>No multi-step exit paths recorded yet.</Empty>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {data.top_dropoff_flows.slice(0, 8).map((fl, i) => (
                <li key={`${fl.from_path}->${fl.exit_path}-${i}`} className="py-2 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 font-semibold text-primary">
                      <span className="truncate">{fl.from_section}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-text-muted" />
                      <span className="truncate text-status-danger">{fl.exit_section}</span>
                    </div>
                    <span className="shrink-0 rounded bg-status-danger/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-status-danger">
                      {fl.drops} exits
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-text-muted">
                    <span className="truncate">{fl.from_path} → {fl.exit_path}</span>
                    <span className="shrink-0 ml-2">{span(fl.avg_seconds)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Drop-off by Device" subtitle="Compare desktop vs mobile bounce rate and session depth to spot responsive UX bugs.">
          {data.by_device.length === 0 ? (
            <Empty>No device telemetry recorded yet.</Empty>
          ) : (
            <div className="space-y-3">
              {data.by_device.map((d) => (
                <div key={d.device} className="rounded-control border border-border-subtle bg-elevated/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold capitalize text-primary">
                      <DeviceIcon device={d.device} /> {d.device}
                    </span>
                    <span className="font-mono text-2xs font-bold text-text-secondary">{d.visits} visits</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                    <div>
                      <div className="text-text-muted">Bounce</div>
                      <div className={cn("font-mono font-bold", d.bounce_rate >= 50 ? "text-status-danger" : "text-primary")}>
                        {d.bounce_rate}%
                      </div>
                    </div>
                    <div>
                      <div className="text-text-muted">&lt;15s Exit</div>
                      <div className="font-mono font-bold text-primary">{d.quick_exit_rate}%</div>
                    </div>
                    <div>
                      <div className="text-text-muted">Avg Depth</div>
                      <div className="font-mono font-bold text-primary">
                        {d.avg_pages}p · {span(d.avg_seconds)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
