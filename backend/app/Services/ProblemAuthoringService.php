<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\CompanyRecommendedProblem;
use App\Models\Contest;
use App\Models\ContestProblem;
use App\Models\Problem;
use App\Models\Submission;
use App\Models\User;
use App\Services\ProblemCodeGenerator\ProblemType;
use App\Services\Sql\SqlExecutionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Shared authoring, SQL preview, and judge-verification service for creating
 * Coding and SQL problems from both Mellow Admin and College TPO Contest consoles.
 */
class ProblemAuthoringService
{
    public function __construct(
        private readonly JudgeService $judge,
        private readonly SqlExecutionService $sqlExec,
    ) {}

    /**
     * Inspect schema + seed SQL (for sample table preview snapshots) and
     * optionally execute a reference SELECT query to compute ground-truth
     * expected columns and rows in real time.
     *
     * @return array<string, mixed>
     */
    public function previewSql(string $schemaSql, string $seedSql, ?string $referenceSql = null): array
    {
        $inspection = $this->sqlExec->runPlayground(trim($schemaSql)."\n".trim($seedSql), '');
        if (! $inspection['ok']) {
            return [
                'ok' => false,
                'tables' => [],
                'expected_output' => null,
                'execution_time_ms' => $inspection['execution_time_ms'] ?? 0.0,
                'error' => $inspection['error'] ?? 'Failed to execute schema or seed SQL.',
            ];
        }

        $tablesMeta = $this->formatTablesMeta($inspection['tables'] ?? []);
        $expectedOutput = null;

        if ($referenceSql !== null && trim($referenceSql) !== '') {
            $queryRes = $this->sqlExec->runJudgeQuery($schemaSql, $seedSql, $referenceSql);
            if (! $queryRes['ok']) {
                return [
                    'ok' => false,
                    'tables' => $tablesMeta,
                    'expected_output' => null,
                    'execution_time_ms' => $queryRes['execution_time_ms'] ?? 0.0,
                    'error' => $queryRes['error'] ?? 'Reference SQL failed.',
                ];
            }

            $expectedOutput = [
                'columns' => $queryRes['columns'],
                'rows' => $queryRes['rows'],
                'truncated' => $queryRes['truncated'],
            ];

            return [
                'ok' => true,
                'tables' => $tablesMeta,
                'expected_output' => $expectedOutput,
                'execution_time_ms' => $queryRes['execution_time_ms'],
                'error' => null,
            ];
        }

        return [
            'ok' => true,
            'tables' => $tablesMeta,
            'expected_output' => null,
            'execution_time_ms' => $inspection['execution_time_ms'],
            'error' => null,
        ];
    }

