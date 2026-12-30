<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Adds `set_category` (combined | aptitude | reasoning | english | situational)
 * to `soft_skill_assessments` so the single Soft Skills hub & question-set
 * library can host both full combined papers and topic-focused sets (e.g.
 * 25–30 Quantitative Aptitude-only or Logical Reasoning-only papers) without
 * proliferating separate dashboard sections.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('soft_skill_assessments')) {
            return;
        }

        Schema::table('soft_skill_assessments', function (Blueprint $table) {
            if (! Schema::hasColumn('soft_skill_assessments', 'set_category')) {
                $afterCol = Schema::hasColumn('soft_skill_assessments', 'question_set_number')
                    ? 'question_set_number'
                    : 'is_question_set';
                $table->string('set_category', 32)->default('combined')->after($afterCol);
                $table->index('set_category', 'ss_assessments_set_category_idx');
            }
        });

        // Backfill existing library sets based on their attached question categories.
        if (Schema::hasTable('soft_skill_assessment_questions') && Schema::hasTable('soft_skill_questions')) {
            $catsByAssessment = DB::table('soft_skill_assessment_questions as aq')
                ->join('soft_skill_questions as q', 'q.id', '=', 'aq.soft_skill_question_id')
                ->join('soft_skill_assessments as a', 'a.id', '=', 'aq.soft_skill_assessment_id')
                ->where('a.is_question_set', true)
                ->select('aq.soft_skill_assessment_id', 'q.category')
                ->distinct()
                ->get()
                ->groupBy('soft_skill_assessment_id');

            $allowed = ['aptitude', 'reasoning', 'english', 'situational'];

            foreach ($catsByAssessment as $assessmentId => $rows) {
                $cats = $rows->pluck('category')->unique()->values()->all();
                $resolved = count($cats) === 1 && in_array($cats[0], $allowed, true)
                    ? $cats[0]
                    : 'combined';

                DB::table('soft_skill_assessments')
                    ->where('id', (int) $assessmentId)
                    ->update(['set_category' => $resolved]);
            }
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('soft_skill_assessments')) {
            return;
        }

        Schema::table('soft_skill_assessments', function (Blueprint $table) {
            if (Schema::hasColumn('soft_skill_assessments', 'set_category')) {
                $table->dropIndex('ss_assessments_set_category_idx');
                $table->dropColumn('set_category');
            }
        });
    }
};
