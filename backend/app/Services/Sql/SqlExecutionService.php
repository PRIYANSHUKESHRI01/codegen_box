<?php

namespace App\Services\Sql;

use App\Services\Judge\PistonPool;
use SQLite3;
use Throwable;

/**
 * Sandboxed SQL execution engine for AptRun's SQL Compiler Playground and SQL Judge.
 *
 * Security model:
 *  - Every execution spins up a brand-new, isolated `:memory:` SQLite database that is
 *    destroyed at the end of the call — never touching AptRun's production MySQL RDS or disk.
 *  - SQLite3::setAuthorizer() blocks ATTACH, DETACH, PRAGMA, VACUUM, REINDEX, and extension loading.
 *  - Judge mode locks the authorizer to strictly read-only operations (SELECT/READ/FUNCTION/RECURSIVE)
 *    after seeding the problem schema and test-case rows.
 *  - Registers 25+ MySQL-compatible scalar UDFs (CONCAT, YEAR, MONTH, DATEDIFF, IF, SUBSTRING, etc.)
 *    so students practicing standard MySQL or SQLite interview queries get smooth, predictable execution.
 */
class SqlExecutionService
{
    private ?MysqlSandboxDriver $mysqlDriver = null;

    public function __construct(private readonly ?PistonPool $piston = null) {}

    public function shouldUseMysqlSandbox(): bool
    {
        $configured = strtolower((string) config('sql.executor', 'sqlite'));
        if ($configured === 'mysql') {
            return true;
        }

        // Automatic production fallback: when PHP lacks ext-sqlite3 (common in MySQL-only deploys),
        // seamlessly run the isolated TEMPORARY TABLE sandbox on the configured MySQL connection.
        return ! class_exists(SQLite3::class)
            && in_array('mysql', \PDO::getAvailableDrivers(), true);
    }

    private function mysqlSandbox(): MysqlSandboxDriver
    {
        return $this->mysqlDriver ??= new MysqlSandboxDriver($this);
    }

    /**
     * Execute SQL in interactive Playground mode (DDL + DML + SELECT allowed in-memory).
     *
     * @return array{
     *   ok: bool,
     *   result_sets: list<array{index: int, statement: string, columns: list<string>, rows: list<list<mixed>>, row_count: int, truncated: bool}>,
     *   notices: list<string>,
     *   tables: list<array{name: string, type: string, row_count: int, columns: list<array{name: string, type: string, pk: bool}>, sample_rows: list<list<mixed>>}>,
     *   statements_executed: int,
     *   execution_time_ms: float,
     *   error: ?string
     * }
     */
    public function runPlayground(string $setupSql, string $userSql): array
    {
        if ($this->shouldUseMysqlSandbox()) {
            return $this->mysqlSandbox()->runPlayground($setupSql, $userSql);
        }

        $maxLen = (int) config('sql.limits.max_query_length', 32768);
        if (strlen($userSql) > $maxLen) {
            return $this->playgroundError("SQL query exceeds maximum length of {$maxLen} characters.");
        }

        $maxStatements = (int) config('sql.limits.max_statements', 40);
        $maxRows = (int) config('sql.limits.max_playground_rows', 500);

        $started = hrtime(true);
        $db = $this->createIsolatedDb();

        try {
            if (trim($setupSql) !== '') {
                foreach ($this->splitStatements($setupSql) as $stmt) {
                    $normalized = $this->normalizeDdl($stmt);
                    if ($normalized === '') {
                        continue;
                    }
                    $db->exec($normalized);
                }
            }

            $statements = $this->splitStatements($userSql);
            if ($statements === []) {
                return [
                    'ok' => true,
                    'result_sets' => [],
                    'notices' => ['No SQL statements to execute. Write a SELECT, CREATE, or INSERT statement and click Run.'],
                    'tables' => $this->inspectSchema($db),
                    'statements_executed' => 0,
                    'execution_time_ms' => round((hrtime(true) - $started) / 1_000_000, 2),
                    'error' => null,
                ];
            }

            if (count($statements) > $maxStatements) {
                return $this->playgroundError("Too many statements in one run (max {$maxStatements}).");
            }

            $this->installAuthorizer($db, allowWrite: true);

            $resultSets = [];
            $notices = [];
            $executed = 0;

            foreach ($statements as $rawStmt) {
                $stmt = $this->normalizeDdl($rawStmt);
                if ($stmt === '') {
                    continue;
                }

                $this->assertSafeQuery($stmt);
                $stmt = $this->rewriteSqlForCompatibility($stmt);
                $executed++;

                if ($this->returnsRows($stmt)) {
                    $res = $db->query($stmt);
                    if ($res === false) {
                        throw new \RuntimeException($db->lastErrorMsg() ?: 'Query failed.');
                    }

                    [$columns, $rows, $truncated] = $this->collectResult($res, $maxRows);
                    $res->finalize();

                    $resultSets[] = [
                        'index' => count($resultSets) + 1,
                        'statement' => $this->snippet($rawStmt),
                        'columns' => $columns,
                        'rows' => $rows,
                        'row_count' => count($rows),
                        'truncated' => $truncated,
                    ];
                } else {
                    if (! $db->exec($stmt)) {
                        throw new \RuntimeException($db->lastErrorMsg() ?: 'Statement failed.');
                    }
                    $changes = $db->changes();
                    $verb = strtoupper(strtok(ltrim($stmt), " \t\r\n(") ?: 'STATEMENT');
                    $notices[] = in_array($verb, ['INSERT', 'UPDATE', 'DELETE'], true)
                        ? "{$verb}: {$changes} row".($changes === 1 ? '' : 's').' affected.'
                        : "{$verb} completed.";
                }
            }

            // Temporarily lift authorizer for internal schema inspection (sqlite_master + table_info)
            $db->setAuthorizer(null);
            $tables = $this->inspectSchema($db);

            return [
                'ok' => true,
                'result_sets' => $resultSets,
                'notices' => $notices,
                'tables' => $tables,
                'statements_executed' => $executed,
                'execution_time_ms' => round((hrtime(true) - $started) / 1_000_000, 2),
                'error' => null,
            ];
        } catch (Throwable $e) {
            $db->setAuthorizer(null);
            $tables = [];
            try {
                $tables = $this->inspectSchema($db);
            } catch (Throwable) {
                $tables = [];
            }

            return [
                'ok' => false,
                'result_sets' => [],
                'notices' => [],
                'tables' => $tables,
                'statements_executed' => 0,
                'execution_time_ms' => round((hrtime(true) - $started) / 1_000_000, 2),
                'error' => $this->cleanErrorMessage($e->getMessage()),
            ];
        } finally {
            $db->close();
        }
    }

