<?php

namespace Database\Seeders;

use App\Models\Problem;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DsaHundredProblemSeederV22 extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/dsa_100_problems_batch22.json');
        if (!file_exists($path)) {
            throw new \RuntimeException("Missing dataset file: {$path}");
        }

        $items = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);

        DB::transaction(function () use ($items): void {
            foreach ($items as $spec) {
                $testCases = $spec['test_cases'] ?? [];
                unset($spec['test_cases']);

                $problem = Problem::updateOrCreate(
                    ['slug' => $spec['slug']],
                    $spec
                );

                $problem->testCases()->delete();

                $rows = [];
                foreach ($testCases as $index => $tc) {
                    $rows[] = [
                        'inputs' => $tc['inputs'],
                        'expected_output' => $tc['expected_output'],
                        'is_sample' => (bool) ($tc['is_sample'] ?? false),
                        'explanation' => $tc['explanation'] ?? null,
                        'display_order' => (int) ($tc['display_order'] ?? $index),
                    ];
                }

                if ($rows !== []) {
                    $problem->testCases()->createMany($rows);
                }
            }
        });
    }
}
