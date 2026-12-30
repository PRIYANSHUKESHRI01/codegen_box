<?php

namespace App\Http\Controllers\Api\Concerns;

use App\Models\CompanyRecommendedProblem;
use App\Models\Contest;
use App\Models\ContestProblem;
use App\Models\Problem;
use App\Models\QuestionUploadBatch;
use App\Models\SoftSkillQuestion;
use App\Services\QuestionUpload\ContestQuestionTemplateService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Shared Question Upload Studio endpoints & contest-attachment helpers for
 * both TpoContestController (admin_tpo) and AdminContestController
 * (admin_internal / superadmin).
 */
trait ManagesContestQuestionUploads
{
    protected function authorizeQuestionUploadBatch(Request $request, QuestionUploadBatch $batch): void
    {
        $user = $request->user();
        if ($user && $user->isCollegeTpo()) {
            abort_unless(
                (int) $batch->uploaded_by === (int) $user->id
                || ($user->college_id !== null && (int) $batch->college_id === (int) $user->college_id),
                404
            );
        }
    }

    public function questionUploadTemplates(ContestQuestionTemplateService $service)
    {
        return response()->json($service->templateCatalog());
    }

    public function downloadQuestionUploadTemplate(Request $request, ContestQuestionTemplateService $service): Response
    {
        $validated = $request->validate([
            'format' => ['required', Rule::in(QuestionUploadBatch::FORMATS)],
            'track' => ['nullable', Rule::in(QuestionUploadBatch::TRACKS)],
            'file_type' => ['nullable', Rule::in(['xlsx', 'csv'])],
        ]);

        $format = $validated['format'];
        $track = $validated['track'] ?? ($format === QuestionUploadBatch::FORMAT_SQL
            ? QuestionUploadBatch::TRACK_SQL
            : QuestionUploadBatch::TRACK_COMBINED);
        $fileType = $validated['file_type'] ?? 'xlsx';

        $file = $service->generateTemplate($format, $track, $fileType);

        return response($file['content'], 200, [
            'Content-Type' => $file['content_type'],
            'Content-Disposition' => 'attachment; filename="'.$file['filename'].'"',
        ]);
    }

    public function questionUploadBatches(Request $request)
    {
        $validated = $request->validate([
            'contest_format' => ['nullable', Rule::in(['all', ...QuestionUploadBatch::FORMATS])],
            'track' => ['nullable', Rule::in(['all', ...QuestionUploadBatch::TRACKS])],
        ]);

        $user = $request->user();
        $query = QuestionUploadBatch::query()
            ->with(['uploader:id,name,role', 'college:id,name,short_code'])
            ->latest('id');

        if ($user && $user->isCollegeTpo()) {
            $query->where(function ($q) use ($user): void {
                $q->where('uploaded_by', $user->id);
                if ($user->college_id !== null) {
                    $q->orWhere('college_id', $user->college_id);
                }
            });
        }

        if (! empty($validated['contest_format']) && $validated['contest_format'] !== 'all') {
            $query->where('contest_format', $validated['contest_format']);
        }

        if (! empty($validated['track']) && $validated['track'] !== 'all') {
            $query->where('track', $validated['track']);
        }

        return response()->json([
            'batches' => $query->limit(50)->get(),
        ]);
    }

    public function showQuestionUploadBatch(Request $request, QuestionUploadBatch $batch)
    {
        $this->authorizeQuestionUploadBatch($request, $batch);
        $batch->load(['uploader:id,name,role', 'college:id,name,short_code']);

        $ids = collect($batch->question_ids ?? [])->map(fn ($id) => (int) $id)->filter()->values()->all();
        $questions = [];

        if ($ids !== []) {
            if ($batch->contest_format === QuestionUploadBatch::FORMAT_SQL) {
                $questions = Problem::whereIn('id', $ids)
                    ->get(['id', 'slug', 'title', 'difficulty', 'problem_type', 'description'])
                    ->sortBy(fn (Problem $p) => array_search((int) $p->id, $ids, true))
                    ->values();
            } else {
                $questions = SoftSkillQuestion::whereIn('id', $ids)
                    ->where('is_active', true)
                    ->get(['id', 'category', 'difficulty', 'question_text', 'options', 'correct_index', 'explanation'])
                    ->sortBy(fn (SoftSkillQuestion $q) => array_search((int) $q->id, $ids, true))
                    ->values();
            }
        }

        return response()->json([
            'batch' => $batch,
            'questions' => $questions,
        ]);
    }

