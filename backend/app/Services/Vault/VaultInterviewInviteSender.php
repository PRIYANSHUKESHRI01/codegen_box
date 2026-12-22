<?php

namespace App\Services\Vault;

use App\Mail\VaultStackInterviewInviteMail;
use App\Models\ActivityLog;
use App\Models\User;
use App\Models\VaultInterviewInvite;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;

/**
 * Evaluates 90%+ Mellow Vault eligibility and dispatches (or resends)
 * the personalized Vault AI Interview link email.
 */
class VaultInterviewInviteSender
{
    public function __construct(
        private readonly MellowVaultProfileSyncService $sync,
        private readonly CuratedCatalog $catalog,
    ) {}

    /** @return array{eligible: bool, profile_percent: int, threshold: int, stack_key: ?string, stack_name: ?string, invite_sent_at: ?string, reminded_at: ?string, reminder_count: int, ineligible_reason: ?string} */
    public function eligibilityFor(User $user): array
    {
        $threshold = MellowVaultProfileSyncService::DEFAULT_THRESHOLD;
        $percent = (int) ($user->mv_profile_percentage ?? $user->mellow_vault_profile_percent ?? 0);
        $stackKey = $user->vault_ai_invite_stack_key ?: $user->mellow_vault_stack_key;
        $stackName = $user->vault_ai_invite_stack_name
            ?: ($user->mellow_vault_stack_name ?: (filled($user->mv_skill) ? (string) $user->mv_skill : null));

        $reason = null;
        if ($user->role !== User::ROLE_USER) {
            $reason = 'Only student/developer accounts are eligible.';
        } elseif ($user->is_blocked) {
            $reason = 'Account is currently blocked.';
        } elseif ($user->vault_ai_disqualified_at !== null) {
            $reason = 'Candidate is disqualified from Vault AI Interview.';
        } elseif ($percent < $threshold) {
            $reason = "Requires {$threshold}%+ Mellow Vault profile (current: {$percent}%).";
        }

        return [
            'eligible' => $reason === null,
            'profile_percent' => $percent,
            'threshold' => $threshold,
            'stack_key' => $stackKey,
            'stack_name' => $stackName,
            'invite_sent_at' => $user->vault_ai_invite_sent_at?->toIso8601String(),
            'reminded_at' => $user->vault_ai_reminded_at?->toIso8601String(),
            'reminder_count' => (int) ($user->vault_ai_reminder_count ?? 0),
            'ineligible_reason' => $reason,
        ];
    }

    /**
     * @return array{interview_url: string, reminder_number: int, profile_percent: int, stack_key: ?string, stack_name: ?string}
     */
    public function send(User $user, ?User $actor = null, ?int $overrideReminderNumber = null): array
    {
        $info = $this->eligibilityFor($user);
        $percent = $info['profile_percent'];
        $stackKey = $info['stack_key'];
        $stackName = $info['stack_name'];

        $meta = $this->resolveTrackMetadata($stackKey, $stackName);
        $latestInvite = VaultInterviewInvite::where('user_id', $user->id)->latest('id')->first();
        $interviewUrl = $latestInvite && filled($latestInvite->invite_url)
            ? (string) $latestInvite->invite_url
            : $this->sync->buildMagicInterviewUrl($user, $stackKey);

        $unsubscribeUrl = URL::signedRoute('email.preferences', ['user' => $user->id]);
        $nextNumber = $overrideReminderNumber ?? ((int) $user->vault_ai_reminder_count + 1);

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

        $updates = [
            'vault_ai_reminder_count' => $nextNumber,
            'vault_ai_reminded_at' => now(),
        ];
        if ($user->vault_ai_invite_sent_at === null) {
            $updates['vault_ai_invite_sent_at'] = now();
        }
        $user->forceFill($updates)->saveQuietly();

        ActivityLog::record(
            $actor ?? $user,
            $actor ? 'Resent Vault AI Interview link' : 'Sent 12-hour Vault AI Interview reminder',
            User::class,
            $user->email,
            [
                'reminder_number' => $nextNumber,
                'profile_percent' => $percent,
                'stack_key' => $stackKey,
                'manual_resend' => $actor !== null,
            ]
        );

        return [
            'interview_url' => $interviewUrl,
            'reminder_number' => $nextNumber,
            'profile_percent' => $percent,
            'stack_key' => $stackKey,
            'stack_name' => $meta['stack_name'] ?: $stackName,
        ];
    }

    /** @return array{stack_name: ?string, role_title: ?string, stack_blurb: ?string, round_titles: list<string>} */
    public function resolveTrackMetadata(?string $stackKey, ?string $fallbackName): array
    {
        $roleTitle = null;
        $stackBlurb = null;
        $roundTitles = [];
        $resolvedName = $fallbackName;

        if ($stackKey && ($entry = $this->catalog->stack($stackKey))) {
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
}
