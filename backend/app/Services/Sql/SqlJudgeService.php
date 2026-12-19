<?php

namespace App\Services\Sql;

use App\Models\Problem;
use App\Models\ProblemTestCase;
use App\Models\Submission;
use Illuminate\Support\Collection;

/**
 * Evaluates a student's SQL query against every ProblemTestCase (samples on Run,
 * full suite on Submit) and returns the exact verdict envelope consumed by
 * JudgeSubmissionJob, VerdictView, and ConsolePanel — enriched with structured
 * table data so the UI can render visual SQL table diffs.
 */
class SqlJudgeService
{
    public function __construct(private readonly SqlExecutionService $executor) {}

    /**
     * @param  Collection<int, ProblemTestCase>  $testCases
     * @return array{
     *   body: array<string, mixed>,
     *   status: int,
     *   submissionStatus: string,
     *   runtimeMs: ?int,
     *   memoryKb: ?int,
     *   transient?: bool
     * }
     */
    public function judge(Problem $problem, string $query, Collection $testCases): array
    {
        if ($testCases->isEmpty()) {
            return [
                'body' => ['message' => 'This SQL problem has no test cases configured yet.'],
                'status' => 422,
                'submissionStatus' => Submission::STATUS_COMPILE_ERROR,
                'runtimeMs' => null,
                'memoryKb' => null,
            ];
        }

        $schemaSql = (string) ($problem->sql_schema ?? '');
        $orderSensitive = (bool) ($problem->sql_order_sensitive ?? false);
        $epsilon = (float) config('sql.limits.float_epsilon', 1e-5);
        $maxSuiteMs = (float) config('sql.limits.max_judge_suite_ms', 4000);
        $suiteStartedNs = hrtime(true);

        $results = [];
        $allPassed = true;
        $stopRevealing = false;
        $totalTimeMs = 0.0;
        $firstSqlError = null;

        foreach ($testCases as $index => $testCase) {
            if ($stopRevealing) {
                $results[] = [
                    'case' => $index + 1,
                    'passed' => false,
                    'hidden' => ! $testCase->is_sample,
                    'not_run' => true,
                ];
                $allPassed = false;

                continue;
            }

            if ($index > 0 && $maxSuiteMs > 0 && ((hrtime(true) - $suiteStartedNs) / 1_000_000) > $maxSuiteMs) {
                return [
                    'body' => [
                        'runtime_error' => 'SQL query exceeded the maximum total evaluation time limit. Simplify joins or avoid redundant subqueries.',
                        'status' => 'Time Limit Exceeded',
                        'results' => $results,
                        'all_passed' => false,
                        'time' => number_format(max(0.001, $totalTimeMs / 1000), 3, '.', ''),
                    ],
                    'status' => 200,
                    'submissionStatus' => Submission::STATUS_RUNTIME_ERROR,
                    'runtimeMs' => (int) max(1, round($totalTimeMs)),
                    'memoryKb' => null,
                ];
            }

            $inputs = is_array($testCase->inputs) ? $testCase->inputs : [];
            $seedSql = (string) ($inputs['seed_sql'] ?? '');
            $expected = is_array($testCase->expected_output) ? $testCase->expected_output : [];
            $expectedCols = array_values(array_map('strval', $expected['columns'] ?? []));
            $expectedRows = is_array($expected['rows'] ?? null) ? array_values($expected['rows']) : [];

            $run = $this->executor->runJudgeQuery($schemaSql, $seedSql, $query);
            $totalTimeMs += (float) $run['execution_time_ms'];

            if (! $run['ok']) {
                $firstSqlError ??= (string) ($run['error'] ?? 'SQL query error.');

                // Syntax/auth/schema failure applies uniformly across all cases -> surface as compile/query error
                if ($index === 0) {
                    return [
                        'body' => [
                            'compile_error' => $firstSqlError,
                            'results' => [],
                            'all_passed' => false,
                            'time' => number_format(max(0.001, $totalTimeMs / 1000), 3, '.', ''),
                        ],
                        'status' => 200,
                        'submissionStatus' => Submission::STATUS_COMPILE_ERROR,
                        'runtimeMs' => (int) max(1, round($totalTimeMs)),
                        'memoryKb' => null,
                    ];
                }

                $allPassed = false;
                if ($testCase->is_sample) {
                    $results[] = [
                        'case' => $index + 1,
                        'passed' => false,
                        'input' => $testCase->prettyInput($problem->params),
                        'expected' => $this->formatTableText($expectedCols, $expectedRows),
                        'actual' => 'SQL Error: '.$run['error'],
                        'sql_expected' => ['columns' => $expectedCols, 'rows' => $expectedRows],
                        'sql_actual' => ['columns' => [], 'rows' => [], 'error' => $run['error']],
                        'sql_tables' => $inputs['tables'] ?? [],
                    ];
                } else {
                    $results[] = ['case' => $index + 1, 'passed' => false, 'hidden' => true];
                    $stopRevealing = true;
                }

                continue;
            }

            $actualCols = $run['columns'];
            $actualRows = $run['rows'];
            $isTruncated = (bool) ($run['truncated'] ?? false);

            $passed = ! $isTruncated && $this->compareTables(
                $actualCols,
                $actualRows,
                $expectedCols,
                $expectedRows,
                $orderSensitive,
                $epsilon,
            );

            if (! $passed) {
                $allPassed = false;
            }

            if ($testCase->is_sample) {
                $actualDisplay = $isTruncated
                    ? 'Output Limit Exceeded: query returned more than '.count($actualRows)." rows.\n".$this->formatTableText($actualCols, $actualRows)
                    : $this->formatTableText($actualCols, $actualRows);
                $results[] = [
                    'case' => $index + 1,
                    'passed' => $passed,
                    'input' => $testCase->prettyInput($problem->params),
                    'expected' => $this->formatTableText($expectedCols, $expectedRows),
                    'actual' => $actualDisplay,
                    'sql_expected' => ['columns' => $expectedCols, 'rows' => $expectedRows],
                    'sql_actual' => ['columns' => $actualCols, 'rows' => $actualRows],
                    'sql_tables' => $inputs['tables'] ?? [],
                ];

                continue;
            }

            $results[] = ['case' => $index + 1, 'passed' => $passed, 'hidden' => true];
            if (! $passed) {
                $stopRevealing = true;
            }
        }

        return [
            'body' => [
                'results' => $results,
                'all_passed' => $allPassed,
                'time' => number_format(max(0.001, $totalTimeMs / 1000), 3, '.', ''),
                'memory' => null,
            ],
            'status' => 200,
            'submissionStatus' => $allPassed ? Submission::STATUS_ACCEPTED : Submission::STATUS_WRONG_ANSWER,
            'runtimeMs' => (int) max(1, round($totalTimeMs)),
            'memoryKb' => null,
        ];
    }

