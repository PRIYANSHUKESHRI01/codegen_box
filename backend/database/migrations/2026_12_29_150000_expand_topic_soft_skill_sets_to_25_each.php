<?php

use Database\Seeders\HardTopicQuestionBankSeeder;
use Database\Seeders\TopicSoftSkillSetsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (
            ! Schema::hasTable('soft_skill_assessments')
            || ! Schema::hasColumn('soft_skill_assessments', 'set_category')
        ) {
            return;
        }

        (new TopicSoftSkillSetsSeeder())->run();
        (new HardTopicQuestionBankSeeder())->run();
    }

    public function down(): void
    {
        if (! Schema::hasTable('soft_skill_assessments')) {
            return;
        }

        $prefixes = array_values(HardTopicQuestionBankSeeder::TRACK_CONFIG);
        $extraSlugs = [];
        foreach ($prefixes as $prefix) {
            for ($i = 6; $i <= TopicSoftSkillSetsSeeder::SETS_PER_TRACK; $i++) {
                $extraSlugs[] = "{$prefix}-{$i}";
            }
        }

        $assessments = \App\Models\SoftSkillAssessment::whereIn('slug', $extraSlugs)->get();
        foreach ($assessments as $assessment) {
            $hasSessions = Schema::hasTable('soft_skill_sessions')
                && \App\Models\SoftSkillSession::where('soft_skill_assessment_id', $assessment->id)->exists();
            $hasUsages = Schema::hasTable('soft_skill_assessment_sets')
                && \App\Models\SoftSkillAssessmentSet::where('question_set_id', $assessment->id)->exists();

            if ($hasSessions || $hasUsages) {
                continue;
            }

            if (Schema::hasTable('soft_skill_assessment_questions')) {
                \App\Models\SoftSkillAssessmentQuestion::where('soft_skill_assessment_id', $assessment->id)->delete();
            }

            $assessment->delete();
        }
    }
};
