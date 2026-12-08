<?php

namespace App\Console\Commands;

use App\Mail\VaultStackInterviewInviteMail;
use App\Models\ActivityLog;
use App\Models\InterviewSession;
use App\Models\User;
use App\Models\VaultAiResult;
use App\Models\VaultInterviewInvite;
use App\Models\VaultInterviewQualification;
use App\Models\VaultProfile;
use App\Services\Vault\CuratedCatalog;
use App\Services\Vault\MellowVaultProfileSyncService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Throwable;

class RemindPendingVaultInterviews extends Command
{
    public const INTERVAL_HOURS = 12;

    public const WINDOW_DAYS = 7;

    /** Maximum 12-hour push reminders over a 7-day window (7 * 24 / 12 = 14). */
    public const MAX_REMINDERS = 14;

    protected $signature = 'mellow-vault:remind-pending-interviews
        {--dry-run : List eligible 90%+ Mellow Vault users without sending mail or updating counters}
        {--test-email= : Send a one-off sample preview of the Vault AI Interview link email to this address}
        {--test-name= : Display name to greet when using --test-email}
        {--test-reminder=0 : Reminder number to preview when using --test-email (0 = initial invite, >= 1 = push reminder)}';

    protected $description = 'Send 12-hour push reminder emails (for up to 7 days) to 90%+ Mellow Vault developers who have not yet given their Vault AI Interview';

