<?php

namespace App\Services;

use App\Enums\NotificationType;
use App\Jobs\SendCertificateIssuedEmail;
use App\Models\Certificate;
use App\Models\Hackathon;
use App\Models\HackathonSubmission;
use App\Models\User;
use App\Models\WeeklyRewardWinner;
use App\Support\SingleMail;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Schema;
use Throwable;

/**
 * Automatically issues official verifiable AptRun Certificates (APTCERT...)
 * when a student achieves verified platform milestones — without altering existing
 * Assessment/Vault PDF reports — and dispatches both an in-app dashboard notification
 * and a transactional email with a PDF download link.
 */
class CertificateMilestoneService
{
    public function __construct(
        private readonly CertificateService $certificates,
        private readonly NotificationService $notifications,
    ) {}

    /**
     * Delivers both dashboard notification and email (with attached + linked PDF download)
     * idempotently for any active certificate. Never throws so business actions never fail.
     *
     * By default ($syncEmail = false), the in-app notification is written immediately and the
     * PDF email is sent right after the HTTP response via SingleMail::afterResponse so the UI
     * responds in milliseconds without needing a separate queue worker.
     */
    public function deliverNotificationAndEmail(
        Certificate $cert,
        ?User $recipient = null,
        bool $syncEmail = false,
        bool $isResend = false,
    ): void {
        if ($cert->status !== Certificate::STATUS_ACTIVE) {
            return;
        }

        $recipient ??= $cert->user_id ? User::find($cert->user_id) : null;

        // 1. Dashboard In-App Notification (fast single INSERT, <5ms)
        if ($recipient !== null && $cert->notified_at === null && ! $recipient->is_blocked) {
            try {
                $groupKey = $isResend
                    ? 'certificate.issued:'.$cert->id.':'.now()->timestamp
                    : 'certificate.issued:'.$cert->id;

                $sent = $this->notifications->notify(
                    $recipient,
                    NotificationType::CertificateIssued,
                    "Certificate Earned: {$cert->title}",
                    "Your verified AptRun certificate ({$cert->certificate_code}) is ready. View, verify, or download the PDF anytime.",
                    [
                        'url' => '/verify?id='.urlencode($cert->certificate_code),
                        'severity' => 'success',
                        'group_key' => $groupKey,
                        'data' => [
                            'kind' => 'certificate_issued',
                            'certificate_code' => $cert->certificate_code,
                            'category' => $cert->category,
                            'title' => $cert->title,
                            'tech_stack' => $cert->tech_stack,
                        ],
                    ]
                );

                if ($sent) {
                    $cert->forceFill(['notified_at' => now()])->save();
                }
            } catch (Throwable $e) {
                report($e);
            }
        }

        // 2. Transactional Email with Download Link + PDF Attachment
        $emailAddress = $recipient?->email ?? $cert->recipient_email;
        if (! empty($emailAddress) && filter_var($emailAddress, FILTER_VALIDATE_EMAIL) && $cert->emailed_at === null && ! ($recipient?->is_blocked ?? false)) {
            $job = new SendCertificateIssuedEmail($cert->id);
            if ($syncEmail) {
                SingleMail::now($job);
            } else {
                SingleMail::afterResponse($job);
            }
        }
    }

