<?php

namespace App\Services\Core;

use App\Models\CorePracticeAnswer;
use App\Models\CoreQuestion;
use App\Models\CoreQuestionSet;
use App\Models\CoreQuestionSetItem;
use App\Models\CoreQuestionSetProgress;
use App\Models\CoreSubject;
use App\Models\CoreTopic;
use App\Models\User;
use App\Services\PlanGate;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

/**
 * Untimed Core Prep practice: serve a question, take the answer, show the key and the worked solution.
 *
 * Practice only ever serves PUBLISHED questions whose `usage` allows it, from the student's own branch
 * family — so a test-only question can never be revealed by practising. The question is sent WITHOUT its
 * key or explanation; both come back only in the answer response.
 */
class CorePracticeService
{
    public function __construct(private readonly PlanGate $gate, private readonly CoreMasteryService $mastery) {}

    /**
     * The next question for a student.
     *
     *  new    — something they have not answered yet (falls back to the least recently seen when they have done them all)
     *  weak   — from the topics they get wrong most often
     *  review — a question they last got wrong
     *
     * @param  array{mode?: string, subject_id?: int|null, topic_id?: int|null, difficulty?: string|null, exclude?: int|null}  $filters
     */
    public function next(User $user, array $filters = []): ?CoreQuestion
    {
        $base = CoreQuestion::query()->forPractice()
            ->where('discipline_code', $user->discipline)
            // Only the subjects this student's own programme is offered (a BA English student is never served Sanskrit grammar).
            ->whereIn('subject_id', CoreSubject::idsVisibleTo((string) $user->discipline, $user->branch_code))
            ->when($filters['subject_id'] ?? null, fn ($q, $v) => $q->where('subject_id', $v))
            ->when($filters['topic_id'] ?? null, fn ($q, $v) => $q->where('topic_id', $v))
            ->when($filters['difficulty'] ?? null, fn ($q, $v) => $q->where('difficulty', $v))
            ->when($filters['exclude'] ?? null, fn ($q, $v) => $q->where('core_questions.id', '!=', $v))
            ->with(['subject:id,name', 'topic:id,name']);

        $mode = $filters['mode'] ?? 'new';

        if ($mode === 'review') {
            // Last answer to the question was wrong: nothing answered it correctly since.
            $wrong = (clone $base)->whereExists(function ($q) use ($user) {
                $q->select(DB::raw(1))->from('core_practice_answers as a')
                    ->whereColumn('a.core_question_id', 'core_questions.id')->where('a.user_id', $user->id)->where('a.is_correct', false)
                    ->whereNotExists(fn ($later) => $later->select(DB::raw(1))->from('core_practice_answers as b')
                        ->whereColumn('b.core_question_id', 'a.core_question_id')->where('b.user_id', $user->id)->whereColumn('b.id', '>', 'a.id'));
            })->inRandomOrder()->first();

            return $wrong;
        }

        if ($mode === 'weak') {
            $weak = $this->weakTopicIds($user);

            if ($weak !== []) {
                $picked = $this->unseenFirst((clone $base)->whereIn('topic_id', $weak), $user);

                if ($picked !== null) {
                    return $picked;
                }
            }
        }

        return $this->unseenFirst($base, $user);
    }

