"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  EyeOff,
  Flame,
  Flag,
  History,
  Loader2,
  MoonStar,
  Palette,
  PartyPopper,
  PowerOff,
  RefreshCw,
  Snowflake,
  Sparkles,
} from "lucide-react";
import { Toggle } from "@/components/ui/Toggle";
import { api, ApiError } from "@/lib/api";
import { clearFestivalCache } from "@/lib/useFestivalExperience";
import { cn } from "@/lib/utils";
import type { ToastTrigger } from "@/lib/toast";
import type { FestivalIntensity, LandingFestivalConfig } from "@/types/landing";

interface FestivalRow {
  key: string;
  name: string;
  tagline: string;
  description: string;
  season_window: string;
  accent_color: string;
  secondary_color: string;
  implemented: boolean;
  is_active: boolean;
  config: LandingFestivalConfig;
  updated_by_name: string | null;
  updated_at: string | null;
}

interface FestivalHistoryRow {
  id: number;
  action: string;
  target: string | null;
  is_active: boolean;
  actor_name: string;
  at: string | null;
}

interface FestivalsApiResponse {
  festivals: FestivalRow[];
  active_key: string | null;
  history: FestivalHistoryRow[];
}

const FESTIVAL_ICON: Record<string, typeof Snowflake> = {
  christmas: Snowflake,
  new_year: PartyPopper,
  diwali: Flame,
  holi: Palette,
  eid: MoonStar,
  independence_day: Flag,
};

const INTENSITY_OPTIONS: { value: FestivalIntensity; label: string; hint: string }[] = [
  { value: "subtle", label: "Subtle", hint: "24 motes" },
  { value: "balanced", label: "Balanced", hint: "44 motes" },
  { value: "festive", label: "Festive", hint: "68 motes" },
];

const CHRISTMAS_LAYER_SWITCHES: {
  key: keyof Pick<LandingFestivalConfig, "snow_enabled" | "logo_accent" | "banner_garland">;
  label: string;
  detail: string;
}[] = [
  {
    key: "snow_enabled",
    label: "Falling Snow & Frost Crystals",
    detail: "Lightweight theme-aware canvas snowfall with subtle cursor breeze.",
  },
  {
    key: "logo_accent",
    label: "Navbar Logo Santa Cap",
    detail: "Google-Doodle-inspired vector Santa cap perched on the AptRun monogram.",
  },
  {
    key: "banner_garland",
    label: "Header Jewel Fairy Lights",
    detail: "Minimal 4px glowing winter pins along the top edge of the navigation bar.",
  },
];

