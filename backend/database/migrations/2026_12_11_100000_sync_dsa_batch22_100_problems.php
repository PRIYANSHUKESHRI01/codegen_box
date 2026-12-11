<?php

use Database\Seeders\DsaHundredProblemSeederV22;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (App::runningUnitTests()) {
            return;
        }

        if (Schema::hasTable('problems') && Schema::hasTable('problem_test_cases')) {
            (new DsaHundredProblemSeederV22())->run();
        }
    }

    public function down(): void
    {
        // Intentionally non-destructive: do not purge seeded DSA problems on rollback.
    }
};
