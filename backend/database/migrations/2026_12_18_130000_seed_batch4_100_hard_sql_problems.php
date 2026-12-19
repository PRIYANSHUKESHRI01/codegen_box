<?php

use App\Models\Problem;
use Database\Seeders\SqlProblemsBatch4Seeder;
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

        (new SqlProblemsBatch4Seeder())->run();
    }

    public function down(): void
    {
        if (! Schema::hasTable('problems')) {
            return;
        }

        $slugs = array_column(SqlProblemsBatch4Seeder::definitions(), 'slug');
        if ($slugs !== []) {
            DB::table('problems')->whereIn('slug', $slugs)->delete();
            Problem::flushCatalogCache();
        }
    }
};