    /**
     * Records a practice answer and returns the verdict WITH the key and explanation.
     *
     * @param  mixed  $selected
     * @return array<string, mixed>
     */
    public function answer(User $user, CoreQuestion $question, mixed $selected, mixed $numeric, ?int $timeTaken, ?int $sittingId = null, ?int $setId = null): array
    {
        if (! $question->isPublished()
            || ! in_array($question->usage, [CoreQuestion::USAGE_PRACTICE, CoreQuestion::USAGE_BOTH], true)
            || $question->discipline_code !== $user->discipline
            || ! in_array((int) $question->subject_id, CoreSubject::idsVisibleTo((string) $user->discipline, $user->branch_code), true)) {
            abort(404);
        }

        $set = null;
        $progress = null;
        if ($setId !== null) {
            $set = $this->resolveVisibleSet($user, $setId);
            if (! CoreQuestionSetItem::where('core_question_set_id', $set->id)->where('core_question_id', $question->id)->exists()) {
                abort(404);
            }
            $progress = CoreQuestionSetProgress::firstOrCreate(
                ['user_id' => $user->id, 'core_question_set_id' => $set->id],
                ['current_run' => 1, 'completed_runs' => 0]
            );
        }

        $this->gate->assertCorePracticeWithinLimit($user);

        [$chosen, $value] = CoreGrader::sanitise($question, $selected, $numeric);
        $verdict = CoreGrader::evaluate($question, $chosen, $value);

        if (! $verdict['answered']) {
            throw ValidationException::withMessages(['answer' => [$question->isNumeric() ? 'Enter a number.' : 'Choose an answer.']]);
        }

        $run = $progress ? max(1, (int) $progress->current_run) : 1;

        DB::transaction(function () use ($user, $question, $chosen, $value, $verdict, $timeTaken, $sittingId, $set, $run) {
            CorePracticeAnswer::create([
                'user_id' => $user->id,
                'core_question_id' => $question->id,
                'subject_id' => $question->subject_id,
                'topic_id' => $question->topic_id,
                'selected' => $chosen,
                'numeric_value' => $value,
                'is_correct' => $verdict['correct'],
                'time_taken_seconds' => $timeTaken !== null ? min(max($timeTaken, 0), 7200) : null,
                'study_sitting_id' => $sittingId,
                'core_question_set_id' => $set?->id,
                'set_run' => $run,
            ]);
            // The key locks as soon as anyone answers (see CoreQuestion::isKeyLocked).
            CoreQuestion::whereKey($question->id)->increment('attempts_count');
        });

        $setProgress = null;
        if ($set !== null && $progress !== null) {
            $setProgress = $this->syncSetProgress($user, $set, $progress);
        }

        return [
            'correct' => $verdict['correct'],
            'key' => $question->isNumeric()
                ? ['min' => $question->numeric_min, 'max' => $question->numeric_max, 'unit' => $question->numeric_unit]
                : ['correct' => $question->correct],
            'explanation' => $question->explanation,
            'selected' => $chosen,
            'numeric_value' => $value,
            'set_progress' => $setProgress,
        ];
    }

