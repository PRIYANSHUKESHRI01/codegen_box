<?php

namespace App\Services\Vault;

use App\Enums\NotificationType;
use App\Mail\VaultExtraChanceMail;
use App\Mail\VaultProctoringDisqualificationMail;
use App\Models\ActivityLog;
use App\Models\Certificate;
use App\Models\GeneratedReport;
use App\Models\IntegritySession;
use App\Models\Interview;
use App\Models\InterviewProctoringSession;
use App\Models\InterviewProctoringViolation;
use App\Models\InterviewResponse;
use App\Models\InterviewSession;
use App\Models\User;
use App\Models\VaultAiResult;
use App\Models\VaultInterviewQualification;
use App\Models\VaultPhonePairSession;
use App\Models\VaultProctoringPhoto;
use App\Models\VaultProfile;
use App\Models\VaultScoreTransfer;
use App\Services\NotificationService;
use App\Services\ScoreLedger;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * What a superadmin can do to a student's Vault AI Interview qualification by hand, one stack at a time:
 *
 *   reset          give the student their three attempts again (ends a 45-day block; on a qualified student it takes the
 *                  qualification back). A fresh start: nothing of the old cycle can leak into the new one.
 *   setScores      correct the marks of the series the student is sitting, or of a past attempt. The same pass / fail / cooldown
 *                  rules as the live flow decide what the new marks mean (VaultInterviewQualificationService::evaluateSeries),
 *                  so correcting a failed attempt up to 60% qualifies the student, exactly as sitting it would have.
 *   markQualified  qualify the student outright, at a chosen average.
 *   unlockAccess   open the interview itself for a student still waiting out the gate (waiting period / readiness line).
 *
 * Every action needs a reason, is written to the qualification's own log and to the platform audit log, and tells the student
 * when it changes what they can do.
 */
class VaultQualificationAdminService
{
    private const LOG_LIMIT = 40;

    public function __construct(
        private readonly VaultInterviewQualificationService $qualifications,
        private readonly VaultService $vault,
    ) {}

    public function reset(User $user, string $stackKey, User $admin, string $reason): VaultInterviewQualification
    {
        $this->qualifications->getOrCreateQualification($user, $stackKey);

        $qual = DB::transaction(function () use ($user, $stackKey, $admin, $reason) {
            $qual = $this->lock($user, $stackKey);
            $was = $qual->status;

            if ($qual->status === VaultInterviewQualification::STATUS_IN_PROGRESS
                && (int) $qual->current_attempt === 1
                && ($qual->series_scores ?? []) === []
                && ($qual->attempt_history ?? []) === []) {
                throw new HttpException(422, 'This student has not used any attempts on this stack, so there is nothing to reset.');
            }

            $this->freshStart($qual);
            $this->log($qual, $admin, 'reset', $reason, ['from' => $was]);
            $qual->save();

            if ($was === VaultInterviewQualification::STATUS_QUALIFIED) {
                $this->vault->revokeAiInterviewQualification($user, $this->remainingQualification($user, $qual));
            }

            $this->resyncLedger($user);

            return $qual;
        });

        $this->audit($admin, $user, $qual, 'reset', $reason);
        // The qualification forgets the series that qualified the student; the results ledger keeps it (flagged as reset).
        $this->qualifications->refreshLedger($qual);

        $this->tell(
            $user,
            $this->stackName($stackKey).' — a fresh start',
            'The AptRun team has reset your Vault AI Interview for this stack. You have all 3 attempts again — open it whenever you are ready.',
            '/dashboard/vault-interviews',
        );

        return $qual->refresh();
    }

    /**
     * Gives a student access to re-attempt a specific series (e.g. Series 3 when they failed 3 attempts and were blocked),
     * clearing cooldown and marks for that series while keeping prior history.
     */
    public function reopenAttempt(User $user, string $stackKey, User $admin, string $reason, ?int $targetAttempt = null): VaultInterviewQualification
    {
        $this->qualifications->getOrCreateQualification($user, $stackKey);

        $qual = DB::transaction(function () use ($user, $stackKey, $admin, $reason, $targetAttempt) {
            $qual = $this->lock($user, $stackKey);
            $was = $qual->status;

            $attempt = $targetAttempt !== null
                ? max(1, min(VaultInterviewQualification::MAX_ATTEMPTS, (int) $targetAttempt))
                : max(1, min(VaultInterviewQualification::MAX_ATTEMPTS, (int) $qual->current_attempt));

            $qual->status = VaultInterviewQualification::STATUS_IN_PROGRESS;
            $qual->cooldown_until = null;
            $qual->current_attempt = $attempt;
            $qual->active_series_id = "{$qual->role_key}-{$qual->stack_key}-series-{$attempt}";
            $qual->series_scores = [];
            $qual->series_average = null;
            $qual->attempt_offset = (int) $qual->attempt_offset + 1;

            if ($was === VaultInterviewQualification::STATUS_QUALIFIED) {
                $qual->qualified_at = null;
                $qual->qualified_by_admin_id = null;
                $this->vault->revokeAiInterviewQualification($user, $this->remainingQualification($user, $qual));
            }

            $this->log($qual, $admin, 'grant_attempt', $reason, [
                'attempt' => $attempt,
                'mode' => 'single_attempt',
                'from' => $was,
            ]);

            $qual->save();
            $this->resyncLedger($user);

            return $qual;
        });

        $this->audit($admin, $user, $qual, 'grant_attempt', $reason, ['attempt' => $qual->current_attempt]);
        $this->qualifications->refreshLedger($qual);

        $this->tell(
            $user,
            $this->stackName($stackKey)." — Series {$qual->current_attempt} re-opened",
            "The AptRun team has given you access to re-attempt Series {$qual->current_attempt}. You can sit the interview whenever you are ready.",
            '/dashboard/vault-interviews',
        );

        return $qual->refresh();
    }