    public function previewQuestionUpload(Request $request, ContestQuestionTemplateService $service)
    {
        $validated = $request->validate([
            'file' => ['required', 'file', 'max:5120'],
            'contest_format' => ['required', Rule::in(QuestionUploadBatch::FORMATS)],
            'track' => ['nullable', Rule::in(QuestionUploadBatch::TRACKS)],
        ]);

        $format = $validated['contest_format'];
        $track = $validated['track'] ?? ($format === QuestionUploadBatch::FORMAT_SQL
            ? QuestionUploadBatch::TRACK_SQL
            : QuestionUploadBatch::TRACK_COMBINED);

        return response()->json($service->preview($request->file('file'), $format, $track));
    }

    public function commitQuestionUpload(Request $request, ContestQuestionTemplateService $service)
    {
        $validated = $request->validate([
            'file' => ['required', 'file', 'max:5120'],
            'contest_format' => ['required', Rule::in(QuestionUploadBatch::FORMATS)],
            'track' => ['nullable', Rule::in(QuestionUploadBatch::TRACKS)],
            'title' => ['nullable', 'string', 'max:200'],
        ]);

        $format = $validated['contest_format'];
        $track = $validated['track'] ?? ($format === QuestionUploadBatch::FORMAT_SQL
            ? QuestionUploadBatch::TRACK_SQL
            : QuestionUploadBatch::TRACK_COMBINED);

        $result = $service->commit(
            $request->user(),
            $request->file('file'),
            $format,
            $track,
            $validated['title'] ?? null
        );

        return response()->json($result, 201);
    }

    /**
     * Enforces platform rule: Coding (DSA) contests must always use the AptRun Question Bank.
     */
    protected function assertQuestionSourceAllowed(string $contestFormat, string $questionSource, ?int $uploadBatchId): void
    {
        if ($contestFormat === Contest::FORMAT_CODING && ($questionSource === Contest::QUESTION_SOURCE_CUSTOM_UPLOAD || $uploadBatchId !== null)) {
            throw ValidationException::withMessages([
                'question_source' => ['Coding (DSA) questions cannot be uploaded via template — please select Coding questions from the AptRun Question Bank.'],
            ]);
        }
    }

    /**
     * Extra columns written on `Contest::create` when provenance migration has run.
     *
     * @return array<string, mixed>
     */
    protected function contestUploadSourceAttributes(array $validated): array
    {
        if (! Schema::hasColumn('contests', 'question_source')) {
            return [];
        }

        $source = $validated['question_source'] ?? Contest::QUESTION_SOURCE_APTRUN;
        if (! in_array($source, Contest::QUESTION_SOURCES, true)) {
            $source = Contest::QUESTION_SOURCE_APTRUN;
        }

        return [
            'question_source' => $source,
            'upload_batch_id' => isset($validated['upload_batch_id']) ? (int) $validated['upload_batch_id'] : null,
        ];
    }

    /**
     * Attaches all SQL problems from an uploaded `QuestionUploadBatch` to a newly
     * created `sql` or `coding_sql` contest.
     */
    protected function attachUploadedSqlBatchToContest(Request $request, Contest $contest, int $batchId, int $points = 100): int
    {
        $batch = QuestionUploadBatch::findOrFail($batchId);
        $this->authorizeQuestionUploadBatch($request, $batch);

        if ($batch->contest_format !== QuestionUploadBatch::FORMAT_SQL) {
            throw ValidationException::withMessages([
                'upload_batch_id' => ['Selected upload batch does not contain SQL problems.'],
            ]);
        }

        $ids = collect($batch->question_ids ?? [])->map(fn ($id) => (int) $id)->filter()->values()->all();
        if ($ids === []) {
            return 0;
        }

        $problems = Problem::whereIn('id', $ids)->get()->keyBy('id');
        $already = $contest->contestProblems()->pluck('problem_id')->all();
        $order = $contest->contestProblems()->count();
        $attached = 0;

        foreach ($ids as $problemId) {
            if (in_array($problemId, $already, true) || ! $problems->has($problemId)) {
                continue;
            }
            $problem = $problems->get($problemId);
            if ($contest->isCompanyContest() && $contest->company_id !== null) {
                CompanyRecommendedProblem::firstOrCreate(
                    [
                        'company_id' => $contest->company_id,
                        'problem_slug' => $problem->slug,
                    ],
                    [
                        'topic_tag' => 'SQL',
                        'priority' => 1,
                    ]
                );
            }
            ContestProblem::create([
                'contest_id' => $contest->id,
                'problem_id' => $problemId,
                'points' => max(1, $points),
                'display_order' => $order++,
            ]);
            $already[] = $problemId;
            $attached++;
        }

        $contest->syncProblemFormat();

        return $attached;
    }
}
