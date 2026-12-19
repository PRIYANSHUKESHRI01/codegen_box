<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class SqlProblemsBatch4Seeder extends Seeder
{
    /**
     * Load all 100 authentic Hard Batch 4 SQL problem definitions (10 test cases each).
     *
     * @return list<array<string, mixed>>
     */
    public static function definitions(): array
    {
        return array_merge(
            require __DIR__.'/data/sql_bank_batch4_part1.php',
            require __DIR__.'/data/sql_bank_batch4_part2.php',
        );
    }

    /**
     * Seed 100 more authentic Hard SQL interview problems with 10 test cases each
     * (3 sample cases + 7 hidden cases, with #10 testing full adversarial logic).
     */
    public function run(): void
    {
        app(SqlProblemsSeeder::class)->seedDefinitions(self::definitions());
    }
}
