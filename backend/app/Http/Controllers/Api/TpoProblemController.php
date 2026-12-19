<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Contest;
use App\Models\Problem;
use App\Services\ProblemAuthoringService;
use Illuminate\Http\Request;

/**
 * College-TPO problem catalog & authoring for private TPO Mock Contests.
 * Every problem authored by a TPO is saved with:
 *   - `created_by_college_id = $request->user()->college_id`
 *   - `is_public = false`
 * so college-authored exam questions remain strictly private to that college's
 * TPO and mock contests, never leaking into Practice Arena or other colleges.
 */
class TpoProblemController extends Controller
{
    public function __construct(private readonly ProblemAuthoringService $authoring) {}

    public function index(Request $request)
    {
        $collegeId = (int) $request->user()->college_id;
        if (! $collegeId) {
            return response()->json(['message' => 'Your account is not linked to a college.'], 422);
        }

        return response()->json([
            'problems' => Problem::catalogForCollege($collegeId),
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
        $collegeId = (int) $request->user()->college_id;
        if (! $collegeId) {
            return response()->json(['message' => 'Your account is not linked to a college.'], 422);
        }

        $validated = $this->authoring->validateProblem($request);

        $attachContest = null;
        if (! empty($validated['contest_slug'])) {
            $attachContest = Contest::where('slug', $validated['contest_slug'])->firstOrFail();
            abort_unless(
                $attachContest->isTpoMock() && (int) $attachContest->owning_college_id === $collegeId,
                404
            );
        }

        $problem = new Problem([
            'slug' => $this->authoring->uniqueSlug($validated['title']),
            'display_order' => (int) (Problem::max('display_order') ?? 0) + 1,
        ]);

        return $this->authoring->persist(
            actor: $request->user(),
            problem: $problem,
            validated: $validated,
            verb: 'Created (TPO)',
            successStatus: 201,
            attachContest: $attachContest,
            collegeOwnerId: $collegeId,
            forceIsPublic: false,
        );
    }
}
