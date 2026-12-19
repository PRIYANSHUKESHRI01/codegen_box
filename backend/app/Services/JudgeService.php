<?php

namespace App\Services;

use App\Models\Problem;
use App\Models\ProblemTestCase;
use App\Models\Submission;
use App\Services\ProblemCodeGenerator\HarnessGenerator;
use App\Services\Sql\SqlJudgeService;
use Illuminate\Support\Collection;
use RuntimeException;

/**
 * The single problem-judging pipeline — extracted out of SubmissionController
 * (its original, only caller) so contest submissions (ContestSubmissionController)
 * can reuse the exact same harness-execution and verdict-classification rules
 * rather than a second, independently-maintained copy of what "accepted"
 * means. Knows nothing about *where* a submission is persisted (practice
 * `submissions` vs contest `contest_submissions`) — callers own that.
 *
 * The caller also decides *which* test cases get judged — "Run" passes only
 * the public samples (fast feedback on what's visible), "Submit" passes the
 * full set including hidden cases (see SubmissionController) — so passing
 * only requires satisfying the real hidden suite, not just what's shown.
 */
class JudgeService
{
    public const SUPPORTED_LANGUAGES = [
        'javascript', 'python', 'java', 'cpp', 'c', 'csharp', 'go', 'kotlin', 'rust', 'php',
        'typescript', 'swift', 'ruby', 'dart', 'scala', 'elixir', 'erlang', 'racket', 'python2',
    ];

    public const SQL_LANGUAGE = 'sql';

    public function __construct(
        private readonly CodeExecutionService $executor,
        private readonly HarnessGenerator $harnessGenerator,
        private readonly SqlJudgeService $sqlJudge,
    ) {}

    /** @return list<string> */
    public static function allowedLanguagesFor(Problem $problem): array
    {
        return $problem->isSql() ? [self::SQL_LANGUAGE] : self::SUPPORTED_LANGUAGES;
    }

    /**
     * @param  Collection<int, ProblemTestCase>  $testCases  In display order — the first 3 must be the public
     *                                            samples (`is_sample=true`), the rest hidden. Samples are always
     *                                            judged and revealed in full, pass or fail. Hidden cases are
     *                                            judged in order and revealed as pass/fail only (never their
     *                                            input/expected/actual) — revealing stops at the first hidden
     *                                            failure, with every case after it marked `not_run` instead, so
     *                                            a student can never learn more from a submission than "which
     *                                            hidden case failed first", the same budget fail-fast gave
     *                                            before, just without leaking that case's content.
     * @param  bool  $propagateExecutionFailures  When true, an execution-infrastructure failure (no Piston node
     *                                            reachable, node error, timeout) is rethrown instead of being
     *                                            turned into a 502 "verdict". The queued judge path sets this:
     *                                            an outage must be retried, never persisted as the student's
     *                                            runtime error (which for a contest would cost them a penalty).
     *                                            Synchronous callers (admin problem verification) keep the
     *                                            original behaviour.
     * @return array{
     *   body: array,
     *   status: int,
     *   submissionStatus: string,
     *   runtimeMs: ?int,
     *   memoryKb: ?int,
     * }
     */
    public function judge(Problem $problem, string $language, string $code, Collection $testCases, bool $propagateExecutionFailures = false): array
    {
        if ($problem->isSql()) {
            if ($language !== self::SQL_LANGUAGE) {
                return $this->rejection('This is a SQL problem — please submit an SQL query.');
            }

            return $this->sqlJudge->judge($problem, $code, $testCases);
        }

        if (! in_array($language, self::SUPPORTED_LANGUAGES, true)) {
            return $this->rejection("This problem doesn't support running {$language} yet.");
        }

        if ($testCases->isEmpty()) {
            return $this->rejection('This problem has no test cases yet.');
        }

        $harness = $this->harnessGenerator->generate($problem, $language, $testCases);

        try {
            $result = $this->executor->run($language, $code, $harness);
        } catch (RuntimeException $e) {
            if ($propagateExecutionFailures) {
                throw $e;
            }

            return [
                'body' => [
                    'message' => 'Could not reach the execution engine. Please try again in a moment.',
                    'error' => $e->getMessage(),
                ],
                'status' => 502,
                'submissionStatus' => Submission::STATUS_RUNTIME_ERROR,
                'runtimeMs' => null,
                'memoryKb' => null,
            ];
        }

        $runtimeMs = $result['cpuTimeMs'] !== null ? (int) round($result['cpuTimeMs']) : null;
        $memoryKb = $result['memoryBytes'] !== null ? (int) round($result['memoryBytes'] / 1024) : null;

        // A compile error or crash means there's nothing meaningful to
        // compare per-case — surface it directly instead of pretending
        // every case failed independently.
        if ($result['compileError'] !== null) {
            return [
                'body' => ['compile_error' => $result['compileError'], 'results' => [], 'all_passed' => false],
                'status' => 200,
                'submissionStatus' => Submission::STATUS_COMPILE_ERROR,
                'runtimeMs' => null,
                'memoryKb' => null,
                // A compiler stopped by a CPU/wall limit can succeed on a quieter node, so
                // (unlike a real syntax error) that verdict must not be cached for other students.
                'transient' => (bool) ($result['compileKilled'] ?? false),
            ];
        }

        $killedBySignal = $result['signal'] !== null;
        $nonZeroExit = $result['exitCode'] !== null && $result['exitCode'] !== 0;
        $stopped = $killedBySignal || $nonZeroExit;

        // One stdout line per test case that actually finished (the harness wraps every case
        // in a try/catch, so a case throwing still prints its line — only a process-level kill
        // like a TLE leaves later cases with no line at all; see HarnessGenerator).
        $printedLines = trim($result['stdout']) === '' ? [] : preg_split('/\r?\n/', trim($result['stdout']));
        [$results, $allPassed] = $this->buildResults($testCases, $printedLines, $problem);

        if ($stopped) {
            // Piston says why it stopped the run; a limit kill is a SIGKILL either way, but
            // "Time Limit Exceeded" is what a student (and an operator reading the logs) needs.
            $status = match (true) {
                ($result['runStatus'] ?? null) === 'TO' => 'Time Limit Exceeded',
                ($result['runStatus'] ?? null) === 'OL' => 'Output Limit Exceeded',
                $killedBySignal => "Terminated ({$result['signal']})",
                default => 'Runtime Error',
            };

            return [
                'body' => [
                    'runtime_error' => trim($result['stderr']) ?: ($result['runMessage'] ?? $status),
                    'status' => $status,
                    'results' => $results,
                    'all_passed' => false,
                ],
                'status' => 200,
                'submissionStatus' => Submission::STATUS_RUNTIME_ERROR,
                'runtimeMs' => $runtimeMs,
                'memoryKb' => $memoryKb,
            ];
        }

        return [
            'body' => [
                'results' => $results,
                'all_passed' => $allPassed,
                'time' => $result['cpuTimeMs'] !== null ? round($result['cpuTimeMs'] / 1000, 2) : null,
                'memory' => $memoryKb,
            ],
            'status' => 200,
            'submissionStatus' => $allPassed ? Submission::STATUS_ACCEPTED : Submission::STATUS_WRONG_ANSWER,
            'runtimeMs' => $runtimeMs,
            'memoryKb' => $memoryKb,
        ];
    }

