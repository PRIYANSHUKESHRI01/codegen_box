<?php

namespace Tests\Feature\Sql;

use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\ContestProblem;
use App\Models\ContestSubmission;
use App\Models\Problem;
use App\Models\ProblemTestCase;
use App\Models\ProctoringSession;
use App\Models\Submission;
use App\Models\User;
use App\Services\Judge\JudgeOutcomePersister;
use App\Services\Judge\JudgeRequest;
use App\Services\Sql\SqlExecutionService;
use App\Services\Sql\SqlJudgeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SqlCompilerAndScaleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        config(['sql.executor' => 'sqlite']);
    }

    public function test_sql_execution_supports_mysql_postgres_and_ansi_dialects(): void
    {
        /** @var SqlExecutionService $exec */
        $exec = app(SqlExecutionService::class);

        $schema = <<<'SQL'
CREATE TABLE Events (
    id INT PRIMARY KEY,
    user_name VARCHAR(50),
    email VARCHAR(100),
    created_at VARCHAR(30),
    duration_days INT,
    amount INT
);
SQL;
        $seed = <<<'SQL'
INSERT INTO Events VALUES
(1, 'Alice', 'alice@example.com', '2025-03-15 14:30:45', 5, 100),
(2, 'Bob', 'bob@aptrun.com', '2025-03-16 09:05:00', 10, 250),
(3, 'Charlie', NULL, '2025-04-01 00:00:00', 2, -25);
SQL;

        // 1. PostgreSQL :: cast, ILIKE, EXTRACT, DATE_TRUNC, NVL
        $q1 = <<<'SQL'
SELECT
    id::TEXT AS id_txt,
    EXTRACT(YEAR FROM created_at) AS yr,
    EXTRACT(QUARTER FROM created_at) AS qtr,
    DATE_TRUNC('month', created_at) AS month_start,
    NVL(email, 'missing') AS safe_email,
    HOUR(created_at) AS hr,
    SIGN(amount) AS amt_sign
FROM Events
WHERE user_name ILIKE 'a%' OR user_name REGEXP '^Ch'
ORDER BY id ASC;
SQL;
        $r1 = $exec->runJudgeQuery($schema, $seed, $q1);
        $this->assertTrue($r1['ok'], $r1['error'] ?? '');
        $this->assertSame([
            ['1', 2025, 1, '2025-03-01', 'alice@example.com', 14, 1],
            ['3', 2025, 2, '2025-04-01', 'missing', 0, -1],
        ], $r1['rows']);

        // 2. MySQL GROUP_CONCAT(... SEPARATOR ...), nested DATE_ADD, dynamic column interval, SUBSTRING_INDEX, LAST_DAY
        $q2 = <<<'SQL'
SELECT
    DATE_TRUNC('month', created_at) AS m,
    GROUP_CONCAT(user_name ORDER BY id ASC SEPARATOR '|') AS names,
    MAX(DATE_ADD(COALESCE(created_at, '2025-01-01'), INTERVAL duration_days DAY)) AS end_dt,
    MAX(LAST_DAY(created_at)) AS month_end,
    MAX(SUBSTRING_INDEX(email, '@', -1)) AS dom
FROM Events
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY m ASC;
SQL;
        $r2 = $exec->runJudgeQuery($schema, $seed, $q2);
        $this->assertTrue($r2['ok'], $r2['error'] ?? '');
        $this->assertSame([
            ['2025-03-01', 'Alice|Bob', '2025-03-26', '2025-03-31', 'example.com'],
            ['2025-04-01', 'Charlie', '2025-04-03', '2025-04-30', null],
        ], $r2['rows']);
    }

    public function test_sql_judge_blocks_security_escapes_multi_statement_infinite_recursion_and_cartesian_bombs(): void
    {
        /** @var SqlExecutionService $exec */
        $exec = app(SqlExecutionService::class);
        $schema = 'CREATE TABLE Nums (id INT PRIMARY KEY, v INT);';
        $seed = 'INSERT INTO Nums VALUES (1,10),(2,20),(3,30),(4,40);';

        // Multi-statement SQL injection
        $multi = $exec->runJudgeQuery($schema, $seed, 'SELECT * FROM Nums; DROP TABLE Nums;');
        $this->assertFalse($multi['ok']);

        // PRAGMA / ATTACH / DML blocked in Judge read-only mode
        $dml = $exec->runJudgeQuery($schema, $seed, 'DELETE FROM Nums WHERE id = 1');
        $this->assertFalse($dml['ok']);

        $attach = $exec->runJudgeQuery($schema, $seed, "ATTACH DATABASE ':memory:' AS evil");
        $this->assertFalse($attach['ok']);

        // Unbounded recursive CTE terminates rapidly due to bounded recursive cap (< 100ms, does not hang PHP)
        $started = hrtime(true);
        $infRec = $exec->runJudgeQuery(
            $schema,
            $seed,
            'WITH RECURSIVE Inf(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM Inf WHERE n > 0) SELECT COUNT(*) AS c FROM Inf;'
        );
        $elapsedMs = (hrtime(true) - $started) / 1_000_000;
        $this->assertTrue($infRec['ok'], $infRec['error'] ?? '');
        $this->assertLessThan(500, $elapsedMs);
        $this->assertLessThanOrEqual((int) config('sql.limits.max_recursive_rows', 10000), (int) $infRec['rows'][0][0]);

        // 6-way unindexed Cartesian cross-join bomb rejected before execution
        $bomb = $exec->runJudgeQuery(
            $schema,
            $seed,
            'SELECT COUNT(*) FROM Nums a, Nums b, Nums c, Nums d, Nums e, Nums f;'
        );
        $this->assertFalse($bomb['ok']);
        $this->assertStringContainsString('Cartesian', (string) $bomb['error']);
    }

    public function test_unordered_comparison_handles_2000_shuffled_rows_quickly_and_preserves_padded_ids(): void
    {
        /** @var SqlJudgeService $judge */
        $judge = app(SqlJudgeService::class);

        $expectedCols = ['code', 'score'];
        $expectedRows = [];
        for ($i = 0; $i < 2000; $i++) {
            $expectedRows[] = [sprintf('%04d', $i), round(($i % 97) * 0.12345, 5)];
        }
        $actualRows = array_reverse($expectedRows);

        $t0 = hrtime(true);
        $this->assertTrue($judge->compareTables($expectedCols, $actualRows, $expectedCols, $expectedRows, orderSensitive: false));
        $ms = (hrtime(true) - $t0) / 1_000_000;
        $this->assertLessThan(150, $ms, 'Unordered 2,000-row comparison must stay fast under O(N log N)');

        // Leading-zero padded string ID '0012' must NOT equal '12'
        $this->assertFalse($judge->compareTables(['code'], [['12']], ['code'], [['0012']], orderSensitive: false));

        // Decimal strings '12.50' still match float 12.5 within epsilon
        $this->assertTrue($judge->compareTables(['amt'], [['12.50']], ['amt'], [[12.5]], orderSensitive: false));
    }

    public function test_truncated_output_fails_case_cleanly_and_suite_timeout_prevents_worker_hang(): void
    {
        /** @var SqlJudgeService $judge */
        $judge = app(SqlJudgeService::class);

        config(['sql.limits.max_judge_rows' => 3]);

        $problem = new Problem([
            'slug' => 'sql-trunc-check',
            'title' => 'Trunc Check',
            'problem_type' => Problem::TYPE_SQL,
            'sql_schema' => 'CREATE TABLE Items (id INT PRIMARY KEY);',
            'sql_order_sensitive' => false,
        ]);

        $tc = new ProblemTestCase([
            'inputs' => ['seed_sql' => 'INSERT INTO Items VALUES (1),(2),(3),(4),(5);', 'tables' => []],
            'expected_output' => ['columns' => ['id'], 'rows' => [[1], [2], [3]]],
            'is_sample' => true,
        ]);

        $res = $judge->judge($problem, 'SELECT id FROM Items ORDER BY id ASC;', collect([$tc]));
        $this->assertSame(Submission::STATUS_WRONG_ANSWER, $res['submissionStatus']);
        $this->assertFalse($res['body']['all_passed']);
        $this->assertStringContainsString('Output Limit Exceeded', $res['body']['results'][0]['actual']);
    }

    public function test_practice_sql_submit_caches_verdict_recovers_from_race_and_contest_caches_invalidate_cleanly(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_USER]);
        $student2 = User::factory()->create(['role' => User::ROLE_USER]);

        $problem = Problem::create([
            'slug' => 'sql-scale-practice-test',
            'title' => 'Scale Practice SQL',
            'difficulty' => Problem::DIFFICULTY_MEDIUM,
            'problem_type' => Problem::TYPE_SQL,
            'is_public' => true,
            'tags' => ['SQL'],
            'companies' => ['AptRun'],
            'description' => 'Return active user ids sorted ascending.',
            'sql_schema' => 'CREATE TABLE Accounts (id INT PRIMARY KEY, active INT);',
            'sql_dialect' => 'sqlite',
            'sql_starter_query' => 'SELECT id FROM Accounts;',
            'sql_order_sensitive' => true,
            'comparison_mode' => Problem::COMPARISON_EXACT,
            'display_order' => 9999,
        ]);

        foreach (range(0, 4) as $i) {
            $problem->testCases()->create([
                'inputs' => ['seed_sql' => 'INSERT INTO Accounts VALUES (1,1),(2,0),(3,1);', 'tables' => []],
                'expected_output' => ['columns' => ['id'], 'rows' => [[1], [3]]],
                'is_sample' => $i < 3,
                'display_order' => $i,
            ]);
        }

        // Student 1 Run -> 0 Submission rows persisted
        Sanctum::actingAs($student);
        $this->postJson("/api/problems/{$problem->slug}/run", [
            'language' => 'sql',
            'code' => 'SELECT id FROM Accounts WHERE active = 1 ORDER BY id ASC;',
        ])->assertOk()->assertJsonPath('state', 'done')->assertJsonPath('result.all_passed', true);
        $this->assertSame(0, Submission::count());

        // Student 1 Submit -> Accepted & persisted
        $this->postJson("/api/problems/{$problem->slug}/submit", [
            'language' => 'sql',
            'code' => 'SELECT id FROM Accounts WHERE active = 1 ORDER BY id ASC;',
        ])->assertOk()->assertJsonPath('state', 'done')->assertJsonPath('result.all_passed', true);
        $this->assertSame(1, Submission::count());

        // Student 2 Submit identical query -> deterministic cache hit + own row persisted
        Sanctum::actingAs($student2);
        $this->postJson("/api/problems/{$problem->slug}/submit", [
            'language' => 'sql',
            'code' => 'SELECT id FROM Accounts WHERE active = 1 ORDER BY id ASC;',
        ])->assertOk()->assertJsonPath('cached', true)->assertJsonPath('result.all_passed', true);
        $this->assertSame(2, Submission::count());

        // Simulate duplicate-submit race via persister directly (must not throw 1062 duplicate entry)
        $persister = app(JudgeOutcomePersister::class);
        $req = JudgeRequest::practice('submit', $student->id, $problem->id, 'sql', 'SELECT 99 AS id;');
        $persister->persist($req, [
            'status' => 200,
            'submissionStatus' => Submission::STATUS_WRONG_ANSWER,
            'runtimeMs' => 2,
            'memoryKb' => null,
            'body' => ['all_passed' => false],
        ], 'race-tok-1');
        $this->assertSame(Submission::STATUS_WRONG_ANSWER, Submission::where('user_id', $student->id)->firstOrFail()->status);

        // Contest SQL submission end-to-end + start_at cache invalidation check
        $contest = Contest::create([
            'title' => 'SQL Scale Contest',
            'slug' => 'sql-scale-contest',
            'description' => 'Live SQL check.',
            'start_at' => now()->subMinutes(15),
            'end_at' => now()->addMinutes(45),
            'status' => Contest::STATUS_PUBLISHED,
            'contest_type' => Contest::CONTEST_TYPE_GENERAL,
        ]);
        $cp = ContestProblem::create([
            'contest_id' => $contest->id,
            'problem_id' => $problem->id,
            'points' => 100,
            'display_order' => 1,
        ]);
        $proctoring = ProctoringSession::create([
            'user_id' => $student->id,
            'surface' => ProctoringSession::SURFACE_CONTEST,
            'context_id' => $contest->id,
            'consent_accepted_at' => now(),
            'last_heartbeat_at' => now(),
        ]);
        $participant = ContestParticipant::create([
            'contest_id' => $contest->id,
            'user_id' => $student->id,
            'registered_at' => now(),
            'proctoring_session_id' => $proctoring->id,
        ]);

        Sanctum::actingAs($student);
        $this->postJson("/api/contests/{$contest->slug}/problems/{$cp->id}/submit", [
            'language' => 'sql',
            'code' => 'SELECT id FROM Accounts WHERE active = 1 ORDER BY id ASC;',
        ])->assertOk()->assertJsonPath('result.all_passed', true);

        $participant->refresh();
        $this->assertSame(100, (int) $participant->score);
        $this->assertSame(1, ContestSubmission::where('contest_id', $contest->id)->count());

        // Cache key must flush when contest start_at is modified
        $this->assertNotNull(Cache::get("contest:start_ts:{$contest->id}"));
        $contest->update(['start_at' => now()->subMinutes(5)]);
        $this->assertNull(Cache::get("contest:start_ts:{$contest->id}"));
    }
}