    public function resetOrGrant(User $user, string $stackKey, User $admin, string $reason, string $mode = 'full_reset', ?int $targetAttempt = null): VaultInterviewQualification
    {
        if ($mode === 'single_attempt' || $mode === 'retry_attempt') {
            return $this->reopenAttempt($user, $stackKey, $admin, $reason, $targetAttempt);
        }

        return $this->reset($user, $stackKey, $admin, $reason);
    }

    /**
     * @param  array<int|string, int|float|string|null>  $scores  set number (1-3) => percent; only the sets being changed
     * @param  int|null  $historyIndex  correct that past attempt (its position in the attempt history) instead of the series being sat
     */
    public function setScores(User $user, string $stackKey, array $scores, User $admin, string $reason, ?int $historyIndex = null): VaultInterviewQualification
    {
        $scores = $this->cleanScores($scores);
        $this->qualifications->getOrCreateQualification($user, $stackKey);
        $profile = null;
        $outcome = null;

        $qual = DB::transaction(function () use ($user, $stackKey, $scores, $admin, $reason, $historyIndex, &$profile, &$outcome) {
            $qual = $this->lock($user, $stackKey);
            $before = $qual->status;

            if ($historyIndex !== null) {
                $profile = $this->correctPastAttempt($qual, $historyIndex, $scores, $admin);
            } elseif ($qual->status === VaultInterviewQualification::STATUS_COOLING_DOWN) {
                throw new HttpException(422, 'This student is blocked. Correct the marks of one of their past attempts, or give them access again first.');
            } elseif ($qual->status === VaultInterviewQualification::STATUS_QUALIFIED) {
                $profile = $this->correctQualifyingSeries($qual, $scores);
            } else {
                $merged = $qual->series_scores ?? [];
                foreach ($scores as $set => $value) {
                    $merged[(string) $set] = $value;
                }
                $qual->series_scores = $merged;
                $profile = $this->qualifications->evaluateSeries($qual);
            }

            $outcome = $this->outcome($before, $qual);
            $this->log($qual, $admin, 'scores', $reason, [
                'scores' => $scores,
                'past_attempt' => $historyIndex,
                'result' => $outcome,
            ]);
            $qual->save();
            $this->resyncLedger($user);

            return $qual;
        });

        $this->audit($admin, $user, $qual, 'scores', $reason, ['scores' => $scores, 'result' => $outcome]);
        $this->qualifications->refreshLedger($qual);

        if ($outcome === 'qualified') {
            $this->tellQualified($user, $qual, $profile);
        } elseif ($outcome === 'blocked') {
            $this->tell($user, $this->stackName($stackKey).' — result updated', 'Your Vault AI Interview marks were reviewed by the AptRun team. Open the interview to see where you stand.', '/dashboard/vault-interviews');
        }

        return $qual->refresh();
    }

    /** Qualifies the student at this series average, whatever they have scored so far. */
    public function markQualified(User $user, string $stackKey, float $average, User $admin, string $reason): VaultInterviewQualification
    {
        $average = round(max(VaultInterviewQualification::PASSING_THRESHOLD, min(100, $average)), 2);
        $this->qualifications->getOrCreateQualification($user, $stackKey);
        $profile = null;

        $qual = DB::transaction(function () use ($user, $stackKey, $average, $admin, $reason, &$profile) {
            $qual = $this->lock($user, $stackKey);

            if ($qual->isQualified()) {
                throw new HttpException(422, 'This student is already qualified in this stack.');
            }

            $was = $qual->status;
            $mark = (int) round($average);
            $qual->status = VaultInterviewQualification::STATUS_QUALIFIED;
            $qual->qualified_at = Carbon::now();
            $qual->qualified_by_admin_id = $admin->id;
            $qual->cooldown_until = null;
            $qual->series_scores = ['1' => $mark, '2' => $mark, '3' => $mark];
            $qual->series_average = $average;
            $qual->current_attempt = max(1, min((int) $qual->current_attempt, VaultInterviewQualification::MAX_ATTEMPTS));
            $qual->active_series_id = "{$qual->role_key}-{$qual->stack_key}-series-{$qual->current_attempt}";
            // Anything the student had half-way through belongs to the series that no longer applies.
            $qual->attempt_offset = (int) $qual->attempt_offset + 1;

            $this->log($qual, $admin, 'qualified', $reason, ['average' => $average, 'from' => $was]);
            $qual->save();

            app(ScoreLedger::class)->vaultAi((int) $qual->user_id, $average);

            $profile = $this->vault->applyAiInterviewQualification(
                $user, $qual->stack_key, $qual->role_key, $average, array_map('intval', $qual->series_scores), (int) $qual->current_attempt, override: true
            );

            return $qual;
        });

        $this->audit($admin, $user, $qual, 'qualified', $reason, ['average' => $average]);
        $this->qualifications->refreshLedger($qual);
        $this->tellQualified($user, $qual, $profile);

        return $qual->refresh();
    }

