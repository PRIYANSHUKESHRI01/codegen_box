<?php

namespace App\Http\Controllers\Api\Concerns;

use App\Models\Contest;
use App\Models\QuestionUploadBatch;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillAssessmentQuestion;
use App\Models\SoftSkillAssessmentSet;
use App\Models\SoftSkillQuestion;
use App\Models\SoftSkillResponse;
use App\Services\GeminiSoftSkillQuestionGeneratorService;
use App\Services\SoftSkillQuestionSetService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Shared Soft Skills authoring, question-set attachment, bank browsing, and
 * lifecycle synchronization for both TpoContestController and
 * AdminContestController.
 */
trait ManagesContestSoftSkills
{
    /**
     * Authorize the caller to read/modify this Soft Skills contest.
     */
    abstract protected function authorizeSoftSkillContestAccess(Request $request, Contest $contest): void;

    /**
     * Scope for SoftSkillQuestionSetService "Already used?" markers.
     *
     * @param  Builder<SoftSkillAssessment>  $tests
     */
    abstract protected function scopeOwnSoftSkillTests(Request $request, Builder $tests): mixed;

    /**
     * Validation rules merged into store() for unified Coding / SQL / Soft Skills contest creation.
     *
     * @return array<string, mixed>
     */
    protected function contestSoftSkillCreationRules(): array
    {
        return [
            'contest_format' => ['sometimes', Rule::in(Contest::CONTEST_FORMATS)],
            'question_source' => ['sometimes', Rule::in(Contest::QUESTION_SOURCES)],
            'upload_batch_id' => ['nullable', 'integer', 'exists:question_upload_batches,id'],
            'points_per_problem' => ['sometimes', 'integer', 'min:1', 'max:1000'],
            'duration_minutes' => ['sometimes', 'integer', 'min:5', 'max:240'],
            'pass_percentage' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'max_attempts' => ['nullable', 'integer', 'min:1', 'max:20'],
            'question_set_id' => ['nullable', 'integer', Rule::exists('soft_skill_assessments', 'id')->where('is_question_set', true)],
            'auto_fill_composition' => ['nullable', 'array'],
            'auto_fill_composition.*' => ['integer', 'min:0', 'max:100'],
            'auto_fill_difficulty' => ['nullable', Rule::in(['all', ...SoftSkillQuestion::DIFFICULTIES])],
            'soft_skill_question_ids' => ['nullable', 'array'],
            'soft_skill_question_ids.*' => ['integer', 'exists:soft_skill_questions,id'],
            'publish' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Derive default Soft Skills duration (minutes) from the contest window when
     * `duration_minutes` isn't explicitly passed.
     */
    protected function resolveSoftSkillDurationMinutes(array $validated): int
    {
        if (isset($validated['duration_minutes'])) {
            return (int) $validated['duration_minutes'];
        }

        $start = strtotime((string) ($validated['start_at'] ?? ''));
        $end = strtotime((string) ($validated['end_at'] ?? ''));
        if ($start && $end && $end > $start) {
            $minutes = (int) round(($end - $start) / 60);

            return max(5, min(240, $minutes));
        }

        return 45;
    }

    /**
     * Creates the backing SoftSkillAssessment and attaches any requested
     * library set, auto-fill category counts, or individual bank MCQs.
     *
     * @param  array<string, mixed>  $assessmentAttributes
     * @param  array<string, mixed>  $validated
     * @return array{0: SoftSkillAssessment, 1: array<string, array{requested: int, attached: int}>}
     */
    protected function createBackingSoftSkillAssessment(
        Request $request,
        array $assessmentAttributes,
        array $validated
    ): array {
        $setId = $validated['question_set_id'] ?? null;
        $uploadBatchId = isset($validated['upload_batch_id']) ? (int) $validated['upload_batch_id'] : null;
        $composition = $validated['auto_fill_composition'] ?? [];
        $autoFillDifficulty = $validated['auto_fill_difficulty'] ?? null;
        $questionIds = $validated['soft_skill_question_ids'] ?? [];
        $publish = (bool) ($validated['publish'] ?? false);

        $assessment = SoftSkillAssessment::create([
            ...$assessmentAttributes,
            'status' => SoftSkillAssessment::STATUS_DRAFT,
        ]);

        if ($uploadBatchId !== null) {
            $batch = QuestionUploadBatch::findOrFail($uploadBatchId);
            if (method_exists($this, 'authorizeQuestionUploadBatch')) {
                $this->authorizeQuestionUploadBatch($request, $batch);
            }
            if ($batch->contest_format !== QuestionUploadBatch::FORMAT_SOFT_SKILLS) {
                throw ValidationException::withMessages([
                    'upload_batch_id' => ['Selected upload batch does not contain Soft Skills / Aptitude MCQs.'],
                ]);
            }
            $batchQuestionIds = collect($batch->question_ids ?? [])->map(fn ($id) => (int) $id)->filter()->values()->all();
            $questionIds = array_values(array_unique([...$batchQuestionIds, ...array_map('intval', is_array($questionIds) ? $questionIds : [])]));

            $backingSet = SoftSkillAssessment::where('upload_batch_id', $batch->id)
                ->where('is_question_set', true)
                ->first();
            if ($backingSet !== null && $batchQuestionIds !== []) {
                SoftSkillAssessmentSet::create([
                    'soft_skill_assessment_id' => $assessment->id,
                    'question_set_id' => $backingSet->id,
                    'set_title' => $backingSet->title,
                    'set_number' => $backingSet->question_set_number,
                    'questions_added' => count($batchQuestionIds),
                    'added_by' => $request->user()?->id,
                ]);
            }
        }

        if ($setId !== null) {
            app(SoftSkillQuestionSetService::class)->attach(
                $assessment,
                SoftSkillAssessment::findOrFail($setId),
                $request->user()
            );
        }

        $shortfalls = [];
        if (is_array($composition) && $composition !== []) {
            [, $shortfalls] = $this->applyAutoFillComposition($assessment, $composition, $autoFillDifficulty);
        }

        if (is_array($questionIds) && $questionIds !== []) {
            $alreadyIds = $assessment->assessmentQuestions()->pluck('soft_skill_question_id')->all();
            $order = $assessment->assessmentQuestions()->count();
            $questions = SoftSkillQuestion::whereIn('id', $questionIds)->where('is_active', true)->get()->keyBy('id');

            foreach ($questionIds as $qid) {
                $qid = (int) $qid;
                if (in_array($qid, $alreadyIds, true) || ! $questions->has($qid)) {
                    continue;
                }
                SoftSkillAssessmentQuestion::create([
                    'soft_skill_assessment_id' => $assessment->id,
                    'soft_skill_question_id' => $qid,
                    'display_order' => $order++,
                ]);
                $alreadyIds[] = $qid;
            }
        }

        if ($publish) {
            if (! $assessment->assessmentQuestions()->exists()) {
                throw ValidationException::withMessages([
                    'publish' => ['Add at least one Soft Skills question or choose a question set before publishing.'],
                ]);
            }
            $assessment->update(['status' => SoftSkillAssessment::STATUS_PUBLISHED]);
        }

        return [$assessment, $shortfalls];
    }

    /**
     * @param  array<string, int>  $composition
     * @return array{0: int, 1: array<string, array{requested: int, attached: int}>}
     */
    protected function applyAutoFillComposition(
        SoftSkillAssessment $assessment,
        array $composition,
        ?string $difficulty = null
    ): array {
        $alreadyAttachedIds = $assessment->assessmentQuestions()->pluck('soft_skill_question_id');
        $nextOrder = $assessment->assessmentQuestions()->count();
        $shortfalls = [];
        $attachedCount = 0;
        $filterDifficulty = in_array($difficulty, SoftSkillQuestion::DIFFICULTIES, true) ? $difficulty : null;

        foreach ($composition as $category => $requestedCount) {
            $requestedCount = (int) $requestedCount;
            if ($requestedCount <= 0 || ! in_array($category, SoftSkillQuestion::CATEGORIES, true)) {
                continue;
            }

            $query = SoftSkillQuestion::where('category', $category)
                ->where('is_active', true)
                ->whereNotIn('id', $alreadyAttachedIds);

            if ($filterDifficulty !== null) {
                $query->where('difficulty', $filterDifficulty);
            }

            $picked = $query
                ->inRandomOrder()
                ->limit($requestedCount)
                ->get();

            foreach ($picked as $question) {
                SoftSkillAssessmentQuestion::create([
                    'soft_skill_assessment_id' => $assessment->id,
                    'soft_skill_question_id' => $question->id,
                    'display_order' => $nextOrder++,
                ]);
                $alreadyAttachedIds->push($question->id);
                $attachedCount++;
            }

            if ($picked->count() < $requestedCount) {
                $shortfalls[$category] = ['requested' => $requestedCount, 'attached' => $picked->count()];
            }
        }

        return [$attachedCount, $shortfalls];
    }

    /**
     * Keep linked SoftSkillAssessment metadata & publish state aligned when a
     * Soft Skills contest is updated.
     */
    protected function syncLinkedSoftSkillAssessment(Contest $contest, array $validated): void
    {
        if (! $contest->isSoftSkillsFormat() || $contest->soft_skill_assessment_id === null) {
            return;
        }

        $assessment = $contest->softSkillAssessment;
        if (! $assessment) {
            return;
        }

        if (($validated['status'] ?? null) === Contest::STATUS_PUBLISHED && ! $assessment->assessmentQuestions()->exists()) {
            throw ValidationException::withMessages([
                'status' => ['Add at least one Soft Skills question (or a question set) before publishing.'],
            ]);
        }

        $sync = [];
        foreach (['title', 'description', 'status', 'duration_minutes', 'pass_percentage', 'max_attempts', 'placement_drive_id', 'branch_audience', 'owning_college_id'] as $field) {
            if (array_key_exists($field, $validated)) {
                $sync[$field] = $validated[$field];
            }
        }

        if ($sync !== []) {
            $assessment->update($sync);
        }
    }

    protected function duplicateBackingSoftSkillAssessment(Contest $contest, int $creatorId, string $newTitle): ?SoftSkillAssessment
    {
        if (! $contest->isSoftSkillsFormat() || $contest->soft_skill_assessment_id === null) {
            return null;
        }

        $source = $contest->softSkillAssessment;
        if (! $source) {
            return null;
        }

        $copy = SoftSkillAssessment::create([
            'title' => $newTitle,
            'slug' => SoftSkillAssessment::uniqueSlug($newTitle),
            'description' => $source->description,
            'status' => SoftSkillAssessment::STATUS_DRAFT,
            'assessment_type' => $source->assessment_type,
            'is_question_set' => false,
            'owning_college_id' => $source->owning_college_id,
            'owning_company_id' => $source->owning_company_id,
            'placement_drive_id' => $source->placement_drive_id,
            'duration_minutes' => $source->duration_minutes,
            'pass_percentage' => $source->pass_percentage,
            'max_attempts' => $source->max_attempts,
            'created_by' => $creatorId,
            'branch_audience' => $source->branch_audience,
        ]);

        foreach ($source->assessmentQuestions()->orderBy('display_order')->get() as $aq) {
            SoftSkillAssessmentQuestion::create([
                'soft_skill_assessment_id' => $copy->id,
                'soft_skill_question_id' => $aq->soft_skill_question_id,
                'display_order' => $aq->display_order,
            ]);
        }

        foreach ($source->appliedSets()->get() as $applied) {
            SoftSkillAssessmentSet::create([
                'soft_skill_assessment_id' => $copy->id,
                'question_set_id' => $applied->question_set_id,
                'set_title' => $applied->set_title,
                'set_number' => $applied->set_number,
                'questions_added' => $applied->questions_added,
                'added_by' => $creatorId,
            ]);
        }

        return $copy;
    }

    public function softSkillQuestionSets(Request $request, SoftSkillQuestionSetService $sets)
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'usage' => ['nullable', Rule::in(['all', 'used', 'unused'])],
            'set_category' => ['nullable', Rule::in(['all', ...SoftSkillAssessment::SET_CATEGORIES])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'regex:/^(all|\d{1,3})$/i'],
        ]);