function formatTimestamp(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Superadmin -> Festivals: master control over seasonal landing-page animations.
 *
 * Lets the superadmin switch a festival animation ON or OFF anytime, tune individual
 * visual layers (intensity, snow, logo cap, header lights, hero pill), and see which
 * future festivals (Diwali, New Year, Holi, Eid, Independence Day) are queued.
 */
export function FestivalsPanel({ triggerToast }: { triggerToast: ToastTrigger }) {
  const [festivals, setFestivals] = useState<FestivalRow[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [history, setHistory] = useState<FestivalHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [disablingAll, setDisablingAll] = useState(false);

  const load = useCallback(
    (silent = false) => {
      if (!silent) setLoading(true);
      setFailed(false);
      api
        .get<FestivalsApiResponse>("/superadmin/festivals")
        .then((res) => {
          setFestivals(res.festivals ?? []);
          setActiveKey(res.active_key ?? null);
          setHistory(res.history ?? []);
        })
        .catch((err) => {
          setFailed(true);
          triggerToast(err instanceof ApiError ? err.message : "Could not load festival controls.", "error");
        })
        .finally(() => setLoading(false));
    },
    [triggerToast]
  );

  useEffect(() => {
    load();
  }, [load]);

  const updateFestival = async (
    festival: FestivalRow,
    payload: { is_active?: boolean; config?: Partial<LandingFestivalConfig> },
    successMessage?: string
  ) => {
    if (savingKey || disablingAll) return;
    setSavingKey(festival.key);
    try {
      const res = await api.put<{
        festival: FestivalRow;
        festivals: FestivalRow[];
        active_key: string | null;
        changed: boolean;
        history: FestivalHistoryRow[];
      }>(`/superadmin/festivals/${festival.key}`, payload);

      setFestivals(res.festivals);
      setActiveKey(res.active_key);
      setHistory(res.history);
      clearFestivalCache();

      if (successMessage) {
        triggerToast(successMessage, "success");
      } else if (res.changed) {
        triggerToast(`Updated ${festival.name} animation settings.`, "success");
      }
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : `Failed to update ${festival.name}.`, "error");
    } finally {
      setSavingKey(null);
    }
  };

  const handleToggle = (festival: FestivalRow, nextActive: boolean) => {
    if (!festival.implemented) return;
    void updateFestival(
      festival,
      { is_active: nextActive },
      nextActive
        ? `${festival.name} animation is now LIVE on the landing page.`
        : `${festival.name} animation turned off. Landing page is back to standard mode.`
    );
  };

  const handleDisableAll = async () => {
    if (disablingAll || !activeKey) return;
    setDisablingAll(true);
    try {
      const res = await api.post<{
        festivals: FestivalRow[];
        active_key: string | null;
        history: FestivalHistoryRow[];
      }>("/superadmin/festivals/disable-all");
      setFestivals(res.festivals);
      setActiveKey(res.active_key);
      setHistory(res.history);
      clearFestivalCache();
      triggerToast("All landing page festival animations are now turned off.", "success");
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to turn off animations.", "error");
    } finally {
      setDisablingAll(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading festivals">
        <div className="h-28 animate-pulse rounded-panel border border-border-subtle bg-surface" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-64 animate-pulse rounded-panel border border-border-subtle bg-surface" />
          <div className="h-64 animate-pulse rounded-panel border border-border-subtle bg-surface" />
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="rounded-panel border border-border-subtle bg-surface p-10 text-center">
        <p className="text-sm font-bold text-primary">Could not load Festivals</p>
        <p className="mt-1 text-xs text-text-muted">Check your connection and try again.</p>
        <button
          type="button"
          onClick={() => load()}
          className="mt-4 rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs font-bold text-text-secondary hover:text-primary"
        >
          Retry
        </button>
      </div>
    );
  }

  const activeFestival = festivals.find((f) => f.key === activeKey) ?? null;

  return (
    <div className="min-w-0 space-y-6">
      {/* Header + Master Off Switch */}
      <div className="flex flex-col gap-4 rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-primary">
              <PartyPopper className="h-5 w-5 shrink-0 text-accent-primary" />
              <span>Festivals &amp; Seasonal Animations</span>
            </h2>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wider",
                activeFestival
                  ? "border-status-success/30 bg-status-success/10 text-status-success"
                  : "border-border-subtle bg-elevated text-text-muted"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  activeFestival ? "bg-status-success animate-pulse" : "bg-text-muted"
                )}
              />
              {activeFestival ? `Live: ${activeFestival.name}` : "All Animations Off"}
            </span>
          </div>
          <p className="mt-1 text-xs text-text-muted">
            Add Google-Doodle-style seasonal polish across all public pages, login, and sign-up. Only one festival can run at a time, and you can switch it off instantly.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => load(true)}
            title="Refresh festival status"
            className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs font-semibold text-text-secondary transition-colors hover:border-border-strong hover:text-primary"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled={!activeFestival || disablingAll}
            onClick={handleDisableAll}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-control border px-3.5 py-2 text-xs font-bold transition-all",
              activeFestival
                ? "border-status-danger/35 bg-status-danger/10 text-status-danger hover:bg-status-danger/15"
                : "cursor-not-allowed border-border-subtle bg-elevated text-text-muted opacity-60"
            )}
          >
            {disablingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PowerOff className="h-3.5 w-3.5" />}
            <span>Turn Off Animations</span>
          </button>
        </div>
      </div>

      {/* Festival Cards Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {festivals.map((festival) => {
          const Icon = FESTIVAL_ICON[festival.key] ?? Sparkles;
          const isSaving = savingKey === festival.key;
          const supportsLayerControls = festival.key === "christmas" || festival.key === "new_year";
          const layerSwitches =
            festival.key === "new_year"
              ? [
                  {
                    key: "snow_enabled" as const,
                    label: "Improved Snowfall & Fireworks",
                    detail: "Multi-layer parallax snowfall, champagne stardust & soft upper-sky firecracker blooms.",
                  },
                  {
                    key: "banner_garland" as const,
                    label: "Celebration Header Hairline",
                    detail: "Ultra-slim champagne-gold & indigo spark pins along the top of the navbar.",
                  },
                ]
              : CHRISTMAS_LAYER_SWITCHES;

          return (
            <section
              key={festival.key}
              aria-label={`${festival.name} festival card`}
              className={cn(
                "relative flex flex-col justify-between rounded-panel border p-5 shadow-subtle transition-all",
                festival.is_active
                  ? "border-status-success/40 bg-status-success/[0.04]"
                  : festival.implemented
                    ? "border-border-strong bg-surface"
                    : "border-border-subtle bg-surface/75"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border-subtle shadow-xs"
                      style={{
                        background: `linear-gradient(135deg, ${festival.accent_color}22, ${festival.secondary_color}18)`,
                        color: festival.accent_color,
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-primary">{festival.name}</h3>
                        <span className="rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-3xs font-semibold text-text-muted">
                          {festival.season_window}
                        </span>
                        {festival.is_active ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-status-success/30 bg-status-success/15 px-2 py-0.5 text-3xs font-bold uppercase tracking-wider text-status-success">
                            <CheckCircle2 className="h-3 w-3" />
                            Live on Landing
                          </span>
                        ) : festival.implemented ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-accent-primary/25 bg-accent-primary/10 px-2 py-0.5 text-3xs font-bold uppercase tracking-wider text-accent-primary">
                            Ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-3xs font-bold uppercase tracking-wider text-text-muted">
                            <EyeOff className="h-3 w-3" />
                            Coming Soon
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-text-secondary">{festival.tagline}</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-text-muted">{festival.description}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Toggle
                      checked={festival.is_active}
                      disabled={!festival.implemented || isSaving || disablingAll}
                      label={`Toggle ${festival.name} landing animation`}
                      onChange={(checked) => handleToggle(festival, checked)}
                    />
                    <span className="text-3xs font-semibold text-text-muted">
                      {isSaving ? "Saving..." : festival.is_active ? "Active" : festival.implemented ? "Off" : "Planned"}
                    </span>
                  </div>
                </div>

                {/* Seasonal Layer & Intensity Customizer */}
                {supportsLayerControls && (
                  <div className="mt-5 space-y-4 rounded-xl border border-border-subtle bg-elevated/55 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-primary">Animation Intensity</p>
                        <p className="text-2xs text-text-muted">Controls particle density across desktop and mobile.</p>
                      </div>
                      <div className="inline-flex rounded-control border border-border-subtle bg-surface p-0.5">
                        {INTENSITY_OPTIONS.map((opt) => {
                          const selected = (festival.config.intensity ?? "balanced") === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                void updateFestival(
                                  festival,
                                  { config: { intensity: opt.value } },
                                  `${festival.name} intensity set to ${opt.label}.`
                                )
                              }
                              className={cn(
                                "rounded-control px-2.5 py-1 text-2xs font-bold transition-all",
                                selected
                                  ? "bg-accent-primary text-white shadow-subtle"
                                  : "text-text-secondary hover:text-primary"
                              )}
                              title={opt.hint}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="divide-y divide-border-subtle border-t border-border-subtle pt-1">
                      {layerSwitches.map((item) => {
                        const checked = festival.config[item.key] !== false;
                        return (
                          <div key={item.key} className="flex items-center justify-between gap-4 py-2.5 first:pt-2 last:pb-0">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-primary">{item.label}</p>
                              <p className="text-2xs text-text-muted">{item.detail}</p>
                            </div>
                            <Toggle
                              checked={checked}
                              disabled={isSaving}
                              label={item.label}
                              onChange={(val) =>
                                void updateFestival(
                                  festival,
                                  { config: { [item.key]: val } },
                                  `${item.label} ${val ? "enabled" : "disabled"}.`
                                )
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {festival.updated_at && (
                <p className="mt-4 border-t border-border-subtle pt-3 text-2xs text-text-muted">
                  Last updated {formatTimestamp(festival.updated_at)}
                  {festival.updated_by_name ? ` by ${festival.updated_by_name}` : ""}
                </p>
              )}
            </section>
          );
        })}
      </div>

      {/* Audit History */}
      <section aria-label="Festival change history" className="rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-text-muted" />
          <h3 className="text-sm font-bold text-primary">Recent Festival Changes</h3>
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-xs text-text-muted">No festival toggles recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border-subtle">
            {history.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      row.is_active ? "bg-status-success" : "bg-border-strong"
                    )}
                  />
                  <span className="font-semibold text-primary">{row.action}</span>
                </div>
                <span className="text-2xs text-text-muted">
                  {row.actor_name} · {formatTimestamp(row.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