    /**
     * Execute a single student SQL query against a problem's schema + seed SQL in strict read-only mode.
     *
     * @return array{
     *   ok: bool,
     *   columns: list<string>,
     *   rows: list<list<mixed>>,
     *   truncated: bool,
     *   execution_time_ms: float,
     *   error: ?string
     * }
     */
    public function runJudgeQuery(string $schemaSql, string $seedSql, string $userQuery): array
    {
        if (config('sql.executor', 'sqlite') === 'piston' && $this->piston !== null) {
            return $this->runJudgeViaPiston($schemaSql, $seedSql, $userQuery);
        }

        if ($this->shouldUseMysqlSandbox()) {
            return $this->mysqlSandbox()->runJudgeQuery($schemaSql, $seedSql, $userQuery);
        }

        $maxRows = (int) config('sql.limits.max_judge_rows', 2000);
        $started = hrtime(true);

        $statements = $this->splitStatements($userQuery);
        if ($statements === []) {
            return [
                'ok' => false,
                'columns' => [],
                'rows' => [],
                'truncated' => false,
                'execution_time_ms' => 0.0,
                'error' => 'Please write a SQL query before running.',
            ];
        }

        if (count($statements) > 1) {
            return [
                'ok' => false,
                'columns' => [],
                'rows' => [],
                'truncated' => false,
                'execution_time_ms' => 0.0,
                'error' => 'Please submit a single SQL SELECT (or WITH ... SELECT) statement.',
            ];
        }

        $query = trim($statements[0]);
        $db = $this->createIsolatedDb();

        try {
            if (trim($schemaSql) !== '') {
                foreach ($this->splitStatements($schemaSql) as $stmt) {
                    $normalized = $this->normalizeDdl($stmt);
                    if ($normalized !== '') {
                        $db->exec($normalized);
                    }
                }
            }

            if (trim($seedSql) !== '') {
                foreach ($this->splitStatements($seedSql) as $stmt) {
                    $normalized = $this->normalizeDdl($stmt);
                    if ($normalized !== '') {
                        $db->exec($normalized);
                    }
                }
            }

            $this->assertSafeQuery($query);
            if (! $this->returnsRows($query)) {
                throw new \RuntimeException('Only SELECT (or WITH ... SELECT) queries are permitted for SQL problem evaluation.');
            }
            $query = $this->rewriteSqlForCompatibility($query);
            $this->enforceQueryPlanSafety($db, $query);

            $this->installAuthorizer($db, allowWrite: false);

            $res = $db->query($query);
            if ($res === false) {
                throw new \RuntimeException($db->lastErrorMsg() ?: 'SQL query failed.');
            }

            [$columns, $rows, $truncated] = $this->collectResult($res, $maxRows);
            $res->finalize();

            return [
                'ok' => true,
                'columns' => $columns,
                'rows' => $rows,
                'truncated' => $truncated,
                'execution_time_ms' => round((hrtime(true) - $started) / 1_000_000, 2),
                'error' => null,
            ];
        } catch (Throwable $e) {
            return [
                'ok' => false,
                'columns' => [],
                'rows' => [],
                'truncated' => false,
                'execution_time_ms' => round((hrtime(true) - $started) / 1_000_000, 2),
                'error' => $this->cleanErrorMessage($e->getMessage()),
            ];
        } finally {
            $db->close();
        }
    }

    /**
     * Optional isolated Piston Python-SQLite runner when SQL_EXECUTOR=piston.
     */
    private function runJudgeViaPiston(string $schemaSql, string $seedSql, string $userQuery): array
    {
        $started = hrtime(true);
        $statements = $this->splitStatements($userQuery);
        if ($statements === [] || count($statements) > 1) {
            return [
                'ok' => false,
                'columns' => [],
                'rows' => [],
                'truncated' => false,
                'execution_time_ms' => 0.0,
                'error' => $statements === [] ? 'Please write a SQL query before running.' : 'Please submit a single SQL SELECT query.',
            ];
        }

        $payloadJson = json_encode([
            'schema' => $this->normalizeDdl($schemaSql),
            'seed' => $this->normalizeDdl($seedSql),
            'query' => trim($statements[0]),
            'max_rows' => (int) config('sql.limits.max_judge_rows', 2000),
        ], JSON_UNESCAPED_UNICODE);

        $pythonRunner = <<<'PY'
import json, sqlite3, sys

cfg = json.loads(sys.stdin.read())
db = sqlite3.connect(':memory:')
if cfg.get('schema'):
    db.executescript(cfg['schema'])
if cfg.get('seed'):
    db.executescript(cfg['seed'])

ALLOWED = {sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION}
if hasattr(sqlite3, 'SQLITE_RECURSIVE'):
    ALLOWED.add(sqlite3.SQLITE_RECURSIVE)

def auth(action, a, b, db_name, trigger):
    return sqlite3.SQLITE_OK if action in ALLOWED else sqlite3.SQLITE_DENY

db.set_authorizer(auth)
cur = db.cursor()
cur.execute(cfg['query'])
cols = [d[0] for d in (cur.description or [])]
max_rows = int(cfg.get('max_rows', 2000))
rows = cur.fetchmany(max_rows + 1)
truncated = len(rows) > max_rows
if truncated:
    rows = rows[:max_rows]
print(json.dumps({'ok': True, 'columns': cols, 'rows': [list(r) for r in rows], 'truncated': truncated}))
PY;

        try {
            $res = $this->piston->execute([
                'language' => 'python',
                'version' => config('piston.languages.python.version', '3.10.0'),
                'run_timeout' => 5000,
                'run_cpu_time' => 3000,
                'files' => [['name' => 'main.py', 'content' => $pythonRunner]],
                'stdin' => $payloadJson,
            ]);

            $run = $res['run'] ?? [];
            $elapsed = round((hrtime(true) - $started) / 1_000_000, 2);

            if (($run['code'] ?? 1) !== 0) {
                return [
                    'ok' => false,
                    'columns' => [],
                    'rows' => [],
                    'truncated' => false,
                    'execution_time_ms' => $elapsed,
                    'error' => $this->cleanErrorMessage(trim((string) ($run['stderr'] ?? 'Query failed.'))),
                ];
            }

            $decoded = json_decode(trim((string) ($run['stdout'] ?? '')), true);
            if (! is_array($decoded)) {
                return [
                    'ok' => false,
                    'columns' => [],
                    'rows' => [],
                    'truncated' => false,
                    'execution_time_ms' => $elapsed,
                    'error' => 'Invalid response from SQL sandbox.',
                ];
            }

            return [
                'ok' => true,
                'columns' => $decoded['columns'] ?? [],
                'rows' => $decoded['rows'] ?? [],
                'truncated' => (bool) ($decoded['truncated'] ?? false),
                'execution_time_ms' => $elapsed,
                'error' => null,
            ];
        } catch (Throwable $e) {
            return [
                'ok' => false,
                'columns' => [],
                'rows' => [],
                'truncated' => false,
                'execution_time_ms' => round((hrtime(true) - $started) / 1_000_000, 2),
                'error' => $this->cleanErrorMessage($e->getMessage()),
            ];
        }
    }

