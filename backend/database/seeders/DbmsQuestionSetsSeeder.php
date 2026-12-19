<?php

namespace Database\Seeders;

use App\Models\CoreQuestion;
use App\Models\CoreQuestionSet;
use App\Models\CoreQuestionSetItem;
use App\Models\CoreSubject;
use App\Models\CoreTopic;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DbmsQuestionSetsSeeder extends Seeder
{
    /**
     * Loads all 20 curated hard DBMS sets (10 questions each = 200 questions).
     *
     * @return list<array<string, mixed>>
     */
    public static function definitions(): array
    {
        return array_merge(
            require __DIR__ . '/data/dbms_sets_part1.php',
            require __DIR__ . '/data/dbms_sets_part2.php',
            require __DIR__ . '/data/dbms_sets_part3.php',
            require __DIR__ . '/data/dbms_sets_part4.php',
        );
    }

    public function run(): void
    {
        $subject = CoreSubject::query()
            ->where('discipline_code', 'cse')
            ->where('code', 'dbms')
            ->first();

        if (! $subject) {
            return;
        }

        $topicsByCode = CoreTopic::query()
            ->where('subject_id', $subject->id)
            ->pluck('id', 'code');

        $sets = self::definitions();
        $now = now();

        DB::transaction(function () use ($sets, $subject, $topicsByCode, $now) {
            foreach ($sets as $setDef) {
                $set = CoreQuestionSet::query()->updateOrCreate(
                    [
                        'subject_id' => $subject->id,
                        'set_number' => $setDef['set_number'],
                    ],
                    [
                        'title' => $setDef['title'],
                        'focus_topic' => $setDef['focus_topic'] ?? null,
                        'difficulty' => 'hard',
                        'estimated_minutes' => 15,
                        'is_active' => true,
                    ]
                );

                $keepQuestionIds = [];
                foreach (array_values($setDef['questions']) as $idx => $qDef) {
                    $topicCode = $qDef['topic_code'] ?? ($setDef['topic_code'] ?? null);
                    $topicId = $topicCode ? ($topicsByCode[$topicCode] ?? null) : null;
                    $isNumeric = ($qDef['type'] ?? 'mcq_single') === CoreQuestion::TYPE_NUMERIC;

                    $existing = CoreQuestion::query()
                        ->where('external_id', $qDef['external_id'])
                        ->first();

                    $attributes = [
                        'discipline_code' => 'cse',
                        'subject_id' => $subject->id,
                        'topic_id' => $topicId,
                        'type' => $qDef['type'] ?? CoreQuestion::TYPE_MCQ_SINGLE,
                        'stem' => $qDef['stem'],
                        'options' => $isNumeric ? null : ($qDef['options'] ?? []),
                        'correct' => $isNumeric ? null : ($qDef['correct'] ?? []),
                        'numeric_min' => $isNumeric ? ($qDef['numeric_min'] ?? null) : null,
                        'numeric_max' => $isNumeric ? ($qDef['numeric_max'] ?? ($qDef['numeric_min'] ?? null)) : null,
                        'numeric_unit' => $qDef['numeric_unit'] ?? null,
                        'marks' => 1.0,
                        'negative_marks' => 0.0,
                        'difficulty' => 'hard',
                        'explanation' => $qDef['explanation'] ?? null,
                        'tags' => ['dbms', 'set-' . $setDef['set_number'], 'hard'],
                        'source' => 'AptRun Curated DBMS Sets v1',
                        'usage' => CoreQuestion::USAGE_BOTH,
                        'status' => CoreQuestion::STATUS_PUBLISHED,
                        'published_at' => $existing?->published_at ?? $now,
                    ];

                    if ($existing) {
                        $existing->fill($attributes)->save();
                        $question = $existing;
                    } else {
                        $question = CoreQuestion::query()->create($attributes + [
                            'external_id' => $qDef['external_id'],
                            'public_id' => (string) Str::ulid(),
                        ]);
                    }

                    $position = $idx + 1;
                    CoreQuestionSetItem::query()->updateOrCreate(
                        [
                            'core_question_set_id' => $set->id,
                            'core_question_id' => $question->id,
                        ],
                        [
                            'position' => $position,
                        ]
                    );

                    $keepQuestionIds[] = $question->id;
                }

                CoreQuestionSetItem::query()
                    ->where('core_question_set_id', $set->id)
                    ->whereNotIn('core_question_id', $keepQuestionIds)
                    ->delete();
            }
        });
    }
}
