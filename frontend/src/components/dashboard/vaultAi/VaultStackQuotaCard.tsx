"use client";

import { Award, CheckCircle2, Clock, Layers, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VaultStackQuotaSummary } from "@/types/curatedInterviewSets";

interface VaultStackQuotaCardProps {
  quota: VaultStackQuotaSummary;
  blockedForStackName?: string | null;
  onSelectStack?: (stackKey: string) => void;
  className?: string;
}

export function VaultStackQuotaCard({
  quota,
  blockedForStackName = null,
  onSelectStack,
  className,
}: VaultStackQuotaCardProps) {
  const isBlockedBanner = Boolean(blockedForStackName && quota.limit_reached);

  return (
    <div
      data-testid={isBlockedBanner ? "vault-stack-limit-blocked" : "vault-stack-quota-card"}
      className={cn(
        "rounded-2xl border p-4 shadow-subtle sm:p-5",
        isBlockedBanner
          ? "border-amber-500/40 bg-gradient-to-br from-amber-500/[0.09] via-surface to-surface"
          : "border-border-subtle bg-surface",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
              isBlockedBanner
                ? "border-amber-500/35 bg-amber-500/15 text-amber-600 dark:text-amber-300"
                : "border-indigo-500/25 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"
            )}
          >
            {isBlockedBanner ? <Lock className="h-4 w-4" aria-hidden /> : <Layers className="h-4 w-4" aria-hidden />}
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-primary">
              {isBlockedBanner
                ? `You have already attempted ${quota.used_count} tech stacks`
                : "Vault AI Tech Stack Allowance"}
            </h3>
            <p className="mt-0.5 text-xs text-text-secondary">
              {isBlockedBanner ? (
                <>
                  Each student can take Vault AI Interviews for up to{" "}
                  <strong className="font-bold text-primary">{quota.max_stacks} tech stacks</strong>. Because you have already
                  attempted {quota.used_count}, starting{" "}
                  <strong className="font-bold text-primary">{blockedForStackName}</strong> is locked unless Superadmin grants
                  additional stack access.
                </>
              ) : quota.limit_reached ? (
                <>
                  You have used all <strong className="font-bold text-primary">{quota.max_stacks} tech-stack slots</strong>. You can
                  continue finishing sets inside your attempted stacks below, or view your scores.
                </>
              ) : (
                <>
                  Students can sit Vault AI Interviews for up to{" "}
                  <strong className="font-bold text-primary">{quota.max_stacks} tech stacks</strong> ({quota.remaining_count}{" "}
                  {quota.remaining_count === 1 ? "stack" : "stacks"} remaining).
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quota.extra_stacks > 0 && (
            <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
              +{quota.extra_stacks} Extra Granted
            </span>
          )}
          <span
            className={cn(
              "tabular rounded-full border px-3 py-1 text-[11px] font-extrabold",
              quota.limit_reached
                ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            )}
          >
            {quota.used_count} / {quota.max_stacks} Stacks Attempted
          </span>
        </div>
      </div>

      {quota.attempted_stacks.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {quota.attempted_stacks.map((item) => {
            const scoreEntries = Object.entries(item.scores ?? {});
            const scoreDisplay = item.average !== null ? `${item.average}%` : "In Progress";
            return (
              <div
                key={item.stack_key}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/60 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-extrabold text-primary">{item.stack_name}</span>
                    {item.status === "qualified" ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-2.5 w-2.5" aria-hidden /> Qualified
                      </span>
                    ) : item.status === "cooling_down" ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                        <Clock className="h-2.5 w-2.5" aria-hidden /> Cooldown
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                        Attempted
                      </span>
                    )}
                  </div>
                  {scoreEntries.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-text-muted">
                      {scoreEntries.map(([setNum, mark]) => (
                        <span key={setNum} className="rounded bg-surface px-1.5 py-0.5 font-mono">
                          Set {setNum}: {mark}%
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1 text-[10px] font-semibold uppercase tracking-wide text-text-muted">
                      <Award className="h-3 w-3 text-indigo-500" aria-hidden /> Score
                    </div>
                    <div className="tabular text-sm font-black text-primary">{scoreDisplay}</div>
                  </div>
                  {onSelectStack && (
                    <button
                      type="button"
                      onClick={() => onSelectStack(item.stack_key)}
                      className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-bold text-primary hover:border-accent-primary"
                    >
                      Open
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
