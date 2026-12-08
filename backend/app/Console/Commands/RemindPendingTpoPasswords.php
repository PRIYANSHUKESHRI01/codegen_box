<?php

namespace App\Console\Commands;

use App\Mail\TpoPasswordSetupReminderMail;
use App\Models\ActivityLog;
use App\Models\FeatureFlag;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Throwable;

class RemindPendingTpoPasswords extends Command
{
    public const FEATURE_FLAG_KEY = 'tpo-login-push-mail';

    public const INTERVAL_HOURS = 24;

    public const WINDOW_DAYS = 7;

    public const MAX_REMINDERS = 7;

    protected $signature = 'tpo:remind-password-setup {--dry-run : Report due TPOs without sending mail or updating counters}';

    protected $description = 'Send a 24-hour push reminder email (for up to 7 days) to onboarded college TPOs who have not set their permanent password';

    public static function isGloballyEnabled(): bool
    {
        if (! Schema::hasTable('feature_flags')) {
            return true;
        }

        $enabled = FeatureFlag::query()
            ->where('key', self::FEATURE_FLAG_KEY)
            ->value('enabled');

        return $enabled === null ? true : (bool) $enabled;
    }

    public static function ensureGlobalFlag(): FeatureFlag
    {
        return FeatureFlag::firstOrCreate(
            ['key' => self::FEATURE_FLAG_KEY],
            [
                'name' => 'TPO Auto Push Mail (24h–7d)',
                'description' => 'Automatically emails onboarded college TPOs every 24 hours if they have not logged in and set their permanent password, stopping automatically after 7 days.',
                'category' => 'Campus Onboarding',
                'enabled' => true,
            ]
        );
    }

    public function handle(): int
    {
        if (! self::isGloballyEnabled()) {
            $this->info('TPO login auto push mail is currently deactivated by superadmin. Skipping.');

            return self::SUCCESS;
        }

        $cutoff = now()->subHours(self::INTERVAL_HOURS);
        $windowStart = now()->subDays(self::WINDOW_DAYS);
        $dryRun = (bool) $this->option('dry-run');

        $dueTpos = User::query()
            ->with('college')
            ->where('role', User::ROLE_ADMIN_TPO)
            ->whereNotNull('college_id')
            ->where('must_change_password', true)
            ->where('is_blocked', false)
            ->where('tpo_password_reminder_count', '<', self::MAX_REMINDERS)
            ->whereHas('college', fn ($q) => $q->where('is_active', true)->where('tpo_push_mail_enabled', true))
            ->whereRaw('COALESCE(credentials_email_sent_at, created_at) <= ?', [$cutoff])
            ->whereRaw('COALESCE(credentials_email_sent_at, created_at) >= ?', [$windowStart])
            ->where(function ($q) use ($cutoff) {
                $q->whereNull('tpo_password_reminded_at')
                    ->orWhere('tpo_password_reminded_at', '<=', $cutoff);
            })
            ->orderBy('id')
            ->get();

        if ($dueTpos->isEmpty()) {
            $this->info('No pending TPO accounts require a 24-hour password setup reminder.');

            return self::SUCCESS;
        }

        $sent = 0;
        $failed = 0;

        foreach ($dueTpos as $tpo) {
            $nextNumber = (int) $tpo->tpo_password_reminder_count + 1;
            $collegeLabel = $tpo->college?->name ?? "College #{$tpo->college_id}";

            if ($dryRun) {
                $this->line("[dry-run] Would send reminder #{$nextNumber} to {$tpo->email} ({$collegeLabel})");
                $sent++;

                continue;
            }

            try {
                Mail::to($tpo->email)->send(new TpoPasswordSetupReminderMail($tpo, $nextNumber));

                $tpo->forceFill([
                    'tpo_password_reminder_count' => $nextNumber,
                    'tpo_password_reminded_at' => now(),
                ])->save();

                ActivityLog::record(
                    $tpo,
                    'Sent TPO password setup push reminder',
                    'User',
                    $tpo->email,
                    [
                        'college_id' => $tpo->college_id,
                        'college_name' => $tpo->college?->name,
                        'reminder_number' => $nextNumber,
                    ]
                );

                $this->line("Sent reminder #{$nextNumber} to {$tpo->email} ({$collegeLabel}).");
                $sent++;
            } catch (Throwable $e) {
                report($e);
                $failed++;
                $this->warn("Failed sending reminder to {$tpo->email}: {$e->getMessage()}");
            }
        }

        $prefix = $dryRun ? '[dry-run] Eligible' : 'Sent';
        $this->info("{$prefix} TPO password reminder(s): {$sent}; failed: {$failed}.");

        return self::SUCCESS;
    }
}
