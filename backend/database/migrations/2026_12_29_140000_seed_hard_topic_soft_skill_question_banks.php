<?php

use Database\Seeders\HardTopicQuestionBankSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('soft_skill_questions') || ! Schema::hasTable('soft_skill_assessments')) {
            return;
        }

        (new HardTopicQuestionBankSeeder())->run();
    }

    public function down(): void
    {
        if (! Schema::hasTable('soft_skill_questions')) {
            return;
        }

        $jsonPath = database_path('seeders/data/topic_hard_question_bank.json');
        if (! file_exists($jsonPath)) {
            return;
        }

        $payload = json_decode((string) file_get_contents($jsonPath), true);
        $questions = is_array($payload['questions'] ?? null) ? $payload['questions'] : [];
        if ($questions === []) {
            return;
        }

        $texts = array_values(array_unique(array_filter(array_map(
            fn ($q) => trim((string) ($q['question_text'] ?? '')),
            $questions
        ))));

        if ($texts === []) {
            return;
        }

        $questionIds = \App\Models\SoftSkillQuestion::whereIn('question_text', $texts)
            ->pluck('id')
            ->all();

        if ($questionIds === []) {
            return;
        }

        // Only remove assessment links without recorded candidate responses, then delete orphaned questions.
        if (Schema::hasTable('soft_skill_assessment_questions')) {
            $query = \App\Models\SoftSkillAssessmentQuestion::whereIn('soft_skill_question_id', $questionIds);
            if (Schema::hasTable('soft_skill_responses')) {
                $referencedAqIds = \App\Models\SoftSkillResponse::pluck('soft_skill_assessment_question_id')->all();
                if ($referencedAqIds !== []) {
                    $query->whereNotIn('id', $referencedAqIds);
                }
            }
            $query->delete();
        }

        $stillReferencedIds = Schema::hasTable('soft_skill_assessment_questions')
            ? \App\Models\SoftSkillAssessmentQuestion::whereIn('soft_skill_question_id', $questionIds)
                ->pluck('soft_skill_question_id')
                ->all()
            : [];

        $deletableIds = array_values(array_diff($questionIds, $stillReferencedIds));
        if ($deletableIds !== []) {
            \App\Models\SoftSkillQuestion::whereIn('id', $deletableIds)->delete();
        }
    }
};
