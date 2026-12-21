<?php

namespace App\Console\Commands;

use App\Services\ClientReleaseService;
use Illuminate\Console\Command;

/**
 * Bumps the browser cache epoch (and optionally forces all users to re-login)
 * so every active production browser automatically clears stale assets after deploy.
 */
class BumpClientReleaseCommand extends Command
{
    protected $signature = 'aptrun:release-bump
        {--logout : Also revoke all active sessions and force re-login}
        {--notice= : Optional release notice message shown to users}';

    protected $description = 'Invalidate stale frontend browser caches across all active AptRun clients (run on AWS deploy)';

    public function handle(ClientReleaseService $release): int
    {
        $notice = $this->option('notice');
        $notice = is_string($notice) && trim($notice) !== '' ? trim($notice) : null;

        if ($this->option('logout')) {
            $result = $release->forceLogoutAndClearCache(null, $notice);
            $summary = $result['summary'];
            $this->info(sprintf(
                'Bumped cache_epoch=%d, force_logout_epoch=%d, revoked=%d session(s).',
                $summary['cache_epoch'],
                $summary['force_logout_epoch'],
                $result['revoked_tokens']
            ));

            return self::SUCCESS;
        }

        $summary = $release->bumpCacheEpoch(null, $notice, clearBackendCaches: false);
        $this->info(sprintf(
            'Bumped cache_epoch=%d (force_logout_epoch=%d remains unchanged).',
            $summary['cache_epoch'],
            $summary['force_logout_epoch']
        ));

        return self::SUCCESS;
    }
}
