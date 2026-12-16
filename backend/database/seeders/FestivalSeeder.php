<?php

namespace Database\Seeders;

use App\Models\Festival;
use Illuminate\Database\Seeder;

/**
 * Idempotently seeds every festival defined in config/festivals.php.
 *
 * Uses `firstOrCreate` on `key` so running `db:seed` again never overwrites
 * a SuperAdmin's live `is_active` toggle or tuned animation settings.
 */
class FestivalSeeder extends Seeder
{
    public function run(): void
    {
        foreach ((array) config('festivals.festivals', []) as $key => $definition) {
            Festival::firstOrCreate(
                ['key' => (string) $key],
                [
                    'name' => (string) ($definition['name'] ?? ucfirst((string) $key)),
                    'is_active' => (bool) ($definition['default_active'] ?? false),
                    'config' => (array) ($definition['default_config'] ?? []),
                ]
            );
        }
    }
}
