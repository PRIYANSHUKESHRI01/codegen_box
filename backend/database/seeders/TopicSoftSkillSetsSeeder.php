<?php

namespace Database\Seeders;

use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillAssessmentQuestion;
use App\Models\SoftSkillQuestion;
use App\Models\User;
use App\Services\SoftSkillQuestionSetService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Idempotent seeder for topic-focused Soft Skills question sets:
 *   - Quantitative Aptitude Only sets (25–30 MCQs each, `set_category = aptitude`)
 *   - Logical Reasoning Only sets (25–30 MCQs each, `set_category = reasoning`)
 *
 * If `database/seeders/data/topic_soft_skill_sets.json` is provided later when
 * dedicated question banks are added, it loads those sets first; otherwise it
 * builds balanced, non-overlapping starter sets from active bank questions.
 */
class TopicSoftSkillSetsSeeder extends Seeder
{
    public const SETS_PER_TRACK = 25;

    /** @return list<int> */
    public static function trackSizes(): array
    {
        $pattern = [25, 25, 25, 30, 30];
        $sizes = [];
        for ($i = 0; $i < self::SETS_PER_TRACK; $i++) {
            $sizes[] = $pattern[$i % count($pattern)];
        }

        return $sizes;
    }

    public function run(): void
    {
        if (
            ! Schema::hasTable('soft_skill_assessments')
            || ! Schema::hasColumn('soft_skill_assessments', 'is_question_set')
            || ! Schema::hasColumn('soft_skill_assessments', 'set_category')
        ) {
            return;
        }

        $actor = User::where('email', 'priya@mellow.ai')->first()
            ?? User::where('role', User::ROLE_SUPERADMIN)->first();

        $jsonPath = __DIR__.'/data/topic_soft_skill_sets.json';
        if (file_exists($jsonPath)) {
            $this->seedFromJson($jsonPath, $actor);
        }

        $sizes = self::trackSizes();

        $this->seedTopicTrack(
            category: SoftSkillQuestion::CATEGORY_APTITUDE,
            setCategory: SoftSkillAssessment::SET_CATEGORY_APTITUDE,
            slugPrefix: 'aptitude-practice-set',
            titlePrefix: 'Quantitative Aptitude - Set',
            descriptionPrefix: 'Focused Quantitative Aptitude practice paper with',
            sizes: $sizes,
            actor: $actor
        );

        $this->seedTopicTrack(
            category: SoftSkillQuestion::CATEGORY_REASONING,
            setCategory: SoftSkillAssessment::SET_CATEGORY_REASONING,
            slugPrefix: 'logical-reasoning-set',
            titlePrefix: 'Logical Reasoning - Set',
            descriptionPrefix: 'Focused Logical Reasoning practice paper with',
            sizes: $sizes,
            actor: $actor
        );

        $this->seedTopicTrack(
            category: SoftSkillQuestion::CATEGORY_ENGLISH,
            setCategory: SoftSkillAssessment::SET_CATEGORY_ENGLISH,
            slugPrefix: 'verbal-english-set',
            titlePrefix: 'Verbal / English - Set',
            descriptionPrefix: 'Focused Verbal Ability & English practice paper with',
            sizes: $sizes,
            actor: $actor
        );

        $this->seedTopicTrack(
            category: SoftSkillQuestion::CATEGORY_SITUATIONAL,
            setCategory: SoftSkillAssessment::SET_CATEGORY_SITUATIONAL,
            slugPrefix: 'situational-judgment-set',
            titlePrefix: 'Situational Judgment - Set',
            descriptionPrefix: 'Focused Workplace & Situational Judgment practice paper with',
            sizes: $sizes,
            actor: $actor
        );
    }

