<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Assigns a unique `aptrun_id` (e.g. APTUSR260001) to any existing user missing one.
 * Safe and idempotent to run on AWS production after deployment.
 */
class BackfillAptrunIds extends Command
{
    protected $signature = 'users:backfill-aptrun-ids {--chunk=500}';

    protected $description = 'Assign unique APTUSR IDs to any existing users missing one';

    public function handle(): int
    {
        if (! User::hasAptrunIdColumn()) {
            $this->error('Column users.aptrun_id does not exist yet. Run php artisan migrate first.');

            return self::FAILURE;
        }

        $chunk = max(50, min(5000, (int) $this->option('chunk')));
        $updated = 0;

        DB::table('users')
            ->whereNull('aptrun_id')
            ->orderBy('id')
            ->select(['id', 'created_at'])
            ->chunkById($chunk, function ($rows) use (&$updated) {
                foreach ($rows as $row) {
                    $updated += DB::table('users')
                        ->where('id', $row->id)
                        ->whereNull('aptrun_id')
                        ->update(['aptrun_id' => User::formatAptrunId((int) $row->id, $row->created_at)]);
                }
            });

        $this->info("Assigned AptRun IDs to {$updated} user(s).");

        return self::SUCCESS;
    }
}