    /**
     * @param  Collection<int, ProblemTestCase>  $testCases
     * @param  list<string>  $printedLines  One stdout line per test case that finished running, in order.
     *                                      Shorter than $testCases when a case never completed (crash/TLE).
     * @return array{0: list<array<string, mixed>>, 1: bool}
     */
    private function buildResults(Collection $testCases, array $printedLines, Problem $problem): array
    {
        $results = [];
        $allPassed = true;
        // Once true, every remaining case is reported as `not_run` instead of judged — either
        // because execution never reached it (crash/TLE) or because a hidden case just failed
        // and nothing past that point should be revealed (see this method's caller's docblock).
        $stopRevealing = false;

        foreach ($testCases as $index => $testCase) {
            if ($stopRevealing || ! array_key_exists($index, $printedLines)) {
                $results[] = ['case' => $index + 1, 'passed' => false, 'hidden' => ! $testCase->is_sample, 'not_run' => true];
                $allPassed = false;
                $stopRevealing = true;

                continue;
            }

            $actualRaw = trim($printedLines[$index]);
            $actualDecoded = json_decode($actualRaw, true);
            $actualIsValidJson = json_last_error() === JSON_ERROR_NONE;

            $passed = $actualIsValidJson && $this->compare(
                $actualDecoded,
                $testCase->expected_output,
                $problem->comparison_mode,
                $problem->comparison_epsilon !== null ? (float) $problem->comparison_epsilon : null,
            );

            if (! $passed) {
                $allPassed = false;
            }

            if ($testCase->is_sample) {
                $results[] = [
                    'case' => $index + 1,
                    'input' => $testCase->prettyInput($problem->params),
                    'expected' => json_encode($testCase->expected_output),
                    'actual' => $actualRaw,
                    'passed' => $passed,
                ];

                continue;
            }

            $results[] = ['case' => $index + 1, 'passed' => $passed, 'hidden' => true];

            if (! $passed) {
                $stopRevealing = true;
            }
        }

        return [$results, $allPassed];
    }

    /**
     * exact: direct structural equality (order- and type-sensitive).
     * unordered: same multiset of elements, order doesn't matter (problems
     * with "return any valid answer" semantics).
     * float_tolerance: numeric leaves compared within comparison_epsilon
     * instead of exact equality, for floating-point results.
     * Mirrors DMOJ's "standard"/"floats"/custom-checker concept.
     */
    private function compare(mixed $actual, mixed $expected, string $mode, ?float $epsilon): bool
    {
        return match ($mode) {
            Problem::COMPARISON_UNORDERED => $this->compareUnordered($actual, $expected),
            Problem::COMPARISON_FLOAT_TOLERANCE => $this->compareWithTolerance($actual, $expected, $epsilon ?? 0.000001),
            default => $actual === $expected,
        };
    }

    private function compareUnordered(mixed $actual, mixed $expected): bool
    {
        if (! is_array($actual) || ! is_array($expected)) {
            return $actual === $expected;
        }

        $a = $actual;
        $e = $expected;
        sort($a);
        sort($e);

        return $a === $e;
    }

    private function compareWithTolerance(mixed $actual, mixed $expected, float $epsilon): bool
    {
        if (is_array($expected)) {
            if (! is_array($actual) || count($actual) !== count($expected)) {
                return false;
            }

            foreach ($expected as $i => $expectedValue) {
                if (! $this->compareWithTolerance($actual[$i] ?? null, $expectedValue, $epsilon)) {
                    return false;
                }
            }

            return true;
        }

        if (is_numeric($expected) && is_numeric($actual)) {
            return abs((float) $actual - (float) $expected) <= $epsilon;
        }

        return $actual === $expected;
    }

    private function rejection(string $message): array
    {
        return [
            'body' => ['message' => $message],
            'status' => 422,
            'submissionStatus' => Submission::STATUS_COMPILE_ERROR,
            'runtimeMs' => null,
            'memoryKb' => null,
        ];
    }
}
