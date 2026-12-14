<?php

namespace App\Console\Commands;

use App\Services\UserOnboardingTrackerService;
use Illuminate\Console\Command;

/**
 * Tracks the `users` table for newly added accounts (such as direct DB inserts from Mellow Vault)
 * and automatically assigns unique AptRun IDs (`APTUSR...`) and sends the AptRun welcome email.
 */
class TrackNewUsers extends Command
{
    protected $signature = 'users:track-new
        {--max-emails=100 : Maximum welcome emails to send per run (0 = assign IDs only)}
        {--user-id= : Only process one specific user ID}
        {--email= : Only process one specific email address}
        {--watch : Keep polling continuously for immediate tracking (for Supervisor/daemon use)}
        {--sleep=5 : Seconds to sleep between polls when using --watch}
        {--dry-run : Preview counts without modifying users or sending emails}';

    protected $description = 'Track newly inserted users, assign AptRun IDs, and send AptRun welcome emails';

    public function handle(UserOnboardingTrackerService $tracker): int
    {
        $maxEmails = max(0, (int) $this->option('max-emails'));
        $onlyUserId = $this->option('user-id') ? (int) $this->option('user-id') : null;
        $onlyEmail = $this->option('email') ? (string) $this->option('email') : null;
        $dryRun = (bool) $this->option('dry-run');
        $watch = (bool) $this->option('watch');
        $sleepSeconds = max(1, min(60, (int) $this->option('sleep')));

        do {
            $stats = $tracker->trackNewUsers(
                maxEmails: $maxEmails,
                dryRun: $dryRun,
                onlyUserId: $onlyUserId,
                onlyEmail: $onlyEmail,
            );

            if (! $watch || $stats['ids_assigned'] > 0 || $stats['welcomes_sent'] > 0 || $stats['welcomes_failed'] > 0) {
                $this->info(sprintf(
                    '%sAssigned %d AptRun ID(s); sent %d welcome email(s); %d failed; %d skipped (invalid email).',
                    $dryRun ? '[DRY RUN] ' : '',
                    $stats['ids_assigned'],
                    $stats['welcomes_sent'],
                    $stats['welcomes_failed'],
                    $stats['skipped_invalid_email'],
                ));
            }

            if ($watch) {
                sleep($sleepSeconds);
            }
        } while ($watch);

        return self::SUCCESS;
    }
}
