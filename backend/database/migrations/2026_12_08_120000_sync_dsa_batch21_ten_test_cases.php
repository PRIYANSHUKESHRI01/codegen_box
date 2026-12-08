<?php

use Database\Seeders\DsaHundredProblemSeederV21;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (app()->runningUnitTests()) {
            return;
        }

        if (! Schema::hasTable('problems') || ! Schema::hasTable('problem_test_cases')) {
            return;
        }

        (new DsaHundredProblemSeederV21())->run();
    }

    public function down(): void
    {
        // Intentionally non-destructive: expanded DSA test cases synced on deploy are retained.
    }
};
