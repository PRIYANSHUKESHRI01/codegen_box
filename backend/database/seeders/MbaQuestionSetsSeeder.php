<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MbaQuestionSetsSeeder extends Seeder
{
    public function run(): void
    {
        if (
            !Schema::hasTable('core_subjects')
            || !Schema::hasTable('core_topics')
            || !Schema::hasTable('core_questions')
            || !Schema::hasTable('core_question_sets')
            || !Schema::hasTable('core_question_set_items')
        ) {
            return;
        }

        $subjects = DB::table('core_subjects')
            ->where('discipline_code', 'mba')
            ->pluck('id', 'code')
            ->all();

        if (empty($subjects)) {
            return;
        }

        $topics = DB::table('core_topics')
            ->whereIn('subject_id', array_values($subjects))
            ->get(['id', 'subject_id', 'code']);

        $topicMap = [];
        foreach ($topics as $t) {
            $topicMap[$t->subject_id . ':' . $t->code] = (int) $t->id;
        }

        $partFiles = [
            __DIR__ . '/data/mba_sets_part1.json',
            __DIR__ . '/data/mba_sets_part2.json',
            __DIR__ . '/data/mba_sets_part3.json',
            __DIR__ . '/data/mba_sets_part4.json',
        ];

        $allSets = [];
        foreach ($partFiles as $file) {
            if (!is_file($file)) {
                throw new \RuntimeException("Missing MBA dataset file: {$file}");
            }
            $decoded = json_decode((string) file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
            foreach ($decoded as $set) {
                $allSets[] = $set;
            }
        }

        if (empty($allSets)) {
            return;
        }

        $now = now()->toDateTimeString();

        DB::transaction(function () use ($allSets, $subjects, $topicMap, $now) {
            $setRows = [];
            $questionRows = [];
            $allExternalIds = [];

            foreach ($allSets as $set) {
                $subjCode = $set['subject_code'];
                if (!isset($subjects[$subjCode])) {
                    continue;
                }
                $subjectId = (int) $subjects[$subjCode];

                $setRows[] = [
                    'subject_id' => $subjectId,
                    'set_number' => (int) $set['set_number'],
                    'title' => $set['title'],
                    'focus_topic' => $set['focus_topic'],
                    'difficulty' => 'hard',
                    'estimated_minutes' => 25,
                    'is_active' => 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];

                foreach ($set['questions'] as $q) {
                    $topicKey = $subjectId . ':' . $q['topic_code'];
                    if (!isset($topicMap[$topicKey])) {
                        throw new \RuntimeException("Missing core_topic '{$q['topic_code']}' for subject '{$subjCode}'");
                    }
                    $extId = $q['external_id'];
                    $allExternalIds[] = $extId;

                    $questionRows[] = [
                        'public_id' => (string) Str::ulid(),
                        'external_id' => $extId,
                        'discipline_code' => 'mba',
                        'subject_id' => $subjectId,
                        'topic_id' => $topicMap[$topicKey],
                        'type' => $q['type'],
                        'stem' => $q['stem'],
                        'options' => $q['options'] !== null ? json_encode($q['options'], JSON_UNESCAPED_UNICODE) : null,
                        'correct' => $q['correct'] !== null ? json_encode($q['correct'], JSON_UNESCAPED_UNICODE) : null,
                        'numeric_min' => $q['numeric_min'],
                        'numeric_max' => $q['numeric_max'],
                        'numeric_unit' => $q['numeric_unit'],
                        'marks' => 1.0,
                        'negative_marks' => 0.0,
                        'difficulty' => 'hard',
                        'explanation' => $q['explanation'],
                        'tags' => json_encode([$subjCode, $q['topic_code'], 'mba', 'core_prep'], JSON_UNESCAPED_UNICODE),
                        'source' => 'curated_mba_2026',
                        'usage' => 'both',
                        'status' => 'published',
                        'published_at' => $now,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
            }

            foreach (array_chunk($setRows, 200) as $chunk) {
                DB::table('core_question_sets')->upsert(
                    $chunk,
                    ['subject_id', 'set_number'],
                    ['title', 'focus_topic', 'difficulty', 'estimated_minutes', 'is_active', 'updated_at']
                );
            }

            $setIdMap = [];
            $dbSets = DB::table('core_question_sets')
                ->whereIn('subject_id', array_values($subjects))
                ->get(['id', 'subject_id', 'set_number']);
            foreach ($dbSets as $s) {
                $setIdMap[$s->subject_id . ':' . $s->set_number] = (int) $s->id;
            }

            foreach (array_chunk($questionRows, 500) as $chunk) {
                DB::table('core_questions')->upsert(
                    $chunk,
                    ['external_id'],
                    [
                        'discipline_code',
                        'subject_id',
                        'topic_id',
                        'type',
                        'stem',
                        'options',
                        'correct',
                        'numeric_min',
                        'numeric_max',
                        'numeric_unit',
                        'marks',
                        'negative_marks',
                        'difficulty',
                        'explanation',
                        'tags',
                        'source',
                        'usage',
                        'status',
                        'published_at',
                        'updated_at',
                    ]
                );
            }

            $questionIdMap = [];
            foreach (array_chunk($allExternalIds, 1000) as $idChunk) {
                $rows = DB::table('core_questions')
                    ->whereIn('external_id', $idChunk)
                    ->get(['id', 'external_id']);
                foreach ($rows as $r) {
                    $questionIdMap[$r->external_id] = (int) $r->id;
                }
            }

            $itemRows = [];
            foreach ($allSets as $set) {
                $subjCode = $set['subject_code'];
                if (!isset($subjects[$subjCode])) {
                    continue;
                }
                $subjectId = (int) $subjects[$subjCode];
                $setId = $setIdMap[$subjectId . ':' . (int) $set['set_number']] ?? null;
                if (!$setId) {
                    continue;
                }
                foreach ($set['questions'] as $idx => $q) {
                    $qId = $questionIdMap[$q['external_id']] ?? null;
                    if (!$qId) {
                        continue;
                    }
                    $itemRows[] = [
                        'core_question_set_id' => $setId,
                        'core_question_id' => $qId,
                        'position' => $idx + 1,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
            }

            foreach (array_chunk($itemRows, 1000) as $chunk) {
                DB::table('core_question_set_items')->upsert(
                    $chunk,
                    ['core_question_set_id', 'core_question_id'],
                    ['position', 'updated_at']
                );
            }
        });
    }
}
