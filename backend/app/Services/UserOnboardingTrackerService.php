<?php

namespace App\Services;

use App\Jobs\SendWelcomeEmail;
use App\Models\User;
use App\Support\SingleMail;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Tracks the `users` table for newly added accounts (such as direct DB inserts
 * from Mellow Vault in production) and performs only two actions when a new user arrives:
 *  1. Assign a unique `aptrun_id` (e.g. APTUSR260001) if missing.
 *  2. Send the one-time AptRun welcome email and stamp `welcome_email_sent_at`.
 */
class UserOnboardingTrackerService
{
    /**
     * @return array{ids_assigned: int, welcomes_sent: int, welcomes_failed: int, skipped_invalid_email: int}
     */
    public function trackNewUsers(
        int $maxEmails = 100,
        bool $dryRun = false,
        ?int $onlyUserId = null,
        ?string $onlyEmail = null,
    ): array {
        $idsAssigned = $this->assignMissingAptrunIds($dryRun, $onlyUserId, $onlyEmail);

        $welcomesSent = 0;
        $welcomesFailed = 0;
        $skippedInvalidEmail = 0;

        if (! User::hasWelcomeEmailSentColumn() || $maxEmails === 0) {
            return [
                'ids_assigned' => $idsAssigned,
                'welcomes_sent' => 0,
                'welcomes_failed' => 0,
                'skipped_invalid_email' => 0,
            ];
        }

        $query = User::query()
            ->where('role', User::ROLE_USER)
            ->where('is_blocked', false)
            ->where('must_change_password', false)
            ->whereNull('credentials_email_sent_at')
            ->whereNull('welcome_email_sent_at')
            ->whereNotNull('email')
            ->where('email', '!=', '')
            ->orderBy('id');

        if ($onlyUserId !== null) {
            $query->where('id', $onlyUserId);
        }
        if ($onlyEmail !== null && trim($onlyEmail) !== '') {
            $query->whereRaw('LOWER(email) = ?', [strtolower(trim($onlyEmail))]);
        }

        if ($maxEmails > 0) {
            $query->limit($maxEmails);
        }

        foreach ($query->get() as $user) {
            $email = trim((string) $user->email);
            if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $skippedInvalidEmail++;

                continue;
            }

            if ($dryRun) {
                $welcomesSent++;

                continue;
            }

            $lock = Cache::lock("users_track_new_welcome:{$user->id}", 120);
            if (! $lock->get()) {
                continue;
            }

            try {
                $fresh = User::find($user->id);
                if (! $fresh
                    || $fresh->is_blocked
                    || $fresh->must_change_password
                    || $fresh->credentials_email_sent_at !== null
                    || $fresh->welcome_email_sent_at !== null) {
                    continue;
                }

                $fresh->ensureAptrunId();

                if (SingleMail::now(new SendWelcomeEmail($fresh->id))) {
                    $welcomesSent++;
                } else {
                    $welcomesFailed++;
                }
            } finally {
                $lock->release();
            }
        }

        return [
            'ids_assigned' => $idsAssigned,
            'welcomes_sent' => $welcomesSent,
            'welcomes_failed' => $welcomesFailed,
            'skipped_invalid_email' => $skippedInvalidEmail,
        ];
    }

    /**
     * Assigns `aptrun_id` (and missing `created_at`/`updated_at` on raw SQL inserts) to any user missing one.
     */
    public function assignMissingAptrunIds(
        bool $dryRun = false,
        ?int $onlyUserId = null,
        ?string $onlyEmail = null,
        int $chunk = 500,
    ): int {
        if (! User::hasAptrunIdColumn()) {
            return 0;
        }

        $query = DB::table('users')
            ->where(function ($q) {
                $q->whereNull('aptrun_id')->orWhere('aptrun_id', '');
            })
            ->orderBy('id')
            ->select(['id', 'created_at', 'updated_at']);

        if ($onlyUserId !== null) {
            $query->where('id', $onlyUserId);
        }
        if ($onlyEmail !== null && trim($onlyEmail) !== '') {
            $query->whereRaw('LOWER(email) = ?', [strtolower(trim($onlyEmail))]);
        }

        $assigned = 0;
        $now = now();

        $query->chunkById($chunk, function ($rows) use (&$assigned, $dryRun, $now) {
            foreach ($rows as $row) {
                if ($dryRun) {
                    $assigned++;

                    continue;
                }

                $updates = [
                    'aptrun_id' => User::formatAptrunId((int) $row->id, $row->created_at),
                ];
                if ($row->created_at === null) {
                    $updates['created_at'] = $now;
                }
                if ($row->updated_at === null) {
                    $updates['updated_at'] = $now;
                }

                $assigned += DB::table('users')
                    ->where('id', $row->id)
                    ->where(function ($q) {
                        $q->whereNull('aptrun_id')->orWhere('aptrun_id', '');
                    })
                    ->update($updates);
            }
        });

        return $assigned;
    }
}
