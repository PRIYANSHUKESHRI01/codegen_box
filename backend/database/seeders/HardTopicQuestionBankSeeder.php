<?php

namespace Database\Seeders;

use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillAssessmentQuestion;
use App\Models\SoftSkillQuestion;
use App\Models\SoftSkillResponse;
use App\Models\SoftSkillSession;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Seeds 240 curated hard placement-grade questions (60 per topic across
 * Aptitude, Logical Reasoning, Verbal / English, and Situational Judgment)
 * and populates the 25 topic-focused question sets per category
 * (`aptitude-practice-set-1..25`, `logical-reasoning-set-1..25`,
 * `verbal-english-set-1..25`, and `situational-judgment-set-1..25`) prioritizing
 * hard questions without disrupting any set that already has candidate activity.
 */
class HardTopicQuestionBankSeeder extends Seeder
{
    public const TRACK_CONFIG = [
        SoftSkillQuestion::CATEGORY_APTITUDE => 'aptitude-practice-set',
        SoftSkillQuestion::CATEGORY_REASONING => 'logical-reasoning-set',
        SoftSkillQuestion::CATEGORY_ENGLISH => 'verbal-english-set',
        SoftSkillQuestion::CATEGORY_SITUATIONAL => 'situational-judgment-set',
    ];

    public const SETS_PER_TRACK = 25;

    /** @return list<int> */
    public static function setSizes(): array
    {
        return TopicSoftSkillSetsSeeder::trackSizes();
    }

    public function run(): void
    {
        if (
            ! Schema::hasTable('soft_skill_questions')
            || ! Schema::hasTable('soft_skill_assessments')
            || ! Schema::hasTable('soft_skill_assessment_questions')
            || ! Schema::hasColumn('soft_skill_assessments', 'set_category')
        ) {
            return;
        }

        $jsonPath = __DIR__.'/data/topic_hard_question_bank.json';
        if (! file_exists($jsonPath)) {
            return;
        }

        $payload = json_decode((string) file_get_contents($jsonPath), true);
        $questions = is_array($payload['questions'] ?? null) ? $payload['questions'] : [];
        if ($questions === []) {
            return;
        }

        $actor = User::where('email', 'priya@mellow.ai')->first()
            ?? User::where('role', User::ROLE_SUPERADMIN)->first();

        /** @var array<string, list<int>> $seededIdsByCategory */
        $seededIdsByCategory = [
            SoftSkillQuestion::CATEGORY_APTITUDE => [],
            SoftSkillQuestion::CATEGORY_REASONING => [],
            SoftSkillQuestion::CATEGORY_ENGLISH => [],
            SoftSkillQuestion::CATEGORY_SITUATIONAL => [],
        ];

        DB::transaction(function () use ($questions, $actor, &$seededIdsByCategory) {
            foreach ($questions as $q) {
                $cat = (string) ($q['category'] ?? '');
                if (! in_array($cat, SoftSkillQuestion::CATEGORIES, true)) {
                    continue;
                }

                $record = SoftSkillQuestion::updateOrCreate(
                    ['question_text' => trim((string) $q['question_text'])],
                    [
                        'category' => $cat,
                        'difficulty' => SoftSkillQuestion::DIFFICULTY_HARD,
                        'options' => array_values($q['options'] ?? []),
                        'correct_index' => (int) ($q['correct_index'] ?? 0),
                        'explanation' => trim((string) ($q['explanation'] ?? '')),
                        'is_active' => true,
                        'created_by' => $actor?->id,
                    ]
                );

                $seededIdsByCategory[$cat][] = (int) $record->id;
            }
        });

        // Ensure all 100 topic sets (25 per category) exist before wiring questions into them.
        $setSizes = self::setSizes();
        $expectedSlugs = [];
        foreach (self::TRACK_CONFIG as $slugPrefix) {
            for ($i = 1; $i <= count($setSizes); $i++) {
                $expectedSlugs[] = "{$slugPrefix}-{$i}";
            }
        }
        $existingCount = SoftSkillAssessment::whereIn('slug', $expectedSlugs)->count();
        if ($existingCount < count($expectedSlugs)) {
            (new TopicSoftSkillSetsSeeder())->run();
        }

        foreach (self::TRACK_CONFIG as $category => $slugPrefix) {
            $this->populateTopicTrack(
                category: $category,
                slugPrefix: $slugPrefix,
                priorityIds: $seededIdsByCategory[$category] ?? []
            );
        }
    }

