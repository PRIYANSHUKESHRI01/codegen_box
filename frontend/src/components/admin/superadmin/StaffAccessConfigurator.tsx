"use client";

import { Eye, Lock, ShieldCheck, Sparkles } from "lucide-react";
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

interface StaffAccessConfiguratorProps {
  role: "admin_internal" | "admin_marketing";
  permissions: Permission[];
  onPermissionsChange: (next: Permission[]) => void;
  isReadOnly: boolean;
  onReadOnlyChange: (next: boolean) => void;
  selectedPreset: string | null;
  onPresetChange: (slug: string | null) => void;
  templates: StaffRoleTemplate[];
}

/**
 * Shared RBAC editor embedded in both "Add Employee" and "Manage Access" inside
 * Superadmin → AptRun Staff. Lets the superadmin apply one-click preset templates
 * (e.g. Data Visualizer, Senior Staff), toggle Strict Read-Only Observer mode,
 * and select Ops sections + Read-Only Superadmin insights independently.
 */
export function StaffAccessConfigurator({
  role,
  permissions,
  onPermissionsChange,
  isReadOnly,
  onReadOnlyChange,
  selectedPreset,
  onPresetChange,
  templates,
}: StaffAccessConfiguratorProps) {
  const roleTemplates = templates.filter((t) => t.role === role);

  const togglePermission = (perm: Permission) => {
    onPresetChange(null);
    onPermissionsChange(
      permissions.includes(perm) ? permissions.filter((p) => p !== perm) : [...permissions, perm]
    );
  };

  const toggleGroup = (group: readonly Permission[], selectAll: boolean) => {
    onPresetChange(null);
    const groupSet = new Set<string>(group);
    const remaining = permissions.filter((p) => !groupSet.has(p));
    onPermissionsChange(selectAll ? [...remaining, ...group] : remaining);
  };

  const applyTemplate = (tpl: StaffRoleTemplate) => {
    onPresetChange(tpl.slug);
    onPermissionsChange(tpl.permissions as Permission[]);
    onReadOnlyChange(tpl.is_read_only);
  };

  const renderChecklist = (list: readonly Permission[]) => (
    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {list.map((perm) => {
        const checked = permissions.includes(perm);
        return (
          <label
            key={perm}
            className={cn(
              "flex items-start gap-2.5 p-2.5 rounded-control border cursor-pointer transition-colors text-xs",
              checked
                ? "bg-accent-primary/5 border-accent-primary/35"
                : "bg-surface border-border-subtle hover:border-border-strong"
            )}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => togglePermission(perm)}
              className="mt-0.5 rounded"
            />
            <span className="min-w-0">
              <span className="block font-semibold text-primary leading-snug">{PERMISSION_LABELS[perm]}</span>
              <span className="block text-3xs text-text-muted leading-snug mt-0.5">{PERMISSION_DESCRIPTIONS[perm]}</span>
            </span>
          </label>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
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
              Strict Read-Only Mode {isReadOnly ? "(Active)" : "(Off)"}
            </span>
            <span className="block text-2xs text-text-muted leading-snug mt-0.5">
              Locks all create, edit, block, delete, and AI generation actions server-side across every granted module — ideal for data visualizers, auditors, and observers.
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
          <div className="flex items-center justify-between">
            <label className="font-semibold text-text-secondary flex items-center gap-1.5 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-accent-primary" />
              AptRun Marketing Access
            </label>
          </div>
          {renderChecklist(MARKETING_PERMISSIONS)}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Group A: Operational Modules */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-text-secondary flex items-center gap-1.5 text-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-accent-primary" />
                AptRun Staff Modules ({INTERNAL_PERMISSIONS.filter((p) => permissions.includes(p)).length}/{INTERNAL_PERMISSIONS.length})
              </label>
              <div className="flex items-center gap-2 text-3xs font-semibold">
                <button
                  type="button"
                  onClick={() => toggleGroup(INTERNAL_PERMISSIONS, true)}
                  className="text-accent-primary hover:underline"
                >
                  Select all
                </button>
                <span className="text-text-muted">·</span>
                <button
                  type="button"
                  onClick={() => toggleGroup(INTERNAL_PERMISSIONS, false)}
                  className="text-text-muted hover:text-primary"
                >
                  Clear
                </button>
              </div>
            </div>
            {renderChecklist(INTERNAL_PERMISSIONS)}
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
                  onClick={() => toggleGroup(SUPERADMIN_INSIGHT_PERMISSIONS, true)}
                  className="text-indigo-400 hover:underline"
                >
                  Select all read-only
                </button>
                <span className="text-text-muted">·</span>
                <button
                  type="button"
                  onClick={() => toggleGroup(SUPERADMIN_INSIGHT_PERMISSIONS, false)}
                  className="text-text-muted hover:text-primary"
                >
                  Clear
                </button>
              </div>
            </div>
            <p className="text-2xs text-text-muted">
              Shown inside the employee&apos;s own AptRun Staff portal in read-only mode. Never grants access to <code>/superadmin</code>, Credentials Vault, Gemini Keys, user deletions, or plan price changes.
            </p>
            {renderChecklist(SUPERADMIN_INSIGHT_PERMISSIONS)}
          </div>
        </div>
      )}
    </div>
  );
}