    /**
     * Opens the Vault AI Interview for a student still inside the waiting period or below the readiness line. Written exactly as
     * the system writes a first unlock (users.vault_ai_unlocked_at), so it is kept and nothing later undoes it.
     */
    public function unlockAccess(User $user, User $admin, string $reason): void
    {
        DB::table('users')->where('id', $user->id)->whereNull('vault_ai_unlocked_at')->update(['vault_ai_unlocked_at' => now()]);
        Cache::forget("vault-ai-access:readiness:{$user->id}");

        ActivityLog::record($admin, 'Unlocked the Vault AI Interview for a student', 'Vault AI Interview', $user->name, [
            'user_id' => $user->id,
            'reason' => $reason,
        ]);

        $this->tell($user, 'Vault AI Interview unlocked', 'The AptRun team has opened the Vault AI Interview for you. You can start whenever you are ready.', '/dashboard/vault-interviews');
    }

    /**
     * Grants 1 or 2 additional Vault AI tech-stack interview slots beyond the strict 2-stack student limit.
     *
     * @return array<string, mixed>
     */
    public function grantStackAccess(User $user, int $slots, User $admin, string $reason): array
    {
        if (! in_array($slots, [1, 2], true)) {
            throw new HttpException(422, 'Superadmin can grant either 1 or 2 Vault AI tech-stack interview slots per action.');
        }

        $updatedStudent = DB::transaction(function () use ($user, $slots, $admin, $reason) {
            $locked = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $currentExtra = max(0, (int) ($locked->vault_ai_extra_stacks ?? 0));
            $locked->forceFill([
                'vault_ai_extra_stacks' => $currentExtra + $slots,
            ])->save();

            ActivityLog::record($admin, "Granted +{$slots} Vault AI stack interview access", 'Vault AI Interview', $locked->name, [
                'user_id' => $locked->id,
                'slots_granted' => $slots,
                'total_extra_stacks' => $locked->vault_ai_extra_stacks,
                'reason' => $reason,
            ]);

            return $locked->fresh();
        });

        $plural = $slots === 1 ? 'slot' : 'slots';
        $this->tell(
            $updatedStudent,
            "Additional Vault AI stack access (+{$slots})",
            "The AptRun team has granted you +{$slots} extra Vault AI Interview tech stack {$plural}. Reason: {$reason}",
            '/dashboard/vault-interviews'
        );

        return $this->qualifications->stackQuotaSummary($updatedStudent);
    }