    /**
     * @param  list<int>  $sizes
     */
    private function seedTopicTrack(
        string $category,
        string $setCategory,
        string $slugPrefix,
        string $titlePrefix,
        string $descriptionPrefix,
        array $sizes,
        ?User $actor
    ): void {
        $pool = SoftSkillQuestion::where('category', $category)
            ->where('is_active', true)
            ->orderBy('id')
            ->get();

        if ($pool->isEmpty()) {
            return;
        }

        $offset = 0;
        $poolCount = $pool->count();
        $setsService = app(SoftSkillQuestionSetService::class);

        DB::transaction(function () use (
            $sizes,
            $pool,
            $poolCount,
            &$offset,
            $slugPrefix,
            $titlePrefix,
            $descriptionPrefix,
            $setCategory,
            $actor,
            $setsService
        ) {
            foreach ($sizes as $idx => $count) {
                $num = $idx + 1;
                $slug = "{$slugPrefix}-{$num}";
                $existing = SoftSkillAssessment::where('slug', $slug)->first();
                $duration = $count >= 30 ? 35 : 30;

                $assessment = SoftSkillAssessment::updateOrCreate(
                    ['slug' => $slug],
                    [
                        'title' => "{$titlePrefix} {$num}",
                        'description' => "{$descriptionPrefix} {$count} curated MCQs.",
                        'status' => SoftSkillAssessment::STATUS_PUBLISHED,
                        'assessment_type' => SoftSkillAssessment::TYPE_GENERAL,
                        'is_question_set' => true,
                        'question_set_number' => $existing?->question_set_number ?? $setsService->nextSetNumber(),
                        'set_category' => $setCategory,
                        'duration_minutes' => $duration,
                        'pass_percentage' => 60,
                        'max_attempts' => null,
                        'created_by' => $actor?->id,
                    ]
                );

                if ($assessment->assessmentQuestions()->exists()) {
                    $offset = ($offset + $count) % $poolCount;
                    continue;
                }

                $target = min($count, $poolCount);
                for ($i = 0; $i < $target; $i++) {
                    $q = $pool[($offset + $i) % $poolCount];
                    SoftSkillAssessmentQuestion::create([
                        'soft_skill_assessment_id' => $assessment->id,
                        'soft_skill_question_id' => $q->id,
                        'display_order' => $i,
                    ]);
                }
                $offset = ($offset + $target) % $poolCount;
            }
        });
    }

    private function seedFromJson(string $path, ?User $actor): void
    {
        $sets = json_decode(file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
        if (! is_array($sets)) {
            return;
        }

        $setsService = app(SoftSkillQuestionSetService::class);

        DB::transaction(function () use ($sets, $actor, $setsService) {
            foreach ($sets as $setData) {
                if (empty($setData['slug']) || empty($setData['title']) || empty($setData['questions'])) {
                    continue;
                }

                $existing = SoftSkillAssessment::where('slug', $setData['slug'])->first();
                $setCategory = in_array($setData['set_category'] ?? null, SoftSkillAssessment::SET_CATEGORIES, true)
                    ? $setData['set_category']
                    : SoftSkillAssessment::SET_CATEGORY_COMBINED;

                $assessment = SoftSkillAssessment::updateOrCreate(
                    ['slug' => $setData['slug']],
                    [
                        'title' => $setData['title'],
                        'description' => $setData['description'] ?? null,
                        'status' => SoftSkillAssessment::STATUS_PUBLISHED,
                        'assessment_type' => SoftSkillAssessment::TYPE_GENERAL,
                        'is_question_set' => true,
                        'question_set_number' => $existing?->question_set_number ?? ($setData['question_set_number'] ?? $setsService->nextSetNumber()),
                        'set_category' => $setCategory,
                        'duration_minutes' => $setData['duration_minutes'] ?? 30,
                        'pass_percentage' => $setData['pass_percentage'] ?? 60,
                        'max_attempts' => null,
                        'created_by' => $actor?->id,
                    ]
                );

                foreach ($setData['questions'] as $order => $q) {
                    $question = SoftSkillQuestion::updateOrCreate(
                        ['question_text' => $q['question_text']],
                        [
                            'category' => $q['category'],
                            'difficulty' => $q['difficulty'] ?? SoftSkillQuestion::DIFFICULTY_MEDIUM,
                            'options' => $q['options'],
                            'correct_index' => $q['correct_index'],
                            'explanation' => $q['explanation'] ?? null,
                            'is_active' => true,
                            'created_by' => $actor?->id,
                        ]
                    );

                    SoftSkillAssessmentQuestion::updateOrCreate(
                        [
                            'soft_skill_assessment_id' => $assessment->id,
                            'soft_skill_question_id' => $question->id,
                        ],
                        ['display_order' => $order]
                    );
                }
            }
        });
    }
}
