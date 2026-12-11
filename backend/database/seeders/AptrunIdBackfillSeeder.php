<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Idempotent backfill seeder for assigning unique APTUSR IDs to existing users.
 */
class AptrunIdBackfillSeeder extends Seeder
{
    public function run(): void
    {
        if (! User::hasAptrunIdColumn()) {
            return;
        }

        DB::table('users')
            ->whereNull('aptrun_id')
            ->orderBy('id')
            ->select(['id', 'created_at'])
            ->chunkById(500, function ($rows) {
                foreach ($rows as $row) {
                    DB::table('users')
                        ->where('id', $row->id)
                        ->whereNull('aptrun_id')
                        ->update(['aptrun_id' => User::formatAptrunId((int) $row->id, $row->created_at)]);
                }
            });
    }
}