    /**
     * Disqualify a student from the Vault AI Interview after proctoring photograph review:
     * revokes qualifications & Mellow Vault eligibility, locks proctoring, expires QR pairs,
     * and emails the candidate immediately.
     *
     * @return array<string, mixed>
     */
    public function disqualifyForMisconduct(
        User $user,
        User $admin,
        string $reason,
        ?int $interviewSessionId = null,
        ?string $stackKey = null,
        ?string $customMessage = null,
    ): array {
        $resolvedStackName = $stackKey ? $this->stackName($stackKey) : null;
        $resolvedInterviewTitle = null;

        $touchedQuals = DB::transaction(function () use (
            $user,
            $admin,
            $reason,
            $interviewSessionId,
            $stackKey,
            $customMessage,
            &$resolvedStackName,
            &$resolvedInterviewTitle,
        ) {
            $lockedStudent = User::whereKey($user->id)->lockForUpdate()->firstOrFail();

            $lockedStudent->forceFill([
                'vault_ai_disqualified_at' => now(),
                'vault_ai_disqualified_reason' => $reason,
                'vault_ai_disqualified_by' => $admin->id,
                'vault_ai_score' => 0,
                'vault_ai_scored_at' => now(),
            ])->save();

            // Zero composite scores across the student's Vault AI interview sessions (and lock/expire requested session + QR links)
            $vaultSessionsQuery = InterviewSession::with(['proctoringSession', 'interview'])
                ->where('user_id', $lockedStudent->id)
                ->whereHas('interview', fn ($q) => $q->where('interview_type', 'vault_qualification'));
            if ($interviewSessionId !== null) {
                $targetSession = (clone $vaultSessionsQuery)->where('id', $interviewSessionId)->first();
                if ($targetSession) {
                    $resolvedInterviewTitle = $targetSession->interview?->title;
                    $resolvedStackName ??= isset($targetSession->interview?->practice_config['stack_key'])
                        ? $this->stackName((string) $targetSession->interview->practice_config['stack_key'])
                        : null;
                    if ($targetSession->proctoringSession && ! $targetSession->proctoringSession->isLocked()) {
                        $targetSession->proctoringSession->update([
                            'status' => InterviewProctoringSession::STATUS_LOCKED,
                            'locked_at' => now(),
                        ]);
                    }
                    VaultPhonePairSession::expireAllForInterview(
                        $targetSession->id,
                        $lockedStudent->id,
                        $targetSession->interview_id
                    );
                }
            }
            $vaultSessionsQuery->update(['composite_score_percent' => 0]);

            // Zero scores across Vault AI qualifications & results ledger (disqualified => score 0 everywhere)
            $zeroScores = ['1' => 0, '2' => 0, '3' => 0];
            $quals = VaultInterviewQualification::where('user_id', $lockedStudent->id)->lockForUpdate()->get();

            foreach ($quals as $qual) {
                $was = $qual->status;
                if ($stackKey === null || $qual->stack_key === $stackKey) {
                    $resolvedStackName ??= $this->stackName($qual->stack_key);
                }
                $zeroHistory = array_map(function (array $entry) use ($zeroScores) {
                    $entry['scores'] = $zeroScores;
                    $entry['average'] = 0.0;
                    $entry['passed'] = false;

                    return $entry;
                }, $qual->attempt_history ?? []);

                $qual->status = VaultInterviewQualification::STATUS_DISQUALIFIED;
                $qual->series_scores = $zeroScores;
                $qual->series_average = 0.0;
                $qual->qualified_at = null;
                $qual->attempt_history = $zeroHistory;
                $this->log($qual, $admin, 'disqualified', $reason, array_filter([
                    'from' => $was,
                    'score_reset_to' => 0,
                    'custom_message' => $customMessage,
                ], fn ($v) => $v !== null));
                $qual->save();
            }

            // Force any existing VaultAiResult ledger rows to 0 and clear cached PDF reports
            VaultAiResult::where('user_id', $lockedStudent->id)->update([
                'best_average' => 0,
                'last_average' => 0,
                'best_scores' => json_encode($zeroScores),
                'last_scores' => json_encode($zeroScores),
                'status' => VaultInterviewQualification::STATUS_DISQUALIFIED,
                'ever_qualified' => false,
                'disqualified_at' => now(),
                'disqualification_reason' => $reason,
                'disqualified_by' => $admin->id,
                'report_id' => null,
                'report_generated_at' => null,
            ]);

            // Withdraw Vault AI Interview qualification from Mellow Vault profile immediately & lock score ledger at 0
            $freshStudent = $lockedStudent->fresh();
            $this->vault->revokeAiInterviewQualification($freshStudent, null);
            $this->vault->accountStateChanged($freshStudent);
            app(ScoreLedger::class)->vaultAiExact($freshStudent->id, 0.0);

            // Also revoke any previously issued Vault AI certificates cleanly so a disqualified candidate holds no active badge
            if (\Illuminate\Support\Facades\Schema::hasTable('certificates')) {
                Certificate::query()
                    ->where('user_id', $lockedStudent->id)
                    ->where('category', Certificate::CATEGORY_VAULT)
                    ->where('status', Certificate::STATUS_ACTIVE)
                    ->update([
                        'status' => Certificate::STATUS_REVOKED,
                        'revoked_at' => now(),
                        'revoked_reason' => 'Vault AI Interview Disqualification: '.$reason,
                    ]);
            }

            Cache::forget("vault-ai-access:readiness:{$lockedStudent->id}");

            ActivityLog::record($admin, 'Disqualified student from Vault AI Interview after proctoring audit', 'Vault AI Interview', $lockedStudent->name, array_filter([
                'user_id' => $lockedStudent->id,
                'interview_session_id' => $interviewSessionId,
                'stack_key' => $stackKey,
                'reason' => $reason,
                'custom_message' => $customMessage,
            ], fn ($v) => $v !== null));

            return $quals;
        });

        foreach ($touchedQuals as $q) {
            $this->qualifications->refreshLedger($q);
        }

        // Send in-app notification & immediate disqualification email
        try {
            app(NotificationService::class)->notify(
                $user,
                NotificationType::VaultActivity,
                'Disqualified from Vault AI Interview',
                "Your Vault AI Interview qualification has been revoked after dual-camera proctoring review. Reason: {$reason}",
                [
                    'url' => '/dashboard/vault-interviews',
                    'severity' => 'error',
                    'group_key' => 'vault.disqualified:'.$user->id.':'.now()->timestamp,
                ]
            );
        } catch (\Throwable $e) {
            report($e);
        }

        $emailSent = false;
        if (! empty($user->email)) {
            try {
                Mail::to($user->email)->send(new VaultProctoringDisqualificationMail(
                    user: $user->fresh(),
                    reason: $reason,
                    stackName: $resolvedStackName,
                    interviewTitle: $resolvedInterviewTitle,
                    reviewedAtLabel: now()->format('d M Y, h:i A T'),
                    customMessage: $customMessage,
                ));
                $emailSent = true;
            } catch (\Throwable $e) {
                Log::warning('Failed sending Vault proctoring disqualification email: '.$e->getMessage(), [
                    'user_id' => $user->id,
                ]);
            }
        }

        return [
            'email_sent' => $emailSent,
            'score' => 0,
            'disqualified_at' => now()->toIso8601String(),
        ];
    }

