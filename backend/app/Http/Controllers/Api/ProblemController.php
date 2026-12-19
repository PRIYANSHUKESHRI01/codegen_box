<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Problem;
use App\Models\ProblemTestCase;
use App\Models\Submission;
use App\Services\ProblemCodeGenerator\StarterCodeGenerator;
use Illuminate\Http\Request;

/**
 * Read-only problem catalog for the Practice Arena. show() deliberately
 * hand-picks the public fields to return rather than serializing the model
 * directly — `function_name`/`params`/`return_type`/`comparison_mode` and
 * every non-sample ProblemTestCase are judging internals (the hidden test
 * suite Submit actually grades against) and must never reach the client,
 * unlike the old raw-model response which sent the entire hand-written
 * `test_harness` — hidden literal inputs included — to the browser on every
 * page load. `starter_code` is generated fresh from the signature on every
 * call instead of being stored, so it can never drift from it.
 */
class ProblemController extends Controller
{
    public function index(Request $request)
    {
        $solvedSet = $this->solvedProblemIds($request)->flip()->all();
        $problems = Problem::indexCatalog();

        foreach ($problems as &$p) {
            $p['solved'] = isset($solvedSet[$p['id']]);
        }
        unset($p);

        return response()->json(['problems' => $problems]);
    }

    /**
     * Route-model-bound by slug (see Problem::getRouteKeyName). `solved` is
     * real and re-attemptable — it only reflects whether an accepted
     * Submission row already exists for this user+problem (any day, not
     * just today's, since practice/[slug] doesn't restrict re-solving) and
     * never blocks Run/Submit either way.
     */
    public function show(Request $request, Problem $problem, StarterCodeGenerator $starterCodeGenerator)
    {
        abort_unless($problem->isPublicPractice(), 404);

        $solved = Submission::where('user_id', $request->user()->id)
            ->where('problem_id', $problem->id)
            ->where('status', Submission::STATUS_ACCEPTED)
            ->exists();

        $isSql = $problem->isSql();
        $meta = $problem->cachedMeta();

        return response()->json([
            'problem' => [
                'id' => $problem->id,
                'slug' => $problem->slug,
                'title' => $problem->title,
                'serial_number' => $problem->display_order + 100,
                'difficulty' => $problem->difficulty,
                'problem_type' => $problem->problem_type ?: Problem::TYPE_CODING,
                'tags' => $problem->tags ?? [],
                'companies' => $problem->companies,
                'acceptance_rate' => $problem->acceptance_rate,
                'total_submissions' => $problem->total_submissions,
                'solved' => $solved,
                'description' => $problem->description,
                'sql_schema' => $isSql ? $problem->sql_schema : null,
                'sql_dialect' => $isSql ? ($problem->sql_dialect ?? 'sqlite') : null,
                'sql_order_sensitive' => $isSql ? (bool) $problem->sql_order_sensitive : null,
                'constraints' => $problem->constraints ?? [],
                'hints' => $problem->hints ?? [],
                'examples' => $meta['samples']->map(function (ProblemTestCase $tc) use ($problem, $isSql) {
                    if ($isSql) {
                        $inputs = is_array($tc->inputs) ? $tc->inputs : [];
                        $expected = is_array($tc->expected_output) ? $tc->expected_output : [];

                        return [
                            'input' => $tc->prettyInput($problem->params),
                            'output' => json_encode($expected),
                            'explanation' => $tc->explanation,
                            'tables' => $inputs['tables'] ?? [],
                            'expected_table' => [
                                'columns' => $expected['columns'] ?? [],
                                'rows' => $expected['rows'] ?? [],
                            ],
                        ];
                    }

                    return [
                        'input' => $tc->prettyInput($problem->params),
                        'output' => json_encode($tc->expected_output),
                        'explanation' => $tc->explanation,
                    ];
                }),
                'starter_code' => $starterCodeGenerator->generateAll($problem),
                'case_counts' => $meta['counts'],
            ],
        ]);
    }

    /** Every problem this user has ever gotten `accepted` on, any day — one cheap query for the whole list rather than N. */
    private function solvedProblemIds(Request $request)
    {
        return Submission::where('user_id', $request->user()->id)
            ->where('status', Submission::STATUS_ACCEPTED)
            ->pluck('problem_id')
            ->unique();
    }
}
