<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * Seeds 100 additional curated, judge-verified SQL interview questions
 * (25 Easy, 45 Medium, 30 Hard) spanning LeetCode SQL, DataLemur FAANG SQL,
 * HackerRank advanced SQL, recursive CTEs, gaps & islands, retention cohorts,
 * interval merging, median calculations, and fraud/velocity queries.
 */
class SqlProblemsBatch2Seeder extends Seeder
{
    /** @return list<array<string, mixed>> */
    public static function definitions(): array
    {
        $extraCases = array_merge(
            require __DIR__.'/data/sql_bank_extra_cases_b2_easy.php',
            require __DIR__.'/data/sql_bank_extra_cases_b2_medium.php',
            require __DIR__.'/data/sql_bank_extra_cases_b2_hard.php',
        );

        $defs = array_merge(
            require __DIR__.'/data/sql_bank_100_easy.php',
            require __DIR__.'/data/sql_bank_100_medium.php',
            require __DIR__.'/data/sql_bank_100_hard.php',
        );

        return array_map(static function (array $def) use ($extraCases): array {
            if (isset($extraCases[$def['slug']])) {
                $def['cases'] = array_merge($def['cases'], $extraCases[$def['slug']]);
            }

            return $def;
        }, $defs);
    }

    public function run(): void
    {
        app(SqlProblemsSeeder::class)->seedDefinitions(self::definitions());
    }
}
