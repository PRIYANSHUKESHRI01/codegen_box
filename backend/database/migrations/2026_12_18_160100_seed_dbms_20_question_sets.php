<?php

use Database\Seeders\DbmsQuestionSetsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('core_question_sets')
            || ! Schema::hasTable('core_question_set_items')
            || ! Schema::hasTable('core_questions')
            || ! Schema::hasTable('core_subjects')) {
            return;
        }

        (new DbmsQuestionSetsSeeder())->run();
    }

    public function down(): void
    {
        if (! Schema::hasTable('core_question_sets')) {
            return;
        }

        $sets = DbmsQuestionSetsSeeder::definitions();
        $externalIds = [];
        foreach ($sets as $set) {
            foreach ($set['questions'] as $q) {
                $externalIds[] = $q['external_id'];
            }
        }

        $subjectId = DB::table('core_subjects')
            ->where('discipline_code', 'cse')
            ->where('code', 'dbms')
            ->value('id');

        if ($subjectId) {
            DB::table('core_question_sets')->where('subject_id', $subjectId)->delete();
        }

        if ($externalIds !== []) {
            DB::table('core_questions')->whereIn('external_id', $externalIds)->delete();
        }
    }
};