        return response()->json($sets->catalogue(fn (Builder $tests) => $this->scopeOwnSoftSkillTests($request, $tests), $filters));
    }

    public function softSkillQuestionBank(Request $request)
    {
        $difficultyFilter = $request->query('difficulty');
        $categoryFilter = $request->query('category');
        $searchFilter = trim((string) $request->query('search', ''));

        $baseQuery = SoftSkillQuestion::where('is_active', true);

        if ($searchFilter !== '') {
            $like = '%'.addcslashes($searchFilter, '\\%_').'%';
            $baseQuery->where('question_text', 'like', $like);
        }

        if ($categoryFilter && in_array($categoryFilter, SoftSkillQuestion::CATEGORIES, true)) {
            $baseQuery->where('category', $categoryFilter);
        }

        $difficultyCounts = collect(SoftSkillQuestion::DIFFICULTIES)
            ->mapWithKeys(fn (string $diff) => [
                $diff => (clone $baseQuery)->where('difficulty', $diff)->count(),
            ]);

        $filteredQuery = clone $baseQuery;
        if ($difficultyFilter && in_array($difficultyFilter, SoftSkillQuestion::DIFFICULTIES, true)) {
            $filteredQuery->where('difficulty', $difficultyFilter);
        }

        $perPage = max(10, min((int) $request->query('per_page', 30), 100));
        $questions = $filteredQuery
            ->with([
                'uploadBatch.college:id,name,short_code',
                'uploadBatch.uploader:id,name,role',
                'createdBy:id,name,role',
                'createdByCollege:id,name,short_code',
            ])
            ->orderByDesc('id')
            ->paginate($perPage);

        $questions->through(function (SoftSkillQuestion $q) {
            $data = $q->toArray();
            $data['uploaded_by'] = $q->provenanceTag();

            return $data;
        });

        return response()->json([
            'questions' => $questions,
            'counts' => collect(SoftSkillQuestion::CATEGORIES)
                ->mapWithKeys(function (string $category) use ($difficultyFilter) {
                    $q = SoftSkillQuestion::where('category', $category)->where('is_active', true);
                    if ($difficultyFilter && in_array($difficultyFilter, SoftSkillQuestion::DIFFICULTIES, true)) {
                        $q->where('difficulty', $difficultyFilter);
                    }

                    return [$category => $q->count()];
                }),
            'difficulty_counts' => $difficultyCounts,
        ]);
    }

    public function storeSoftSkillBankQuestion(Request $request)
    {
        $validated = $request->validate([
            'category' => ['required', Rule::in(SoftSkillQuestion::CATEGORIES)],
            'difficulty' => ['required', Rule::in(SoftSkillQuestion::DIFFICULTIES)],
            'question_text' => ['required', 'string'],
            'options' => ['required', 'array', 'size:4'],
            'options.*' => ['required', 'string'],
            'correct_index' => ['required', 'integer', 'min:0', 'max:3'],
            'explanation' => ['nullable', 'string'],
        ]);

        $question = SoftSkillQuestion::create([
            ...$validated,
            'is_active' => true,
            'created_by' => $request->user()->id,
        ]);

        return response()->json(['question' => $question], 201);
    }

    public function generateSoftSkillBankQuestions(Request $request, GeminiSoftSkillQuestionGeneratorService $generator)
    {
        $validated = $request->validate([
            'category' => ['required', Rule::in(SoftSkillQuestion::CATEGORIES)],
            'difficulty' => ['required', Rule::in(SoftSkillQuestion::DIFFICULTIES)],
            'count' => ['required', 'integer', 'min:1', 'max:15'],
        ]);

        try {
            $generated = $generator->generate($validated['category'], $validated['difficulty'], $validated['count']);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $questions = collect($generated)->map(fn (array $item) => SoftSkillQuestion::create([
            ...$item,
            'category' => $validated['category'],
            'difficulty' => $validated['difficulty'],
            'is_active' => true,
            'created_by' => $request->user()->id,
        ]));

        return response()->json(['questions' => $questions], 201);
    }

    public function softSkillQuestions(Request $request, Contest $contest)
    {
        $this->authorizeSoftSkillContestAccess($request, $contest);
        $assessment = $this->requireSoftSkillAssessment($contest);

        return response()->json([
            'questions' => $assessment->assessmentQuestions()
                ->with([
                    'question:id,category,difficulty,question_text,options,correct_index,source_origin,upload_batch_id,created_by,created_by_college_id',
                    'question.uploadBatch.college:id,name,short_code',
                    'question.uploadBatch.uploader:id,name,role',
                    'question.createdBy:id,name,role',
                    'question.createdByCollege:id,name,short_code',
                ])
                ->orderBy('display_order')
                ->get()
                ->map(function (SoftSkillAssessmentQuestion $aq) {
                    $row = $aq->toArray();
                    if ($aq->question && isset($row['question'])) {
                        $row['question']['uploaded_by'] = $aq->question->provenanceTag();
                    }

                    return $row;
                }),
        ]);
    }

    public function storeSoftSkillQuestion(Request $request, Contest $contest)
    {
        $this->authorizeSoftSkillContestAccess($request, $contest);
        $assessment = $this->requireSoftSkillAssessment($contest);

        $validated = $request->validate([
            'soft_skill_question_id' => ['required', 'integer', 'exists:soft_skill_questions,id'],
            'display_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $assessmentQuestion = SoftSkillAssessmentQuestion::create([
            'soft_skill_assessment_id' => $assessment->id,
            'soft_skill_question_id' => $validated['soft_skill_question_id'],
            'display_order' => $validated['display_order'] ?? $assessment->assessmentQuestions()->count(),
        ]);

        return response()->json([
            'assessment_question' => $assessmentQuestion->load('question:id,category,difficulty,question_text,options,correct_index'),
        ], 201);
    }

    public function destroySoftSkillQuestion(
        Request $request,
        Contest $contest,
        SoftSkillAssessmentQuestion $assessmentQuestion
    ) {
        $this->authorizeSoftSkillContestAccess($request, $contest);
        $assessment = $this->requireSoftSkillAssessment($contest);

        abort_unless($assessmentQuestion->soft_skill_assessment_id === $assessment->id, 404);

        if (SoftSkillResponse::where('soft_skill_assessment_question_id', $assessmentQuestion->id)->whereNotNull('selected_index')->exists()) {
            return response()->json(['message' => 'Cannot remove a question that a candidate has already answered.'], 422);
        }

        $assessmentQuestion->delete();

        return response()->json(['message' => 'Question removed from the assessment.']);
    }

    public function autoFillSoftSkillQuestions(Request $request, Contest $contest)
    {
        $this->authorizeSoftSkillContestAccess($request, $contest);
        $assessment = $this->requireSoftSkillAssessment($contest);

        $validated = $request->validate([
            'composition' => ['required', 'array', 'min:1'],
            'composition.*' => ['required', 'integer', 'min:0', 'max:100'],
            'difficulty' => ['nullable', Rule::in(['all', ...SoftSkillQuestion::DIFFICULTIES])],
        ]);

        [$attachedCount, $shortfalls] = $this->applyAutoFillComposition(
            $assessment,
            $validated['composition'],
            $validated['difficulty'] ?? null
        );

        return response()->json([
            'attached_count' => $attachedCount,
            'shortfalls' => $shortfalls,
            'total_questions' => $assessment->assessmentQuestions()->count(),
        ], 201);
    }

    public function attachSoftSkillQuestionSet(
        Request $request,
        Contest $contest,
        SoftSkillQuestionSetService $sets
    ) {
        $this->authorizeSoftSkillContestAccess($request, $contest);
        $assessment = $this->requireSoftSkillAssessment($contest);

        $validated = $request->validate(['question_set_id' => ['required', 'integer', 'exists:soft_skill_assessments,id']]);

        $result = $sets->attach($assessment, SoftSkillAssessment::findOrFail($validated['question_set_id']), $request->user());

        return response()->json($result + ['applied_sets' => $assessment->appliedSets()->get()], 201);
    }

    protected function requireSoftSkillAssessment(Contest $contest): SoftSkillAssessment
    {
        abort_unless($contest->isSoftSkillsFormat() && $contest->soft_skill_assessment_id !== null, 404, 'This contest does not use Soft Skills questions.');

        return $contest->softSkillAssessment()->firstOrFail();
    }

    /**
     * Eager-load summary relation payload for soft skill contests.
     */
    protected function softSkillRelationLoad(): array
    {
        return [
            'softSkillAssessment' => fn ($q) => $q
                ->select('id', 'title', 'slug', 'status', 'assessment_type', 'duration_minutes', 'pass_percentage', 'max_attempts')
                ->withCount(['assessmentQuestions', 'sessions'])
                ->with('appliedSets'),
        ];
    }
}
