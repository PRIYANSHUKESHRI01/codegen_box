<?php

use App\Models\Problem;
use Database\Seeders\SqlProblemsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('problems') || ! Schema::hasColumn('problems', 'problem_type')) {
            return;
        }

        (new SqlProblemsSeeder())->run();
    }

    public function down(): void
    {
        if (Schema::hasTable('problems') && Schema::hasColumn('problems', 'problem_type')) {
            DB::table('problems')->where('problem_type', Problem::TYPE_SQL)->delete();
            Problem::flushCatalogCache();
        }
    }
};