    /**
     * Compare two SQL result tables:
     *  - Column names compared case-insensitively in order.
     *  - Row cells normalized (numeric tolerance, exact NULL, trimmed strings unchanged except numeric string coercion).
     *  - Order-insensitive mode compares canonical multisets (handles duplicates properly).
     *
     * @param  list<string>  $actualCols
     * @param  list<list<mixed>>  $actualRows
     * @param  list<string>  $expectedCols
     * @param  list<list<mixed>>  $expectedRows
     */
    public function compareTables(
        array $actualCols,
        array $actualRows,
        array $expectedCols,
        array $expectedRows,
        bool $orderSensitive,
        float $epsilon = 1e-5,
    ): bool {
        if (count($actualCols) !== count($expectedCols)) {
            return false;
        }

        foreach ($expectedCols as $idx => $colName) {
            if (strtolower(trim($actualCols[$idx] ?? '')) !== strtolower(trim($colName))) {
                return false;
            }
        }

        if (count($actualRows) !== count($expectedRows)) {
            return false;
        }

        $normActual = array_map(fn (array $row) => $this->normalizeRow($row), $actualRows);
        $normExpected = array_map(fn (array $row) => $this->normalizeRow($row), $expectedRows);

        if ($orderSensitive) {
            foreach ($normExpected as $idx => $expRow) {
                if (! $this->rowsEqual($normActual[$idx] ?? [], $expRow, $epsilon)) {
                    return false;
                }
            }

            return true;
        }

        // Order-insensitive multiset comparison in O(N log N): canonical sort + linear scan,
        // checking a small local window for boundary float-rounding collisions near epsilon.
        usort($normActual, fn (array $a, array $b): int => $this->compareCanonicalRows($a, $b, $epsilon));
        usort($normExpected, fn (array $a, array $b): int => $this->compareCanonicalRows($a, $b, $epsilon));

        $n = count($normExpected);
        $used = [];
        for ($i = 0; $i < $n; $i++) {
            $expRow = $normExpected[$i];
            if (! isset($used[$i]) && $this->rowsEqual($normActual[$i], $expRow, $epsilon)) {
                $used[$i] = true;
                continue;
            }

            // Handle adjacent boundary ties within +/- 32 sorted neighbors, and fall back to full unmatched scan only on rare bucket-edge splits
            $matched = false;
            $lo = max(0, $i - 32);
            $hi = min($n - 1, $i + 32);
            for ($j = $lo; $j <= $hi; $j++) {
                if (! isset($used[$j]) && $this->rowsEqual($normActual[$j], $expRow, $epsilon)) {
                    $used[$j] = true;
                    $matched = true;
                    break;
                }
            }
            if (! $matched) {
                for ($j = 0; $j < $n; $j++) {
                    if (! isset($used[$j]) && $this->rowsEqual($normActual[$j], $expRow, $epsilon)) {
                        $used[$j] = true;
                        $matched = true;
                        break;
                    }
                }
            }
            if (! $matched) {
                return false;
            }
        }

        return true;
    }