    /**
     * Reinstate a disqualified or locked student and grant +1 extra Vault AI Interview access chance,
     * notifying them via dashboard bell and sending an encouraging official re-access email.
     *
     * @return array<string, mixed>
     */
    public function grantReaccessAndExtraChance(
        User $user,
        User $admin,
        string $reason,
        ?string $stackKey = null,
        ?string $customNote = null,
    ): array {
        $resolvedStackName = $stackKey ? $this->stackName($stackKey) : null;

        $outcome = DB::transaction(function () use ($user, $admin, $reason, $stackKey, $customNote, &$resolvedStackName): array {
            $lockedStudent = User::whereKey($user->id)->lockForUpdate()->firstOrFail();

            $newExtraStacks = max(0, (int) ($lockedStudent->vault_ai_extra_stacks ?? 0)) + 1;

            $lockedStudent->forceFill([
                'vault_ai_disqualified_at' => null,
                'vault_ai_disqualified_reason' => null,
                'vault_ai_disqualified_by' => null,
                'vault_ai_extra_stacks' => $newExtraStacks,
                'vault_ai_unlocked_at' => $lockedStudent->vault_ai_unlocked_at ?? now(),
                'is_blocked' => false,
                'blocked_at' => null,
                'blocked_by' => null,
                'blocked_reason' => null,
            ])->save();

            // Reinstate any locked InterviewProctoringSession rows
            $sessions = InterviewSession::where('user_id', $lockedStudent->id)->get();
            foreach ($sessions as $sess) {
                $ps = $sess->proctoringSession;
                if ($ps && $ps->isLocked()) {
                    $ps->update([
                        'status' => InterviewProctoringSession::STATUS_ACTIVE,
                        'locked_at' => null,
                        'violation_count' => 0,
                    ]);
                }
            }

            // Reinstate locked IntegritySessions
            IntegritySession::where('user_id', $lockedStudent->id)
                ->where('status', IntegritySession::STATUS_LOCKED)
                ->update([
                    'status' => IntegritySession::STATUS_ACTIVE,
                    'last_incident_at' => null,
                ]);

            // Reset disqualified or cooling-down qualifications so they can retry cleanly
            $quals = VaultInterviewQualification::where('user_id', $lockedStudent->id)->lockForUpdate()->get();
            foreach ($quals as $qual) {
                if ($stackKey === null || $qual->stack_key === $stackKey) {
                    $resolvedStackName ??= $this->stackName($qual->stack_key);
                }

                if ($qual->status === VaultInterviewQualification::STATUS_DISQUALIFIED
                    || $qual->status === VaultInterviewQualification::STATUS_COOLING_DOWN
                    || $qual->cooldown_until !== null
                    || ($stackKey !== null && $qual->stack_key === $stackKey && ! $qual->isQualified())) {
                    $qual->status = VaultInterviewQualification::STATUS_IN_PROGRESS;
                    $qual->cooldown_until = null;
                    $qual->current_attempt = 1;
                    $qual->active_series_id = "{$qual->role_key}-{$qual->stack_key}-series-1";
                    $qual->series_scores = [];
                    $qual->series_average = null;
                    $qual->attempt_offset = (int) $qual->attempt_offset + 1;
                    $this->log($qual, $admin, 'reaccess_extra_chance', $reason, array_filter([
                        'extra_stacks_total' => $newExtraStacks,
                        'custom_note' => $customNote,
                    ], fn ($v) => $v !== null));
                    $qual->save();
                }
            }

            // Clear disqualification stamp on VaultAiResult ledger so new attempts appear cleanly
            VaultAiResult::where('user_id', $lockedStudent->id)
                ->where('status', VaultInterviewQualification::STATUS_DISQUALIFIED)
                ->update([
                    'status' => VaultInterviewQualification::STATUS_IN_PROGRESS,
                    'disqualified_at' => null,
                    'disqualification_reason' => null,
                    'disqualified_by' => null,
                ]);

            $fresh = $lockedStudent->fresh();
            $this->vault->accountStateChanged($fresh);
            Cache::forget("vault-ai-access:readiness:{$lockedStudent->id}");

            ActivityLog::record(
                $admin,
                'Granted Vault AI Interview re-access and +1 extra chance',
                'Vault AI Interview',
                $lockedStudent->name,
                array_filter([
                    'user_id' => $lockedStudent->id,
                    'stack_key' => $stackKey,
                    'total_extra_stacks' => $newExtraStacks,
                    'reason' => $reason,
                    'custom_note' => $customNote,
                ], fn ($v) => $v !== null)
            );

            return [
                'quals' => $quals,
                'total_extra_stacks' => $newExtraStacks,
                'student' => $fresh,
            ];
        });

        foreach ($outcome['quals'] as $q) {
            $this->qualifications->refreshLedger($q);
        }

        $freshStudent = $outcome['student'];

        // In-app Dashboard Bell Notification
        try {
            app(NotificationService::class)->notify(
                $freshStudent,
                NotificationType::VaultActivity,
                'Re-Access Granted: +1 Extra Vault AI Chance',
                'Great news! Your Vault AI Interview access is restored and +1 extra interview attempt is unlocked. Open the Vault Interviews page when you are ready.',
                [
                    'url' => '/dashboard/vault-interviews',
                    'severity' => 'success',
                    'group_key' => 'vault.extra_chance:'.$freshStudent->id.':'.now()->timestamp,
                ]
            );
        } catch (\Throwable $e) {
            report($e);
        }

        // Encouraging Transactional Email
        $emailSent = false;
        if (! empty($freshStudent->email)) {
            try {
                Mail::to($freshStudent->email)->send(new VaultExtraChanceMail(
                    user: $freshStudent,
                    totalExtraStacks: (int) $outcome['total_extra_stacks'],
                    stackName: $resolvedStackName,
                    customNote: $customNote,
                ));
                $emailSent = true;
            } catch (\Throwable $e) {
                Log::warning('Failed sending Vault extra chance email: '.$e->getMessage(), [
                    'user_id' => $freshStudent->id,
                ]);
            }
        }

        return [
            'ok' => true,
            'email_sent' => $emailSent,
            'total_extra_stacks' => (int) $outcome['total_extra_stacks'],
            'stack_quota' => $this->qualifications->stackQuotaSummary($freshStudent),
        ];
    }