    public function validateProblem(Request $request): array
    {
        $problemType = $request->input('problem_type', Problem::TYPE_CODING);

        if ($problemType === Problem::TYPE_SQL) {
            return $request->validate([
                'problem_type' => ['required', Rule::in(Problem::PROBLEM_TYPES)],
                'title' => ['required', 'string', 'max:255'],
                'difficulty' => ['required', Rule::in(Problem::DIFFICULTIES)],
                'tags' => ['nullable', 'array'],
                'tags.*' => ['string'],
                'companies' => ['nullable', 'array'],
                'companies.*' => ['string'],
                'description' => ['required', 'string'],
                'sql_schema' => ['required', 'string'],
                'sql_dialect' => ['nullable', 'string', 'max:20'],
                'sql_starter_query' => ['nullable', 'string'],
                'sql_order_sensitive' => ['nullable', 'boolean'],
                'constraints' => ['nullable', 'array'],
                'constraints.*' => ['string'],
                'hints' => ['nullable', 'array'],
                'hints.*' => ['string'],
                'is_public' => ['nullable', 'boolean'],
                'test_cases' => ['required', 'array', 'min:2'],
                'test_cases.*.inputs' => ['required', 'array'],
                'test_cases.*.inputs.seed_sql' => ['required', 'string'],
                'test_cases.*.inputs.tables' => ['nullable', 'array'],
                'test_cases.*.expected_output' => ['nullable', 'array'],
                'test_cases.*.expected_output.columns' => ['nullable', 'array'],
                'test_cases.*.expected_output.rows' => ['nullable', 'array'],
                'test_cases.*.is_sample' => ['nullable', 'boolean'],
                'test_cases.*.explanation' => ['nullable', 'string'],
                'reference_solution' => ['required', 'array'],
                'reference_solution.language' => ['required', Rule::in([JudgeService::SQL_LANGUAGE])],
                'reference_solution.code' => ['required', 'string'],
                'contest_slug' => ['nullable', 'string'],
                'points' => ['nullable', 'integer', 'min:1', 'max:1000'],
            ]);
        }

        $validated = $request->validate([
            'problem_type' => ['nullable', Rule::in(Problem::PROBLEM_TYPES)],
            'title' => ['required', 'string', 'max:255'],
            'difficulty' => ['required', Rule::in(Problem::DIFFICULTIES)],
            'tags' => ['nullable', 'array'],
            'tags.*' => ['string'],
            'companies' => ['nullable', 'array'],
            'companies.*' => ['string'],
            'description' => ['required', 'string'],
            'constraints' => ['nullable', 'array'],
            'constraints.*' => ['string'],
            'hints' => ['nullable', 'array'],
            'hints.*' => ['string'],
            'is_public' => ['nullable', 'boolean'],
            'function_name' => ['required', 'string', 'regex:/^[a-zA-Z_][a-zA-Z0-9_]*$/'],
            'params' => ['required', 'array', 'min:1'],
            'params.*.name' => ['required', 'string', 'regex:/^[a-zA-Z_][a-zA-Z0-9_]*$/'],
            'params.*.type' => ['required', Rule::in(ProblemType::ALL)],
            'return_type' => ['required', Rule::in(ProblemType::ALL)],
            'comparison_mode' => ['nullable', Rule::in(Problem::COMPARISON_MODES)],
            'comparison_epsilon' => ['nullable', 'numeric'],
            // Exactly 10 per problem — 3 public samples, then 7 hidden — is a platform-wide
            // rule, not just a convention: see JudgeService's reveal policy, which assumes the
            // first 3 test cases (by submitted order) are the samples.
            'test_cases' => ['required', 'array', 'size:10'],
            'test_cases.*.inputs' => ['required', 'array'],
            'test_cases.*.expected_output' => ['required'],
            'test_cases.*.is_sample' => ['nullable', 'boolean'],
            'test_cases.*.explanation' => ['nullable', 'string'],
            'reference_solution' => ['required', 'array'],
            'reference_solution.language' => ['required', Rule::in(JudgeService::SUPPORTED_LANGUAGES)],
            'reference_solution.code' => ['required', 'string'],
            'contest_slug' => ['nullable', 'string'],
            'points' => ['nullable', 'integer', 'min:1', 'max:1000'],
        ]);

        $samples = collect($validated['test_cases'])->take(3)->every(fn (array $tc) => $tc['is_sample'] ?? false);
        $hidden = collect($validated['test_cases'])->skip(3)->every(fn (array $tc) => ! ($tc['is_sample'] ?? false));
        abort_unless(
            $samples && $hidden,
            422,
            'test_cases must list exactly 3 sample cases (is_sample: true) first, followed by exactly 7 hidden cases (is_sample: false).'
        );

        return $validated;
    }