    /**
     * Curated question sets for a subject (e.g., DBMS Sets 1..20) + per-set completion for this student.
     *
     * @return array<string, mixed>
     */
    public function subjectSetsOverview(User $user, CoreSubject $subject): array
    {
        if (! $subject->is_active
            || $subject->discipline_code !== $user->discipline
            || ! in_array((int) $subject->id, CoreSubject::idsVisibleTo((string) $user->discipline, $user->branch_code), true)) {
            abort(404);
        }

        $hasQuestionSets = Schema::hasTable('core_question_sets')
            && Schema::hasTable('core_question_set_items')
            && Schema::hasTable('core_question_set_progress');

        $sets = $hasQuestionSets
            ? CoreQuestionSet::query()
                ->where('subject_id', $subject->id)
                ->where('is_active', true)
                ->withCount('items')
                ->orderBy('set_number')
                ->get()
            : collect();

        $setIds = $sets->pluck('id')->all();
        $progressBySet = $setIds === []
            ? collect()
            : CoreQuestionSetProgress::where('user_id', $user->id)
                ->whereIn('core_question_set_id', $setIds)
                ->get()
                ->keyBy('core_question_set_id');

        $answersBySetRun = ($setIds === [] || ! Schema::hasColumn('core_practice_answers', 'core_question_set_id'))
            ? collect()
            : CorePracticeAnswer::query()
                ->where('user_id', $user->id)
                ->whereIn('core_question_set_id', $setIds)
                ->selectRaw('core_question_set_id, set_run, core_question_id, max(case when is_correct then 1 else 0 end) as was_correct')
                ->groupBy('core_question_set_id', 'set_run', 'core_question_id')
                ->get()
                ->groupBy(fn ($r) => $r->core_question_set_id . ':' . $r->set_run);

        $totalQuestions = 0;
        $completedSets = 0;
        $scoresSum = 0.0;
        $scoresCount = 0;

        $mappedSets = $sets->map(function (CoreQuestionSet $set) use ($progressBySet, $answersBySetRun, &$totalQuestions, &$completedSets, &$scoresSum, &$scoresCount) {
            $total = (int) $set->items_count;
            $totalQuestions += $total;

            /** @var CoreQuestionSetProgress|null $prog */
            $prog = $progressBySet->get($set->id);
            $run = $prog ? max(1, (int) $prog->current_run) : 1;
            $rows = $answersBySetRun->get($set->id . ':' . $run, collect());
            $answeredInRun = $rows->count();
            $correctInRun = (int) $rows->sum('was_correct');
            $completed = $prog !== null && $prog->completed_at !== null;

            if ($completed) {
                $completedSets++;
            }
            if ($prog?->best_score_percent !== null) {
                $scoresSum += (float) $prog->best_score_percent;
                $scoresCount++;
            }

            return [
                'id' => $set->id,
                'set_number' => $set->set_number,
                'title' => $set->title,
                'focus_topic' => $set->focus_topic,
                'difficulty' => $set->difficulty,
                'estimated_minutes' => $set->estimated_minutes,
                'question_count' => $total,
                'current_run' => $run,
                'answered_in_run' => $answeredInRun,
                'correct_in_run' => $correctInRun,
                'run_completed' => $total > 0 && $answeredInRun >= $total,
                'completed' => $completed,
                'completed_runs' => (int) ($prog?->completed_runs ?? 0),
                'last_score_percent' => $prog?->last_score_percent !== null ? round((float) $prog->last_score_percent) : null,
                'best_score_percent' => $prog?->best_score_percent !== null ? round((float) $prog->best_score_percent) : null,
                'completed_at' => $prog?->completed_at?->toIso8601String(),
            ];
        })->values();

        $topics = CoreTopic::query()
            ->where('subject_id', $subject->id)
            ->where('is_active', true)
            ->orderBy('sort')
            ->get(['id', 'code', 'name'])
            ->map(fn (CoreTopic $t) => ['id' => $t->id, 'code' => $t->code, 'name' => $t->name])
            ->values();

        $publishedCount = CoreQuestion::query()->forPractice()->where('subject_id', $subject->id)->count();

        return [
            'subject' => [
                'id' => $subject->id,
                'code' => $subject->code,
                'name' => $subject->name,
                'questions_count' => $publishedCount,
            ],
            'summary' => [
                'sets_total' => $mappedSets->count(),
                'sets_completed' => $completedSets,
                'completion_percent' => $mappedSets->isNotEmpty() ? round($completedSets / $mappedSets->count() * 100) : 0,
                'total_set_questions' => $totalQuestions,
                'average_best_percent' => $scoresCount > 0 ? round($scoresSum / $scoresCount) : null,
            ],
            'sets' => $mappedSets,
            'topics' => $topics,
        ];
    }

