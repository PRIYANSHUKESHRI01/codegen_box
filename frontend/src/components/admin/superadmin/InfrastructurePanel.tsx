"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  Box,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  HardDrive,
  Layers,
  Loader2,
  LogOut,
  RefreshCw,
  Rocket,
  Server,
  ShieldAlert,
  Sliders,
  Sparkles,
  Terminal,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { Toggle } from "@/components/ui/Toggle";
import { type ToastTrigger } from "@/lib/toast";
import { confirmDialog } from "@/lib/dialogs";
import { CURRENT_BUILD_ID, purgeBrowserCaches } from "@/lib/releaseSync";

interface JudgeNodeStatus {
  name: string;
  status: "healthy" | "busy" | "degraded" | "offline";
  latency_ms: number | null;
  in_flight: number;
  max_jobs: number;
  breaker_open: boolean;
  runtimes: string[];
}

interface JudgeTelemetry {
  nodes: JudgeNodeStatus[];
  queues: Record<string, { name: string; depth: number }>;
  totals: {
    nodes: number;
    healthy_nodes: number;
    capacity: number;
    in_flight: number;
    queued: number;
    estimated_wait_seconds: number | null;
  };
  stats: {
    completed: number;
    failed: number;
    avg_wait_ms: number | null;
    avg_exec_ms: number | null;
    window_minutes: number;
    throughput_per_minute: number;
  };
}

interface InfraFixAction {
  action: string;
  label: string;
  tone: "primary" | "secondary" | "ghost" | "danger";
}

interface InfraServiceStatus {
  key: string;
  name: string;
  category: string;
  status: "healthy" | "degraded" | "offline" | "disabled";
  latency_ms: number | null;
  summary: string;
  details: Record<string, string | number | boolean | null>;
  diagnostic: string | null;
  fix_actions: InfraFixAction[];
}

interface InfrastructureHealthResponse {
  overall_status: "operational" | "degraded" | "incident";
  counts: { healthy: number; degraded: number; offline: number; disabled: number };
  total_services: number;
  services: InfraServiceStatus[];
  judge: JudgeTelemetry;
  server_timestamp: string;
}

interface FeatureFlag {
  id: number;
  key: string;
  name: string;
  description: string | null;
  category: string;
  enabled: boolean;
  updated_by_name: string | null;
  updated_at: string;
}

interface ClientReleaseSummary {
  cache_epoch: number;
  force_logout_epoch: number;
  notice: string | null;
  workspace_live?: boolean;
  workspace_launch_date?: string;
  active_sessions: number;
  updated_at: string | null;
  server_timestamp: string;
}

const TELEMETRY_REFRESH_MS = 10_000;

const SERVICE_ICON: Record<string, LucideIcon> = {
  database: Database,
  cache_redis: Zap,
  scheduler: Clock,
  queue_workers: Layers,
  piston_judge: Cpu,
  sql_sandbox: Terminal,
  gemini_ai: Bot,
  workspaces: Box,
  storage_mail: HardDrive,
};

