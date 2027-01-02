"use client";

import { useState } from "react";
import { CheckCircle2, Eye, EyeOff, Lock, Pencil, Search, ShieldCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  INTERNAL_PERMISSIONS,
  MARKETING_PERMISSIONS,
  PERMISSION_DESCRIPTIONS,
  PERMISSION_LABELS,
  SUPERADMIN_INSIGHT_PERMISSIONS,
  type Permission,
} from "@/types/permissions";
import type { StaffRoleTemplate } from "./types";

export type SectionMode = "none" | "read" | "edit";

interface StaffAccessConfiguratorProps {
  role: "admin_internal" | "admin_marketing";
  permissions: Permission[];
  onPermissionsChange: (next: Permission[]) => void;
  isReadOnly: boolean;
  onReadOnlyChange: (next: boolean) => void;
  readOnlySections?: string[];
  onReadOnlySectionsChange?: (next: string[]) => void;
  selectedPreset: string | null;
  onPresetChange: (slug: string | null) => void;
  templates: StaffRoleTemplate[];
}

/**
 * Shared RBAC editor embedded in "Add Employee", "Manage Access", and Employee Lifecycle.
 * Supports:
 * - One-click preset templates
 * - Global Strict Read-Only Observer lock
 * - Section-wise 3-state access control: Hidden (`none`) | `Read Only` | `Read & Edit`
 * - Read-Only Superadmin monitoring insights
 */