    /**
     * Full clean-slate Vault AI Interview reset for a student:
     * deletes all prior qualifications, scores, results, PDFs, sessions, proctoring records/photos,
     * transfers, and stack usage so the student can attempt 2 brand-new tech stacks with zero previous history.
     *
     * @return array<string, mixed>
     */
    public function resetAllForStudent(User $user, User $admin, string $reason): array
    {
        $summary = DB::transaction(function () use ($user, $admin, $reason): array {
            $lockedStudent = User::whereKey($user->id)->lockForUpdate()->firstOrFail();

            // 1. Delete proctoring snapshots & QR phone pairing sessions cleanly
            $deletedPhotos = VaultProctoringPhoto::where('user_id', $lockedStudent->id)->delete();
            $pairTokens = VaultPhonePairSession::where('user_id', $lockedStudent->id)->pluck('pair_token');
            foreach ($pairTokens as $token) {
                VaultPhonePairSession::forgetCachedSignaling($token);
            }
            VaultPhonePairSession::where('user_id', $lockedStudent->id)->delete();

            // 2. Delete Vault score transfers, results ledger & generated reports
            VaultScoreTransfer::where('user_id', $lockedStudent->id)->delete();
            $reportIds = VaultAiResult::where('user_id', $lockedStudent->id)
                ->pluck('report_id')
                ->filter()
                ->values()
                ->all();
            $deletedResults = VaultAiResult::where('user_id', $lockedStudent->id)->delete();
            if ($reportIds !== []) {
                GeneratedReport::whereIn('public_id', $reportIds)->delete();
            }

            // 3. Delete all Vault AI qualification InterviewSessions & linked integrity/proctoring/responses
            $vaultSessionIds = InterviewSession::where('user_id', $lockedStudent->id)
                ->whereHas('interview', fn ($q) => $q->where('interview_type', 'vault_qualification'))
                ->pluck('id');

            $vaultInterviewIds = collect();
            if ($vaultSessionIds->isNotEmpty()) {
                $vaultInterviewIds = InterviewSession::whereIn('id', $vaultSessionIds)
                    ->pluck('interview_id')
                    ->unique();

                $proctoringIds = InterviewProctoringSession::whereIn('interview_session_id', $vaultSessionIds)
                    ->pluck('id');
                if ($proctoringIds->isNotEmpty()) {
                    IntegritySession::where('surface', IntegritySession::SURFACE_INTERVIEW)
                        ->whereIn('surface_id', $proctoringIds)
                        ->delete();
                    InterviewProctoringViolation::whereIn('interview_proctoring_session_id', $proctoringIds)->delete();
                    InterviewProctoringSession::whereIn('id', $proctoringIds)->delete();
                }

                InterviewResponse::whereIn('interview_session_id', $vaultSessionIds)->delete();
                InterviewSession::whereIn('id', $vaultSessionIds)->delete();

                // Clean up candidate-specific empty Vault qualification Interview shells created for these sessions
                foreach ($vaultInterviewIds as $ivId) {
                    $iv = Interview::find($ivId);
                    if ($iv && $iv->interview_type === 'vault_qualification' && ! $iv->sessions()->exists()) {
                        $iv->interviewQuestions()->delete();
                        $iv->delete();
                    }
                }
            }

            // 4. Delete all VaultInterviewQualification rows so stackQuotaSummary starts cleanly at 0 / 2
            $deletedQuals = VaultInterviewQualification::where('user_id', $lockedStudent->id)->delete();

            // 5. Clear user Vault AI score, extra slots, disqualification, and proctoring block flags
            $lockedStudent->forceFill([
                'vault_ai_score' => null,
                'vault_ai_scored_at' => null,
                'vault_ai_extra_stacks' => 0,
                'vault_ai_disqualified_at' => null,
                'vault_ai_disqualified_reason' => null,
                'vault_ai_disqualified_by' => null,
                'is_blocked' => false,
                'blocked_at' => null,
                'blocked_by' => null,
                'blocked_reason' => null,
            ])->save();

            $fresh = $lockedStudent->fresh();
            $this->vault->revokeAiInterviewQualification($fresh, null);
            $this->vault->accountStateChanged($fresh);
            Cache::forget("vault-ai-access:readiness:{$lockedStudent->id}");

            ActivityLog::record(
                $admin,
                'Performed full clean-slate Vault AI Interview reset (2 fresh stacks available)',
                'Vault AI Interview',
                $lockedStudent->name,
                [
                    'user_id' => $lockedStudent->id,
                    'deleted_qualifications' => $deletedQuals,
                    'deleted_results' => $deletedResults,
                    'deleted_sessions' => $vaultSessionIds->count(),
                    'deleted_photos' => $deletedPhotos,
                    'reason' => $reason,
                ]
            );

            return [
                'deleted_qualifications' => $deletedQuals,
                'deleted_results' => $deletedResults,
                'deleted_sessions' => $vaultSessionIds->count(),
                'deleted_photos' => $deletedPhotos,
            ];
        });

        $this->tell(
            $user->fresh(),
            'Vault AI Interview Reset — Fresh Start Ready',
            'An administrator has completely reset your Vault AI Interview history. You can now attempt 2 fresh tech stacks with a clean slate.',
            '/dashboard/vault-interviews'
        );

        return $summary + ['stack_quota' => $this->qualifications->stackQuotaSummary($user->fresh())];
    }