    /**
     * Persist and judge-verify a new or updated problem, optionally attaching it
     * to a target Contest (and tagging company problems automatically).
     */
    public function persist(
        User $actor,
        Problem $problem,
        array $validated,
        string $verb,
        int $successStatus,
        ?Contest $attachContest = null,
        ?int $collegeOwnerId = null,
        ?bool $forceIsPublic = null,
    ): JsonResponse {
        $problemType = $validated['problem_type'] ?? Problem::TYPE_CODING;
        $isSql = $problemType === Problem::TYPE_SQL;

        $isPublic = $forceIsPublic ?? (bool) ($validated['is_public'] ?? ($problem->exists ? $problem->is_public : true));
        $schemaSql = $isSql ? trim((string) ($validated['sql_schema'] ?? '')) : null;
        $refCode = $validated['reference_solution']['code'];

        $hydratedCases = [];
        foreach ($validated['test_cases'] as $index => $testCase) {
            $inputs = $testCase['inputs'];
            $expected = $testCase['expected_output'] ?? null;

            if ($isSql) {
                $seedSql = trim((string) ($inputs['seed_sql'] ?? ''));
                $hasTables = isset($inputs['tables']) && is_array($inputs['tables']) && count($inputs['tables']) > 0;
                $hasExpected = is_array($expected) && ! empty($expected['columns']) && array_key_exists('rows', $expected);

                if (! $hasTables || ! $hasExpected) {
                    $preview = $this->previewSql((string) $schemaSql, $seedSql, $hasExpected ? null : $refCode);
                    if (! ($preview['ok'] ?? false)) {
                        return response()->json([
                            'message' => 'Test case #'.($index + 1).' SQL error: '.($preview['error'] ?? 'Invalid schema/seed SQL.'),
                        ], 422);
                    }
                    if (! $hasTables) {
                        $inputs['tables'] = $preview['tables'];
                    }
                    if (! $hasExpected) {
                        $expected = [
                            'columns' => $preview['expected_output']['columns'] ?? [],
                            'rows' => $preview['expected_output']['rows'] ?? [],
                        ];
                    }
                }

                if (empty($expected['columns'])) {
                    return response()->json([
                        'message' => 'Test case #'.($index + 1).' produced no output columns from the reference SQL.',
                    ], 422);
                }
            }

            $hydratedCases[] = [
                'inputs' => $inputs,
                'expected_output' => $expected,
                'explanation' => $testCase['explanation'] ?? null,
                'is_sample' => $testCase['is_sample'] ?? false,
                'display_order' => $index,
            ];
        }

        $problem->fill([
            'title' => $validated['title'],
            'difficulty' => $validated['difficulty'],
            'problem_type' => $problemType,
            'is_public' => $isPublic,
            'created_by_user_id' => $problem->exists ? $problem->created_by_user_id : $actor->id,
            'created_by_college_id' => $problem->exists ? $problem->created_by_college_id : $collegeOwnerId,
            'tags' => $validated['tags'] ?? ($isSql ? ['SQL'] : []),
            'companies' => $validated['companies'] ?? null,
            'description' => $validated['description'],
            'sql_schema' => $schemaSql,
            'sql_dialect' => $isSql ? ($validated['sql_dialect'] ?? 'sqlite') : 'sqlite',
            'sql_starter_query' => $isSql ? ($validated['sql_starter_query'] ?? "-- Write your SQL query below\nSELECT\n") : null,
            'sql_order_sensitive' => $isSql ? (bool) ($validated['sql_order_sensitive'] ?? false) : false,
            'function_name' => $isSql ? null : $validated['function_name'],
            'params' => $isSql ? null : $validated['params'],
            'return_type' => $isSql ? null : $validated['return_type'],
            'comparison_mode' => $validated['comparison_mode'] ?? Problem::COMPARISON_EXACT,
            'comparison_epsilon' => $validated['comparison_epsilon'] ?? null,
            'constraints' => $validated['constraints'] ?? [],
            'hints' => $validated['hints'] ?? [],
        ]);

        DB::beginTransaction();

        $problem->save();
        $problem->testCases()->delete();

        foreach ($hydratedCases as $caseRow) {
            $problem->testCases()->create($caseRow);
        }

        $outcome = $this->judge->judge(
            $problem->fresh(),
            $validated['reference_solution']['language'],
            $refCode,
            $problem->testCases()->get()
        );

        if ($outcome['submissionStatus'] !== Submission::STATUS_ACCEPTED) {
            DB::rollBack();

            return response()->json([
                'message' => 'The reference solution did not pass every test case — the problem was not saved.',
                'verification' => $outcome['body'],
            ], 422);
        }

        $contestProblem = null;
        if ($attachContest !== null) {
            if ($attachContest->isCompanyContest() && $attachContest->company_id !== null) {
                CompanyRecommendedProblem::firstOrCreate(
                    [
                        'company_id' => $attachContest->company_id,
                        'problem_slug' => $problem->slug,
                    ],
                    [
                        'topic_tag' => $isSql ? 'SQL' : ($problem->tags[0] ?? 'Coding'),
                        'priority' => 1,
                    ]
                );
            }

            $contestProblem = ContestProblem::create([
                'contest_id' => $attachContest->id,
                'problem_id' => $problem->id,
                'points' => (int) ($validated['points'] ?? 100),
                'display_order' => $attachContest->contestProblems()->count(),
            ]);
            $contestProblem->load('problem:id,slug,title,difficulty,problem_type,is_public,created_by_college_id');
        }

        DB::commit();

        Problem::flushCatalogCache($problem->id);

        ActivityLog::record($actor, "{$verb} problem", 'Problem', $problem->title, [
            'slug' => $problem->slug,
            'problem_type' => $problem->problem_type,
            'contest_slug' => $attachContest?->slug,
            'college_id' => $collegeOwnerId,
        ]);

        return response()->json([
            'problem' => $problem->fresh('testCases'),
            'contest_problem' => $contestProblem,
            'verification' => $outcome['body'],
        ], $successStatus);
    }

    public function uniqueSlug(string $title, ?int $exceptId = null): string
    {
        $base = Str::slug($title) ?: 'problem';
        $slug = $base;
        $suffix = 1;

        while (Problem::where('slug', $slug)->when($exceptId, fn ($q) => $q->where('id', '!=', $exceptId))->exists()) {
            $slug = $base.'-'.(++$suffix);
        }

        return $slug;
    }

    /**
     * Format SqlExecutionService tables into canonical sample snapshot format.
     *
     * @param  list<array<string, mixed>>  $tables
     * @return list<array<string, mixed>>
     */
    private function formatTablesMeta(array $tables): array
    {
        return array_map(static fn (array $t) => [
            'name' => $t['name'],
            'columns' => array_map(static fn (array $c) => trim("{$c['name']} {$c['type']}"), $t['columns'] ?? []),
            'rows' => $t['sample_rows'] ?? [],
            'total_rows' => $t['row_count'] ?? 0,
        ], $tables);
    }
}