const STATUS_BADGE: Record<InfraServiceStatus["status"], { label: string; cls: string }> = {
  healthy: { label: "Running", cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30" },
  degraded: { label: "Degraded", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30" },
  offline: { label: "Offline", cls: "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30" },
  disabled: { label: "Disabled", cls: "bg-slate-500/15 text-text-muted border-border-subtle" },
};

const FIX_BTN_CLS: Record<InfraFixAction["tone"], string> = {
  primary: "bg-accent-primary text-white hover:brightness-110 border-transparent",
  secondary: "bg-elevated text-primary border-border-subtle hover:bg-surface-hover",
  ghost: "bg-transparent text-text-secondary border-border-subtle hover:text-primary hover:bg-elevated/70",
  danger: "bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/20",
};

/**
 * Live full-stack infrastructure telemetry + self-healing control plane:
 * monitors MySQL, Redis/Cache, Cron Scheduler heartbeat, Queue Workers & Failed Jobs,
 * Piston nodes, SQL Sandbox, Gemini keys, Storage/Mail/Vault sync, Project Lab workspaces,
 * and Feature Flags in one place.
 */
export function InfrastructurePanel({ triggerToast, readOnly = false }: { triggerToast: ToastTrigger; readOnly?: boolean }) {
  const [health, setHealth] = useState<InfrastructureHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [fixingAction, setFixingAction] = useState<string | null>(null);

  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [flagsLoading, setFlagsLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [clientRelease, setClientRelease] = useState<ClientReleaseSummary | null>(null);
  const [releaseActionLoading, setReleaseActionLoading] = useState<"cache" | "logout" | null>(null);
  const [releaseNoticeInput, setReleaseNoticeInput] = useState("");
  const [workspaceLiveInput, setWorkspaceLiveInput] = useState(false);
  const [workspaceDateInput, setWorkspaceDateInput] = useState("2026-12-31");
  const [savingWorkspaceLaunch, setSavingWorkspaceLaunch] = useState(false);

  const loadHealth = useCallback(
    (silent = false) => {
      if (!silent) setLoading(true);
      api
        .get<InfrastructureHealthResponse>("/superadmin/infrastructure/health")
        .then(setHealth)
        .catch((err) => {
          if (!silent) triggerToast(err instanceof ApiError ? err.message : "Failed to load infrastructure health.", "error");
        })
        .finally(() => setLoading(false));
    },
    [triggerToast]
  );

  const loadFlags = useCallback(() => {
    setFlagsLoading(true);
    api
      .get<{ flags: FeatureFlag[] }>("/superadmin/feature-flags")
      .then((res) => setFlags(res.flags))
      .catch((err) => triggerToast(err instanceof ApiError ? err.message : "Failed to load feature flags.", "error"))
      .finally(() => setFlagsLoading(false));
  }, [triggerToast]);

  const loadClientRelease = useCallback(() => {
    api
      .get<ClientReleaseSummary>("/superadmin/infrastructure/client-release")
      .then((res) => {
        setClientRelease(res);
        setWorkspaceLiveInput(Boolean(res.workspace_live ?? false));
        setWorkspaceDateInput(res.workspace_launch_date || "2026-12-31");
      })
      .catch(() => {
        /* keep UI smooth if endpoint unavailable in legacy/mocked environment */
      });
  }, []);

  useEffect(() => {
    loadHealth();
    loadFlags();
    loadClientRelease();
  }, [loadHealth, loadFlags, loadClientRelease]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => loadHealth(true), TELEMETRY_REFRESH_MS);
    return () => clearInterval(timer);
  }, [loadHealth, autoRefresh]);

  const handleRunFix = async (action: string) => {
    if (readOnly || fixingAction) return;
    setFixingAction(action);
    try {
      const res = await api.post<{ action: string; message: string; health: InfrastructureHealthResponse }>(
        "/superadmin/infrastructure/fix",
        { action }
      );
      setHealth(res.health);
      triggerToast(res.message);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to execute infrastructure fix.", "error");
    } finally {
      setFixingAction(null);
    }
  };

  const handleToggleFlag = async (flag: FeatureFlag) => {
    setTogglingId(flag.id);
    try {
      const res = await api.post<{ flag: FeatureFlag }>(`/superadmin/feature-flags/${flag.id}/toggle`);
      setFlags((prev) => prev.map((f) => (f.id === flag.id ? res.flag : f)));
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to update flag.", "error");
    } finally {
      setTogglingId(null);
    }
  };

  const handleGlobalCacheClear = async () => {
    if (readOnly || releaseActionLoading) return;
    setReleaseActionLoading("cache");
    try {
      const res = await api.post<{ message: string; release: ClientReleaseSummary }>(
        "/superadmin/infrastructure/clear-client-cache",
        releaseNoticeInput.trim() ? { notice: releaseNoticeInput.trim() } : {}
      );
      setClientRelease(res.release);
      await purgeBrowserCaches({ clearAuth: false });
      triggerToast(res.message);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to trigger global browser cache clear.", "error");
    } finally {
      setReleaseActionLoading(null);
    }
  };

  const handleForceLogoutAll = async () => {
    if (readOnly || releaseActionLoading) return;
    const confirmed = await confirmDialog({
      title: "Force Clear Cache & Sign Out Everyone?",
      message:
        "This will revoke all active user tokens across AptRun (keeping your current SuperAdmin session active), wipe cached browser data on all clients, and send everyone back to the login screen to boot fresh production code.",
      confirmLabel: "Yes, Clear Cache & Sign Out All",
      tone: "danger",
    });
    if (!confirmed) return;

    setReleaseActionLoading("logout");
    try {
      const res = await api.post<{ message: string; revoked_tokens: number; release: ClientReleaseSummary }>(
        "/superadmin/infrastructure/force-logout-all",
        releaseNoticeInput.trim() ? { notice: releaseNoticeInput.trim() } : {}
      );
      setClientRelease(res.release);
      await purgeBrowserCaches({ clearAuth: false });
      triggerToast(res.message);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to force-logout active sessions.", "error");
    } finally {
      setReleaseActionLoading(null);
    }
  };

  const handleSaveWorkspaceLaunch = async () => {
    if (readOnly || savingWorkspaceLaunch) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(workspaceDateInput)) {
      triggerToast("Please pick a valid launch date (YYYY-MM-DD).", "error");
      return;
    }
    setSavingWorkspaceLaunch(true);
    try {
      const res = await api.post<{ message: string; release: ClientReleaseSummary }>(
        "/superadmin/infrastructure/workspace-launch",
        {
          workspace_live: workspaceLiveInput,
          workspace_launch_date: workspaceDateInput,
        }
      );
      setClientRelease(res.release);
      setWorkspaceLiveInput(Boolean(res.release.workspace_live ?? false));
      setWorkspaceDateInput(res.release.workspace_launch_date || workspaceDateInput);
      triggerToast(res.message);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to save workspace launch settings.", "error");
    } finally {
      setSavingWorkspaceLaunch(false);
    }
  };

  const telemetry = health?.judge ?? null;
  const overall = health?.overall_status ?? "operational";

  return (
    <div className="space-y-6">
      {/* Unified System Health & Heartbeat Monitor */}
      <section className="space-y-4">
        <div
          className={cn(
            "p-4 sm:p-5 rounded-panel border shadow-subtle flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between",
            overall === "incident"
              ? "bg-rose-500/[0.06] border-rose-500/30"
              : overall === "degraded"
              ? "bg-amber-500/[0.06] border-amber-500/30"
              : "bg-emerald-500/[0.05] border-emerald-500/25"
          )}
        >
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border",
                overall === "incident"
                  ? "bg-rose-500/15 text-rose-500 border-rose-500/30"
                  : overall === "degraded"
                  ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                  : "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
              )}
            >
              {overall === "incident" ? (
                <ShieldAlert className="w-5 h-5" />
              ) : overall === "degraded" ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-primary">
                  {loading && !health
                    ? "Probing AptRun Infrastructure..."
                    : overall === "incident"
                    ? "Infrastructure Incident Detected"
                    : overall === "degraded"
                    ? "Infrastructure Degraded"
                    : "All Systems Operational"}
                </h2>
                <span className="inline-flex items-center gap-1 text-3xs px-2 py-0.5 rounded-full bg-surface border border-border-subtle font-bold uppercase tracking-wide text-text-secondary">
                  <Activity className="w-3 h-3 text-emerald-500" />
                  Live Heartbeat
                </span>
              </div>
              {health && (
                <p className="text-xs text-text-secondary mt-0.5">
                  <strong className="text-emerald-600 dark:text-emerald-300">{health.counts.healthy} running</strong>
                  {health.counts.degraded > 0 && (
                    <span className="text-amber-600 dark:text-amber-300 font-semibold"> · {health.counts.degraded} degraded</span>
                  )}
                  {health.counts.offline > 0 && (
                    <span className="text-rose-600 dark:text-rose-300 font-semibold"> · {health.counts.offline} offline</span>
                  )}
                  {health.counts.disabled > 0 && <span> · {health.counts.disabled} disabled</span>}
                  {" · "}Checked at {new Date(health.server_timestamp).toLocaleTimeString("en-IN")}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={cn(
                "px-2.5 py-1.5 rounded-control border text-2xs font-semibold transition-colors",
                autoRefresh
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300"
                  : "bg-surface border-border-subtle text-text-muted"
              )}
            >
              {autoRefresh ? "Auto-Refresh: 10s" : "Auto-Refresh: Paused"}
            </button>
            <button
              type="button"
              onClick={() => loadHealth()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control border border-border-subtle bg-surface hover:bg-surface-hover text-xs font-semibold text-primary transition-colors"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
              <span>Probe Now</span>
            </button>
          </div>
        </div>

        {loading && !health ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
            <Loader2 className="w-4 h-4 animate-spin" />
            Checking database, Redis, scheduler heartbeat, queues, Piston, SQL sandbox &amp; AI pools...
          </div>
        ) : health ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {health.services.map((svc) => {
              const Icon = SERVICE_ICON[svc.key] ?? Server;
              const badge = STATUS_BADGE[svc.status] ?? STATUS_BADGE.healthy;
              return (
                <div
                  key={svc.key}
                  data-testid={`infra-card-${svc.key}`}
                  className={cn(
                    "p-4 rounded-panel bg-surface border shadow-subtle flex flex-col justify-between gap-3 transition-all",
                    svc.status === "offline"
                      ? "border-rose-500/35"
                      : svc.status === "degraded"
                      ? "border-amber-500/35"
                      : "border-border-subtle hover:border-border-strong"
                  )}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-elevated border border-border-subtle flex items-center justify-center shrink-0 text-accent-primary">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-xs font-bold text-primary truncate">{svc.name}</h3>
                          <span className="text-3xs font-semibold uppercase tracking-wider text-text-muted">
                            {svc.category}
                          </span>
                        </div>
                      </div>
                      <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 text-3xs font-bold rounded-full border uppercase shrink-0", badge.cls)}>
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            svc.status === "healthy"
                              ? "bg-emerald-500 animate-pulse"
                              : svc.status === "degraded"
                              ? "bg-amber-500"
                              : svc.status === "offline"
                              ? "bg-rose-500"
                              : "bg-slate-400"
                          )}
                        />
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-xs text-text-secondary leading-snug">{svc.summary}</p>

                    {svc.diagnostic && (
                      <div
                        className={cn(
                          "rounded-lg px-2.5 py-2 text-2xs leading-snug border",
                          svc.status === "offline"
                            ? "bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300"
                            : "bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300"
                        )}
                      >
                        {svc.diagnostic}
                      </div>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2">
                    <span className="text-3xs font-mono text-text-muted">
                      {svc.latency_ms !== null ? `Ping: ${svc.latency_ms}ms` : "Passive / State Probe"}
                    </span>

                    {!readOnly && svc.fix_actions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {svc.fix_actions.map((fa) => {
                          const busy = fixingAction === fa.action;
                          return (
                            <button
                              key={fa.action}
                              type="button"
                              disabled={Boolean(fixingAction)}
                              onClick={() => void handleRunFix(fa.action)}
                              className={cn(
                                "inline-flex items-center gap-1 px-2 py-1 rounded-control border text-3xs font-bold transition-all disabled:opacity-50",
                                FIX_BTN_CLS[fa.tone] ?? FIX_BTN_CLS.secondary
                              )}
                            >
                              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wrench className="w-3 h-3" />}
                              <span>{fa.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
            Couldn&apos;t load infrastructure health status.
          </div>
        )}
      </section>

      {/* Code Execution Pool (Piston Node Cards + Queues) */}
      <section id="judge-nodes" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-primary flex items-center gap-2">
              <Cpu className="w-5 h-5 text-accent-primary" />
              <span>Code Execution Pool</span>
              <span className="text-3xs px-1.5 py-0.5 rounded bg-status-success/15 text-status-success border border-status-success/30 font-bold uppercase tracking-wide">Live</span>
            </h2>
            <p className="text-xs text-text-muted">
              Measured right now from the real Piston nodes and judge queues — refreshes every {TELEMETRY_REFRESH_MS / 1000}s.
            </p>
          </div>
          {!readOnly && telemetry && telemetry.nodes.some((n) => n.breaker_open || n.status === "offline") && (
            <button
              type="button"
              disabled={Boolean(fixingAction)}
              onClick={() => void handleRunFix("reset_piston_breakers")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-accent-primary text-white text-xs font-bold hover:brightness-110 disabled:opacity-50"
            >
              {fixingAction === "reset_piston_breakers" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wrench className="w-3.5 h-3.5" />}
              <span>Reset Circuit Breakers</span>
            </button>
          )}
        </div>

        {telemetry ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: "Capacity", value: telemetry.totals.capacity, sub: `${telemetry.totals.healthy_nodes}/${telemetry.totals.nodes} nodes healthy` },
                { label: "Executing", value: telemetry.totals.in_flight, sub: "jobs in flight now" },
                {
                  label: "Queued",
                  value: telemetry.totals.queued,
                  sub: telemetry.totals.estimated_wait_seconds === null ? "no backlog estimate" : `~${telemetry.totals.estimated_wait_seconds}s to drain`,
                },
                { label: "Throughput", value: telemetry.stats.throughput_per_minute, sub: `jobs/min (last ${telemetry.stats.window_minutes} min)` },
                {
                  label: "Avg wait / exec",
                  value: `${telemetry.stats.avg_wait_ms ?? "—"} / ${telemetry.stats.avg_exec_ms ?? "—"}`,
                  sub: `ms · ${telemetry.stats.failed} failed`,
                },
              ].map((c) => (
                <div key={c.label} className="p-3.5 rounded-panel bg-surface border border-border-subtle shadow-subtle">
                  <span className="text-2xs font-semibold text-text-muted uppercase tracking-wider block">{c.label}</span>
                  <span className="text-xl font-black text-primary font-mono mt-1 block">{c.value}</span>
                  <span className="text-3xs text-text-muted">{c.sub}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-2xs">
              <span className="text-text-muted font-semibold uppercase tracking-wider">Queues</span>
              {Object.entries(telemetry.queues).map(([key, q]) => (
                <span key={key} className="px-2 py-1 rounded-control bg-elevated border border-border-subtle text-text-secondary">
                  {key} <span className="text-text-muted font-mono">({q.name})</span>{" "}
                  <strong className={cn("font-mono", q.depth > 0 ? "text-status-warning" : "text-primary")}>{q.depth < 0 ? "n/a" : q.depth}</strong>
                </span>
              ))}
            </div>

            {telemetry.nodes.length === 0 ? (
              <div className="p-6 text-center text-xs text-status-danger rounded-panel bg-status-danger/10 border border-status-danger/25">
                No Piston nodes are configured (PISTON_NODES / PISTON_BASE_URL) — compiled code submissions cannot execute until configured.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {telemetry.nodes.map((node) => {
                  const pct = Math.min(100, Math.round((node.in_flight / Math.max(1, node.max_jobs)) * 100));
                  return (
                    <div key={node.name} className="p-4 rounded-panel bg-surface border border-border-subtle hover:border-border-strong transition-all space-y-3 shadow-subtle">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Server className="w-4 h-4 text-accent-secondary" />
                          <span className="font-semibold text-xs text-primary font-mono">{node.name}</span>
                        </div>
                        <span
                          className={cn(
                            "px-2 py-0.5 text-3xs font-bold rounded-full uppercase",
                            node.status === "healthy" && "bg-status-success/15 text-status-success",
                            node.status === "busy" && "bg-status-warning/15 text-status-warning",
                            (node.status === "degraded" || node.status === "offline") && "bg-status-danger/15 text-status-danger"
                          )}
                        >
                          {node.status}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-2xs text-text-secondary">
                          <span>Execution slots</span>
                          <span className="font-mono font-medium">
                            {node.in_flight} / {node.max_jobs}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-elevated overflow-hidden">
                          <div
                            className={cn("h-full rounded-full transition-all duration-500", pct >= 100 ? "bg-status-danger" : pct >= 75 ? "bg-status-warning" : "bg-accent-primary")}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border-subtle flex items-center justify-between text-2xs text-text-muted">
                        <span>
                          Runtimes: <strong className="text-primary">{node.runtimes.length}</strong>
                          {node.breaker_open && <span className="ml-2 text-status-danger font-bold">circuit open</span>}
                        </span>
                        <span className="font-mono text-status-success font-medium">{node.latency_ms === null ? "unreachable" : `${node.latency_ms}ms`}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : null}
      </section>

      {/* Global Browser Cache & Release Rollout Control */}
      <section
        data-testid="infra-client-release-panel"
        className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-primary flex items-center gap-2">
              <Rocket className="w-4 h-4 text-indigo-500" />
              <span>Browser Cache &amp; Release Rollout Control</span>
            </h2>
            <p className="text-2xs text-text-muted mt-1 leading-relaxed">
              Every frontend deploy automatically stamps <code className="font-mono text-primary">/build-meta.json</code> and sets{" "}
              <code className="font-mono text-primary">no-store</code> on HTML shells. Trigger an instant global browser refresh or
              emergency session reset across all connected users below.
            </p>
          </div>
          <button
            type="button"
            onClick={loadClientRelease}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control border border-border-subtle bg-elevated hover:bg-surface-hover text-xs font-semibold text-primary transition-colors self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Status
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 rounded-control bg-elevated/60 border border-border-subtle">
            <span className="text-3xs font-semibold text-text-muted uppercase tracking-wider block">Active Build ID</span>
            <span className="text-xs font-bold font-mono text-primary mt-1 block truncate" title={CURRENT_BUILD_ID}>
              {CURRENT_BUILD_ID}
            </span>
          </div>
          <div className="p-3 rounded-control bg-elevated/60 border border-border-subtle">
            <span className="text-3xs font-semibold text-text-muted uppercase tracking-wider block">Cache Epoch</span>
            <span className="text-sm font-black font-mono text-indigo-600 dark:text-indigo-300 mt-1 block">
              v{clientRelease?.cache_epoch ?? 1}
            </span>
          </div>
          <div className="p-3 rounded-control bg-elevated/60 border border-border-subtle">
            <span className="text-3xs font-semibold text-text-muted uppercase tracking-wider block">Force-Logout Epoch</span>
            <span className="text-sm font-black font-mono text-rose-600 dark:text-rose-300 mt-1 block">
              #{clientRelease?.force_logout_epoch ?? 1}
            </span>
          </div>
          <div className="p-3 rounded-control bg-elevated/60 border border-border-subtle">
            <span className="text-3xs font-semibold text-text-muted uppercase tracking-wider block">Active Login Tokens</span>
            <span className="text-sm font-black font-mono text-primary mt-1 block">
              {clientRelease ? clientRelease.active_sessions : "—"}
            </span>
          </div>
        </div>

        {!readOnly && (
          <div className="pt-2 border-t border-border-subtle flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <input
              type="text"
              value={releaseNoticeInput}
              onChange={(e) => setReleaseNoticeInput(e.target.value)}
              maxLength={250}
              placeholder="Optional release note shown to users (e.g. Updated contest & assessment engine)"
              className="flex-1 px-3 py-2 rounded-control border border-border-subtle bg-elevated/50 text-xs text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={releaseActionLoading !== null}
                onClick={() => void handleGlobalCacheClear()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {releaseActionLoading === "cache" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Clear All Users&apos; Cache</span>
              </button>
              <button
                type="button"
                disabled={releaseActionLoading !== null}
                onClick={() => void handleForceLogoutAll()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-rose-500/35 bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {releaseActionLoading === "logout" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>Force Cache Clear &amp; Logout Everyone</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Project Lab Cloud Workspace Launch Schedule */}
      <section className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-primary flex items-center gap-2">
              <Box className="w-4 h-4 text-accent-primary" />
              <span>Project Lab Cloud Workspace Launch</span>
              <span
                className={cn(
                  "text-3xs px-2 py-0.5 rounded-full border font-bold uppercase tracking-wider",
                  workspaceLiveInput
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                )}
              >
                {workspaceLiveInput ? "Live IDE" : "Launching Soon Page"}
              </span>
            </h2>
            <p className="text-2xs text-text-muted mt-1 leading-relaxed">
              When switched to Launching Soon, clicking <strong>Open workspace</strong> shows students the roadmap &amp; countdown screen with your chosen target launch date. Flip to Live IDE whenever the production workspace cluster is ready.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-control bg-elevated/60 border border-border-subtle flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-primary block">Workspace Live Access</span>
              <span className="text-2xs text-text-muted">OFF shows Launching Soon screen · ON boots IDE workspace</span>
            </div>
            <Toggle
              checked={workspaceLiveInput}
              onChange={setWorkspaceLiveInput}
              label="Workspace Live Access"
              disabled={readOnly || savingWorkspaceLaunch}
            />
          </div>

          <div className="p-3 rounded-control bg-elevated/60 border border-border-subtle flex flex-wrap items-center justify-between gap-3">
            <div>
              <label htmlFor="workspace-launch-date" className="text-xs font-bold text-primary block">
                Target Launch Date
              </label>
              <span className="text-2xs text-text-muted">Shown publicly on the temporary Workspace page</span>
            </div>
            <input
              id="workspace-launch-date"
              type="date"
              value={workspaceDateInput}
              onChange={(e) => setWorkspaceDateInput(e.target.value)}
              disabled={readOnly || savingWorkspaceLaunch}
              className="px-2.5 py-1.5 rounded-control border border-border-subtle bg-surface text-xs font-semibold text-primary focus:outline-none focus:border-accent-primary"
            />
          </div>
        </div>

        {!readOnly && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingWorkspaceLaunch}
              onClick={() => void handleSaveWorkspaceLaunch()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-accent-primary hover:brightness-110 text-white text-xs font-bold transition-all disabled:opacity-60 cursor-pointer"
            >
              {savingWorkspaceLaunch && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Workspace Launch Settings</span>
            </button>
          </div>
        )}
      </section>

      {/* Platform Feature Flags */}
      <section className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-4">
        <div>
          <h2 className="text-base font-bold text-primary flex items-center gap-2">
            <Sliders className="w-4 h-4 text-accent-primary" />
            <span>Platform Feature Flags</span>
          </h2>
          <p className="text-2xs text-text-muted mt-1">
            Real, persisted toggles — they survive a reload.
          </p>
        </div>

        {flagsLoading ? (
          <div className="p-6 flex items-center justify-center gap-2 text-xs text-text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading flags...
          </div>
        ) : (
          <div className="space-y-3">
            {flags.map((flag) => (
              <div key={flag.id} className="p-3 rounded-control bg-elevated/60 border border-border-subtle flex items-center justify-between gap-3 hover:bg-surface-hover transition-colors">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-primary truncate">{flag.name}</span>
                    <span className="text-3xs px-1.5 py-0.2 rounded bg-surface text-text-muted border border-border-subtle font-mono">{flag.category}</span>
                  </div>
                  <p className="text-2xs text-text-muted mt-0.5 leading-snug">{flag.description}</p>
                  {flag.updated_by_name && (
                    <p className="text-3xs text-text-muted mt-1">Last changed by {flag.updated_by_name}</p>
                  )}
                </div>

                <Toggle
                  checked={flag.enabled}
                  onChange={() => {
                    if (!readOnly) void handleToggleFlag(flag);
                  }}
                  label={flag.name}
                  disabled={readOnly || togglingId === flag.id}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
