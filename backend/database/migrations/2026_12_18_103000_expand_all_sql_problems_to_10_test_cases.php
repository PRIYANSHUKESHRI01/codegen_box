<?php

use Database\Seeders\SqlProblemsBatch2Seeder;
use Database\Seeders\SqlProblemsBatch3Seeder;
use Database\Seeders\SqlProblemsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Upgrade all 230 public SQL interview problems (Batch 1 + Batch 2 + Batch 3)
     * to 10 judge-verified test cases each (3 sample + 7 hidden, with an adversarial #10).
     */
    public function up(): void
    {
        if (! Schema::hasTable('problems') || ! Schema::hasColumn('problems', 'problem_type')) {
            return;
        }

        (new SqlProblemsSeeder())->run();
        (new SqlProblemsBatch2Seeder())->run();
        (new SqlProblemsBatch3Seeder())->run();
    }

    public function down(): void
    {
        // Non-destructive seed upgrade; test cases are kept intact on rollback.
    }
};
