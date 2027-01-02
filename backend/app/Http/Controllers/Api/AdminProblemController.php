<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Contest;
use App\Models\Problem;
use App\Models\Submission;
use App\Services\ProblemAuthoringService;
use Illuminate\Http\Request;

class AdminProblemController extends Controller
{
    public function __construct(private readonly ProblemAuthoringService $authoring) {}

    public function index(Request $request)
    {
        $query = Problem::query();

        if ($search = trim((string) $request->query('search', ''))) {
            $numericToken = ltrim(rtrim($search, '.'), '#');
            $query->where(function ($sub) use ($search, $numericToken) {
                $sub->where('title', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('difficulty', 'like', "%{$search}%")
                    ->orWhere('companies', 'like', "%{$search}%")
                    ->orWhere('tags', 'like', "%{$search}%");
                if ($numericToken !== '' && ctype_digit($numericToken)) {
                    $num = (int) $numericToken;
                    $sub->orWhere('id', $num)->orWhere('display_order', $num - 100);
                }
            });
        }

        if ($difficulty = $request->query('difficulty')) {
            $query->where('difficulty', $difficulty);
        }

        if ($type = $request->query('problem_type')) {
            if (Problem::hasSqlColumns()) {
                $query->where('problem_type', $type);
            } elseif ($type !== Problem::TYPE_CODING) {
                $query->whereRaw('1 = 0');
            }
        }

        $problems = $query
            ->with([
                'uploadBatch.college:id,name,short_code',
                'uploadBatch.uploader:id,name,role',
                'createdByCollege:id,name,short_code',
                'createdByUser:id,name,role',
            ])
            ->withCount([
                'submissions',
                'submissions as accepted_submissions_count' => fn ($q) => $q->where('status', Submission::STATUS_ACCEPTED),
            ])
            ->orderByDesc('created_at')
            ->paginate(50);

        $problems->getCollection()->transform(function (Problem $p) {
            $uploadedBy = null;
            if ($p->uploadBatch) {
                $uploadedBy = $p->uploadBatch->attributionTag();
            } elseif ($p->createdByCollege || ($p->source_origin ?? null) === Problem::SOURCE_TEMPLATE_UPLOAD) {
                $uploadedBy = \App\Models\QuestionUploadBatch::formatAttribution(
                    $p->createdByCollege,
                    $p->createdByUser,
                    $p->createdByUser?->role,
                    $p->upload_batch_id
                );
            }

            return [
                'id' => $p->id,
                'slug' => $p->slug,
                'title' => $p->title,
                'serial_number' => $p->display_order + 100,
                'difficulty' => $p->difficulty,
                'problem_type' => $p->problem_type ?: Problem::TYPE_CODING,
                'is_public' => (bool) ($p->is_public ?? true),
                'created_by_college_id' => $p->created_by_college_id,
                'uploaded_by' => $uploadedBy,
                'tags' => $p->tags,
                'companies' => $p->companies,
                'created_at' => $p->created_at,
                'submissions_count' => $p->submissions_count,
                'accepted_submissions_count' => $p->accepted_submissions_count,
                'acceptance_rate' => $p->submissions_count > 0
                    ? round(($p->accepted_submissions_count / $p->submissions_count) * 100, 1)
                    : null,
            ];
        });

        return response()->json([
            'problems' => $problems,
            'counts' => [
                'total' => Problem::count(),
                'easy' => Problem::where('difficulty', Problem::DIFFICULTY_EASY)->count(),
                'medium' => Problem::where('difficulty', Problem::DIFFICULTY_MEDIUM)->count(),
                'hard' => Problem::where('difficulty', Problem::DIFFICULTY_HARD)->count(),
            ],
        ]);
    }

    public function previewSql(Request $request)
    {
        $validated = $request->validate([
            'sql_schema' => ['required', 'string', 'max:32768'],
            'seed_sql' => ['nullable', 'string', 'max:32768'],
            'reference_sql' => ['nullable', 'string', 'max:32768'],
        ]);

        $preview = $this->authoring->previewSql(
            $validated['sql_schema'],
            $validated['seed_sql'] ?? '',
            $validated['reference_sql'] ?? null
        );

        return response()->json($preview, $preview['ok'] ? 200 : 422);
    }

    public function store(Request $request)
    {
        $validated = $this->authoring->validateProblem($request);

        $attachContest = null;
        if (! empty($validated['contest_slug'])) {
            $attachContest = Contest::where('slug', $validated['contest_slug'])->firstOrFail();
            abort_if($attachContest->isTpoMock(), 422, 'Use the TPO contest console to modify TPO mock contests.');
        }

        $problem = new Problem([
            'slug' => $this->authoring->uniqueSlug($validated['title']),
            'display_order' => (int) (Problem::max('display_order') ?? 0) + 1,
        ]);

        return $this->authoring->persist(
            actor: $request->user(),
            problem: $problem,
            validated: $validated,
            verb: 'Created',
            successStatus: 201,
            attachContest: $attachContest,
            collegeOwnerId: null,
            forceIsPublic: (bool) ($validated['is_public'] ?? true),
        );
    }

    public function update(Request $request, Problem $problem)
    {
        $validated = $this->authoring->validateProblem($request);

        if ($validated['title'] !== $problem->title) {
            $problem->slug = $this->authoring->uniqueSlug($validated['title'], $problem->id);
        }

        return $this->authoring->persist(
            actor: $request->user(),
            problem: $problem,
            validated: $validated,
            verb: 'Updated',
            successStatus: 200,
        );
    }
}