    /**
     * @param  list<int>  $priorityIds
     */
    private function populateTopicTrack(string $category, string $slugPrefix, array $priorityIds): void
    {
        $priorityLookup = array_flip($priorityIds);

        // Build ordered unique candidate pool: new hard questions -> existing hard -> medium -> easy
        $otherHardIds = SoftSkillQuestion::where('category', $category)
            ->where('is_active', true)
            ->where('difficulty', SoftSkillQuestion::DIFFICULTY_HARD)
            ->whereNotIn('id', $priorityIds ?: [0])
            ->orderBy('id')
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $mediumIds = SoftSkillQuestion::where('category', $category)
            ->where('is_active', true)
            ->where('difficulty', SoftSkillQuestion::DIFFICULTY_MEDIUM)
            ->orderBy('id')
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $easyIds = SoftSkillQuestion::where('category', $category)
            ->where('is_active', true)
            ->where('difficulty', SoftSkillQuestion::DIFFICULTY_EASY)
            ->orderBy('id')
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $orderedPool = array_values(array_unique(array_merge(
            array_keys($priorityLookup),
            $otherHardIds,
            $mediumIds,
            $easyIds
        )));

        if ($orderedPool === []) {
            return;
        }

        $setSizes = self::setSizes();

        DB::transaction(function () use ($slugPrefix, $orderedPool, $setSizes) {
            $usedInCurrentCycle = [];
            $cursor = 0;
            $poolCount = count($orderedPool);
            $cycle = 0;
            $now = now();

            foreach ($setSizes as $idx => $count) {
                $num = $idx + 1;
                $slug = "{$slugPrefix}-{$num}";
                $assessment = SoftSkillAssessment::where('slug', $slug)->first();

                if (! $assessment) {
                    continue;
                }

                $hasActivity = SoftSkillSession::where('soft_skill_assessment_id', $assessment->id)->exists()
                    || SoftSkillResponse::whereHas('assessmentQuestion', function ($q) use ($assessment) {
                        $q->where('soft_skill_assessment_id', $assessment->id);
                    })->exists();

                if ($hasActivity) {
                    $existingIds = $assessment->assessmentQuestions()
                        ->pluck('soft_skill_question_id')
                        ->map(fn ($id) => (int) $id)
                        ->all();
                    foreach ($existingIds as $eid) {
                        $usedInCurrentCycle[$eid] = true;
                    }
                    continue;
                }

                SoftSkillAssessmentQuestion::where('soft_skill_assessment_id', $assessment->id)->delete();

                $target = min($count, $poolCount);
                $assigned = [];
                $inSet = [];
                // After exhausting the full unique pool once, advance with a prime-like stride
                // guaranteed coprime to $poolCount so all pool indices remain reachable.
                $stride = $cycle === 0 ? 1 : $this->coprimeStride($poolCount, 7 + ($idx % 3) * 2);

                $attempts = 0;
                $maxAttempts = $poolCount * 3;
                while (count($assigned) < $target && $attempts < $maxAttempts) {
                    if (count($usedInCurrentCycle) >= $poolCount) {
                        $usedInCurrentCycle = [];
                        $cycle++;
                        $cursor = ($cursor + 17) % $poolCount;
                        $stride = $this->coprimeStride($poolCount, 7 + ($idx % 3) * 2);
                    }

                    $candidateId = $orderedPool[$cursor % $poolCount];
                    $cursor = ($cursor + $stride) % $poolCount;
                    $attempts++;

                    if (isset($inSet[$candidateId]) || isset($usedInCurrentCycle[$candidateId])) {
                        continue;
                    }

                    $inSet[$candidateId] = true;
                    $usedInCurrentCycle[$candidateId] = true;
                    $assigned[] = $candidateId;
                }

                while (count($assigned) < $target) {
                    $candidateId = $orderedPool[$cursor % $poolCount];
                    $cursor = ($cursor + 1) % $poolCount;
                    if (! isset($inSet[$candidateId])) {
                        $inSet[$candidateId] = true;
                        $assigned[] = $candidateId;
                    }
                }

                $rows = [];
                foreach ($assigned as $order => $questionId) {
                    $rows[] = [
                        'soft_skill_assessment_id' => $assessment->id,
                        'soft_skill_question_id' => $questionId,
                        'display_order' => $order,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
                DB::table('soft_skill_assessment_questions')->insert($rows);
            }
        });
    }

    private function coprimeStride(int $modulus, int $preferred): int
    {
        if ($modulus <= 1) {
            return 1;
        }

        $stride = max(1, $preferred % $modulus) ?: 1;
        while ($this->gcd($stride, $modulus) !== 1) {
            $stride++;
        }

        return $stride;
    }

    private function gcd(int $a, int $b): int
    {
        while ($b !== 0) {
            [$a, $b] = [$b, $a % $b];
        }

        return abs($a);
    }
}