    /**
     * Serves the next unanswered question inside a fixed question set in deterministic order (1..N).
     *
     * @return array{question: ?CoreQuestion, set_progress: array<string, mixed>}
     */
    public function nextInSet(User $user, int $setId): array
    {
        $set = $this->resolveVisibleSet($user, $setId);
        $progress = CoreQuestionSetProgress::firstOrCreate(
            ['user_id' => $user->id, 'core_question_set_id' => $set->id],
            ['current_run' => 1, 'completed_runs' => 0]
        );
        $run = max(1, (int) $progress->current_run);

        $items = CoreQuestionSetItem::query()
            ->where('core_question_set_id', $set->id)
            ->orderBy('position')
            ->with(['question' => fn ($q) => $q->with(['subject:id,name', 'topic:id,name'])])
            ->get()
            ->filter(fn (CoreQuestionSetItem $item) => $item->question !== null
                && $item->question->isPublished()
                && in_array($item->question->usage, [CoreQuestion::USAGE_PRACTICE, CoreQuestion::USAGE_BOTH], true))
            ->values();

        $answeredRows = CorePracticeAnswer::query()
            ->where('user_id', $user->id)
            ->where('core_question_set_id', $set->id)
            ->where('set_run', $run)
            ->selectRaw('core_question_id, max(case when is_correct then 1 else 0 end) as was_correct')
            ->groupBy('core_question_id')
            ->get();

        $answeredIds = $answeredRows->pluck('core_question_id')->map(fn ($id) => (int) $id)->all();
        $answeredSet = array_flip($answeredIds);

        $nextQuestion = null;
        foreach ($items as $item) {
            if (! isset($answeredSet[(int) $item->core_question_id])) {
                $nextQuestion = $item->question;
                break;
            }
        }

        $setProgress = $this->buildSetProgressPayload(
            $set,
            $progress,
            $items->count(),
            count($answeredIds),
            (int) $answeredRows->sum('was_correct')
        );

        return ['question' => $nextQuestion, 'set_progress' => $setProgress];
    }

    /** Starts a fresh pass over a set while preserving completion status and best score. @return array<string, mixed> */
    public function retakeSet(User $user, CoreQuestionSet $set): array
    {
        $set = $this->resolveVisibleSet($user, $set->id);

        $progress = CoreQuestionSetProgress::firstOrCreate(
            ['user_id' => $user->id, 'core_question_set_id' => $set->id],
            ['current_run' => 1, 'completed_runs' => 0]
        );

        $hasAnswersInCurrent = CorePracticeAnswer::query()
            ->where('user_id', $user->id)
            ->where('core_question_set_id', $set->id)
            ->where('set_run', $progress->current_run)
            ->exists();

        if ($hasAnswersInCurrent) {
            $progress->current_run = max(1, (int) $progress->current_run) + 1;
            $progress->save();
        }

        $total = CoreQuestionSetItem::where('core_question_set_id', $set->id)->count();

        return $this->buildSetProgressPayload($set, $progress, $total, 0, 0);
    }

    private function resolveVisibleSet(User $user, int $setId): CoreQuestionSet
    {
        $set = CoreQuestionSet::query()
            ->whereKey($setId)
            ->where('is_active', true)
            ->with('subject:id,name,code,discipline_code,is_active')
            ->first();

        if (! $set || ! $set->subject || ! $set->subject->is_active
            || $set->subject->discipline_code !== $user->discipline
            || ! in_array((int) $set->subject_id, CoreSubject::idsVisibleTo((string) $user->discipline, $user->branch_code), true)) {
            abort(404);
        }

        return $set;
    }

    /** @return array<string, mixed> */
    private function syncSetProgress(User $user, CoreQuestionSet $set, CoreQuestionSetProgress $progress): array
    {
        $run = max(1, (int) $progress->current_run);
        $total = CoreQuestionSetItem::where('core_question_set_id', $set->id)->count();

        $rows = CorePracticeAnswer::query()
            ->where('user_id', $user->id)
            ->where('core_question_set_id', $set->id)
            ->where('set_run', $run)
            ->selectRaw('core_question_id, max(case when is_correct then 1 else 0 end) as was_correct')
            ->groupBy('core_question_id')
            ->get();

        $answered = $rows->count();
        $correct = (int) $rows->sum('was_correct');

        if ($total > 0 && $answered >= $total && $progress->completed_runs < $run) {
            $scorePct = round(($correct / $total) * 100, 2);
            $progress->completed_at ??= now();
            $progress->completed_runs = $run;
            $progress->last_score_percent = $scorePct;
            $progress->best_score_percent = $progress->best_score_percent !== null
                ? max((float) $progress->best_score_percent, $scorePct)
                : $scorePct;
            $progress->save();
        }

        return $this->buildSetProgressPayload($set, $progress, $total, $answered, $correct);
    }

