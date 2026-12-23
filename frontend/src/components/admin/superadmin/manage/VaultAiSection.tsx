"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Award, BadgeCheck, Ban, Clock, History, Layers, Loader2, LockOpen, Mail, PencilLine, Plus, RotateCcw, Send, ShieldAlert, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { formatPushTimestamp } from "@/lib/formatPushTime";
import { type ToastTrigger } from "@/lib/toast";
import type { VaultAiQualificationRow, VaultAiStudentResponse } from "@/types/superadminVaultAi";
import { VaultAiActionModal, type VaultAiAction } from "../VaultAiActionModal";
import { VaultAiStatusBadge } from "../vaultAiUi";
import { VaultAiResultsBlock } from "./VaultAiResultsBlock";
import { StudentVaultProctoringPhotos } from "../VaultProctoringPanel";

const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const SELECT = "rounded-control border border-border-subtle bg-elevated px-2.5 py-2 text-xs text-primary outline-none focus:border-accent-primary";

const ACTION_WORDS: Record<string, string> = { reset: "Reset", grant_attempt: "Attempt re-opened", scores: "Marks changed", qualified: "Marked qualified" };

function Marks({ scores }: { scores?: Record<string, number> | null }) {
  const safeScores = scores && typeof scores === "object" ? scores : {};
  return (
    <span className="inline-flex items-center gap-1">
      {["1", "2", "3"].map((set) => (
        <span key={set} className="rounded-lg bg-elevated px-2 py-1 font-mono text-2xs font-bold text-text-secondary ring-1 ring-inset ring-border-subtle">
          S{set} <span className="text-primary">{safeScores[set] !== undefined ? `${safeScores[set]}%` : "—"}</span>
        </span>
      ))}
    </span>
  );
}

const btn = "inline-flex items-center gap-1.5 rounded-control border border-border-strong bg-elevated px-3 py-1.5 text-2xs font-bold text-primary transition-colors hover:bg-surface-hover";

