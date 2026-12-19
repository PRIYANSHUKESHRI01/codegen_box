<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class SqlProblemsBatch3Seeder extends Seeder
{
    /**
     * Load all 100 authentic Medium/Hard Batch 3 SQL problem definitions (10 test cases each).
     *
     * @return list<array<string, mixed>>
     */
    public static function definitions(): array
    {
        $case10Overrides = require __DIR__.'/data/sql_bank_extra_cases_b3_case10.php';

        $defs = array_merge(
            require __DIR__.'/data/sql_bank_batch3_medium_1.php',
            require __DIR__.'/data/sql_bank_batch3_medium_2.php',
            require __DIR__.'/data/sql_bank_batch3_hard_1.php',
            require __DIR__.'/data/sql_bank_batch3_hard_2.php',
            require __DIR__.'/data/sql_bank_batch3_hard_3.php',
        );

        return array_map(static function (array $def) use ($case10Overrides): array {
            if (isset($case10Overrides[$def['slug']]) && count($def['cases']) === 10) {
                $def['cases'][9] = $case10Overrides[$def['slug']];
            }

            return $def;
        }, $defs);
    }

    /**
     * Seed 100 more authentic Medium (40) & Hard (60) SQL interview problems with 10 test cases each.
     */
    public function run(): void
    {
        app(SqlProblemsSeeder::class)->seedDefinitions(self::definitions());
    }
}