    // ─────────────────────────────────── internals ───────────────────────────────────

    private function lock(User $user, string $stackKey): VaultInterviewQualification
    {
        return VaultInterviewQualification::where('user_id', $user->id)->where('stack_key', $stackKey)->lockForUpdate()->firstOrFail();
    }

    /** Back to Series 1 with all attempts, as if the student had just arrived. The history stays on record. */
    private function freshStart(VaultInterviewQualification $qual): void
    {
        $qual->status = VaultInterviewQualification::STATUS_IN_PROGRESS;
        $qual->current_attempt = 1;
        $qual->active_series_id = "{$qual->role_key}-{$qual->stack_key}-series-1";
        $qual->series_scores = [];
        $qual->series_average = null;
        $qual->cooldown_until = null;
        $qual->qualified_at = null;
        $qual->qualified_by_admin_id = null;
        // An interview started before this moment must never be taken for one of the new cycle, nor re-score into it.
        $qual->attempt_offset = (int) $qual->attempt_offset + 1;
        $qual->cycle_start = count($qual->attempt_history ?? []);
    }

    /**
     * Corrects the marks of a finished attempt. A correction that lifts it to 60% qualifies the student (unless they already are).
     *
     * @param  array<int, int>  $scores
     */
    private function correctPastAttempt(VaultInterviewQualification $qual, int $index, array $scores, User $admin): ?VaultProfile
    {
        $history = $qual->attempt_history ?? [];

        if (! isset($history[$index])) {
            throw new HttpException(404, 'That attempt is not on record.');
        }

        $entry = $history[$index];
        $merged = $this->completeScores($entry['scores'] ?? [], $scores, 'This attempt');
        $average = round(array_sum($merged) / 3, 2);

        $entry['scores'] = $merged;
        $entry['average'] = $average;
        $entry['edited_by_admin'] = true;

        if ($average < VaultInterviewQualification::PASSING_THRESHOLD || $qual->isQualified()) {
            $history[$index] = $entry;
            $qual->attempt_history = $history;

            return null;
        }

        $entry['passed'] = true;
        $history[$index] = $entry;
        $qual->attempt_history = $history;
        $qual->status = VaultInterviewQualification::STATUS_QUALIFIED;
        $qual->qualified_at = Carbon::now();
        $qual->qualified_by_admin_id = $admin->id;
        $qual->cooldown_until = null;
        $qual->current_attempt = max(1, (int) ($entry['attempt'] ?? 1));
        $qual->active_series_id = "{$qual->role_key}-{$qual->stack_key}-series-{$qual->current_attempt}";
        $qual->series_scores = $merged;
        $qual->series_average = $average;
        $qual->attempt_offset = (int) $qual->attempt_offset + 1;
        $qual->save();

        return $this->vault->applyAiInterviewQualification(
            User::findOrFail($qual->user_id), $qual->stack_key, $qual->role_key, $average, $merged, (int) $qual->current_attempt, override: true
        );
    }

    /**
     * A qualified student's marks may be corrected, but not below the line - that is what "Start over" is for.
     *
     * @param  array<int, int>  $scores
     */
    private function correctQualifyingSeries(VaultInterviewQualification $qual, array $scores): ?VaultProfile
    {
        $merged = $this->completeScores($qual->series_scores ?? [], $scores, 'The qualifying series');
        $average = round(array_sum($merged) / 3, 2);

        if ($average < VaultInterviewQualification::PASSING_THRESHOLD) {
            throw new HttpException(422, 'Those marks average '.rtrim(rtrim(number_format($average, 2), '0'), '.').'%, below the 60% line. To take the qualification back, use "Start over" instead.');
        }

        $qual->series_scores = $merged;
        $qual->series_average = $average;
        $qual->save();

        return $this->vault->applyAiInterviewQualification(
            User::findOrFail($qual->user_id), $qual->stack_key, $qual->role_key, $average, $merged, (int) $qual->current_attempt, override: true
        );
    }

    /**
     * @param  array<int|string, mixed>  $existing
     * @param  array<int, int>  $changes
     * @return array<string, int> all three sets
     */
    private function completeScores(array $existing, array $changes, string $what): array
    {
        $merged = [];

        foreach ([1, 2, 3] as $set) {
            $value = $changes[$set] ?? $existing[(string) $set] ?? $existing[$set] ?? null;

            if ($value === null) {
                throw new HttpException(422, "{$what} has no mark for Set {$set} - enter all three.");
            }

            $merged[(string) $set] = (int) $value;
        }

        return $merged;
    }