    /**
     * Atomically issues a milestone certificate once per deterministic $milestoneKey.
     *
     * @param  array<string, mixed>  $data
     */
    public function issueMilestoneOnce(string $milestoneKey, User $recipient, array $data): ?Certificate
    {
        if (! Schema::hasTable('certificates') || ! $recipient->exists || $recipient->is_blocked) {
            return null;
        }

        $hasMilestoneCol = Schema::hasColumn('certificates', 'milestone_key');

        if ($hasMilestoneCol && Certificate::query()->where('milestone_key', $milestoneKey)->exists()) {
            return null;
        }

        try {
            return $this->certificates->issue(
                $data + ($hasMilestoneCol ? ['milestone_key' => $milestoneKey] : []),
                null,
                $recipient
            );
        } catch (UniqueConstraintViolationException) {
            // Another concurrent request or scheduled worker just issued this exact milestone.
            return null;
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }

    /** Student crossed >= 60% AptRun placement readiness threshold. */
    public function awardReadinessMilestone(User $student, int $score, int $threshold = 60): ?Certificate
    {
        if ($score < $threshold || ! $student->isStudent()) {
            return null;
        }

        return $this->issueMilestoneOnce(
            "readiness_{$threshold}:user:{$student->id}",
            $student,
            [
                'category' => Certificate::CATEGORY_LAUNCHPAD,
                'title' => 'AptRun Placement Readiness Certification',
                'program_name' => 'AptRun Launchpad · Readiness Index',
                'description' => "Awarded for crossing the {$threshold}% AptRun placement readiness benchmark through verified coding practice, proctored assessments, and skill evaluations.",
                'grade_or_score' => "{$score}% Readiness Score",
            ]
        );
    }

    /** Student cleared Mellow Vault AI Technical Interview (>= passing threshold). */
    public function awardVaultAiCleared(User $student, string $stackKey, string $stackName, float $average): ?Certificate
    {
        if (! $student->isStudent()) {
            return null;
        }

        $formattedAvg = rtrim(rtrim(number_format($average, 2, '.', ''), '0'), '.');

        return $this->issueMilestoneOnce(
            "vault_ai:{$stackKey}:user:{$student->id}",
            $student,
            [
                'category' => Certificate::CATEGORY_VAULT,
                'title' => "Mellow Vault AI Interview Cleared — {$stackName}",
                'program_name' => 'Mellow Vault · 3-Series Technical Qualification',
                'description' => "Awarded for clearing the Mellow Vault proctored 3-series AI technical interview evaluation for {$stackName}.",
                'grade_or_score' => "{$formattedAvg}% Verified Score",
            ]
        );
    }

    /** Student finished Rank #1 on the Weekly Contest Leaderboard. */
    public function awardWeeklyContestChampion(WeeklyRewardWinner $winner, ?User $student = null): ?Certificate
    {
        if ((int) $winner->rank !== 1) {
            return null;
        }

        $student ??= $winner->user_id ? User::with('college:id,name')->find($winner->user_id) : null;
        if (! $student || ! $student->isStudent()) {
            return null;
        }

        $weekDate = $winner->week_key->format('d M Y');
        $score = (int) ($winner->contest_score ?? 0);

        return $this->issueMilestoneOnce(
            "weekly_contest:{$winner->week_key->toDateString()}:rank:1:user:{$student->id}",
            $student,
            [
                'category' => Certificate::CATEGORY_CONTEST,
                'title' => 'Rank #1 Champion — AptRun Weekly Contest',
                'program_name' => "Weekly Coding Leaderboard · Week of {$weekDate}",
                'description' => 'Awarded for securing #1 overall rank on the AptRun Weekly Coding Contest leaderboard.',
                'grade_or_score' => $score > 0 ? "Rank #1 · {$score} Pts" : 'Rank #1 Champion',
            ]
        );
    }

    /** Hackathon published results: issue 1st, 2nd, and 3rd place certificates to all team members. */
    public function awardHackathonPlacings(int $hackathonId): void
    {
        if (! Schema::hasTable('certificates') || ! Schema::hasTable('hackathon_submissions')) {
            return;
        }

        $hackathon = Hackathon::find($hackathonId);
        if (! $hackathon || ! $hackathon->resultsArePublished()) {
            return;
        }

        $winningSubmissions = HackathonSubmission::query()
            ->where('hackathon_id', $hackathon->id)
            ->whereIn('rank', [1, 2, 3])
            ->where('is_disqualified', false)
            ->with('team.participants.user.college:id,name')
            ->get();

        foreach ($winningSubmissions as $submission) {
            $place = (int) $submission->rank;
            $ordinal = match ($place) {
                1 => '1st Place',
                2 => '2nd Place',
                3 => '3rd Place',
                default => "#{$place} Place",
            };
            $awardTitle = trim((string) ($submission->award_label ?? ''));
            $headline = $awardTitle !== '' ? "{$ordinal} ({$awardTitle})" : $ordinal;
            $scoreDisplay = $submission->final_score !== null
                ? "{$ordinal} · ".rtrim(rtrim(number_format((float) $submission->final_score, 2, '.', ''), '0'), '.').'/100'
                : $ordinal;

            $teamName = $submission->team?->name;
            $participants = $submission->team?->participants ?? collect();

            foreach ($participants as $participant) {
                $user = $participant->user;
                if (! $user || ! $user->isStudent()) {
                    continue;
                }

                $this->issueMilestoneOnce(
                    "hackathon:{$hackathon->id}:place:{$place}:user:{$user->id}",
                    $user,
                    [
                        'category' => Certificate::CATEGORY_HACKATHON,
                        'title' => "{$headline} — {$hackathon->title}",
                        'program_name' => $teamName ? "AptRun Hack Arena · Team {$teamName}" : 'AptRun Hack Arena',
                        'description' => "Awarded for achieving {$ordinal} in {$hackathon->title} with project “{$submission->title}”.",
                        'grade_or_score' => $scoreDisplay,
                        'issued_at' => ($hackathon->results_published_at ?? now())->toDateString(),
                    ]
                );
            }
        }
    }
}