    public function handle(MellowVaultProfileSyncService $sync, CuratedCatalog $catalog): int
    {
        $testEmail = trim((string) $this->option('test-email'));
        if ($testEmail !== '') {
            return $this->sendTestPreview($testEmail, $sync, $catalog);
        }

        $now = now();
        $cutoff = $now->copy()->subHours(self::INTERVAL_HOURS);
        $windowStart = $now->copy()->subDays(self::WINDOW_DAYS);
        $dryRun = (bool) $this->option('dry-run');

        $dueUsers = User::query()
            ->where('role', User::ROLE_USER)
            ->where('is_blocked', false)
            ->whereNull('email_nudges_opt_out_at')
            ->whereNull('vault_ai_scored_at')
            ->whereNull('vault_ai_score')
            ->whereNull('vault_ai_disqualified_at')
            ->where(function ($q) {
                $q->where('mv_profile_percentage', '>=', MellowVaultProfileSyncService::DEFAULT_THRESHOLD)
                    ->orWhere('mellow_vault_profile_percent', '>=', MellowVaultProfileSyncService::DEFAULT_THRESHOLD);
            })
            ->whereNotNull('vault_ai_invite_sent_at')
            ->where('vault_ai_invite_sent_at', '<=', $cutoff)
            ->where('vault_ai_invite_sent_at', '>=', $windowStart)
            ->where('vault_ai_reminder_count', '<', self::MAX_REMINDERS)
            ->where(function ($q) use ($cutoff) {
                $q->whereNull('vault_ai_reminded_at')
                    ->orWhere('vault_ai_reminded_at', '<=', $cutoff);
            })
            ->whereDoesntHave('vaultAiResults')
            ->orderBy('id')
            ->get();

        if ($dueUsers->isEmpty()) {
            $this->info('No pending 90%+ Mellow Vault developers require a 12-hour interview push email.');

            return self::SUCCESS;
        }

        $sent = 0;
        $skippedAttempted = 0;
        $failed = 0;

        foreach ($dueUsers as $user) {
            if (! filter_var($user->email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }

            if (self::hasGivenVaultInterview($user)) {
                $skippedAttempted++;

                continue;
            }

            $nextNumber = (int) $user->vault_ai_reminder_count + 1;
            $percent = (int) ($user->mv_profile_percentage ?? $user->mellow_vault_profile_percent ?? 90);
            $stackKey = $user->vault_ai_invite_stack_key ?: $user->mellow_vault_stack_key;
            $stackName = $user->mellow_vault_stack_name ?: (filled($user->mv_skill) ? (string) $user->mv_skill : null);

            if ($dryRun) {
                $this->line("[dry-run] Would send reminder #{$nextNumber} to {$user->email} ({$percent}%, stack: ".($stackKey ?: 'general').')');
                $sent++;

                continue;
            }

            try {
                $meta = $this->resolveTrackMetadata($catalog, $stackKey, $stackName);
                $latestInvite = VaultInterviewInvite::where('user_id', $user->id)->latest('id')->first();
                $interviewUrl = $latestInvite && filled($latestInvite->invite_url)
                    ? (string) $latestInvite->invite_url
                    : $sync->buildMagicInterviewUrl($user, $stackKey);

                $unsubscribeUrl = URL::signedRoute('email.preferences', ['user' => $user->id]);

                Mail::to($user->email)->send(new VaultStackInterviewInviteMail(
                    user: $user,
                    profilePercent: $percent,
                    stackName: $meta['stack_name'] ?: $stackName,
                    rawHeading: $user->mellow_vault_stack_name ?: $stackName,
                    interviewUrl: $interviewUrl,
                    unsubscribeUrl: $unsubscribeUrl,
                    roleTitle: $meta['role_title'],
                    stackBlurb: $meta['stack_blurb'],
                    roundTitles: $meta['round_titles'],
                    reminderNumber: $nextNumber,
                ));

                $user->forceFill([
                    'vault_ai_reminder_count' => $nextNumber,
                    'vault_ai_reminded_at' => now(),
                ])->saveQuietly();

                ActivityLog::record(
                    $user,
                    'Sent 12-hour Vault AI Interview reminder',
                    User::class,
                    $user->email,
                    [
                        'reminder_number' => $nextNumber,
                        'profile_percent' => $percent,
                        'stack_key' => $stackKey,
                    ]
                );

                $this->line("Sent Vault interview push #{$nextNumber} to {$user->email}.");
                $sent++;
            } catch (Throwable $e) {
                report($e);
                $failed++;
                $this->warn("Failed sending reminder to {$user->email}: {$e->getMessage()}");
            }
        }

        $prefix = $dryRun ? '[dry-run] Eligible' : 'Sent';
        $this->info("{$prefix} Vault interview push email(s): {$sent}; skipped already-attempted: {$skippedAttempted}; failed: {$failed}.");

        return self::SUCCESS;
    }

    /**
     * Returns true once a developer has started answering or completed any Vault AI Interview round/series,
     * so push reminders immediately stop. Opening the lobby page without starting a set does not count as given.
     */
    public static function hasGivenVaultInterview(User $user): bool
    {
        if (
            $user->vault_ai_scored_at !== null
            || $user->vault_ai_score !== null
            || $user->vault_ai_disqualified_at !== null
        ) {
            return true;
        }

        if (VaultAiResult::where('user_id', $user->id)->exists()) {
            return true;
        }

        $quals = VaultInterviewQualification::where('user_id', $user->id)->get();
        foreach ($quals as $qual) {
            if (
                $qual->status !== VaultInterviewQualification::STATUS_IN_PROGRESS
                || $qual->qualified_at !== null
                || ! empty($qual->series_scores)
                || ! empty($qual->attempt_history)
            ) {
                return true;
            }
        }

        $hasVaultSitting = InterviewSession::query()
            ->where('user_id', $user->id)
            ->where(function ($q) {
                $q->where('status', InterviewSession::STATUS_COMPLETED)
                    ->orWhere(function ($inProg) {
                        $inProg->whereNotNull('started_at')->whereHas('responses');
                    });
            })
            ->whereHas('interview', function ($q) {
                $q->whereNotNull('practice_config');
            })
            ->with('interview:id,practice_config')
            ->get()
            ->contains(function (InterviewSession $session) {
                $cfg = $session->interview?->practice_config;

                return is_array($cfg) && isset($cfg['qualification_id']);
            });

        if ($hasVaultSitting) {
            return true;
        }

        return VaultProfile::query()
            ->where('user_id', $user->id)
            ->where(function ($q) {
                $q->whereNotNull('ai_interview_qualified_at')
                    ->orWhere('qualification_source', VaultProfile::SOURCE_AI_INTERVIEW);
            })
            ->exists();
    }

    /** @return array{stack_name: ?string, role_title: ?string, stack_blurb: ?string, round_titles: list<string>} */
    private function resolveTrackMetadata(CuratedCatalog $catalog, ?string $stackKey, ?string $fallbackName): array
    {
        $roleTitle = null;
        $stackBlurb = null;
        $roundTitles = [];
        $resolvedName = $fallbackName;

        if ($stackKey && ($entry = $catalog->stack($stackKey))) {
            $resolvedName = $entry['stack']['name'] ?? $resolvedName;
            $roleTitle = $entry['role']['title'] ?? null;
            $stackBlurb = $entry['stack']['blurb'] ?? null;
            $series1Sets = $entry['stack']['series'][0]['sets'] ?? ($entry['stack']['sets'] ?? []);
            foreach (array_slice($series1Sets, 0, 3) as $set) {
                if (! empty($set['title'])) {
                    $roundTitles[] = (string) $set['title'];
                }
            }
        }

        return [
            'stack_name' => $resolvedName,
            'role_title' => $roleTitle,
            'stack_blurb' => $stackBlurb,
            'round_titles' => $roundTitles,
        ];
    }

    private function sendTestPreview(string $email, MellowVaultProfileSyncService $sync, CuratedCatalog $catalog): int
    {
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error("Invalid test email address: {$email}");

            return self::FAILURE;
        }

        $sampleStackKey = 'laravel';
        if ($catalog->stack($sampleStackKey) === null) {
            foreach ($catalog->summaryRoles() as $role) {
                foreach ((array) ($role['stacks'] ?? []) as $key => $stack) {
                    $sampleStackKey = (string) $key;
                    break 2;
                }
            }
        }

        $meta = $this->resolveTrackMetadata($catalog, $sampleStackKey, 'Laravel & PHP Engineering');
        $dbUser = User::whereRaw('LOWER(email) = ?', [mb_strtolower($email)])->first();
        $customName = trim((string) $this->option('test-name'));
        if ($dbUser) {
            $sampleUser = clone $dbUser;
            if ($customName !== '') {
                $sampleUser->name = $customName;
            }
        } else {
            $sampleUser = new User([
                'name' => $customName !== '' ? $customName : 'Priyanshu',
                'email' => $email,
            ]);
        }

        $interviewUrl = $sync->buildMagicInterviewUrl($sampleUser, $sampleStackKey);
        if (str_contains($interviewUrl, '127.0.0.1') || str_contains($interviewUrl, 'localhost')) {
            $siteBase = rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/');
            $path = (string) parse_url($interviewUrl, PHP_URL_PATH);
            $query = (string) parse_url($interviewUrl, PHP_URL_QUERY);
            $interviewUrl = $siteBase.$path.($query !== '' ? '?'.$query : '');
        }
        $unsubscribeUrl = $sampleUser->exists ? URL::signedRoute('email.preferences', ['user' => $sampleUser->id]) : null;

        $reminderNumber = max(0, (int) $this->option('test-reminder'));

        Mail::to($email)->send(new VaultStackInterviewInviteMail(
            user: $sampleUser,
            profilePercent: 90,
            stackName: $meta['stack_name'],
            rawHeading: $meta['stack_name'],
            interviewUrl: $interviewUrl,
            unsubscribeUrl: $unsubscribeUrl,
            roleTitle: $meta['role_title'],
            stackBlurb: $meta['stack_blurb'],
            roundTitles: $meta['round_titles'],
            reminderNumber: $reminderNumber,
        ));

        $kindLabel = $reminderNumber > 0 ? "push reminder #{$reminderNumber}" : 'initial invite preview';
        $this->info("Sent test Vault AI Interview link email ({$kindLabel}) to {$email} (track: {$sampleStackKey}).");

        return self::SUCCESS;
    }
}