export function StaffAccessConfigurator({
  role,
  permissions,
  onPermissionsChange,
  isReadOnly,
  onReadOnlyChange,
  readOnlySections = [],
  onReadOnlySectionsChange,
  selectedPreset,
  onPresetChange,
  templates,
}: StaffAccessConfiguratorProps) {
  const [permSearch, setPermSearch] = useState("");
  const roleTemplates = templates.filter((t) => t.role === role);
  const normSearch = permSearch.trim().toLowerCase();
  const matchesSearch = (perm: Permission) =>
    normSearch === "" ||
    PERMISSION_LABELS[perm].toLowerCase().includes(normSearch) ||
    PERMISSION_DESCRIPTIONS[perm].toLowerCase().includes(normSearch) ||
    perm.toLowerCase().includes(normSearch);

  const getSectionMode = (perm: Permission): SectionMode => {
    if (!permissions.includes(perm)) return "none";
    if (isReadOnly || readOnlySections.includes(perm)) return "read";
    return "edit";
  };

  const setSectionMode = (perm: Permission, mode: SectionMode) => {
    onPresetChange(null);
    if (mode === "none") {
      onPermissionsChange(permissions.filter((p) => p !== perm));
      onReadOnlySectionsChange?.(readOnlySections.filter((p) => p !== perm));
      return;
    }

    const nextPerms = permissions.includes(perm) ? permissions : [...permissions, perm];
    onPermissionsChange(nextPerms);

    if (mode === "read") {
      onReadOnlySectionsChange?.(readOnlySections.includes(perm) ? readOnlySections : [...readOnlySections, perm]);
    } else {
      if (isReadOnly) onReadOnlyChange(false);
      onReadOnlySectionsChange?.(readOnlySections.filter((p) => p !== perm));
    }
  };

  const setGroupMode = (group: readonly Permission[], mode: SectionMode) => {
    onPresetChange(null);
    const groupSet = new Set<string>(group);
    const remainingPerms = permissions.filter((p) => !groupSet.has(p));
    const remainingRo = readOnlySections.filter((p) => !groupSet.has(p));

    if (mode === "none") {
      onPermissionsChange(remainingPerms);
      onReadOnlySectionsChange?.(remainingRo);
      return;
    }

    onPermissionsChange([...remainingPerms, ...group]);
    if (mode === "read") {
      onReadOnlySectionsChange?.([...remainingRo, ...group]);
    } else {
      if (isReadOnly) onReadOnlyChange(false);
      onReadOnlySectionsChange?.(remainingRo);
    }
  };

  const toggleInsightPermission = (perm: Permission) => {
    onPresetChange(null);
    onPermissionsChange(
      permissions.includes(perm) ? permissions.filter((p) => p !== perm) : [...permissions, perm]
    );
  };

  const toggleInsightGroup = (selectAll: boolean) => {
    onPresetChange(null);
    const groupSet = new Set<string>(SUPERADMIN_INSIGHT_PERMISSIONS);
    const remaining = permissions.filter((p) => !groupSet.has(p));
    onPermissionsChange(selectAll ? [...remaining, ...SUPERADMIN_INSIGHT_PERMISSIONS] : remaining);
  };

  const applyTemplate = (tpl: StaffRoleTemplate) => {
    onPresetChange(tpl.slug);
    onPermissionsChange(tpl.permissions as Permission[]);
    onReadOnlyChange(tpl.is_read_only);
    onReadOnlySectionsChange?.([]);
  };

  const renderSectionMatrix = (list: readonly Permission[]) => {
    const filtered = list.filter(matchesSearch);
    if (filtered.length === 0) {
      return (
        <div className="rounded-control border border-border-subtle bg-surface p-4 text-center text-2xs text-text-muted">
          No section permissions match &ldquo;{permSearch}&rdquo;.
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {filtered.map((perm) => {
        const mode = getSectionMode(perm);
        return (
          <div
            key={perm}
            className={cn(
              "flex flex-col justify-between gap-2.5 p-3 rounded-control border transition-colors text-xs",
              mode === "edit"
                ? "bg-accent-primary/5 border-accent-primary/35"
                : mode === "read"
                ? "bg-amber-500/[0.06] border-amber-500/35"
                : "bg-surface border-border-subtle opacity-80 hover:opacity-100"
            )}
          >
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-primary leading-snug">{PERMISSION_LABELS[perm]}</span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-3xs font-bold uppercase tracking-wide",
                    mode === "edit"
                      ? "bg-accent-primary/15 text-accent-primary"
                      : mode === "read"
                      ? "bg-amber-500/15 text-amber-500"
                      : "bg-elevated text-text-muted"
                  )}
                >
                  {mode === "edit" ? "Read & Edit" : mode === "read" ? "Read Only" : "Hidden"}
                </span>
              </div>
              <span className="block text-3xs text-text-muted leading-snug mt-0.5">{PERMISSION_DESCRIPTIONS[perm]}</span>
            </div>

            <div
              role="group"
              aria-label={`${PERMISSION_LABELS[perm]} access`}
              className="grid grid-cols-3 gap-1 rounded-control bg-elevated/80 p-1 border border-border-subtle"
            >
              <button
                type="button"
                aria-pressed={mode === "none"}
                onClick={() => setSectionMode(perm, "none")}
                className={cn(
                  "flex items-center justify-center gap-1 rounded py-1 px-1.5 text-3xs font-bold transition-colors",
                  mode === "none"
                    ? "bg-surface text-primary shadow-subtle border border-border-strong"
                    : "text-text-muted hover:text-primary"
                )}
              >
                <EyeOff className="w-3 h-3" aria-hidden />
                <span>Hidden</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === "read"}
                onClick={() => setSectionMode(perm, "read")}
                className={cn(
                  "flex items-center justify-center gap-1 rounded py-1 px-1.5 text-3xs font-bold transition-colors",
                  mode === "read"
                    ? "bg-amber-500 text-white shadow-subtle"
                    : "text-text-muted hover:text-amber-500"
                )}
              >
                <Eye className="w-3 h-3" aria-hidden />
                <span>Read Only</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === "edit"}
                onClick={() => setSectionMode(perm, "edit")}
                className={cn(
                  "flex items-center justify-center gap-1 rounded py-1 px-1.5 text-3xs font-bold transition-colors",
                  mode === "edit"
                    ? "bg-accent-primary text-white shadow-subtle"
                    : "text-text-muted hover:text-accent-primary"
                )}
              >
                <Pencil className="w-3 h-3" aria-hidden />
                <span>Read &amp; Edit</span>
              </button>
            </div>
          </div>
        );
        })}
      </div>
    );
  };

  const renderInsightChecklist = () => {
    const filtered = SUPERADMIN_INSIGHT_PERMISSIONS.filter(matchesSearch);
    if (filtered.length === 0) {
      return (
        <div className="rounded-control border border-border-subtle bg-surface p-4 text-center text-2xs text-text-muted">
          No monitoring permissions match &ldquo;{permSearch}&rdquo;.
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {filtered.map((perm) => {
          const granted = permissions.includes(perm);
          return (
            <button
              key={perm}
              type="button"
              aria-pressed={granted}
              onClick={() => toggleInsightPermission(perm)}
              className={cn(
                "flex flex-col justify-between gap-2.5 p-3 rounded-control border text-left transition-all text-xs",
                granted
                  ? "bg-indigo-500/[0.08] border-indigo-500/45 shadow-subtle"
                  : "bg-surface border-border-subtle opacity-85 hover:opacity-100 hover:border-border-strong"
              )}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="font-semibold text-primary leading-snug">{PERMISSION_LABELS[perm]}</span>
                <span
                  className={cn(
                    "shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-bold uppercase tracking-wide",
                    granted
                      ? "bg-indigo-600 text-white"
                      : "bg-elevated text-text-muted"
                  )}
                >
                  {granted ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" aria-hidden />
                      <span>Granted</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3 h-3" aria-hidden />
                      <span>Hidden</span>
                    </>
                  )}
                </span>
              </div>
              <span className="block text-3xs text-text-muted leading-snug">
                {PERMISSION_DESCRIPTIONS[perm]}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  const activeList = role === "admin_marketing" ? MARKETING_PERMISSIONS : INTERNAL_PERMISSIONS;
  const editCount = activeList.filter((p) => getSectionMode(p) === "edit").length;
  const readOnlyCount = activeList.filter((p) => getSectionMode(p) === "read").length;

  return (
    <div className="space-y-4">
      {/* Quick Search Across All Section Permissions */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={permSearch}
          onChange={(e) => setPermSearch(e.target.value)}
          placeholder="Filter section permissions (e.g. students, tpo, college, support, audit...)"
          className="w-full h-8 pl-8 pr-3 rounded-control border border-border-subtle bg-elevated/60 text-xs text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
        />
      </div>

      {/* One-Click Presets */}
      {roleTemplates.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-text-secondary">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              Quick Role Templates
            </span>
            <span className="text-3xs text-text-muted">One click sets permissions &amp; read-only lock</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {roleTemplates.map((tpl) => {
              const active = selectedPreset === tpl.slug;
              return (
                <button
                  key={tpl.slug}
                  type="button"
                  title={tpl.description ?? tpl.name}
                  onClick={() => applyTemplate(tpl)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-2xs font-semibold transition-colors text-left",
                    active
                      ? "border-accent-primary bg-accent-primary/15 text-primary"
                      : "border-border-subtle bg-surface text-text-secondary hover:border-accent-primary/40 hover:text-primary"
                  )}
                >
                  <span>{tpl.name}</span>
                  {tpl.is_read_only && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-3xs font-bold text-amber-500">
                      Read-Only
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Global Strict Read-Only Observer Switch */}
      <label
        className={cn(
          "flex items-start justify-between gap-3 rounded-control border p-3 cursor-pointer transition-colors",
          isReadOnly
            ? "border-amber-500/40 bg-amber-500/10"
            : "border-border-subtle bg-surface hover:border-border-strong"
        )}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <Eye className={cn("w-4 h-4 shrink-0 mt-0.5", isReadOnly ? "text-amber-500" : "text-text-muted")} />
          <div className="min-w-0">
            <span className="block text-xs font-bold text-primary">
              Global Strict Read-Only Lock {isReadOnly ? "(Active — overrides all sections)" : "(Off — configure per section below)"}
            </span>
            <span className="block text-2xs text-text-muted leading-snug mt-0.5">
              Turn ON to lock every granted module to Read-Only, or leave OFF to pick <strong>Hidden</strong>, <strong>Read Only</strong>, or <strong>Read &amp; Edit</strong> section by section.
            </span>
          </div>
        </div>
        <input
          type="checkbox"
          checked={isReadOnly}
          onChange={(e) => {
            onPresetChange(null);
            onReadOnlyChange(e.target.checked);
          }}
          aria-label="Strict Read-Only Mode"
          className="mt-1 h-4 w-4 shrink-0 rounded"
        />
      </label>

      {role === "admin_marketing" ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-semibold text-text-secondary flex items-center gap-1.5 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-accent-primary" />
              AptRun Marketing Access ({editCount} edit · {readOnlyCount} read-only)
            </label>
            <div className="flex items-center gap-2 text-3xs font-semibold">
              <button type="button" onClick={() => setGroupMode(MARKETING_PERMISSIONS, "edit")} className="text-accent-primary hover:underline">
                All Read &amp; Edit
              </button>
              <span className="text-text-muted">·</span>
              <button type="button" onClick={() => setGroupMode(MARKETING_PERMISSIONS, "read")} className="text-amber-500 hover:underline">
                All Read Only
              </button>
              <span className="text-text-muted">·</span>
              <button type="button" onClick={() => setGroupMode(MARKETING_PERMISSIONS, "none")} className="text-text-muted hover:text-primary">
                Hide all
              </button>
            </div>
          </div>
          {renderSectionMatrix(MARKETING_PERMISSIONS)}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Group A: Operational Modules (Section-wise Hidden / Read Only / Read & Edit) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-semibold text-text-secondary flex items-center gap-1.5 text-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-accent-primary" />
                AptRun Staff Sections ({editCount} edit · {readOnlyCount} read-only · {INTERNAL_PERMISSIONS.length - editCount - readOnlyCount} hidden)
              </label>
              <div className="flex items-center gap-2 text-3xs font-semibold">
                <button
                  type="button"
                  onClick={() => setGroupMode(INTERNAL_PERMISSIONS, "edit")}
                  className="text-accent-primary hover:underline"
                >
                  All Read &amp; Edit
                </button>
                <span className="text-text-muted">·</span>
                <button
                  type="button"
                  onClick={() => setGroupMode(INTERNAL_PERMISSIONS, "read")}
                  className="text-amber-500 hover:underline"
                >
                  All Read Only
                </button>
                <span className="text-text-muted">·</span>
                <button
                  type="button"
                  onClick={() => setGroupMode(INTERNAL_PERMISSIONS, "none")}
                  className="text-text-muted hover:text-primary"
                >
                  Hide all
                </button>
              </div>
            </div>
            {renderSectionMatrix(INTERNAL_PERMISSIONS)}
          </div>

          {/* Group B: Superadmin Read-Only Insights */}
          <div className="space-y-2 rounded-control border border-indigo-500/25 bg-indigo-500/[0.04] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-semibold text-primary flex items-center gap-1.5 text-xs">
                <Lock className="w-3.5 h-3.5 text-indigo-400" />
                Superadmin Monitoring Views — Read-Only ({SUPERADMIN_INSIGHT_PERMISSIONS.filter((p) => permissions.includes(p)).length}/{SUPERADMIN_INSIGHT_PERMISSIONS.length})
              </label>
              <div className="flex items-center gap-2 text-3xs font-semibold">
                <button
                  type="button"
                  onClick={() => toggleInsightGroup(true)}
                  className="text-indigo-400 hover:underline"
                >
                  Select all read-only
                </button>
                <span className="text-text-muted">·</span>
                <button
                  type="button"
                  onClick={() => toggleInsightGroup(false)}
                  className="text-text-muted hover:text-primary"
                >
                  Clear
                </button>
              </div>
            </div>
            <p className="text-2xs text-text-muted">
              Shown inside the employee&apos;s own AptRun Staff portal in read-only mode. Never grants access to <code>/superadmin</code>, Credentials Vault, Gemini Keys, user deletions, or plan price changes.
            </p>
            {renderInsightChecklist()}
          </div>
        </div>
      )}
    </div>
  );
}