    /**
     * Strict weak ordering over normalized rows so multiset comparison runs in O(N log N).
     * Coarse 3-decimal quantization keeps epsilon-equivalent floats grouped before later columns sort.
     *
     * @param  list<mixed>  $a
     * @param  list<mixed>  $b
     */
    private function compareCanonicalRows(array $a, array $b, float $epsilon): int
    {
        $bucket = $epsilon > 0 ? max(1e-3, $epsilon * 100) : 1e-3;
        $cols = max(count($a), count($b));
        for ($i = 0; $i < $cols; $i++) {
            $va = $a[$i] ?? null;
            $vb = $b[$i] ?? null;
            if ($va === null && $vb === null) {
                continue;
            }
            if ($va === null) {
                return -1;
            }
            if ($vb === null) {
                return 1;
            }
            $numA = is_int($va) || is_float($va);
            $numB = is_int($vb) || is_float($vb);
            if ($numA && $numB) {
                $qa = (int) round((float) $va / $bucket);
                $qb = (int) round((float) $vb / $bucket);
                if ($qa !== $qb) {
                    return $qa <=> $qb;
                }
                continue;
            }
            if ($numA !== $numB) {
                return $numA ? -1 : 1;
            }
            $cmp = strcmp((string) $va, (string) $vb);
            if ($cmp !== 0) {
                return $cmp;
            }
        }

        return 0;
    }

    /**
     * @param  list<mixed>  $row
     * @return list<mixed>
     */
    private function normalizeRow(array $row): array
    {
        return array_map(static function ($val) {
            if ($val === null) {
                return null;
            }
            if (is_bool($val)) {
                return $val ? 1 : 0;
            }
            if (is_int($val) || is_float($val)) {
                return (float) ($val == 0 ? 0.0 : $val);
            }
            if (is_string($val) && is_numeric($val) && preg_match('/^[+-]?0\d/', trim($val)) !== 1) {
                $num = (float) $val;

                return $num == 0 ? 0.0 : $num;
            }

            return (string) $val;
        }, array_values($row));
    }

    /**
     * @param  list<mixed>  $a
     * @param  list<mixed>  $b
     */
    private function rowsEqual(array $a, array $b, float $epsilon): bool
    {
        if (count($a) !== count($b)) {
            return false;
        }

        foreach ($b as $i => $expectedVal) {
            $actualVal = $a[$i] ?? null;

            if ($expectedVal === null || $actualVal === null) {
                if ($expectedVal !== $actualVal) {
                    return false;
                }
                continue;
            }

            if ((is_int($expectedVal) || is_float($expectedVal)) && (is_int($actualVal) || is_float($actualVal))) {
                if (abs((float) $actualVal - (float) $expectedVal) > $epsilon) {
                    return false;
                }
                continue;
            }

            if ((string) $actualVal !== (string) $expectedVal) {
                return false;
            }
        }

        return true;
    }

    /**
     * Human-readable text table fallback for plain-text logs/displays.
     *
     * @param  list<string>  $columns
     * @param  list<list<mixed>>  $rows
     */
    private function formatTableText(array $columns, array $rows): string
    {
        if ($columns === []) {
            return '(empty result)';
        }

        $header = '| '.implode(' | ', $columns).' |';
        $lines = [$header];
        foreach (array_slice($rows, 0, 50) as $row) {
            $cells = array_map(static fn ($v) => $v === null ? 'NULL' : (string) $v, $row);
            $lines[] = '| '.implode(' | ', $cells).' |';
        }
        if (count($rows) > 50) {
            $lines[] = '... ('.(count($rows) - 50).' more rows)';
        }

        return implode("\n", $lines);
    }
}
