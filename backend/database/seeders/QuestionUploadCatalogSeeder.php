<?php

namespace Database\Seeders;

use App\Models\Contest;
use App\Models\Problem;
use App\Models\SoftSkillQuestion;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Idempotent production seeder for Question Upload Studio & Bank Provenance.
 *
 * Ensures existing questions and contests carry clean non-null provenance
 * (`source_origin` / `question_source`) and flushes cached problem catalogs so
 * newly uploaded or seeded questions immediately appear across dashboards.
 */
class QuestionUploadCatalogSeeder extends Seeder
{
    public function run(): void
    {
        if (Schema::hasTable('soft_skill_questions') && Schema::hasColumn('soft_skill_questions', 'source_origin')) {
            DB::table('soft_skill_questions')
                ->where(function ($q) {
                    $q->whereNull('source_origin')->orWhere('source_origin', '');
                })
                ->update(['source_origin' => SoftSkillQuestion::SOURCE_BANK]);
        }

        if (Schema::hasTable('problems') && Schema::hasColumn('problems', 'source_origin')) {
            DB::table('problems')
                ->where(function ($q) {
                    $q->whereNull('source_origin')->orWhere('source_origin', '');
                })
                ->update(['source_origin' => Problem::SOURCE_BANK]);
        }

        if (Schema::hasTable('contests') && Schema::hasColumn('contests', 'question_source')) {
            DB::table('contests')
                ->where(function ($q) {
                    $q->whereNull('question_source')->orWhere('question_source', '');
                })
                ->update(['question_source' => Contest::QUESTION_SOURCE_APTRUN]);
        }

        Problem::flushCatalogCache();
    }
}