    /** @return array<string, mixed> */
    private function buildSetProgressPayload(
        CoreQuestionSet $set,
        CoreQuestionSetProgress $progress,
        int $total,
        int $answeredInRun,
        int $correctInRun
    ): array {
        $nextSet = CoreQuestionSet::query()
            ->where('subject_id', $set->subject_id)
            ->where('is_active', true)
            ->where('set_number', '>', $set->set_number)
            ->orderBy('set_number')
            ->first(['id', 'set_number', 'title']);

        $runCompleted = $total > 0 && $answeredInRun >= $total;

        return [
            'id' => $set->id,
            'set_number' => $set->set_number,
            'title' => $set->title,
            'focus_topic' => $set->focus_topic,
            'subject_id' => $set->subject_id,
            'subject_name' => $set->relationLoaded('subject') ? $set->subject?->name : null,
            'current_run' => max(1, (int) $progress->current_run),
            'total' => $total,
            'answered_in_run' => $answeredInRun,
            'correct_in_run' => $correctInRun,
            'current_position' => min($total, $answeredInRun + 1),
            'run_completed' => $runCompleted,
            'completed' => $progress->completed_at !== null,
            'last_score_percent' => $progress->last_score_percent !== null ? round((float) $progress->last_score_percent) : null,
            'best_score_percent' => $progress->best_score_percent !== null ? round((float) $progress->best_score_percent) : null,
            'next_set' => $nextSet ? ['id' => $nextSet->id, 'set_number' => $nextSet->set_number, 'title' => $nextSet->title] : null,
        ];
    }

    /** Student-safe view of a question: everything needed to answer it, nothing that gives the answer away. @return array<string, mixed> */
    public function present(CoreQuestion $question, bool $shuffle = true): array
    {
        $options = $question->options ?? [];
        if ($shuffle && $options !== []) {
            shuffle($options);
        }

        return [
            'id' => $question->id,
            'type' => $question->type,
            'stem' => $question->stem,
            'image_url' => $question->imageUrl(),
            'options' => array_map(fn (array $o) => ['id' => $o['id'], 'text' => $o['text']], $options),
            'numeric_unit' => $question->numeric_unit,
            'marks' => $question->marks,
            'difficulty' => $question->difficulty,
            'subject' => $question->relationLoaded('subject') ? $question->subject?->name : null,
            'topic' => $question->relationLoaded('topic') ? $question->topic?->name : null,
        ];
    }

    /** @return array<int, int> topic ids the student gets wrong most often */
    private function weakTopicIds(User $user): array
    {
        $accuracy = $this->mastery->accuracyFor($user->id)['topics'];
        $min = (int) config('core_prep.mastery.weak_min_attempts', 3);

        $weak = array_filter($accuracy, fn ($s) => $s['attempts'] >= $min && $s['correct'] / $s['attempts'] < 0.6);
        uasort($weak, fn ($a, $b) => ($a['correct'] / $a['attempts']) <=> ($b['correct'] / $b['attempts']));

        return array_slice(array_keys($weak), 0, 5);
    }

    /** A question not answered yet, at random; when everything has been seen, the one seen longest ago. */
    private function unseenFirst($query, User $user): ?CoreQuestion
    {
        $unseen = (clone $query)->whereNotExists(fn ($q) => $q->select(DB::raw(1))->from('core_practice_answers as a')
            ->whereColumn('a.core_question_id', 'core_questions.id')->where('a.user_id', $user->id))
            ->inRandomOrder()->first();

        if ($unseen !== null) {
            return $unseen;
        }

        return (clone $query)
            ->leftJoin(DB::raw("(select core_question_id, max(created_at) as seen_at from core_practice_answers where user_id = {$user->id} group by core_question_id) as seen"), 'seen.core_question_id', '=', 'core_questions.id')
            ->orderBy('seen.seen_at')->select('core_questions.*')->first();
    }
}