    private function createIsolatedDb(): SQLite3
    {
        $db = new SQLite3(':memory:');
        $db->enableExceptions(true);
        $db->busyTimeout(1500);
        $this->registerCompatibilityFunctions($db);

        return $db;
    }

    private function installAuthorizer(SQLite3 $db, bool $allowWrite): void
    {
        $allowedRead = [
            SQLite3::SELECT => true,
            SQLite3::READ => true,
            SQLite3::FUNCTION => true,
        ];
        if (defined('SQLite3::RECURSIVE')) {
            $allowedRead[SQLite3::RECURSIVE] = true;
        }

        $allowedWrite = $allowedRead + [
            SQLite3::CREATE_TABLE => true,
            SQLite3::CREATE_INDEX => true,
            SQLite3::CREATE_VIEW => true,
            SQLite3::CREATE_TEMP_TABLE => true,
            SQLite3::CREATE_TEMP_INDEX => true,
            SQLite3::CREATE_TEMP_VIEW => true,
            SQLite3::DROP_TABLE => true,
            SQLite3::DROP_INDEX => true,
            SQLite3::DROP_VIEW => true,
            SQLite3::DROP_TEMP_TABLE => true,
            SQLite3::DROP_TEMP_INDEX => true,
            SQLite3::DROP_TEMP_VIEW => true,
            SQLite3::ALTER_TABLE => true,
            SQLite3::INSERT => true,
            SQLite3::UPDATE => true,
            SQLite3::DELETE => true,
            SQLite3::TRANSACTION => true,
            SQLite3::SAVEPOINT => true,
            SQLite3::ANALYZE => true,
        ];

        $blockedFunctions = [
            'load_extension' => true,
            'fts3_tokenizer' => true,
            'sqlite_compileoption_get' => true,
            'sqlite_compileoption_used' => true,
        ];

        $allowed = $allowWrite ? $allowedWrite : $allowedRead;

        $db->setAuthorizer(static function (int $action, ?string $arg1) use ($allowed, $blockedFunctions): int {
            if (! isset($allowed[$action])) {
                return SQLite3::DENY;
            }

            if ($action === SQLite3::FUNCTION && $arg1 !== null && isset($blockedFunctions[strtolower($arg1)])) {
                return SQLite3::DENY;
            }

            return SQLite3::OK;
        });
    }

