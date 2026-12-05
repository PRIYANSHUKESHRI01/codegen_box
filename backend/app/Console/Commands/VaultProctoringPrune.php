<?php

namespace App\Console\Commands;

use App\Services\Vault\VaultProctoringPhotoService;
use Illuminate\Console\Command;

/**
 * Deletes Vault AI dual-camera proctoring photos once their 30-day retention window (`expires_at`) elapses.
 */
class VaultProctoringPrune extends Command
{
    protected $signature = 'vault-proctoring:prune {--dry-run : Count expired photos without deleting}';

    protected $description = 'Purge Vault AI dual-camera proctoring photos past their 30-day retention window';

    public function handle(VaultProctoringPhotoService $photos): int
    {
        $dry = (bool) $this->option('dry-run');
        $result = $photos->pruneExpired($dry);

        $verb = $dry ? 'Would remove' : 'Removed';
        $this->info("{$verb} {$result['photos_deleted']} expired Vault proctoring photo(s) and {$result['pair_sessions_deleted']} stale phone pairing session(s).");

        return self::SUCCESS;
    }
}