function StackCard({
  stackKey,
  stackName,
  row,
  onAction,
}: {
  stackKey: string;
  stackName: string;
  row: VaultAiQualificationRow | null;
  onAction: (action: VaultAiAction) => void;
}) {
  const history = row?.attempt_history ?? [];
  // The server refuses only a stack the student has not touched at all (Series 1, no marks, no history).
  const canReset = row !== null && (row.status !== "in_progress" || row.current_attempt > 1 || Object.keys(row.series_scores ?? {}).length > 0 || history.length > 0);
  const cycle = history.filter((a) => a.this_cycle);
  const older = history.filter((a) => !a.this_cycle);

  return (
    <section aria-label={stackName} className="rounded-panel border border-border-subtle bg-surface p-4 shadow-subtle">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-primary">{stackName}</h3>
          <p className="text-3xs text-text-muted">{row?.role_name ?? "Not started"}</p>
        </div>
        {row ? <VaultAiStatusBadge row={row} /> : <span className="rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-3xs font-bold text-text-muted">Not started</span>}
      </div>

      {row && (
        <div className="mt-3 space-y-2 text-xs text-text-secondary">
          {row.is_blocked && (
            <p>
              Failed all {row.max_attempts} series. Blocked until <strong className="text-primary">{fmt(row.cooldown_until)}</strong> — {row.cooldown_days_remaining} day{row.cooldown_days_remaining === 1 ? "" : "s"} to go.
            </p>
          )}
          {row.cooldown_over && <p>The 45-day block ended on {fmt(row.cooldown_until)}. The student can sit again without anyone doing anything.</p>}
          {row.status === "in_progress" && (
            <p>
              On <strong className="text-primary">Series {row.current_attempt}</strong> of {row.max_attempts} · {row.failed_attempts} failed so far.
            </p>
          )}
          {row.status === "qualified" && (
            <p className="flex flex-wrap items-center gap-1.5">
              Qualified on {fmt(row.qualified_at)} with <strong className="text-primary">{row.series_average}%</strong>
              {row.qualified_by_admin && (
                <span className="inline-flex items-center gap-1 rounded-full border border-accent-primary/30 bg-accent-primary/10 px-1.5 py-px text-3xs font-bold text-accent-primary">
                  <ShieldCheck className="h-2.5 w-2.5" aria-hidden /> set by a superadmin
                </span>
              )}
            </p>
          )}
          {(row.status === "in_progress" || row.status === "qualified") && Object.keys(row.series_scores ?? {}).length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-3xs font-bold uppercase tracking-wide text-text-muted">{row.status === "qualified" ? "Qualifying series" : "This series"}</span>
              <Marks scores={row.series_scores} />
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-3">
          <h4 className="mb-1.5 flex items-center gap-1.5 text-3xs font-bold uppercase tracking-wide text-text-muted">
            <History className="h-3 w-3" aria-hidden /> Failed attempts
          </h4>
          <ul className="divide-y divide-border-subtle rounded-control border border-border-subtle text-xs">
            {[...cycle, ...older].map((a) => (
              <li key={a.index} className={cn("flex flex-wrap items-center justify-between gap-2 px-3 py-2", !a.this_cycle && "opacity-60")}>
                <div>
                  <span className="font-semibold text-primary">Attempt {a.attempt}</span>
                  <span className="text-text-muted"> · {fmt(a.evaluated_at)}</span>
                  {!a.this_cycle && <span className="ml-1.5 text-3xs text-text-muted">(earlier cycle)</span>}
                  {a.edited_by_admin && <span className="ml-1.5 text-3xs font-bold text-accent-primary">corrected</span>}
                </div>
                <Marks scores={a.scores} />
                <span className={cn("font-mono font-bold", a.passed ? "text-status-success" : "text-status-danger")}>{Math.round(a.average)}%</span>
                <button type="button" onClick={() => onAction({ kind: "scores", stackKey, stackName, row: row!, attempt: a })} className={btn} aria-label={`Correct attempt ${a.attempt} of ${stackName}`}>
                  <PencilLine className="h-3 w-3" /> Correct
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {row && canReset && (
          <button
            type="button"
            onClick={() => onAction({ kind: "reset", stackKey, stackName, row })}
            className={cn(btn, row.is_blocked && "border-accent-primary bg-accent-primary text-white hover:bg-accent-primary-hover hover:text-white", row.status === "qualified" && "border-status-danger/30 bg-status-danger/10 text-status-danger hover:bg-status-danger/20")}
          >
            <RotateCcw className="h-3 w-3" /> {row.status === "qualified" ? "Take qualification back" : row.is_blocked ? "Give access again" : "Give 3 fresh attempts"}
          </button>
        )}
        {row && row.status !== "cooling_down" && (
          <button type="button" onClick={() => onAction({ kind: "scores", stackKey, stackName, row, attempt: null })} className={btn}>
            <PencilLine className="h-3 w-3" /> {row.status === "qualified" ? "Edit marks" : "Enter marks"}
          </button>
        )}
        {row?.status !== "qualified" && (
          <button type="button" onClick={() => onAction({ kind: "qualify", stackKey, stackName, row })} className={btn}>
            <BadgeCheck className="h-3 w-3" /> Mark qualified
          </button>
        )}
      </div>

      {row && (row.admin_log?.length ?? 0) > 0 && (
        <details className="mt-3 text-xs">
          <summary className="cursor-pointer text-3xs font-bold uppercase tracking-wide text-text-muted hover:text-primary">Done by hand ({row.admin_log!.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {row.admin_log!.map((entry, i) => (
              <li key={`${entry.at}-${i}`} className="rounded-control bg-elevated/60 px-3 py-2">
                <span className="font-semibold text-primary">{ACTION_WORDS[entry.action] ?? entry.action}</span>
                <span className="text-text-muted">
                  {" "}
                  · {entry.by} · {fmt(entry.at)}
                </span>
                <div className="text-text-muted">“{entry.reason}”</div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

const GATE_REASON: Record<string, (g: VaultAiStudentResponse["gate"]) => string> = {
  waiting_period: (g) => `Waiting period: ${g.days_remaining ?? "?"} of ${g.required_days ?? "?"} days still to go`,
  readiness: (g) => `Readiness ${g.readiness?.score ?? 0} — needs ${g.readiness?.required ?? 60}`,
  year_not_set: () => "Their college has not said which year they are in",
  year_not_offered: (g) => `${g.year_label ?? "This year"} is not offered the interview`,
};

/**
 * A student's whole Vault AI picture inside the Manage drawer, with the hand tools: the gate in front of the interview, every
 * stack they have touched (status, marks, failed attempts, what was done by hand) and, per stack, the actions that fit where they
 * stand. Each action opens its own short form over the drawer and answers with the student's picture as it now is, so what is on
 * screen is what the student will see.
 */
export function VaultAiSection({ userId, reload, triggerToast }: { userId: number; reload: () => Promise<void>; triggerToast: ToastTrigger }) {
  const [data, setData] = useState<VaultAiStudentResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [action, setAction] = useState<VaultAiAction | null>(null);
  const [extraStack, setExtraStack] = useState<string>("");
  const [grantingExtraChance, setGrantingExtraChance] = useState(false);
  const [sendingVaultCert, setSendingVaultCert] = useState(false);
  const [resendingLink, setResendingLink] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setData(await api.get<VaultAiStudentResponse>(`/superadmin/vault-ai/students/${userId}`));
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "Couldn't load this student's Vault AI Interview.");
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const done = (result: VaultAiStudentResponse, message: string) => {
    setData(result);
    setAction(null);
    triggerToast(message);
    // The drawer's own header (readiness, Vault status) may have moved too.
    void reload();
  };

  const handleGrantExtraChance = async () => {
    if (grantingExtraChance) return;
    setGrantingExtraChance(true);
    try {
      const res = await api.post<VaultAiStudentResponse & { extra_chance_meta?: { email_sent: boolean } }>(
        `/superadmin/vault-ai/students/${userId}/grant-extra-chance`,
        { reason: "Granted re-access & +1 extra Vault AI Interview chance from student drawer" }
      );
      done(res, res.extra_chance_meta?.email_sent ? "Re-access granted (+1 chance) & email sent!" : "Re-access granted (+1 extra chance)!");
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not grant extra chance.", "error");
    } finally {
      setGrantingExtraChance(false);
    }
  };

  const handleSendVaultCertificate = async () => {
    if (sendingVaultCert) return;
    setSendingVaultCert(true);
    try {
      const res = await api.post<{ message: string }>(`/superadmin/vault-ai/students/${userId}/send-certificate`, {});
      triggerToast(res.message);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not send Vault AI certificate.", "error");
    } finally {
      setSendingVaultCert(false);
    }
  };

  const handleResendInterviewLink = async () => {
    if (resendingLink || !data?.mellow_vault_invite?.eligible) return;
    setResendingLink(true);
    try {
      const res = await api.post<VaultAiStudentResponse & { message?: string }>(
        `/superadmin/vault-ai/students/${userId}/resend-interview-link`,
        {}
      );
      done(res, res.message ?? "Vault AI Interview link re-sent.");
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not re-send Vault AI Interview link.", "error");
    } finally {
      setResendingLink(false);
    }
  };

  const rows = data?.qualifications ?? [];
  const taken = new Set(rows.map((r) => r.stack_key));
  const addable = data?.stacks.filter((s) => !taken.has(s.key)) ?? [];
  const extra = data?.stacks.find((s) => s.key === extraStack) ?? null;

  const gate = data?.gate;
  const unlockable = !!gate && gate.state === "locked" && gate.reasons.every((r) => r === "waiting_period" || r === "readiness");

  return (
    <div className="space-y-4">
      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-control border border-status-danger/30 bg-status-danger/10 p-3 text-xs text-status-danger">
          <span>{loadError}</span>
          <button type="button" onClick={() => void load()} className="font-bold hover:underline">
            Retry
          </button>
        </div>
      )}
      {!data && !loadError && <div className="h-40 animate-pulse rounded-panel bg-elevated" aria-busy="true" />}

      {data && gate && (
        <>
          {/* Disqualified Proctoring Notice */}
          {data.student.vault_ai_disqualified_at && (
            <div
              role="alert"
              className="rounded-panel border-2 border-status-danger/50 bg-status-danger/10 p-4 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-status-danger">
                  <Ban className="h-4 w-4" /> Disqualified from Vault AI Interview
                  <span className="rounded-full bg-status-danger/20 px-2 py-0.5 text-[10px] font-black uppercase">
                    Revoked
                  </span>
                </div>
                <span className="text-[11px] text-text-muted">on {fmt(data.student.vault_ai_disqualified_at)}</span>
              </div>
              {data.student.vault_ai_disqualified_reason && (
                <p className="text-primary font-medium leading-relaxed">
                  <strong>Finding:</strong> {data.student.vault_ai_disqualified_reason}
                </p>
              )}
              <div className="pt-1">
                <button
                  type="button"
                  disabled={grantingExtraChance}
                  onClick={() => void handleGrantExtraChance()}
                  className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-50"
                >
                  {grantingExtraChance ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                  Grant Re-Access &amp; +1 Extra Chance (+ Email)
                </button>
              </div>
            </div>
          )}

          {data.mellow_vault_invite && (
            <div
              className={cn(
                "flex flex-wrap items-center justify-between gap-3 rounded-panel border px-4 py-3 text-xs",
                data.mellow_vault_invite.eligible
                  ? "border-indigo-500/30 bg-indigo-500/[0.06]"
                  : "border-border-subtle bg-elevated/40"
              )}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-accent-primary shrink-0" />
                  <span className="font-bold text-primary">
                    Mellow Vault AI Interview Link ({data.mellow_vault_invite.profile_percent}%)
                  </span>
                  {data.mellow_vault_invite.eligible ? (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                      Eligible (&ge;{data.mellow_vault_invite.threshold}%)
                    </span>
                  ) : (
                    <span className="rounded-full bg-elevated px-2 py-0.5 text-3xs font-semibold text-text-muted ring-1 ring-inset ring-border-subtle">
                      Not Eligible
                    </span>
                  )}
                </div>
                <p className="text-2xs text-text-muted">
                  {data.mellow_vault_invite.eligible
                    ? [
                        data.mellow_vault_invite.stack_name ? `Track: ${data.mellow_vault_invite.stack_name}` : null,
                        data.mellow_vault_invite.reminded_at
                          ? `Last sent: ${formatPushTimestamp(data.mellow_vault_invite.reminded_at)?.combined ?? fmt(data.mellow_vault_invite.reminded_at)} (${data.mellow_vault_invite.reminder_count}x)`
                          : data.mellow_vault_invite.invite_sent_at
                            ? `Invited: ${formatPushTimestamp(data.mellow_vault_invite.invite_sent_at)?.combined ?? fmt(data.mellow_vault_invite.invite_sent_at)}`
                            : "Ready to send invite link",
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : data.mellow_vault_invite.ineligible_reason ?? "Requires 90%+ Mellow Vault profile."}
                </p>
              </div>
              {data.mellow_vault_invite.eligible && (
                <button
                  type="button"
                  disabled={resendingLink}
                  onClick={() => void handleResendInterviewLink()}
                  className="inline-flex items-center gap-1.5 rounded-control bg-indigo-600 px-3 py-1.5 text-2xs font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-50"
                >
                  {resendingLink ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>Resend Interview Link</span>
                </button>
              )}
            </div>
          )}

          {!data.student.vault_ai_disqualified_at && rows.some((r) => r.status === "qualified") && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-emerald-500/30 bg-emerald-500/[0.06] px-4 py-2.5 text-xs">
              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                Candidate qualified on Vault AI Interview — ready to send verified certificate.
              </span>
              <button
                type="button"
                disabled={sendingVaultCert}
                onClick={() => void handleSendVaultCertificate()}
                className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3 py-1.5 text-2xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {sendingVaultCert ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Award className="h-3.5 w-3.5" />}
                Send Vault Certificate
              </button>
            </div>
          )}

          {/* Detailed Blocked Diagnostic Alert Card */}
          {(data.block_details?.is_blocked || data.student.is_blocked || rows.some((r) => r.is_blocked)) && (
            <div
              role="alert"
              className="rounded-panel border-2 border-status-danger/40 bg-status-danger/[0.06] p-4 text-xs shadow-md space-y-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-status-danger/15 text-status-danger border border-status-danger/30 shadow-sm">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-status-danger">
                        {data.block_details?.primary_trigger?.title ?? "Candidate Blocked from Vault AI Interview"}
                      </span>
                      <span className="rounded-full bg-status-danger/20 border border-status-danger/30 px-2 py-0.5 text-3xs font-black uppercase tracking-wider text-status-danger">
                        {data.block_details?.primary_trigger?.severity ?? "Blocked"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-primary font-medium leading-relaxed max-w-2xl">
                      {data.block_details?.primary_trigger?.message ??
                        data.block_details?.summary_message ??
                        data.student.blocked_reason ??
                        "This candidate has been locked out of the Vault AI Interview due to proctoring policy enforcement or exhausted attempts."}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAction({ kind: "reinstate_proctoring" })}
                  className="inline-flex items-center gap-1.5 shrink-0 rounded-control bg-status-danger px-4 py-2 text-xs font-bold text-white shadow hover:bg-status-danger/90 transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" /> Reinstate Proctoring & Unblock
                </button>
              </div>

              {/* Proctoring Violation Breakdown Details */}
              {data.block_details?.proctoring_lock && (
                <div className="rounded-control border border-status-danger/25 bg-surface/90 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-2xs">
                    <span className="font-bold uppercase tracking-wider text-status-danger flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" /> Proctoring Session #{data.block_details.proctoring_lock.session_id} Terminated
                    </span>
                    <span className="text-text-muted font-mono">
                      Locked at: {fmt(data.block_details.proctoring_lock.locked_at)} · {data.block_details.proctoring_lock.violation_count} strikes recorded
                    </span>
                  </div>

                  {data.block_details.proctoring_lock.violations.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-3xs font-bold uppercase tracking-wide text-text-muted">Recorded Violations in Attempt:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {data.block_details.proctoring_lock.violations.map((v) => (
                          <span
                            key={v.id}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md px-2 py-1 text-3xs font-medium border",
                              v.type === "phone_detected" || v.type === "face_mismatch"
                                ? "bg-status-danger/15 border-status-danger/30 text-status-danger font-bold"
                                : "bg-elevated border-border-subtle text-text-secondary"
                            )}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-status-danger" />
                            {v.label}
                            {v.occurred_at && (
                              <span className="text-text-muted ml-0.5">
                                ({new Date(v.occurred_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })})
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Series Cooldown Breakdown */}
              {data.block_details?.cooldowns && data.block_details.cooldowns.length > 0 && (
                <div className="rounded-control border border-status-warning/30 bg-status-warning/10 p-3 text-xs text-text-secondary space-y-1">
                  <p className="font-bold text-status-warning flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Series Cooldown Restrictions:
                  </p>
                  {data.block_details.cooldowns.map((c) => (
                    <p key={c.stack_key} className="text-2xs">
                      • <strong>{c.stack_name}</strong>: Blocked until <strong className="text-primary">{fmt(c.cooldown_until)}</strong> ({c.days_remaining} day{c.days_remaining === 1 ? "" : "s"} left) after failing all {c.max_attempts} attempts.
                    </p>
                  ))}
                </div>
              )}

              {/* Account Block Breakdown */}
              {data.block_details?.account_block && (
                <div className="rounded-control border border-border-subtle bg-elevated/70 p-2.5 text-2xs text-text-muted flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Account Status:</strong> Blocked {data.block_details.account_block.blocked_by ? `by ${data.block_details.account_block.blocked_by}` : ""}
                    {data.block_details.account_block.blocked_at ? ` on ${fmt(data.block_details.account_block.blocked_at)}` : ""}
                  </span>
                  {data.block_details.account_block.reason && (
                    <span className="italic text-primary">“{data.block_details.account_block.reason}”</span>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-panel border border-border-subtle bg-elevated/50 p-3.5 sm:col-span-2">
              <div className="text-3xs font-bold uppercase tracking-wide text-text-muted">Access to the interview</div>
              <div className={cn("mt-1 text-sm font-extrabold", gate.state === "open" ? "text-status-success" : gate.state === "locked" ? "text-status-warning" : "text-text-muted")}>
                {gate.state === "open" ? "Open" : gate.state === "locked" ? "Locked" : "Not offered"}
                {gate.audience === "direct" && gate.state === "open" && <span className="ml-2 text-3xs font-semibold text-text-muted">independent student — always open</span>}
              </div>
              {gate.reasons.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-xs text-text-secondary">
                  {gate.reasons.map((r) => (
                    <li key={r}>• {GATE_REASON[r]?.(gate) ?? r}</li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {unlockable && (
                  <button type="button" onClick={() => setAction({ kind: "unlock" })} className={btn}>
                    <LockOpen className="h-3 w-3" /> Open it now
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAction({ kind: "reinstate_proctoring" })}
                  className={cn(
                    btn,
                    data.student.is_blocked || rows.some((r) => r.is_blocked)
                      ? "border-status-danger bg-status-danger/10 text-status-danger hover:bg-status-danger/20"
                      : "border-accent-primary/30 text-accent-primary hover:bg-accent-primary/10"
                  )}
                >
                  <ShieldCheck className="h-3 w-3" /> Reinstate Proctoring / Re-grant Access
                </button>
                {!data.student.vault_ai_disqualified_at && (
                  <button
                    type="button"
                    onClick={() => setAction({ kind: "disqualify" })}
                    className={cn(btn, "border-status-danger/40 bg-status-danger/10 text-status-danger hover:bg-status-danger/20")}
                  >
                    <Ban className="h-3 w-3" /> Disqualify from Vault AI &amp; Email
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAction({ kind: "reset_all" })}
                  className={cn(btn, "border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300")}
                >
                  <RotateCcw className="h-3 w-3" /> Reset Entire Vault AI (2 Fresh Stacks)
                </button>
              </div>

              {data.stack_quota && (
                <div
                  data-testid="superadmin-vault-stack-quota"
                  className="mt-3 rounded-lg border border-border-subtle bg-surface/80 p-3 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-primary">
                      <Layers className="h-3.5 w-3.5 text-accent-primary" />
                      <span>
                        Tech Stack Quota: {data.stack_quota.used_count} / {data.stack_quota.max_stacks} stacks used
                      </span>
                      {data.stack_quota.extra_stacks > 0 && (
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                          +{data.stack_quota.extra_stacks} Extra
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAction({ kind: "grant_stacks", defaultSlots: 1 })}
                        className={cn(btn, "border-indigo-500/30 text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-300")}
                      >
                        <Plus className="h-3 w-3" /> Re-give 1 Stack Access
                      </button>
                      <button
                        type="button"
                        onClick={() => setAction({ kind: "grant_stacks", defaultSlots: 2 })}
                        className={cn(btn, "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300")}
                      >
                        <Plus className="h-3 w-3" /> Re-give 2 Stack Access
                      </button>
                    </div>
                  </div>
                  {data.stack_quota.attempted_stacks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 text-[11px] text-text-secondary">
                      {data.stack_quota.attempted_stacks.map((st) => (
                        <span
                          key={st.stack_key}
                          className="rounded-md border border-border-subtle bg-elevated px-2 py-0.5 font-medium"
                        >
                          {st.stack_name}:{" "}
                          <strong className="text-primary">
                            {st.average !== null ? `${st.average}%` : "In progress"}
                          </strong>{" "}
                          ({st.status.replace("_", " ")})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="rounded-panel border border-border-subtle bg-elevated/50 p-3.5">
              <div className="text-3xs font-bold uppercase tracking-wide text-text-muted">Readiness</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-primary">{data.readiness.score}</div>
              <div className="text-3xs text-text-muted">
                {data.readiness.overridden ? "set by hand" : data.readiness.tier}
                {data.vault && ` · Vault: ${data.vault.is_eligible ? "eligible" : "not eligible"}`}
              </div>
            </div>
          </div>

          <VaultAiResultsBlock studentId={userId} refreshKey={data} triggerToast={triggerToast} />

          <StudentVaultProctoringPhotos
            studentId={userId}
            refreshKey={data}
            onDisqualified={() => {
              triggerToast("Student disqualified from Vault AI Interview, score set to 0, and email sent.");
              void load();
              void reload();
            }}
            onPhotosChanged={() => {
              triggerToast("Proctoring snapshots updated.", "success");
              void load();
            }}
          />

          {rows.length === 0 && !extra && <p className="rounded-control border border-dashed border-border-subtle p-4 text-center text-xs text-text-muted">This student has not started any Vault AI Interview yet.</p>}

          {rows.map((row) => (
            <StackCard key={row.id} stackKey={row.stack_key} stackName={row.stack_name} row={row} onAction={setAction} />
          ))}
          {extra && <StackCard stackKey={extra.key} stackName={extra.name} row={null} onAction={setAction} />}

          {addable.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
              <Plus className="h-3.5 w-3.5 text-text-muted" aria-hidden />
              <label htmlFor="vault-ai-extra-stack" className="text-xs font-semibold text-text-secondary">
                Work on another stack
              </label>
              <select id="vault-ai-extra-stack" value={extraStack} onChange={(e) => setExtraStack(e.target.value)} className={cn(SELECT, "max-w-full")}>
                <option value="">Choose a stack…</option>
                {addable.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.role} — {s.name}
                    {s.live ? "" : " (not open yet)"}
                  </option>
                ))}
              </select>
            </div>
          )}
        </>
      )}

      {action && data && <VaultAiActionModal studentId={userId} studentName={data.student.name} action={action} onClose={() => setAction(null)} onDone={done} />}
    </div>
  );
}