    /**
     * @param  array<int|string, mixed>  $scores
     * @return array<int, int> set number => percent, 0-100
     */
    private function cleanScores(array $scores): array
    {
        $clean = [];

        foreach ($scores as $set => $value) {
            if ($value === null || $value === '') {
                continue;
            }

            if (! in_array((int) $set, [1, 2, 3], true) || ! is_numeric($value) || $value < 0 || $value > 100) {
                throw new HttpException(422, 'Marks are whole percentages between 0 and 100, for sets 1 to 3.');
            }

            $clean[(int) $set] = (int) round((float) $value);
        }

        if ($clean === []) {
            throw new HttpException(422, 'Enter at least one mark.');
        }

        return $clean;
    }

    private function outcome(string $before, VaultInterviewQualification $qual): string
    {
        if ($qual->isQualified() && $before !== VaultInterviewQualification::STATUS_QUALIFIED) {
            return 'qualified';
        }

        if ($qual->status === VaultInterviewQualification::STATUS_COOLING_DOWN && $before !== VaultInterviewQualification::STATUS_COOLING_DOWN) {
            return 'blocked';
        }

        return 'updated';
    }

    /**
     * Another stack this student still holds a qualification in, so the profile keeps pointing at something true.
     *
     * @return array{stack_key: string, role_key: string, average: float, scores: array<string, int>, attempt: int}|null
     */
    private function remainingQualification(User $user, VaultInterviewQualification $except): ?array
    {
        $other = VaultInterviewQualification::where('user_id', $user->id)
            ->where('status', VaultInterviewQualification::STATUS_QUALIFIED)
            ->whereKeyNot($except->id)
            ->orderByDesc('qualified_at')
            ->first();

        return $other === null ? null : [
            'stack_key' => $other->stack_key,
            'role_key' => $other->role_key,
            'average' => (float) $other->series_average,
            'scores' => array_map('intval', $other->series_scores ?? []),
            'attempt' => (int) $other->current_attempt,
        ];
    }

    /** The kept "best Vault AI score" follows the marks that now stand - it may go down after a correction or a reset (locked to 0 when disqualified). */
    private function resyncLedger(User $user): void
    {
        if ($user->vault_ai_disqualified_at !== null) {
            app(ScoreLedger::class)->vaultAiExact($user->id, 0.0);

            return;
        }

        $best = null;

        foreach (VaultInterviewQualification::where('user_id', $user->id)->get() as $q) {
            $averages = array_column(array_filter($q->attempt_history ?? [], fn ($a) => isset($a['average'])), 'average');

            if ($q->series_average !== null) {
                $averages[] = $q->series_average;
            }

            foreach ($averages as $a) {
                $best = $best === null ? (float) $a : max($best, (float) $a);
            }
        }

        app(ScoreLedger::class)->vaultAiExact($user->id, $best);
    }

    /** @param  array<string, mixed>  $details */
    private function log(VaultInterviewQualification $qual, User $admin, string $action, string $reason, array $details = []): void
    {
        $log = $qual->admin_log ?? [];
        $log[] = [
            'at' => Carbon::now()->toIso8601String(),
            'by_id' => $admin->id,
            'by' => $admin->name,
            'action' => $action,
            'reason' => $reason,
        ] + $details;

        $qual->admin_log = array_slice($log, -self::LOG_LIMIT);
    }

    /** @param  array<string, mixed>  $extra */
    private function audit(User $admin, User $user, VaultInterviewQualification $qual, string $action, string $reason, array $extra = []): void
    {
        $label = [
            'reset' => 'Reset a student\'s Vault AI Interview',
            'grant_attempt' => 'Re-opened a Vault AI Interview attempt for a student',
            'scores' => 'Corrected a student\'s Vault AI Interview marks',
            'qualified' => 'Marked a student qualified in the Vault AI Interview',
        ][$action] ?? 'Changed a Vault AI Interview qualification';

        ActivityLog::record($admin, $label, 'Vault AI Interview', $user->name, [
            'user_id' => $user->id,
            'stack' => $qual->stack_key,
            'status_now' => $qual->status,
            'reason' => $reason,
        ] + $extra);
    }

    private function stackName(string $stackKey): string
    {
        return app(CuratedCatalog::class)->stack($stackKey)['stack']['name'] ?? ucwords(str_replace('_', ' ', $stackKey));
    }

    private function tellQualified(User $user, VaultInterviewQualification $qual, ?VaultProfile $profile): void
    {
        $average = rtrim(rtrim(number_format((float) $qual->series_average, 2, '.', ''), '0'), '.');
        $next = match ($profile?->visibility_status) {
            VaultProfile::STATUS_VISIBLE => 'Your profile is now live in Mellow Vault.',
            VaultProfile::STATUS_PENDING_CONSENT => 'Open your Vault and give consent to go live.',
            VaultProfile::STATUS_UPGRADE_REQUIRED => 'Your plan does not include the Vault yet — upgrade to be seen by hiring partners.',
            default => 'Open your Vault to see where your profile stands.',
        };

        $this->tell($user, 'Mellow Vault Qualified!', "You are qualified in {$this->stackName($qual->stack_key)} with a {$average}% Vault AI Interview average. {$next}", '/dashboard/vault');
    }

    private function tell(User $user, string $title, string $body, string $url): void
    {
        app(NotificationService::class)->notify($user, NotificationType::VaultActivity, $title, $body, [
            'url' => $url,
            'severity' => 'success',
            'group_key' => 'vault.admin:'.$user->id.':'.now()->timestamp,
        ]);
    }
}