    /**
     * Register MySQL-compatible scalar functions so standard interview SQL works out of the box.
     */
    private function registerCompatibilityFunctions(SQLite3 $db): void
    {
        $db->createFunction('CONCAT', static function (...$args): ?string {
            $out = '';
            foreach ($args as $a) {
                if ($a === null) {
                    return null;
                }
                $out .= (string) $a;
            }

            return $out;
        }, -1, SQLITE3_DETERMINISTIC);

        $db->createFunction('CONCAT_WS', static function (?string $sep, ...$args): ?string {
            if ($sep === null) {
                return null;
            }
            $parts = [];
            foreach ($args as $a) {
                if ($a !== null) {
                    $parts[] = (string) $a;
                }
            }

            return implode($sep, $parts);
        }, -1, SQLITE3_DETERMINISTIC);

        $db->createFunction('IF', static fn ($cond, $a, $b) => $cond ? $a : $b, 3, SQLITE3_DETERMINISTIC);

        $db->createFunction('YEAR', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return (int) date('Y', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('MONTH', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return (int) date('n', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('DAY', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return (int) date('j', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('DAYOFMONTH', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return (int) date('j', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('DATEDIFF', static function (?string $a, ?string $b): ?int {
            if ($a === null || $b === null) {
                return null;
            }
            try {
                $d1 = new \DateTimeImmutable(substr($a, 0, 10));
                $d2 = new \DateTimeImmutable(substr($b, 0, 10));

                return (int) $d2->diff($d1)->format('%r%a');
            } catch (Throwable) {
                return null;
            }
        }, 2, SQLITE3_DETERMINISTIC);

        $db->createFunction('SUBSTRING', static function (?string $str, int $pos, ?int $len = null): ?string {
            if ($str === null) {
                return null;
            }
            if ($pos === 0) {
                return '';
            }
            $offset = $pos > 0 ? $pos - 1 : $pos;

            return $len === null ? mb_substr($str, $offset) : mb_substr($str, $offset, max(0, $len));
        }, -1, SQLITE3_DETERMINISTIC);

        $db->createFunction('SUBSTRING_INDEX', static function (?string $str, ?string $delim, int $count): ?string {
            if ($str === null || $delim === null) {
                return null;
            }
            if ($count === 0 || $delim === '') {
                return '';
            }
            $parts = explode($delim, $str);
            if ($count > 0) {
                return implode($delim, array_slice($parts, 0, $count));
            }
            $sliceLen = abs($count);

            return implode($delim, array_slice($parts, -$sliceLen));
        }, 3, SQLITE3_DETERMINISTIC);

        $db->createFunction('HOUR', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return (int) date('G', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('MINUTE', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return (int) date('i', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('SECOND', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return (int) date('s', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('QUARTER', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return (int) ceil(((int) date('n', $ts)) / 3);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('DAYOFWEEK', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            // MySQL: 1 = Sunday .. 7 = Saturday
            return (int) date('w', $ts) + 1;
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('WEEKDAY', static function (?string $date): ?int {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            // MySQL: 0 = Monday .. 6 = Sunday
            return (int) date('N', $ts) - 1;
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('DAYNAME', static function (?string $date): ?string {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return date('l', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('MONTHNAME', static function (?string $date): ?string {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return date('F', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('LAST_DAY', static function (?string $date): ?string {
            if ($date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return date('Y-m-t', $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('UNIX_TIMESTAMP', static function (?string $date = null): ?int {
            if ($date === null) {
                return time();
            }
            $ts = strtotime($date);

            return $ts === false ? null : $ts;
        }, -1, SQLITE3_DETERMINISTIC);

        $db->createFunction('FROM_UNIXTIME', static function ($ts): ?string {
            if ($ts === null || ! is_numeric($ts)) {
                return null;
            }

            return date('Y-m-d H:i:s', (int) $ts);
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('ADDDATE', static function (?string $date, $days): ?string {
            if ($date === null || $days === null || ($ts = strtotime($date)) === false) {
                return null;
            }
            $d = (int) $days;

            return date('Y-m-d', strtotime(($d >= 0 ? '+' : '').$d.' days', $ts));
        }, 2, SQLITE3_DETERMINISTIC);

        $db->createFunction('SUBDATE', static function (?string $date, $days): ?string {
            if ($date === null || $days === null || ($ts = strtotime($date)) === false) {
                return null;
            }
            $d = (int) $days;

            return date('Y-m-d', strtotime(($d >= 0 ? '-' : '+').abs($d).' days', $ts));
        }, 2, SQLITE3_DETERMINISTIC);

        $db->createFunction('TO_DAYS', static function (?string $date): ?int {
            if ($date === null) {
                return null;
            }
            try {
                $epoch = new \DateTimeImmutable('0000-01-01');
                $target = new \DateTimeImmutable(substr($date, 0, 10));

                return (int) $epoch->diff($target)->format('%r%a') + 1;
            } catch (Throwable) {
                return null;
            }
        }, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('DATE_TRUNC', static function (?string $unit, ?string $date): ?string {
            if ($unit === null || $date === null || ($ts = strtotime($date)) === false) {
                return null;
            }

            return match (strtolower(trim($unit))) {
                'year', 'years' => date('Y-01-01', $ts),
                'quarter', 'quarters' => sprintf('%s-%02d-01', date('Y', $ts), ((int) ceil(((int) date('n', $ts)) / 3) - 1) * 3 + 1),
                'month', 'months' => date('Y-m-01', $ts),
                'week', 'weeks' => date('Y-m-d', strtotime('monday this week', $ts)),
                'day', 'days' => date('Y-m-d', $ts),
                'hour', 'hours' => date('Y-m-d H:00:00', $ts),
                'minute', 'minutes' => date('Y-m-d H:i:00', $ts),
                default => date('Y-m-d H:i:s', $ts),
            };
        }, 2, SQLITE3_DETERMINISTIC);

        $db->createFunction('NVL', static fn ($a, $b) => $a ?? $b, 2, SQLITE3_DETERMINISTIC);
        $db->createFunction('SIGN', static fn ($x) => $x === null ? null : ((float) $x > 0 ? 1 : ((float) $x < 0 ? -1 : 0)), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('LOG', static fn ($x) => ($x === null || (float) $x <= 0) ? null : log((float) $x), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('LN', static fn ($x) => ($x === null || (float) $x <= 0) ? null : log((float) $x), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('LOG10', static fn ($x) => ($x === null || (float) $x <= 0) ? null : log10((float) $x), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('LOG2', static fn ($x) => ($x === null || (float) $x <= 0) ? null : log((float) $x, 2), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('EXP', static fn ($x) => $x === null ? null : exp((float) $x), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('regexp', static function (?string $pattern, ?string $subject): int {
            if ($pattern === null || $subject === null) {
                return 0;
            }
            $escaped = str_replace('/', '\/', $pattern);

            return @preg_match("/{$escaped}/u", $subject) === 1 ? 1 : 0;
        }, 2, SQLITE3_DETERMINISTIC);

        $db->createFunction('CHAR_LENGTH', static fn (?string $s): ?int => $s === null ? null : mb_strlen($s), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('CHARACTER_LENGTH', static fn (?string $s): ?int => $s === null ? null : mb_strlen($s), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('LEFT', static fn (?string $s, int $n): ?string => $s === null ? null : mb_substr($s, 0, max(0, $n)), 2, SQLITE3_DETERMINISTIC);
        $db->createFunction('RIGHT', static fn (?string $s, int $n): ?string => $s === null ? null : ($n <= 0 ? '' : mb_substr($s, -$n)), 2, SQLITE3_DETERMINISTIC);
        $db->createFunction('REVERSE', static fn (?string $s): ?string => $s === null ? null : implode('', array_reverse(mb_str_split($s))), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('REPEAT', static fn (?string $s, int $n): ?string => $s === null ? null : str_repeat($s, max(0, min($n, 500))), 2, SQLITE3_DETERMINISTIC);
        $db->createFunction('LPAD', static fn (?string $s, int $len, string $pad): ?string => $s === null ? null : str_pad($s, max(0, min($len, 500)), $pad, STR_PAD_LEFT), 3, SQLITE3_DETERMINISTIC);
        $db->createFunction('RPAD', static fn (?string $s, int $len, string $pad): ?string => $s === null ? null : str_pad($s, max(0, min($len, 500)), $pad, STR_PAD_RIGHT), 3, SQLITE3_DETERMINISTIC);

        $db->createFunction('LOCATE', static function (?string $substr, ?string $str, int $pos = 1): ?int {
            if ($substr === null || $str === null) {
                return null;
            }
            $idx = mb_strpos($str, $substr, max(0, $pos - 1));

            return $idx === false ? 0 : $idx + 1;
        }, -1, SQLITE3_DETERMINISTIC);

        $db->createFunction('FIND_IN_SET', static function (?string $needle, ?string $haystack): ?int {
            if ($needle === null || $haystack === null) {
                return null;
            }
            if ($haystack === '') {
                return 0;
            }
            $idx = array_search($needle, explode(',', $haystack), true);

            return $idx === false ? 0 : $idx + 1;
        }, 2, SQLITE3_DETERMINISTIC);

        $db->createFunction('CEIL', static fn ($n) => $n === null ? null : (int) ceil((float) $n), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('CEILING', static fn ($n) => $n === null ? null : (int) ceil((float) $n), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('FLOOR', static fn ($n) => $n === null ? null : (int) floor((float) $n), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('MOD', static fn ($a, $b) => ($a === null || $b === null || (float) $b == 0.0) ? null : fmod((float) $a, (float) $b), 2, SQLITE3_DETERMINISTIC);
        $db->createFunction('POW', static fn ($a, $b) => ($a === null || $b === null) ? null : pow((float) $a, (float) $b), 2, SQLITE3_DETERMINISTIC);
        $db->createFunction('POWER', static fn ($a, $b) => ($a === null || $b === null) ? null : pow((float) $a, (float) $b), 2, SQLITE3_DETERMINISTIC);
        $db->createFunction('SQRT', static fn ($n) => ($n === null || (float) $n < 0) ? null : sqrt((float) $n), 1, SQLITE3_DETERMINISTIC);
        $db->createFunction('TRUNCATE', static function ($n, int $dec) {
            if ($n === null) {
                return null;
            }
            $factor = pow(10, $dec);

            return $factor == 0 ? null : trunc((float) $n * $factor) / $factor;
        }, 2, SQLITE3_DETERMINISTIC);

        $db->createFunction('NOW', static fn (): string => date('Y-m-d H:i:s'), 0);
        $db->createFunction('CURDATE', static fn (): string => date('Y-m-d'), 0);
        $db->createFunction('_aptrun_isnull', static fn ($v): int => $v === null ? 1 : 0, 1, SQLITE3_DETERMINISTIC);

        $db->createFunction('DATE_FORMAT', static function (?string $date, ?string $fmt): ?string {
            if ($date === null || $fmt === null || ($ts = strtotime($date)) === false) {
                return null;
            }
            $map = [
                '%Y' => date('Y', $ts),
                '%y' => date('y', $ts),
                '%m' => date('m', $ts),
                '%c' => date('n', $ts),
                '%d' => date('d', $ts),
                '%e' => date('j', $ts),
                '%H' => date('H', $ts),
                '%i' => date('i', $ts),
                '%s' => date('s', $ts),
                '%W' => date('l', $ts),
                '%M' => date('F', $ts),
                '%b' => date('M', $ts),
                '%w' => date('w', $ts),
            ];

            return strtr($fmt, $map);
        }, 2, SQLITE3_DETERMINISTIC);

        $db->createFunction('TIMESTAMPDIFF', static function (?string $unit, ?string $a, ?string $b): ?int {
            if ($unit === null || $a === null || $b === null) {
                return null;
            }
            $t1 = strtotime($a);
            $t2 = strtotime($b);
            if ($t1 === false || $t2 === false) {
                return null;
            }
            $diffSec = $t2 - $t1;

            return match (strtoupper(trim($unit))) {
                'SECOND' => $diffSec,
                'MINUTE' => intdiv($diffSec, 60),
                'HOUR' => intdiv($diffSec, 3600),
                'DAY' => intdiv($diffSec, 86400),
                'WEEK' => intdiv($diffSec, 604800),
                default => null,
            };
        }, 3, SQLITE3_DETERMINISTIC);

        $db->createFunction('GREATEST', static function (...$args) {
            $filtered = array_filter($args, static fn ($v) => $v !== null);

            return count($filtered) === count($args) && $filtered !== [] ? max($filtered) : null;
        }, -1, SQLITE3_DETERMINISTIC);

        $db->createFunction('LEAST', static function (...$args) {
            $filtered = array_filter($args, static fn ($v) => $v !== null);

            return count($filtered) === count($args) && $filtered !== [] ? min($filtered) : null;
        }, -1, SQLITE3_DETERMINISTIC);
    }

    /**
     * Collect all columns and up to $maxRows from a SQLite3Result.
     *
     * @return array{0: list<string>, 1: list<list<mixed>>, 2: bool}
     */
    private function collectResult(\SQLite3Result $res, int $maxRows): array
    {
        $numCols = $res->numColumns();
        $columns = [];
        for ($i = 0; $i < $numCols; $i++) {
            $columns[] = (string) $res->columnName($i);
        }

        $rows = [];
        $truncated = false;
        while (($row = $res->fetchArray(SQLITE3_NUM)) !== false) {
            if (count($rows) >= $maxRows) {
                $truncated = true;
                break;
            }
            $rows[] = array_values($row);
        }

        return [$columns, $rows, $truncated];
    }

    /**
     * Inspect live tables & views inside the `:memory:` DB for the Schema Explorer UI.
     *
     * @return list<array{name: string, type: string, row_count: int, columns: list<array{name: string, type: string, pk: bool}>, sample_rows: list<list<mixed>>}>
     */
    private function inspectSchema(SQLite3 $db): array
    {
        $tables = [];
        $master = $db->query("SELECT name, type FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY rowid");
        if ($master === false) {
            return [];
        }

        while ($entry = $master->fetchArray(SQLITE3_ASSOC)) {
            $name = (string) $entry['name'];
            $type = (string) $entry['type'];
            $quoted = '"'.str_replace('"', '""', $name).'"';

            $cols = [];
            $info = $db->query("PRAGMA table_info({$quoted})");
            if ($info !== false) {
                while ($col = $info->fetchArray(SQLITE3_ASSOC)) {
                    $cols[] = [
                        'name' => (string) $col['name'],
                        'type' => strtoupper((string) ($col['type'] ?: 'TEXT')),
                        'pk' => ((int) ($col['pk'] ?? 0)) > 0,
                    ];
                }
                $info->finalize();
            }

            $rowCount = 0;
            $countRes = $db->querySingle("SELECT COUNT(*) FROM {$quoted}");
            if ($countRes !== false && $countRes !== null) {
                $rowCount = (int) $countRes;
            }

            $sampleRows = [];
            $sampleRes = $db->query("SELECT * FROM {$quoted} LIMIT 5");
            if ($sampleRes !== false) {
                while ($sRow = $sampleRes->fetchArray(SQLITE3_NUM)) {
                    $sampleRows[] = array_values($sRow);
                }
                $sampleRes->finalize();
            }

            $tables[] = [
                'name' => $name,
                'type' => $type,
                'row_count' => $rowCount,
                'columns' => $cols,
                'sample_rows' => $sampleRows,
            ];
        }
        $master->finalize();

        return $tables;
    }

    /**
     * Split SQL into individual statements while respecting quoted strings and comments.
     *
     * @return list<string>
     */
    public function splitStatements(string $sql): array
    {
        $statements = [];
        $buf = '';
        $len = strlen($sql);
        $inSingle = false;
        $inDouble = false;
        $inBacktick = false;
        $inLineComment = false;
        $inBlockComment = false;

        for ($i = 0; $i < $len; $i++) {
            $ch = $sql[$i];
            $next = $i + 1 < $len ? $sql[$i + 1] : '';

            if ($inLineComment) {
                $buf .= $ch;
                if ($ch === "\n") {
                    $inLineComment = false;
                }
                continue;
            }

            if ($inBlockComment) {
                $buf .= $ch;
                if ($ch === '*' && $next === '/') {
                    $buf .= '/';
                    $i++;
                    $inBlockComment = false;
                }
                continue;
            }

            if (! $inSingle && ! $inDouble && ! $inBacktick) {
                if ($ch === '-' && $next === '-') {
                    $inLineComment = true;
                    $buf .= $ch;
                    continue;
                }
                if ($ch === '/' && $next === '*') {
                    $inBlockComment = true;
                    $buf .= $ch;
                    continue;
                }
                if ($ch === ';') {
                    $trimmed = trim($buf);
                    if ($trimmed !== '' && ! $this->isOnlyComments($trimmed)) {
                        $statements[] = $trimmed;
                    }
                    $buf = '';
                    continue;
                }
            }

            if ($ch === "'" && ! $inDouble && ! $inBacktick) {
                if ($inSingle && $next === "'") {
                    $buf .= "''";
                    $i++;
                    continue;
                }
                if ($inSingle && $i > 0 && $sql[$i - 1] === '\\') {
                    $buf .= $ch;
                    continue;
                }
                $inSingle = ! $inSingle;
            } elseif ($ch === '"' && ! $inSingle && ! $inBacktick) {
                $inDouble = ! $inDouble;
            } elseif ($ch === '`' && ! $inSingle && ! $inDouble) {
                $inBacktick = ! $inBacktick;
            }

            $buf .= $ch;
        }

        $tail = trim($buf);
        if ($tail !== '' && ! $this->isOnlyComments($tail)) {
            $statements[] = $tail;
        }

        return $statements;
    }

    private function isOnlyComments(string $sql): bool
    {
        $stripped = preg_replace('/--[^\r\n]*|\/\*[\s\S]*?\*\//', '', $sql);

        return trim((string) $stripped) === '';
    }

    private function returnsRows(string $sql): bool
    {
        $clean = preg_replace('/^(?:\s*(?:--[^\r\n]*\r?\n|\/\*[\s\S]*?\*\/)\s*)*/', '', $sql);
        $first = strtoupper((string) strtok(ltrim((string) $clean), " \t\r\n("));

        return in_array($first, ['SELECT', 'WITH', 'VALUES', 'EXPLAIN'], true);
    }

    private function assertSafeQuery(string $sql): void
    {
        if (preg_match('/\bWITH\s+RECURSIVE\b/i', $sql) === 1) {
            if (preg_match('/\b(LIMIT|WHERE|JOIN|UNION)\b/i', $sql) !== 1) {
                throw new \RuntimeException('Recursive CTE (WITH RECURSIVE) must include a termination WHERE, JOIN, or LIMIT clause.');
            }
        }
    }

    /**
     * Guard against Cartesian table-scan bombs (e.g. 6+ unindexed full table SCANs nested under one query plan node)
     * before SQLite begins executing the query.
     */
    private function enforceQueryPlanSafety(SQLite3 $db, string $query): void
    {
        $maxNestedScans = (int) config('sql.limits.max_nested_scans', 6);
        if ($maxNestedScans <= 0) {
            return;
        }

        $plan = @$db->query('EXPLAIN QUERY PLAN '.$query);
        if ($plan === false) {
            // Let normal query preparation surface clean syntax/column errors.
            return;
        }

        $scansByParent = [];
        while ($row = $plan->fetchArray(SQLITE3_ASSOC)) {
            $detail = (string) ($row['detail'] ?? '');
            if (preg_match('/^SCAN\b/i', $detail) === 1) {
                $parent = (int) ($row['parent'] ?? 0);
                $scansByParent[$parent] = ($scansByParent[$parent] ?? 0) + 1;
                if ($scansByParent[$parent] >= $maxNestedScans) {
                    $plan->finalize();
                    throw new \RuntimeException('Query rejected: excessive unindexed Cartesian cross-joins detected. Add explicit JOIN keys or reduce self-join depth.');
                }
            }
        }
        $plan->finalize();
    }

    /**
     * Normalize harmless MySQL DDL clauses when executed inside SQLite.
     */
    private function normalizeDdl(string $sql): string
    {
        $trimmed = trim($sql);
        if ($trimmed === '') {
            return '';
        }

        $cleanHead = preg_replace('/^(?:\s*(?:--[^\r\n]*\r?\n|\/\*[\s\S]*?\*\/)\s*)*/', '', $trimmed);
        $firstWord = strtoupper((string) strtok(ltrim((string) $cleanHead), " \t\r\n("));

        if (! in_array($firstWord, ['CREATE', 'ALTER'], true)) {
            return $trimmed;
        }

        // Convert `INT AUTO_INCREMENT PRIMARY KEY` -> `INTEGER PRIMARY KEY AUTOINCREMENT`
        $out = preg_replace('/\b(?:BIGINT|INT|INTEGER|SMALLINT|TINYINT)(?:\(\d+\))?\s+(?:UNSIGNED\s+)?AUTO_INCREMENT\s+PRIMARY\s+KEY\b/i', 'INTEGER PRIMARY KEY AUTOINCREMENT', $trimmed);
        $out = preg_replace('/\b(?:BIGINT|INT|INTEGER|SMALLINT|TINYINT)(?:\(\d+\))?\s+(?:UNSIGNED\s+)?PRIMARY\s+KEY\s+AUTO_INCREMENT\b/i', 'INTEGER PRIMARY KEY AUTOINCREMENT', (string) $out);
        $out = preg_replace('/\bAUTO_INCREMENT\b/i', 'AUTOINCREMENT', (string) $out);
        $out = preg_replace('/\bUNSIGNED\b/i', '', (string) $out);
        $out = preg_replace('/\bON\s+UPDATE\s+CURRENT_TIMESTAMP(?:\(\))?/i', '', (string) $out);
        $out = preg_replace('/\)\s*ENGINE\s*=\s*\w+[^;]*/i', ')', (string) $out);
        $out = preg_replace('/\bCHARACTER\s+SET\s+\w+(?:\s+COLLATE\s+\w+)?/i', '', (string) $out);
        $out = preg_replace('/\bCOLLATE\s+\w+/i', '', (string) $out);
        $out = preg_replace('/\bCOMMENT\s+\'(?:[^\']|\'\')*\'/i', '', (string) $out);
        $out = preg_replace('/\bENUM\s*\([^)]+\)/i', 'TEXT', (string) $out);

        return trim((string) $out);
    }

    /**
     * Token-safe MySQL compatibility rewriter:
     *  - Converts `\'` inside single-quoted string literals to SQL-standard `''`.
     *  - Converts `DATE_ADD(d, INTERVAL n UNIT)` / `DATE_SUB(d, INTERVAL n UNIT)` to SQLite `DATE(d, '+/-n unit')`.
     *  - Converts `expr + INTERVAL n UNIT` / `expr - INTERVAL n UNIT` to `DATE(expr, '+/-n unit')`.
     *  - Promotes integer division `/` outside comments & quotes to `* 1.0 /` (matching MySQL float division so `SUM(x)/COUNT(*)` doesn't truncate to 0).
     */
    public function rewriteSqlForCompatibility(string $sql): string
    {
        $tokens = [];
        $len = strlen($sql);
        $out = '';
        $i = 0;

        while ($i < $len) {
            $ch = $sql[$i];
            $next = $i + 1 < $len ? $sql[$i + 1] : '';

            // Line comment -- ...
            if ($ch === '-' && $next === '-') {
                $end = strpos($sql, "\n", $i);
                $chunk = $end === false ? substr($sql, $i) : substr($sql, $i, $end - $i + 1);
                $key = '__SQL_TK_'.count($tokens).'__';
                $tokens[$key] = $chunk;
                $out .= $key;
                $i += strlen($chunk);
                continue;
            }

            // Block comment /* ... */
            if ($ch === '/' && $next === '*') {
                $end = strpos($sql, '*/', $i + 2);
                $chunk = $end === false ? substr($sql, $i) : substr($sql, $i, $end - $i + 2);
                $key = '__SQL_TK_'.count($tokens).'__';
                $tokens[$key] = $chunk;
                $out .= $key;
                $i += strlen($chunk);
                continue;
            }

            // Single-quoted string '...' (normalize MySQL \' to '')
            if ($ch === "'") {
                $buf = "'";
                $i++;
                while ($i < $len) {
                    $c = $sql[$i];
                    $n = $i + 1 < $len ? $sql[$i + 1] : '';
                    if ($c === '\\' && $n === "'") {
                        $buf .= "''";
                        $i += 2;
                        continue;
                    }
                    if ($c === "'" && $n === "'") {
                        $buf .= "''";
                        $i += 2;
                        continue;
                    }
                    $buf .= $c;
                    $i++;
                    if ($c === "'") {
                        break;
                    }
                }
                $key = '__SQL_TK_'.count($tokens).'__';
                $tokens[$key] = $buf;
                $out .= $key;
                continue;
            }

            // Double-quoted or backtick identifier "..." / `...`
            if ($ch === '"' || $ch === '`') {
                $quote = $ch;
                $buf = $quote;
                $i++;
                while ($i < $len) {
                    $c = $sql[$i];
                    $buf .= $c;
                    $i++;
                    if ($c === $quote) {
                        if ($i < $len && $sql[$i] === $quote) {
                            $buf .= $quote;
                            $i++;
                            continue;
                        }
                        break;
                    }
                }
                $key = '__SQL_TK_'.count($tokens).'__';
                $tokens[$key] = $buf;
                $out .= $key;
                continue;
            }

            // Division operator outside quotes/comments -> float division (* 1.0 /)
            if ($ch === '/') {
                $out .= ' * 1.0 / ';
                $i++;
                continue;
            }

            $out .= $ch;
            $i++;
        }

        // Rewrite MySQL 1-arg ISNULL(expr) because ISNULL is a reserved postfix operator in SQLite
        $out = preg_replace('/\bISNULL\s*\(/i', '_aptrun_isnull(', $out) ?? $out;

        // PostgreSQL ILIKE -> LIKE (SQLite LIKE is case-insensitive for ASCII) and MySQL RLIKE -> REGEXP
        $out = preg_replace('/\bILIKE\b/i', 'LIKE', $out) ?? $out;
        $out = preg_replace('/\bRLIKE\b/i', 'REGEXP', $out) ?? $out;

        // PostgreSQL postfix cast expr::TYPE -> CAST(expr AS TYPE)
        $out = preg_replace(
            '/([a-zA-Z0-9_\.\)\'\"]+|\b__SQL_TK_\d+__)\s*::\s*(INTEGER|INT|BIGINT|SMALLINT|FLOAT|DOUBLE|REAL|NUMERIC|DECIMAL|TEXT|VARCHAR)\b/i',
            'CAST($1 AS $2)',
            $out
        ) ?? $out;

        // ANSI / PostgreSQL EXTRACT(unit FROM expr)
        $out = $this->rewriteExtract($out);

        // MySQL GROUP_CONCAT(... SEPARATOR ',') -> SQLite GROUP_CONCAT(..., ',')
        $out = $this->rewriteGroupConcatSeparator($out);

        // Balanced-paren DATE_ADD / DATE_SUB supporting nested calls, expressions, and all common units
        $out = $this->rewriteDateAddSub($out);

        // expr + INTERVAL n UNIT / expr - INTERVAL n UNIT (literals & dynamic expressions)
        $out = preg_replace_callback(
            '/([a-zA-Z0-9_\.\)\']+|\b__SQL_TK_\d+__)\s*([\+\-])\s*INTERVAL\s+(-?\d+|[a-zA-Z0-9_\.]+|\([^()]+\))\s+(SECOND|SECONDS|MINUTE|MINUTES|HOUR|HOURS|DAY|DAYS|WEEK|WEEKS|MONTH|MONTHS|QUARTER|QUARTERS|YEAR|YEARS)\b/i',
            fn (array $m): string => $this->buildIntervalExpr($m[1], $m[2], $m[3], $m[4]),
            $out
        ) ?? $out;

        // Bound recursive CTEs cleanly so accidental infinite recursion stops at max_recursive_rows in ~1ms
        $out = $this->rewriteRecursiveCteLimits($out);

        return strtr($out, $tokens);
    }

    private function buildIntervalExpr(string $baseExpr, string $op, string $rawOffset, string $rawUnit): string
    {
        $unitBase = strtolower(rtrim($rawUnit, 'sS'));
        $isNegativeOp = $op === '-';
        $fn = in_array($unitBase, ['second', 'minute', 'hour'], true) ? 'DATETIME' : 'DATE';

        // Literal integer fast path
        if (preg_match('/^-?\d+$/', trim($rawOffset)) === 1) {
            $num = (int) $rawOffset;
            $signed = $isNegativeOp ? -$num : $num;
            if ($unitBase === 'week') {
                $signed *= 7;
                $unitBase = 'day';
            } elseif ($unitBase === 'quarter') {
                $signed *= 3;
                $unitBase = 'month';
            }
            $modifier = ($signed >= 0 ? '+' : '').$signed;

            return "{$fn}({$baseExpr}, '{$modifier} {$unitBase}s')";
        }

        // Dynamic column/expression offset path via SQLite printf()
        $offsetExpr = $isNegativeOp ? "-({$rawOffset})" : "({$rawOffset})";
        if ($unitBase === 'week') {
            $offsetExpr = "({$offsetExpr}) * 7";
            $unitBase = 'day';
        } elseif ($unitBase === 'quarter') {
            $offsetExpr = "({$offsetExpr}) * 3";
            $unitBase = 'month';
        }

        return "{$fn}({$baseExpr}, printf('%+d {$unitBase}s', {$offsetExpr}))";
    }

    private function rewriteExtract(string $sql): string
    {
        return preg_replace_callback(
            '/\bEXTRACT\s*\(\s*(YEAR|QUARTER|MONTH|DAY|HOUR|MINUTE|SECOND|DOW|DOY)\s+FROM\s+([^()]+(?:\([^()]*\)[^()]*)*)\)/i',
            static function (array $m): string {
                $unit = strtoupper($m[1]);
                $expr = trim($m[2]);

                return match ($unit) {
                    'DOW' => "CAST(STRFTIME('%w', {$expr}) AS INTEGER)",
                    'DOY' => "CAST(STRFTIME('%j', {$expr}) AS INTEGER)",
                    default => "{$unit}({$expr})",
                };
            },
            $sql
        ) ?? $sql;
    }

    private function rewriteGroupConcatSeparator(string $sql): string
    {
        $out = '';
        $offset = 0;
        while (preg_match('/\bGROUP_CONCAT\s*\(/i', $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $start = $m[0][1];
            $openParen = $start + strlen($m[0][0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                break;
            }
            $out .= substr($sql, $offset, $openParen + 1 - $offset);
            $inner = substr($sql, $openParen + 1, $closeParen - $openParen - 1);

            // In SQLite 3.44+, ORDER BY inside an aggregate must follow all function arguments:
            // MySQL `GROUP_CONCAT(expr ORDER BY ... SEPARATOR sep)` -> SQLite `GROUP_CONCAT(expr, sep ORDER BY ...)`
            if (preg_match('/^(.*?)\s*\bSEPARATOR\s+(.+)$/is', $inner, $sm) === 1) {
                $head = trim($sm[1]);
                $sep = trim($sm[2]);
                if (preg_match('/^(.*?)\s+(\bORDER\s+BY\s+.+)$/is', $head, $om) === 1) {
                    $inner = trim($om[1]).', '.$sep.' '.trim($om[2]);
                } else {
                    $inner = $head.', '.$sep;
                }
            }

            $out .= $inner.')';
            $offset = $closeParen + 1;
        }

        return $out.substr($sql, $offset);
    }

    private function rewriteDateAddSub(string $sql): string
    {
        $out = '';
        $offset = 0;
        while (preg_match('/\bDATE_(ADD|SUB)\s*\(/i', $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $op = strtoupper($m[1][0]) === 'SUB' ? '-' : '+';
            $start = $m[0][1];
            $openParen = $start + strlen($m[0][0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                break;
            }

            $inner = substr($sql, $openParen + 1, $closeParen - $openParen - 1);
            $commaPos = $this->findTopLevelComma($inner);
            $out .= substr($sql, $offset, $start - $offset);

            if ($commaPos !== null) {
                $baseExpr = trim(substr($inner, 0, $commaPos));
                $intervalPart = trim(substr($inner, $commaPos + 1));
                if (preg_match('/^INTERVAL\s+(.+?)\s+(SECOND|SECONDS|MINUTE|MINUTES|HOUR|HOURS|DAY|DAYS|WEEK|WEEKS|MONTH|MONTHS|QUARTER|QUARTERS|YEAR|YEARS)$/i', $intervalPart, $im) === 1) {
                    $out .= $this->buildIntervalExpr($baseExpr, $op, trim($im[1]), $im[2]);
                    $offset = $closeParen + 1;
                    continue;
                }
            }

            $out .= substr($sql, $start, $closeParen - $start + 1);
            $offset = $closeParen + 1;
        }

        return $out.substr($sql, $offset);
    }

    /**
     * Inject a bounded safety LIMIT into recursive CTE definitions that lack a top-level LIMIT,
     * preventing accidental or malicious infinite recursion from hanging PHP-FPM workers.
     */
    private function rewriteRecursiveCteLimits(string $sql): string
    {
        $maxRecRows = (int) config('sql.limits.max_recursive_rows', 10000);
        if ($maxRecRows <= 0 || preg_match('/\bWITH\s+RECURSIVE\b/i', $sql, $wm, PREG_OFFSET_CAPTURE) !== 1) {
            return $sql;
        }

        $pos = $wm[0][1] + strlen($wm[0][0]);
        $len = strlen($sql);
        $rewritten = substr($sql, 0, $pos);

        while ($pos < $len) {
            // Skip whitespace before CTE name
            while ($pos < $len && ctype_space($sql[$pos])) {
                $rewritten .= $sql[$pos++];
            }

            // Capture CTE name (+ optional column list) AS (
            if (preg_match('/\G([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*\([^)]*\))?\s+AS\s*\(/i', $sql, $cm, 0, $pos) !== 1) {
                break;
            }

            $cteName = $cm[1];
            $rewritten .= $cm[0];
            $openParen = $pos + strlen($cm[0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                return $sql;
            }

            $cteBody = substr($sql, $openParen + 1, $closeParen - $openParen - 1);
            $isSelfRecursive = preg_match('/\bUNION\b/i', $cteBody) === 1
                && preg_match('/\b'.preg_quote($cteName, '/').'\b/i', $cteBody) === 1;

            if ($isSelfRecursive && ! $this->hasTopLevelLimit($cteBody)) {
                $cteBody = rtrim($cteBody)." LIMIT {$maxRecRows}";
            }

            $rewritten .= $cteBody.')';
            $pos = $closeParen + 1;

            // Check if another CTE follows separated by comma
            $afterWs = $pos;
            while ($afterWs < $len && ctype_space($sql[$afterWs])) {
                $afterWs++;
            }
            if ($afterWs < $len && $sql[$afterWs] === ',') {
                $rewritten .= substr($sql, $pos, $afterWs - $pos + 1);
                $pos = $afterWs + 1;
                continue;
            }

            break;
        }

        return $rewritten.substr($sql, $pos);
    }

    private function findMatchingParen(string $str, int $openIndex): ?int
    {
        $depth = 0;
        $len = strlen($str);
        for ($i = $openIndex; $i < $len; $i++) {
            if ($str[$i] === '(') {
                $depth++;
            } elseif ($str[$i] === ')') {
                $depth--;
                if ($depth === 0) {
                    return $i;
                }
            }
        }

        return null;
    }

    private function findTopLevelComma(string $str): ?int
    {
        $depth = 0;
        $len = strlen($str);
        for ($i = 0; $i < $len; $i++) {
            if ($str[$i] === '(') {
                $depth++;
            } elseif ($str[$i] === ')') {
                $depth--;
            } elseif ($str[$i] === ',' && $depth === 0) {
                return $i;
            }
        }

        return null;
    }

    private function hasTopLevelLimit(string $sql): bool
    {
        $depth = 0;
        $len = strlen($sql);
        $topLevel = '';
        for ($i = 0; $i < $len; $i++) {
            $ch = $sql[$i];
            if ($ch === '(') {
                $depth++;
                $topLevel .= ' ';
            } elseif ($ch === ')') {
                $depth--;
                $topLevel .= ' ';
            } elseif ($depth === 0) {
                $topLevel .= $ch;
            }
        }

        return preg_match('/\bLIMIT\s+\d+/i', $topLevel) === 1;
    }

    private function snippet(string $sql): string
    {
        $oneLine = preg_replace('/\s+/', ' ', trim($sql));

        return mb_strlen((string) $oneLine) > 96
            ? mb_substr((string) $oneLine, 0, 93).'...'
            : (string) $oneLine;
    }

    private function cleanErrorMessage(string $msg): string
    {
        $msg = preg_replace('/^Unable to prepare statement:\s*\d+,\s*/i', '', $msg);
        $msg = preg_replace('/^Unable to execute statement:\s*/i', '', (string) $msg);

        return trim((string) $msg) ?: 'SQL execution failed.';
    }

    private function playgroundError(string $message): array
    {
        return [
            'ok' => false,
            'result_sets' => [],
            'notices' => [],
            'tables' => [],
            'statements_executed' => 0,
            'execution_time_ms' => 0.0,
            'error' => $message,
        ];
    }
}

function trunc(float $value): float
{
    return $value >= 0 ? floor($value) : ceil($value);
}
