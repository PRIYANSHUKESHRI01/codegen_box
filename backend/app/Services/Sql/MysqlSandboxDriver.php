<?php

namespace App\Services\Sql;

use PDO;
use RuntimeException;
use Throwable;

/**
 * Sandboxed MySQL/MariaDB SQL execution fallback using per-call ephemeral isolated tables.
 *
 * Used automatically in environments where PHP's `ext-sqlite3` is not installed (e.g. MySQL-only
 * production PHP builds) or when `SQL_EXECUTOR=mysql`.
 *
 * Security & isolation model:
 *  - Every call opens a dedicated non-persistent PDO connection and creates uniquely prefixed
 *    ephemeral tables (`_sbx_<hex>_<table>`), avoiding MySQL's `ER_CANT_REOPEN_TABLE` restriction
 *    on TEMPORARY tables during self-joins and correlated subqueries.
 *  - All ephemeral tables are dropped cleanly in `finally` before closing the connection.
 *  - Queries are validated against an explicit whitelist of session-created sandbox tables and
 *    CTE aliases before execution, blocking any read from real application tables or system schemas.
 *  - Cross-database dot-qualified table names, file/sleep/lock primitives, DDL/DML outside Judge
 *    read-only rules, and unbounded recursion/execution times are blocked.
 */
class MysqlSandboxDriver
{
    private ?PDO $sandboxPdo = null;

    public function __construct(private readonly SqlExecutionService $helper) {}

    public function runPlayground(string $setupSql, string $userSql): array
    {
        $maxLen = (int) config('sql.limits.max_query_length', 32768);
        if (strlen($userSql) > $maxLen) {
            return $this->playgroundError("SQL query exceeds maximum length of {$maxLen} characters.");
        }

        $maxStatements = (int) config('sql.limits.max_statements', 40);
        $maxRows = (int) config('sql.limits.max_playground_rows', 500);

        $started = hrtime(true);
        $pdo = $this->createIsolatedConnection();
        $sandboxTag = bin2hex(random_bytes(4));
        /** @var array<string, array{real: string, physical: string}> $createdTables */
        $createdTables = [];
        /** @var array<string, string> $allPhysicalTables */
        $allPhysicalTables = [];

        try {
            if (trim($setupSql) !== '') {
                foreach ($this->helper->splitStatements($setupSql) as $stmt) {
                    $this->executeSetupStatement($pdo, $stmt, $createdTables, $allPhysicalTables, $sandboxTag);
                }
            }

            $statements = $this->helper->splitStatements($userSql);
            if ($statements === []) {
                return [
                    'ok' => true,
                    'result_sets' => [],
                    'notices' => ['No SQL statements to execute. Write a SELECT, CREATE, or INSERT statement and click Run.'],
                    'tables' => $this->inspectSchema($pdo, $createdTables),
                    'statements_executed' => 0,
                    'execution_time_ms' => round((hrtime(true) - $started) / 1_000_000, 2),
                    'error' => null,
                ];
            }

            if (count($statements) > $maxStatements) {
                return $this->playgroundError("Too many statements in one run (max {$maxStatements}).");
            }

            $resultSets = [];
            $notices = [];
            $executed = 0;

            foreach ($statements as $rawStmt) {
                $stmt = $this->normalizeSetupOrUserStatement($rawStmt, $createdTables, $allPhysicalTables, $sandboxTag);
                if ($stmt === '') {
                    continue;
                }

                // User DML/SELECT statements (and any CTAS SELECT source) pass strict table-whitelist validation.
                if (! $this->isSandboxCreateOrDrop($rawStmt)) {
                    $this->assertSafeUserSql($stmt, $createdTables, allowWrite: true);
                } elseif (preg_match('/\bAS\s+((?:SELECT|WITH)\b[\s\S]+)$/i', $rawStmt, $ctas) === 1) {
                    $this->assertSafeUserSql($ctas[1], $createdTables, allowWrite: false);
                }
                $stmt = $this->rewriteSqlForMysql($stmt, $createdTables);
                $executed++;

                if ($this->returnsRows($stmt)) {
                    $q = $pdo->query($stmt);
                    [$columns, $rows, $truncated] = $this->collectResult($q, $maxRows);
                    $q->closeCursor();

                    $resultSets[] = [
                        'index' => count($resultSets) + 1,
                        'statement' => $this->snippet($rawStmt),
                        'columns' => $columns,
                        'rows' => $rows,
                        'row_count' => count($rows),
                        'truncated' => $truncated,
                    ];
                } else {
                    $affected = $pdo->exec($stmt);
                    $changes = is_int($affected) ? $affected : 0;
                    $verb = strtoupper(strtok(ltrim($stmt), " \t\r\n(") ?: 'STATEMENT');
                    $notices[] = in_array($verb, ['INSERT', 'UPDATE', 'DELETE'], true)
                        ? "{$verb}: {$changes} row".($changes === 1 ? '' : 's').' affected.'
                        : "{$verb} completed.";
                }
            }

            return [
                'ok' => true,
                'result_sets' => $resultSets,
                'notices' => $notices,
                'tables' => $this->inspectSchema($pdo, $createdTables),
                'statements_executed' => $executed,
                'execution_time_ms' => round((hrtime(true) - $started) / 1_000_000, 2),
                'error' => null,
            ];
        } catch (Throwable $e) {
            $tables = [];
            try {
                $tables = $this->inspectSchema($pdo, $createdTables);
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
            $this->cleanupSandboxTables($pdo, $allPhysicalTables);
        }
    }

    public function runJudgeQuery(string $schemaSql, string $seedSql, string $userQuery): array
    {
        $maxRows = (int) config('sql.limits.max_judge_rows', 2000);
        $started = hrtime(true);

        $statements = $this->helper->splitStatements($userQuery);
        if ($statements === []) {
            return $this->judgeError('Please write a SQL query before running.');
        }

        if (count($statements) > 1) {
            return $this->judgeError('Please submit a single SQL SELECT (or WITH ... SELECT) statement.');
        }

        $query = trim($statements[0]);
        $pdo = $this->createIsolatedConnection();
        $sandboxTag = bin2hex(random_bytes(4));
        /** @var array<string, array{real: string, physical: string}> $createdTables */
        $createdTables = [];
        /** @var array<string, string> $allPhysicalTables */
        $allPhysicalTables = [];

        try {
            if (trim($schemaSql) !== '') {
                foreach ($this->helper->splitStatements($schemaSql) as $stmt) {
                    $this->executeSetupStatement($pdo, $stmt, $createdTables, $allPhysicalTables, $sandboxTag);
                }
            }

            if (trim($seedSql) !== '') {
                foreach ($this->helper->splitStatements($seedSql) as $stmt) {
                    $this->executeSetupStatement($pdo, $stmt, $createdTables, $allPhysicalTables, $sandboxTag);
                }
            }

            $this->assertSafeUserSql($query, $createdTables, allowWrite: false);
            $rewritten = $this->rewriteSqlForMysql($query, $createdTables);

            $res = $pdo->query($rewritten);
            [$columns, $rows, $truncated] = $this->collectResult($res, $maxRows);
            $res->closeCursor();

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
            $this->cleanupSandboxTables($pdo, $allPhysicalTables);
        }
    }

    private function createIsolatedConnection(): PDO
    {
        if ($this->sandboxPdo instanceof PDO) {
            try {
                $this->sandboxPdo->query('SELECT 1');

                return $this->sandboxPdo;
            } catch (Throwable) {
                $this->sandboxPdo = null;
            }
        }

        $connName = (string) (config('sql.mysql_connection') ?: config('database.default', 'mysql'));
        $cfg = config("database.connections.{$connName}");
        if (! is_array($cfg) || ($cfg['driver'] ?? '') !== 'mysql') {
            $cfg = config('database.connections.mysql');
        }
        if (! is_array($cfg)) {
            throw new RuntimeException('MySQL sandbox connection configuration is missing.');
        }

        $host = (string) ($cfg['host'] ?? '127.0.0.1');
        $port = (string) ($cfg['port'] ?? '3306');
        $database = (string) ($cfg['database'] ?? '');
        $charset = (string) ($cfg['charset'] ?? 'utf8mb4');
        $socket = (string) ($cfg['unix_socket'] ?? '');

        $dsn = $socket !== ''
            ? "mysql:unix_socket={$socket};dbname={$database};charset={$charset}"
            : "mysql:host={$host};port={$port};dbname={$database};charset={$charset}";

        $pdo = new PDO($dsn, (string) ($cfg['username'] ?? ''), (string) ($cfg['password'] ?? ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_PERSISTENT => false,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);

        // Match SQLite's permissive GROUP BY and pipe concat `||` semantics inside the ephemeral session.
        $pdo->exec("SET SESSION sql_mode = 'PIPES_AS_CONCAT,NO_ENGINE_SUBSTITUTION'");

        // Bounded query timeout and recursion guard (best-effort across MySQL 5.7/8.0 and MariaDB 10.2+).
        foreach ([
            'SET SESSION max_execution_time = 2500',
            'SET SESSION max_statement_time = 2.5',
            'SET SESSION cte_max_recursion_depth = 2000',
            'SET SESSION max_recursive_iterations = 2000',
        ] as $sessionSetting) {
            try {
                $pdo->exec($sessionSetting);
            } catch (Throwable) {
                // Ignore dialect-specific session variables not supported by this server flavor.
            }
        }

        return $this->sandboxPdo = $pdo;
    }

    /**
     * Execute trusted schema/seed SQL (or CREATE/INSERT/DROP inside Playground setup).
     *
     * @param  array<string, array{real: string, physical: string}>  $createdTables
     * @param  array<string, string>  $allPhysicalTables
     */
    private function executeSetupStatement(
        PDO $pdo,
        string $rawStmt,
        array &$createdTables,
        array &$allPhysicalTables,
        string $sandboxTag
    ): void {
        $stmt = $this->normalizeSetupOrUserStatement($rawStmt, $createdTables, $allPhysicalTables, $sandboxTag);
        if ($stmt === '') {
            return;
        }
        $stmt = $this->rewriteSqlForMysql($stmt, $createdTables);

        // Prefer ENGINE=MEMORY for ephemeral CREATE TABLE (avoids InnoDB tablespace fsync per call),
        // transparently falling back to default engine if column types (JSON/TEXT/BLOB) require InnoDB.
        if (preg_match('/^CREATE\s+TABLE\b/i', $stmt) === 1 && stripos($stmt, 'ENGINE=') === false && stripos($stmt, ' AS ') === false) {
            try {
                $pdo->exec(rtrim($stmt, "; \t\r\n").' ENGINE=MEMORY');

                return;
            } catch (Throwable) {
                // Retry with server default engine below.
            }
        }

        $pdo->exec($stmt);
    }

    private function cleanupSandboxTables(PDO $pdo, array $allPhysicalTables): void
    {
        if ($allPhysicalTables === []) {
            return;
        }
        $quoted = array_map(
            static fn (string $name): string => '`'.str_replace('`', '``', $name).'`',
            array_reverse(array_values($allPhysicalTables))
        );
        try {
            $pdo->exec('DROP TABLE IF EXISTS '.implode(', ', $quoted));
        } catch (Throwable) {
            try {
                $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
                $pdo->exec('DROP TABLE IF EXISTS '.implode(', ', $quoted));
                $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
            } catch (Throwable) {
                // Best-effort cleanup; random table prefix ensures zero collision across sessions.
            }
        }
    }

    private function isSandboxCreateOrDrop(string $rawStmt): bool
    {
        $cleanHead = preg_replace('/^(?:\s*(?:--[^\r\n]*\r?\n|\/\*[\s\S]*?\*\/)\s*)*/', '', trim($rawStmt));

        return preg_match('/^(?:CREATE|DROP)\s+(?:TEMP|TEMPORARY\s+)?TABLE\b/i', (string) $cleanHead) === 1;
    }

    /**
     * Rewrite SQLite/PostgreSQL/ANSI DDL into ephemeral sandbox TABLE statements and update $createdTables.
     *
     * @param  array<string, array{real: string, physical: string}>  $createdTables
     * @param  array<string, string>  $allPhysicalTables
     */
    private function normalizeSetupOrUserStatement(
        string $rawStmt,
        array &$createdTables,
        array &$allPhysicalTables,
        string $sandboxTag
    ): string {
        $trimmed = trim($rawStmt);
        if ($trimmed === '') {
            return '';
        }

        $cleanHead = preg_replace('/^(?:\s*(?:--[^\r\n]*\r?\n|\/\*[\s\S]*?\*\/)\s*)*/', '', $trimmed);
        $headUpper = strtoupper((string) $cleanHead);
        $firstWord = strtoupper((string) strtok(ltrim((string) $cleanHead), " \t\r\n("));

        if ($firstWord === 'PRAGMA') {
            return '';
        }

        if (preg_match('/^CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\b/i', $headUpper) === 1) {
            throw new RuntimeException('CREATE VIEW is not supported in the MySQL sandbox. Use a CTE (WITH ...) or table instead.');
        }

        if (preg_match('/^CREATE\s+(?:TEMP|TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"\[]?[a-zA-Z_][a-zA-Z0-9_]*[`"\]]?)\s*([\s\S]+)$/i', (string) $cleanHead, $m) === 1) {
            $rawName = trim($m[1], "`\"[]");
            $lower = strtolower($rawName);
            $physical = $createdTables[$lower]['physical'] ?? ('_sbx_'.$sandboxTag.'_'.substr($rawName, 0, 48));
            $createdTables[$lower] = ['real' => $rawName, 'physical' => $physical];
            $allPhysicalTables[$physical] = $physical;

            $ifNotExists = stripos($m[0], 'IF NOT EXISTS') !== false ? 'IF NOT EXISTS ' : '';
            $body = $this->rewriteDdlBodyForMysql($m[2], $createdTables);

            return "CREATE TABLE {$ifNotExists}`{$physical}` {$body}";
        }

        if (preg_match('/^DROP\s+(?:TEMP|TEMPORARY\s+)?TABLE\s+(?:IF\s+EXISTS\s+)?([`"\[]?[a-zA-Z_][a-zA-Z0-9_]*[`"\]]?)/i', (string) $cleanHead, $m) === 1) {
            $rawName = trim($m[1], "`\"[]");
            $lower = strtolower($rawName);
            $physical = $createdTables[$lower]['physical'] ?? null;
            if ($physical === null) {
                throw new RuntimeException("Table '{$rawName}' does not exist in this sandbox.");
            }
            unset($createdTables[$lower]);
            $ifExists = stripos($m[0], 'IF EXISTS') !== false ? 'IF EXISTS ' : '';

            return "DROP TABLE {$ifExists}`{$physical}`";
        }

        if (preg_match('/^INSERT\s+OR\s+IGNORE\s+INTO\b/i', $trimmed) === 1) {
            return (string) preg_replace('/^INSERT\s+OR\s+IGNORE\s+INTO\b/i', 'INSERT IGNORE INTO', $trimmed);
        }
        if (preg_match('/^INSERT\s+OR\s+REPLACE\s+INTO\b/i', $trimmed) === 1) {
            return (string) preg_replace('/^INSERT\s+OR\s+REPLACE\s+INTO\b/i', 'REPLACE INTO', $trimmed);
        }

        if ($firstWord === 'CREATE' || $firstWord === 'ALTER') {
            return $this->rewriteDdlBodyForMysql($trimmed, $createdTables);
        }

        return $trimmed;
    }

    /**
     * @param  array<string, array{real: string, physical: string}>  $createdTables
     */
    private function rewriteDdlBodyForMysql(string $ddl, array $createdTables): string
    {
        $out = preg_replace('/\b(?:BIGINT|INT|INTEGER|SMALLINT|TINYINT)(?:\(\d+\))?\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/i', 'INT PRIMARY KEY AUTO_INCREMENT', $ddl);
        $out = preg_replace('/\bAUTOINCREMENT\b/i', 'AUTO_INCREMENT', (string) $out);
        $out = preg_replace('/\bIFNULL\b/i', 'COALESCE', (string) $out);
        // MySQL rejects BLOB/TEXT columns inside PRIMARY KEY or UNIQUE keys without prefix lengths.
        $out = preg_replace('/\bTEXT\b/i', 'VARCHAR(191)', (string) $out);
        $out = preg_replace('/\bREAL\b/i', 'DOUBLE', (string) $out);
        $out = preg_replace('/\bBOOLEAN\b/i', 'TINYINT(1)', (string) $out);
        $out = $this->quoteReservedDdlColumns((string) $out);

        if ($createdTables !== []) {
            $out = preg_replace_callback(
                '/\bREFERENCES\s+([`"\[]?[a-zA-Z_][a-zA-Z0-9_]*[`"\]]?)\s*\(/i',
                static function (array $m) use ($createdTables): string {
                    $name = trim($m[1], "`\"[]");
                    $phys = $createdTables[strtolower($name)]['physical'] ?? null;

                    return $phys ? "REFERENCES `{$phys}`(" : $m[0];
                },
                (string) $out
            ) ?? (string) $out;
        }

        return trim((string) $out);
    }

    /**
     * Strict read/write & table-whitelist safety validation before executing untrusted SQL on MySQL.
     *
     * @param  array<string, array{real: string, physical: string}>  $createdTables
     */
    private function assertSafeUserSql(string $sql, array $createdTables, bool $allowWrite): void
    {
        if (preg_match('/\bWITH\s+RECURSIVE\b/i', $sql) === 1) {
            if (preg_match('/\b(LIMIT|WHERE|JOIN|UNION)\b/i', $sql) !== 1) {
                throw new RuntimeException('Recursive CTE (WITH RECURSIVE) must include a termination WHERE, JOIN, or LIMIT clause.');
            }
        }

        [$masked] = $this->maskLiteralsAndComments($sql);
        $head = strtoupper((string) strtok(ltrim($masked), " \t\r\n("));

        if (! $allowWrite && ! in_array($head, ['SELECT', 'WITH', 'VALUES'], true)) {
            throw new RuntimeException('Only SELECT (or WITH ... SELECT) queries are permitted for SQL problem evaluation.');
        }

        if ($allowWrite && ! in_array($head, ['SELECT', 'WITH', 'VALUES', 'INSERT', 'UPDATE', 'DELETE', 'REPLACE', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE'], true)) {
            throw new RuntimeException("Statement '{$head}' is not permitted in the SQL playground.");
        }

        // Block dangerous MySQL server, filesystem, lock, variable, and system-schema primitives.
        $forbiddenPattern = '/\b(?:LOAD_FILE|INTO\s+OUTFILE|INTO\s+DUMPFILE|LOAD\s+DATA|SLEEP|BENCHMARK|GET_LOCK|RELEASE_LOCK|IS_FREE_LOCK|IS_USED_LOCK|MASTER_POS_WAIT|WAIT_FOR_EXECUTED_GTID_SET|WAIT_UNTIL_SQL_THREAD_AFTER_GTIDS|SYS_EXEC|UUID_SHORT|INFORMATION_SCHEMA|PERFORMANCE_SCHEMA|GRANT|REVOKE|FLUSH|KILL|CALL|HANDLER|PREPARE|EXECUTE|DEALLOCATE|LOCK\s+TABLES|UNLOCK\s+TABLES|CREATE\s+DATABASE|DROP\s+DATABASE|ALTER\s+DATABASE|CREATE\s+USER|DROP\s+USER|RENAME\s+USER|SET\s+GLOBAL|SET\s+PERSIST|XA)\b|@@/i';
        if (preg_match($forbiddenPattern, $masked, $fm) === 1) {
            throw new RuntimeException('Query blocked: system functions, server variables, and privileged operations are not permitted.');
        }

        if (preg_match('/\b(?:mysql|sys|information_schema|performance_schema)\s*\./i', $masked) === 1) {
            throw new RuntimeException('Query blocked: system schema access is not permitted.');
        }

        $cteNames = $this->extractCteNames($masked);
        $allowedLookup = $createdTables + $cteNames;

        // Strip `FROM` inside function syntax like EXTRACT(YEAR FROM col) or TRIM(... FROM col) before scanning table refs.
        $tableScanSql = preg_replace('/\b(?:EXTRACT|TRIM|SUBSTRING)\s*\([^()]*(?:\([^()]*\)[^()]*)*\)/i', ' _FN_CALL_ ', $masked) ?? $masked;

        // Validate every table target in FROM / JOIN / INTO / UPDATE / DELETE / ALTER / DROP / TRUNCATE.
        $tableRefRegex = '/\b(?:FROM|JOIN|INTO|UPDATE|TRUNCATE(?:\s+TABLE)?|ALTER\s+TABLE|DROP\s+(?:TEMPORARY\s+)?TABLE(?:\s+IF\s+EXISTS)?)\s+([`"\[]?[a-zA-Z_][a-zA-Z0-9_]*[`"\]]?(?:\s*\.\s*[`"\[]?[a-zA-Z_][a-zA-Z0-9_]*[`"\]]?)?)/i';
        if (preg_match_all($tableRefRegex, $tableScanSql, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $match) {
                $target = trim($match[1]);
                if (str_contains($target, '.')) {
                    throw new RuntimeException('Query blocked: cross-database table references are not permitted.');
                }
                $tbl = strtolower(trim($target, "`\"[]"));
                if ($tbl === 'dual') {
                    continue;
                }
                if (! isset($allowedLookup[$tbl])) {
                    throw new RuntimeException("Table '{$target}' does not exist in this sandbox.");
                }
            }
        }

        // Also catch comma-separated tables inside `FROM tblA a, tblB b`.
        if (preg_match_all('/\bFROM\s+([^;]+?)(?=\b(?:WHERE|GROUP\s+BY|HAVING|ORDER\s+BY|LIMIT|UNION|EXCEPT|INTERSECT|$)\b|\))/is', $tableScanSql, $fromClauses)) {
            foreach ($fromClauses[1] as $clause) {
                $parts = $this->splitTopLevelCommaList($clause);
                foreach ($parts as $part) {
                    $trimmedPart = ltrim($part);
                    if ($trimmedPart === '' || $trimmedPart[0] === '(') {
                        continue;
                    }
                    // Strip JOIN tails if any remain
                    $headPart = preg_split('/\b(?:INNER|LEFT|RIGHT|FULL|CROSS|NATURAL|STRAIGHT_JOIN|JOIN)\b/i', $trimmedPart, 2)[0] ?? '';
                    if (preg_match('/^([`"\[]?[a-zA-Z_][a-zA-Z0-9_]*[`"\]]?(?:\s*\.\s*[`"\[]?[a-zA-Z_][a-zA-Z0-9_]*[`"\]]?)?)/', trim($headPart), $tm) === 1) {
                        $target = trim($tm[1]);
                        if (str_contains($target, '.')) {
                            throw new RuntimeException('Query blocked: cross-database table references are not permitted.');
                        }
                        $tbl = strtolower(trim($target, "`\"[]"));
                        if ($tbl !== 'dual' && ! isset($allowedLookup[$tbl])) {
                            throw new RuntimeException("Table '{$target}' does not exist in this sandbox.");
                        }
                    }
                }
            }
        }
    }

    /**
     * Rewrite SQLite / PostgreSQL / ANSI SQL compatibility syntax + sandbox table names into valid MySQL/MariaDB SQL.
     *
     * @param  array<string, array{real: string, physical: string}>  $createdTables
     */
    public function rewriteSqlForMysql(string $sql, array $createdTables = []): string
    {
        [$masked, $tokens] = $this->maskLiteralsAndComments($sql);
        $cteNames = $this->extractCteNames($masked);

        // Normalize SQLite/Postgres keywords & operators
        $out = preg_replace('/\bILIKE\b/i', 'LIKE', $masked) ?? $masked;
        $out = preg_replace('/\bRLIKE\b/i', 'REGEXP', $out) ?? $out;

        // Strip SQLite postfix `COLLATE NOCASE` / `COLLATE BINARY`
        $out = preg_replace('/\bCOLLATE\s+(?:NOCASE|BINARY|RTRIM)\b/i', '', $out) ?? $out;

        // Postgres postfix cast expr::TYPE -> CAST(expr AS ...)
        $out = preg_replace_callback(
            '/([a-zA-Z0-9_\.\)\'\"]+|\b__SQL_TK_\d+__)\s*::\s*(INTEGER|INT|BIGINT|SMALLINT|FLOAT|DOUBLE|REAL|NUMERIC|DECIMAL|TEXT|VARCHAR)\b/i',
            fn (array $m): string => 'CAST('.$m[1].' AS '.$this->mapCastType($m[2]).')',
            $out
        ) ?? $out;

        // CAST(expr AS SQLITE_OR_PG_TYPE) -> MySQL valid target type (SIGNED / CHAR / DECIMAL)
        $out = preg_replace_callback(
            '/\bCAST\s*\(([\s\S]+?)\s+AS\s+(INTEGER|INT|BIGINT|SMALLINT|TEXT|VARCHAR|STRING|FLOAT|DOUBLE|REAL|NUMERIC)\b(?:\s*\(\d+(?:\s*,\s*\d+)?\))?\s*\)/i',
            fn (array $m): string => 'CAST('.trim($m[1]).' AS '.$this->mapCastType($m[2]).')',
            $out
        ) ?? $out;

        // NVL(a, b) -> COALESCE(a, b)
        $out = preg_replace('/\bNVL\s*\(/i', 'COALESCE(', $out) ?? $out;

        // EXTRACT(DOW/DOY FROM expr) -> MySQL DAYOFWEEK/DAYOFYEAR
        $out = preg_replace_callback(
            '/\bEXTRACT\s*\(\s*(DOW|DOY)\s+FROM\s+([^()]+(?:\([^()]*\)[^()]*)*)\)/i',
            static fn (array $m): string => strtoupper($m[1]) === 'DOW'
                ? '(DAYOFWEEK('.trim($m[2]).') - 1)'
                : 'DAYOFYEAR('.trim($m[2]).')',
            $out
        ) ?? $out;

        // DATE_TRUNC('unit', expr) -> DATE_FORMAT(...)
        $out = preg_replace_callback(
            '/\bDATE_TRUNC\s*\(\s*(__SQL_TK_\d+__)\s*,/i',
            static function (array $m) use (&$tokens): string {
                $rawUnit = strtolower(trim($tokens[$m[1]] ?? '', " '\""));
                $fmt = match ($rawUnit) {
                    'year' => '%Y-01-01',
                    'month' => '%Y-%m-01',
                    'hour' => '%Y-%m-%d %H:00:00',
                    'minute' => '%Y-%m-%d %H:%i:00',
                    default => '%Y-%m-%d',
                };
                $newKey = '__SQL_TK_'.count($tokens).'__';
                $tokens[$newKey] = "'{$fmt}'";

                return "_APTRUN_DATE_TRUNC_PLACEHOLDER({$newKey},";
            },
            $out
        ) ?? $out;
        $out = preg_replace('/_APTRUN_DATE_TRUNC_PLACEHOLDER\s*\(\s*(__SQL_TK_\d+__)\s*,\s*([^()]+(?:\([^()]*\)[^()]*)*)\)/', 'DATE_FORMAT($2, $1)', $out) ?? $out;

        // SQLite STRFTIME(fmt, dt) -> DATE_FORMAT / DAYOFWEEK / DAYOFYEAR
        $out = $this->rewriteStrftime($out, $tokens);

        // SQLite JULIANDAY(dt) -> exact Julian Day float via TO_DAYS + TIME_TO_SEC
        $out = $this->rewriteFunctionCall($out, 'JULIANDAY', static function (string $inner): string {
            return "(TO_DAYS({$inner}) + IF(LOCATE(':', CAST({$inner} AS CHAR)) > 0, TIME_TO_SEC(CAST({$inner} AS TIME)) / 86400.0, 0.0) + 1721059.5)";
        });

        // SQLite DATE(expr, '+1 day') / DATETIME(expr, '-2 hours') -> DATE_ADD / DATE_SUB
        $out = $this->rewriteSqliteDateModifiers($out, $tokens);

        // Assign automatic aliases to unaliased derived subqueries `FROM (SELECT ...)` for MySQL strictness
        $out = $this->ensureDerivedTableAliases($out);

        // SQLite printf('%04d-01-01', yr) -> CONCAT(LPAD(...), ...)
        $out = $this->rewritePrintf($out, $tokens);

        // SQLite 2+ argument scalar MIN(a, b) / MAX(a, b) -> LEAST(a, b) / GREATEST(a, b)
        $out = $this->rewriteScalarMinMax($out);

        // SQLite 2-arg GROUP_CONCAT(expr, sep) without SEPARATOR keyword -> MySQL GROUP_CONCAT(expr SEPARATOR sep)
        $out = $this->rewriteSqliteGroupConcat($out);

        // PostgreSQL double-quoted identifiers "col" -> MySQL backticks `col`
        foreach ($tokens as $k => $val) {
            if (strlen($val) >= 2 && $val[0] === '"' && $val[strlen($val) - 1] === '"') {
                $inner = str_replace('""', '"', substr($val, 1, -1));
                $tokens[$k] = '`'.str_replace('`', '``', $inner).'`';
            }
        }

        // Quote MySQL 8.0 reserved keywords (e.g. `rank`, `groups`, `system`) when used as aliases, CTEs, or columns.
        $out = $this->quoteReservedIdentifiers($out);

        if ($createdTables !== []) {
            $out = $this->rewriteTableReferences($out, $createdTables, $cteNames, $tokens);
        }

        return strtr($out, $tokens);
    }

    private const MYSQL8_RESERVED_IDENTIFIERS = [
        'rank', 'dense_rank', 'row_number', 'groups', 'system', 'window',
        'empty', 'member', 'lead', 'lag', 'first_value', 'last_value',
        'nth_value', 'ntile', 'cume_dist', 'percent_rank', 'cube',
        'lateral', 'recursive', 'rows', 'row',
    ];

    private function isMysql8ReservedIdentifier(string $lower): bool
    {
        return in_array($lower, self::MYSQL8_RESERVED_IDENTIFIERS, true);
    }

    private function quoteReservedDdlColumns(string $ddl): string
    {
        $pattern = '/(^|[(,]\s*)(rank|dense_rank|row_number|groups|system|window|empty|member|lead|lag|rows|row|cube|lateral|recursive|of|over)\s+(?=(?:INT|INTEGER|BIGINT|SMALLINT|TINYINT|TEXT|VARCHAR|CHAR|DECIMAL|NUMERIC|FLOAT|DOUBLE|REAL|DATE|DATETIME|TIMESTAMP|TIME|BOOLEAN)\b)/im';

        return preg_replace_callback(
            $pattern,
            static fn (array $m): string => $m[1].'`'.$m[2].'` ',
            $ddl
        ) ?? $ddl;
    }

    private function quoteReservedIdentifiers(string $maskedSql): string
    {
        $idAlt = implode('|', self::MYSQL8_RESERVED_IDENTIFIERS);

        // 1. Output/table aliases: `AS rank` (never `AS func()` or `CAST(... AS TYPE)`)
        $out = preg_replace_callback(
            '/\bAS\s+('.$idAlt.')\b(?!\s*\()/i',
            static fn (array $m): string => 'AS `'.$m[1].'`',
            $maskedSql
        ) ?? $maskedSql;

        // 2. Qualified column names: `g.rank`, `t.system`
        $out = preg_replace_callback(
            '/\.('.$idAlt.')\b(?!\s*\()/i',
            static fn (array $m): string => '.`'.$m[1].'`',
            $out
        ) ?? $out;

        // 3. CTE names in WITH clause: `WITH Groups AS (`, `WITH RECURSIVE Groups AS (`, `, Groups AS (`
        $out = preg_replace_callback(
            '/(\bWITH(?:\s+RECURSIVE)?\s+|,\s*)('.$idAlt.')(?=\s*(?:\([^)]*\))?\s+AS\s*\()/i',
            static fn (array $m): string => $m[1].'`'.$m[2].'`',
            $out
        ) ?? $out;

        // 4. Bare unqualified identifiers in SELECT / WHERE / ON / GROUP BY / ORDER BY / HAVING / expressions
        $bareAlt = 'rank|dense_rank|row_number|groups|system|empty|member';
        $out = preg_replace_callback(
            '/((?:\bSELECT(?:\s+DISTINCT)?|\bWHERE|\bAND|\bOR|\bON|\bHAVING|\bORDER\s+BY|\bGROUP\s+BY|\bPARTITION\s+BY|\bWHEN|\bTHEN|\bELSE|\bCASE|[(,=<>!+\-*\/])\s+)('.$bareAlt.')\b(?!\s*\()(?!\s+(?:BETWEEN|UNBOUNDED|CURRENT|\d+\s+(?:PRECEDING|FOLLOWING))\b)/i',
            static fn (array $m): string => $m[1].'`'.$m[2].'`',
            $out
        ) ?? $out;

        return $out;
    }

    /**
     * Rewrite logical sandbox table references (FROM, JOIN, INSERT, UPDATE, DELETE, ALTER, TRUNCATE)
     * to their isolated `_sbx_<tag>_<table>` physical names while preserving logical aliases for column refs.
     *
     * @param  array<string, array{real: string, physical: string}>  $createdTables
     * @param  array<string, bool>  $cteNames
     * @param  array<string, string>  $tokens
     */
    private function rewriteTableReferences(string $sql, array $createdTables, array $cteNames, array $tokens): string
    {
        $mapToken = function (string $identToken) use ($createdTables, $cteNames, $tokens): ?array {
            $raw = $identToken;
            if (str_starts_with($raw, '__SQL_TK_') && isset($tokens[$raw])) {
                $raw = $tokens[$raw];
            }
            $name = trim($raw, "`\"[]");
            $lower = strtolower($name);
            if ($name === '' || isset($cteNames[$lower]) || ! isset($createdTables[$lower])) {
                return null;
            }

            return $createdTables[$lower];
        };

        // 1. Direct DML / DDL targets: INSERT INTO, REPLACE INTO, DELETE FROM, ALTER TABLE, TRUNCATE [TABLE]
        $sql = preg_replace_callback(
            '/\b(INSERT\s+(?:IGNORE\s+)?INTO|INSERT\s+IGNORE\s+INTO|INSERT\s+INTO|INSERT|REPLACE\s+INTO|DELETE\s+FROM|ALTER\s+TABLE|TRUNCATE(?:\s+TABLE)?)\s+([a-zA-Z_][a-zA-Z0-9_]*|__SQL_TK_\d+__)/i',
            static function (array $m) use ($mapToken): string {
                $entry = $mapToken($m[2]);

                return $entry ? $m[1].' `'.$entry['physical'].'`' : $m[0];
            },
            $sql
        ) ?? $sql;

        // 2. UPDATE target (preserve implicit alias before SET if no alias written)
        $sql = preg_replace_callback(
            '/\b(UPDATE)\s+([a-zA-Z_][a-zA-Z0-9_]*|__SQL_TK_\d+__)(\s+SET\b)?/i',
            static function (array $m) use ($mapToken): string {
                $entry = $mapToken($m[2]);
                if (! $entry) {
                    return $m[0];
                }
                $setSuffix = $m[3] ?? '';

                return $m[1].' `'.$entry['physical'].'`'.($setSuffix !== '' ? ' AS `'.$entry['real'].'`'.$setSuffix : '');
            },
            $sql
        ) ?? $sql;

        // 3. FROM (including comma-joins and nested subqueries) & JOIN table sources
        $clauseStopWords = [
            'WHERE', 'ON', 'USING', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'UNION',
            'INTERSECT', 'EXCEPT', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS',
            'NATURAL', 'STRAIGHT_JOIN', 'WINDOW', 'OFFSET', 'FETCH', 'FOR', 'SET',
        ];

        $out = '';
        $offset = 0;
        while (preg_match('/\b(FROM|JOIN)\b/i', $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $kw = strtoupper($m[1][0]);
            $kwPos = $m[1][1];
            $afterKw = $kwPos + strlen($m[1][0]);

            // Skip FROM inside EXTRACT(unit FROM expr), TRIM(... FROM expr), SUBSTRING(str FROM pos)
            if ($kw === 'FROM' && $this->isFunctionInternalFrom($sql, $kwPos)) {
                $out .= substr($sql, $offset, $afterKw - $offset);
                $offset = $afterKw;
                continue;
            }

            $out .= substr($sql, $offset, $afterKw - $offset);
            $pos = $afterKw;
            $len = strlen($sql);

            while (true) {
                while ($pos < $len && ctype_space($sql[$pos])) {
                    $out .= $sql[$pos++];
                }
                if ($pos >= $len || $sql[$pos] === '(' || $sql[$pos] === ')' || $sql[$pos] === ';') {
                    break;
                }
                if (preg_match('/\G([a-zA-Z_][a-zA-Z0-9_]*|__SQL_TK_\d+__)/', $sql, $im, 0, $pos) !== 1) {
                    break;
                }
                $identToken = $im[1];
                $afterIdent = $pos + strlen($identToken);
                $entry = $mapToken($identToken);

                if ($entry) {
                    // Check if next non-whitespace token is already an explicit alias (not a SQL clause keyword)
                    $rest = substr($sql, $afterIdent);
                    $hasAlias = false;
                    if (preg_match('/^\s+AS\s+([a-zA-Z_][a-zA-Z0-9_]*|__SQL_TK_\d+__)/i', $rest) === 1) {
                        $hasAlias = true;
                    } elseif (preg_match('/^\s+([a-zA-Z_][a-zA-Z0-9_]*)/', $rest, $am) === 1) {
                        $hasAlias = ! in_array(strtoupper($am[1]), $clauseStopWords, true);
                    }
                    $out .= '`'.$entry['physical'].'`'.($hasAlias ? '' : ' AS `'.$entry['real'].'`');
                } else {
                    $cleanIdent = trim($identToken, "`\"[]");
                    $lowerIdent = strtolower($cleanIdent);
                    if (isset($cteNames[$lowerIdent]) && $this->isMysql8ReservedIdentifier($lowerIdent) && ! str_starts_with($identToken, '`')) {
                        $out .= '`'.$cleanIdent.'`';
                    } else {
                        $out .= $identToken;
                    }
                }

                $pos = $afterIdent;

                if ($kw === 'JOIN') {
                    break;
                }

                // In FROM clause, consume optional alias before checking for a comma-joined next table
                $rest = substr($sql, $pos);
                if (preg_match('/^\s+AS\s+(?:[a-zA-Z_][a-zA-Z0-9_]*|__SQL_TK_\d+__)/i', $rest, $am) === 1) {
                    $out .= $am[0];
                    $pos += strlen($am[0]);
                } elseif (preg_match('/^\s+([a-zA-Z_][a-zA-Z0-9_]*)/', $rest, $am) === 1 && ! in_array(strtoupper($am[1]), $clauseStopWords, true)) {
                    $out .= $am[0];
                    $pos += strlen($am[0]);
                }

                while ($pos < $len && ctype_space($sql[$pos])) {
                    $out .= $sql[$pos++];
                }
                if ($pos < $len && $sql[$pos] === ',') {
                    $out .= $sql[$pos++];
                    continue;
                }
                break;
            }

            $offset = $pos;
        }

        return $out.substr($sql, $offset);
    }

    private function isFunctionInternalFrom(string $sql, int $fromPos): bool
    {
        $depth = 0;
        for ($i = $fromPos - 1; $i >= 0; $i--) {
            $ch = $sql[$i];
            if ($ch === ')') {
                $depth++;
            } elseif ($ch === '(') {
                if ($depth === 0) {
                    $beforeParen = rtrim(substr($sql, 0, $i));
                    if (preg_match('/([a-zA-Z_]+)$/', $beforeParen, $fn) === 1) {
                        return in_array(strtoupper($fn[1]), ['EXTRACT', 'TRIM', 'SUBSTRING'], true);
                    }

                    return false;
                }
                $depth--;
            }
        }

        return false;
    }

    private function mapCastType(string $rawType): string
    {
        return match (strtoupper($rawType)) {
            'INT', 'INTEGER', 'BIGINT', 'SMALLINT' => 'SIGNED',
            'TEXT', 'VARCHAR', 'STRING' => 'CHAR',
            'FLOAT', 'REAL', 'DOUBLE', 'NUMERIC' => 'DECIMAL(20, 6)',
            default => strtoupper($rawType),
        };
    }

    /**
     * @param  array<string, string>  $tokens
     */
    private function rewriteStrftime(string $sql, array &$tokens): string
    {
        $out = '';
        $offset = 0;
        while (preg_match('/\bSTRFTIME\s*\(/i', $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $start = $m[0][1];
            $openParen = $start + strlen($m[0][0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                break;
            }
            $inner = substr($sql, $openParen + 1, $closeParen - $openParen - 1);
            $parts = $this->splitTopLevelCommaList($inner);
            $out .= substr($sql, $offset, $start - $offset);

            if (count($parts) >= 2) {
                $fmtToken = trim($parts[0]);
                $dtExpr = trim($parts[1]);
                $fmt = trim($tokens[$fmtToken] ?? $fmtToken, " '\"");

                if ($fmt === '%w') {
                    $out .= "CAST(DAYOFWEEK({$dtExpr}) - 1 AS CHAR)";
                } elseif ($fmt === '%j') {
                    $out .= "LPAD(DAYOFYEAR({$dtExpr}), 3, '0')";
                } else {
                    $mysqlFmt = strtr($fmt, ['%M' => '%i']);
                    $tkKey = '__SQL_TK_'.count($tokens).'__';
                    $tokens[$tkKey] = "'{$mysqlFmt}'";
                    $out .= "DATE_FORMAT({$dtExpr}, {$tkKey})";
                }
            } else {
                $out .= substr($sql, $start, $closeParen - $start + 1);
            }

            $offset = $closeParen + 1;
        }

        return $out.substr($sql, $offset);
    }

    /**
     * @param  array<string, string>  $tokens
     */
    private function rewriteSqliteDateModifiers(string $sql, array $tokens): string
    {
        $out = '';
        $offset = 0;
        while (preg_match('/\b(DATETIME|DATE)\s*\(/i', $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $fn = strtoupper($m[1][0]);
            $start = $m[0][1];
            $openParen = $start + strlen($m[0][0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                break;
            }

            $inner = substr($sql, $openParen + 1, $closeParen - $openParen - 1);
            $parts = $this->splitTopLevelCommaList($inner);
            $out .= substr($sql, $offset, $start - $offset);

            if (count($parts) >= 2) {
                $expr = trim($parts[0]);
                $handled = true;
                for ($pIdx = 1; $pIdx < count($parts); $pIdx++) {
                    $modToken = trim($parts[$pIdx]);
                    $mod = trim($tokens[$modToken] ?? $modToken, " '\"");
                    if (preg_match('/^([+\-]?\d+)\s+(year|years|month|months|day|days|hour|hours|minute|minutes|second|seconds)$/i', $mod, $mm) === 1) {
                        $val = (int) $mm[1];
                        $unit = strtoupper(rtrim($mm[2], 'sS'));
                        $opFn = $val < 0 ? 'DATE_SUB' : 'DATE_ADD';
                        $absVal = abs($val);
                        $expr = "{$opFn}({$expr}, INTERVAL {$absVal} {$unit})";
                    } elseif (preg_match('/^(__SQL_TK_\d+__)\s*\|\|\s*(.+?)\s*\|\|\s*(__SQL_TK_\d+__)$/is', $modToken, $dm) === 1) {
                        $signLit = trim($tokens[$dm[1]] ?? '', " '\"");
                        $unitLit = trim($tokens[$dm[3]] ?? '', " '\"");
                        if (in_array($signLit, ['+', '-'], true) && preg_match('/^(year|years|month|months|day|days|hour|hours|minute|minutes|second|seconds)$/i', $unitLit, $um) === 1) {
                            $unit = strtoupper(rtrim($um[1], 'sS'));
                            $opFn = $signLit === '-' ? 'DATE_SUB' : 'DATE_ADD';
                            $offsetExpr = trim($dm[2]);
                            $expr = "{$opFn}({$expr}, INTERVAL ({$offsetExpr}) {$unit})";
                        } else {
                            $handled = false;
                            break;
                        }
                    } elseif (strcasecmp($mod, 'start of month') === 0) {
                        $expr = "DATE_FORMAT({$expr}, '%Y-%m-01')";
                    } elseif (strcasecmp($mod, 'start of year') === 0) {
                        $expr = "DATE_FORMAT({$expr}, '%Y-01-01')";
                    } else {
                        $handled = false;
                        break;
                    }
                }
                if ($handled) {
                    $out .= $fn === 'DATE' ? "DATE({$expr})" : $expr;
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
     * MySQL requires every derived table in FROM/JOIN to have an explicit alias; SQLite does not.
     */
    private function ensureDerivedTableAliases(string $sql): string
    {
        $out = '';
        $offset = 0;
        $aliasCounter = 0;

        while (preg_match('/\b(?:FROM|JOIN)\s*\(/i', $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $openParen = $m[0][1] + strlen($m[0][0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                break;
            }

            $out .= substr($sql, $offset, $openParen + 1 - $offset);
            $inner = $this->ensureDerivedTableAliases(substr($sql, $openParen + 1, $closeParen - $openParen - 1));
            $out .= $inner.')';

            $after = substr($sql, $closeParen + 1);
            $hasExplicitAlias = preg_match('/^\s+(?:AS\s+)?([a-zA-Z_`][a-zA-Z0-9_`]*)/i', $after, $am) === 1
                && ! in_array(strtoupper(trim($am[1], '`')), ['WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'UNION', 'INTERSECT', 'EXCEPT', 'ON', 'USING', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'NATURAL', 'WINDOW', 'OFFSET', 'FETCH', 'FOR'], true);

            if (! $hasExplicitAlias && preg_match('/^\s*(?:SELECT|WITH)\b/i', ltrim($inner)) === 1) {
                $out .= ' AS _aptrun_sub_'.$aliasCounter++;
            }

            $offset = $closeParen + 1;
        }

        return $out.substr($sql, $offset);
    }

    /**
     * @param  array<string, string>  $tokens
     */
    private function rewritePrintf(string $sql, array &$tokens): string
    {
        $out = '';
        $offset = 0;
        while (preg_match('/\bPRINTF\s*\(/i', $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $start = $m[0][1];
            $openParen = $start + strlen($m[0][0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                break;
            }
            $inner = substr($sql, $openParen + 1, $closeParen - $openParen - 1);
            $parts = $this->splitTopLevelCommaList($inner);
            $out .= substr($sql, $offset, $start - $offset);

            if (count($parts) >= 2) {
                $fmtToken = trim($parts[0]);
                $fmt = trim($tokens[$fmtToken] ?? $fmtToken, " '\"");
                $args = array_slice($parts, 1);
                $argIdx = 0;

                $pieces = preg_split('/(%0\d+d|%d|%s)/', $fmt, -1, PREG_SPLIT_DELIM_CAPTURE);
                $concatArgs = [];
                if (is_array($pieces)) {
                    foreach ($pieces as $piece) {
                        if ($piece === '') {
                            continue;
                        }
                        if (preg_match('/^%0(\d+)d$/', $piece, $pm) === 1 && isset($args[$argIdx])) {
                            $arg = trim($args[$argIdx++]);
                            $width = (int) $pm[1];
                            $concatArgs[] = "LPAD({$arg}, {$width}, '0')";
                        } elseif (($piece === '%d' || $piece === '%s') && isset($args[$argIdx])) {
                            $concatArgs[] = 'CAST('.trim($args[$argIdx++]).' AS CHAR)';
                        } else {
                            $tkKey = '__SQL_TK_'.count($tokens).'__';
                            $tokens[$tkKey] = "'".str_replace("'", "''", $piece)."'";
                            $concatArgs[] = $tkKey;
                        }
                    }
                }
                $out .= count($concatArgs) === 1 ? $concatArgs[0] : 'CONCAT('.implode(', ', $concatArgs).')';
            } else {
                $out .= substr($sql, $start, $closeParen - $start + 1);
            }

            $offset = $closeParen + 1;
        }

        return $out.substr($sql, $offset);
    }

    private function rewriteScalarMinMax(string $sql): string
    {
        $out = '';
        $offset = 0;
        while (preg_match('/\b(MIN|MAX)\s*\(/i', $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $fn = strtoupper($m[1][0]);
            $start = $m[0][1];
            $openParen = $start + strlen($m[0][0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                break;
            }
            $inner = substr($sql, $openParen + 1, $closeParen - $openParen - 1);
            $parts = $this->splitTopLevelCommaList($inner);
            $out .= substr($sql, $offset, $start - $offset);

            $rewrittenInner = $this->rewriteScalarMinMax($inner);
            if (count($parts) >= 2) {
                $mappedFn = $fn === 'MIN' ? 'LEAST' : 'GREATEST';
                $out .= "{$mappedFn}({$rewrittenInner})";
            } else {
                $out .= "{$fn}({$rewrittenInner})";
            }

            $offset = $closeParen + 1;
        }

        return $out.substr($sql, $offset);
    }

    private function rewriteSqliteGroupConcat(string $sql): string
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
            $inner = substr($sql, $openParen + 1, $closeParen - $openParen - 1);
            $out .= substr($sql, $offset, $start - $offset);

            if (preg_match('/\bSEPARATOR\b/i', $inner) !== 1) {
                $parts = $this->splitTopLevelCommaList($inner);
                if (count($parts) === 2) {
                    $out .= 'GROUP_CONCAT('.trim($parts[0]).' SEPARATOR '.trim($parts[1]).')';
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
     * @param  callable(string): string  $replacer
     */
    private function rewriteFunctionCall(string $sql, string $funcName, callable $replacer): string
    {
        $out = '';
        $offset = 0;
        $pattern = '/\b'.preg_quote($funcName, '/').'\s*\(/i';
        while (preg_match($pattern, $sql, $m, PREG_OFFSET_CAPTURE, $offset) === 1) {
            $start = $m[0][1];
            $openParen = $start + strlen($m[0][0]) - 1;
            $closeParen = $this->findMatchingParen($sql, $openParen);
            if ($closeParen === null) {
                break;
            }
            $inner = substr($sql, $openParen + 1, $closeParen - $openParen - 1);
            $out .= substr($sql, $offset, $start - $offset);
            $out .= $replacer($this->rewriteFunctionCall($inner, $funcName, $replacer));
            $offset = $closeParen + 1;
        }

        return $out.substr($sql, $offset);
    }

    /**
     * Collect normalized column headers and row arrays from a MySQL PDOStatement.
     *
     * @return array{0: list<string>, 1: list<list<mixed>>, 2: bool}
     */
    private function collectResult(\PDOStatement $stmt, int $maxRows): array
    {
        $colCount = $stmt->columnCount();
        $columns = [];
        $numericStringCols = [];
        for ($i = 0; $i < $colCount; $i++) {
            $meta = $stmt->getColumnMeta($i);
            $columns[] = (string) ($meta['name'] ?? "col_{$i}");
            $nativeType = strtoupper((string) ($meta['native_type'] ?? ''));
            $numericStringCols[$i] = in_array($nativeType, ['DECIMAL', 'NEWDECIMAL'], true);
        }

        $rows = [];
        $truncated = false;
        while (($row = $stmt->fetch(PDO::FETCH_NUM)) !== false) {
            if (count($rows) >= $maxRows) {
                $truncated = true;
                break;
            }
            $normalizedRow = [];
            foreach (array_values($row) as $colIdx => $val) {
                if ($val === null || is_int($val) || is_float($val)) {
                    $normalizedRow[] = $val;
                    continue;
                }
                if (is_bool($val)) {
                    $normalizedRow[] = $val ? 1 : 0;
                    continue;
                }
                // MySQL returns DECIMAL / SUM / AVG / DIV (native_type NEWDECIMAL) as strings; cast those to int/float
                // while keeping genuine CHAR/VARCHAR columns (e.g. CAST(id AS TEXT)) as strings.
                if (is_string($val) && ($numericStringCols[$colIdx] ?? false)) {
                    if (preg_match('/^-?(?:0|[1-9]\d*)$/', $val) === 1) {
                        $intVal = (int) $val;
                        if ((string) $intVal === $val) {
                            $normalizedRow[] = $intVal;
                            continue;
                        }
                    }
                    if (preg_match('/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/', $val) === 1) {
                        $floatVal = (float) $val;
                        $intVal = (int) $floatVal;
                        $normalizedRow[] = ($floatVal == $intVal && abs($floatVal) < 9e15 && ! str_contains($val, '.'))
                            ? $intVal
                            : $floatVal;
                        continue;
                    }
                }
                $normalizedRow[] = (string) $val;
            }
            $rows[] = $normalizedRow;
        }

        return [$columns, $rows, $truncated];
    }

    /**
     * Inspect live session sandbox tables without querying INFORMATION_SCHEMA.
     *
     * @param  array<string, array{real: string, physical: string}>  $createdTables
     * @return list<array{name: string, type: string, row_count: int, columns: list<array{name: string, type: string, pk: bool}>, sample_rows: list<list<mixed>>}>
     */
    private function inspectSchema(PDO $pdo, array $createdTables): array
    {
        $tables = [];
        foreach ($createdTables as $entry) {
            $displayName = $entry['real'];
            $quoted = '`'.str_replace('`', '``', $entry['physical']).'`';

            $cols = [];
            try {
                $desc = $pdo->query("SHOW COLUMNS FROM {$quoted}");
                while ($col = $desc->fetch(PDO::FETCH_ASSOC)) {
                    $cols[] = [
                        'name' => (string) ($col['Field'] ?? ''),
                        'type' => $this->normalizeDisplayType((string) ($col['Type'] ?? 'TEXT')),
                        'pk' => strtoupper((string) ($col['Key'] ?? '')) === 'PRI',
                    ];
                }
                $desc->closeCursor();
            } catch (Throwable) {
                continue;
            }

            $rowCount = (int) $pdo->query("SELECT COUNT(*) FROM {$quoted}")->fetchColumn();
            $sampleStmt = $pdo->query("SELECT * FROM {$quoted} LIMIT 5");
            [, $sampleRows] = $this->collectResult($sampleStmt, 5);
            $sampleStmt->closeCursor();

            $tables[] = [
                'name' => $displayName,
                'type' => 'table',
                'row_count' => $rowCount,
                'columns' => $cols,
                'sample_rows' => $sampleRows,
            ];
        }

        return $tables;
    }

    private function normalizeDisplayType(string $mysqlType): string
    {
        $upper = strtoupper(preg_replace('/\(\d+(?:\s*,\s*\d+)?\)/', '', trim($mysqlType)) ?? $mysqlType);
        if (str_contains($upper, 'VARCHAR') || str_contains($upper, 'CHAR') || str_contains($upper, 'TEXT')) {
            return 'TEXT';
        }
        if (str_contains($upper, 'INT')) {
            return 'INT';
        }
        if (str_contains($upper, 'DECIMAL') || str_contains($upper, 'NUMERIC') || str_contains($upper, 'DOUBLE') || str_contains($upper, 'FLOAT')) {
            return 'DECIMAL';
        }

        return $upper ?: 'TEXT';
    }

    /**
     * Extract CTE names defined via `WITH [RECURSIVE] name [(cols)] AS (...)`.
     *
     * @return array<string, bool>
     */
    private function extractCteNames(string $maskedSql): array
    {
        $ctes = [];
        if (preg_match('/^\s*WITH\s+(?:RECURSIVE\s+)?/i', $maskedSql, $wm, PREG_OFFSET_CAPTURE) !== 1) {
            return $ctes;
        }

        $pos = $wm[0][1] + strlen($wm[0][0]);
        $len = strlen($maskedSql);

        while ($pos < $len) {
            while ($pos < $len && ctype_space($maskedSql[$pos])) {
                $pos++;
            }
            if (preg_match('/\G([`"\[]?[a-zA-Z_][a-zA-Z0-9_]*[`"\]]?)(?:\s*\([^)]*\))?\s+AS\s*\(/i', $maskedSql, $cm, 0, $pos) !== 1) {
                break;
            }
            $cteName = strtolower(trim($cm[1], "`\"[]"));
            $ctes[$cteName] = true;

            $openParen = $pos + strlen($cm[0]) - 1;
            $closeParen = $this->findMatchingParen($maskedSql, $openParen);
            if ($closeParen === null) {
                break;
            }

            $pos = $closeParen + 1;
            while ($pos < $len && ctype_space($maskedSql[$pos])) {
                $pos++;
            }
            if ($pos < $len && $maskedSql[$pos] === ',') {
                $pos++;
                continue;
            }
            break;
        }

        return $ctes;
    }

    /**
     * @return array{0: string, 1: array<string, string>}
     */
    private function maskLiteralsAndComments(string $sql): array
    {
        $tokens = [];
        $len = strlen($sql);
        $out = '';
        $i = 0;

        while ($i < $len) {
            $ch = $sql[$i];
            $next = $i + 1 < $len ? $sql[$i + 1] : '';

            if ($ch === '-' && $next === '-') {
                $end = strpos($sql, "\n", $i);
                $chunk = $end === false ? substr($sql, $i) : substr($sql, $i, $end - $i + 1);
                $key = '__SQL_TK_'.count($tokens).'__';
                $tokens[$key] = $chunk;
                $out .= $key;
                $i += strlen($chunk);
                continue;
            }

            if ($ch === '/' && $next === '*') {
                $end = strpos($sql, '*/', $i + 2);
                $chunk = $end === false ? substr($sql, $i) : substr($sql, $i, $end - $i + 2);
                $key = '__SQL_TK_'.count($tokens).'__';
                $tokens[$key] = $chunk;
                $out .= $key;
                $i += strlen($chunk);
                continue;
            }

            if ($ch === "'") {
                $buf = "'";
                $i++;
                while ($i < $len) {
                    $c = $sql[$i];
                    $n = $i + 1 < $len ? $sql[$i + 1] : '';
                    if ($c === '\\' && ($n === "'" || $n === '\\')) {
                        $buf .= $c.$n;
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

            $out .= $ch;
            $i++;
        }

        return [$out, $tokens];
    }

    /**
     * @return list<string>
     */
    private function splitTopLevelCommaList(string $str): array
    {
        $parts = [];
        $depth = 0;
        $buf = '';
        $len = strlen($str);
        for ($i = 0; $i < $len; $i++) {
            $ch = $str[$i];
            if ($ch === '(') {
                $depth++;
            } elseif ($ch === ')') {
                $depth--;
            } elseif ($ch === ',' && $depth === 0) {
                $parts[] = $buf;
                $buf = '';
                continue;
            }
            $buf .= $ch;
        }
        if ($buf !== '') {
            $parts[] = $buf;
        }

        return $parts;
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

    private function returnsRows(string $sql): bool
    {
        $clean = preg_replace('/^(?:\s*(?:--[^\r\n]*\r?\n|\/\*[\s\S]*?\*\/)\s*)*/', '', $sql);
        $first = strtoupper((string) strtok(ltrim((string) $clean), " \t\r\n("));

        return in_array($first, ['SELECT', 'WITH', 'VALUES', 'EXPLAIN'], true);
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
        $msg = preg_replace('/^SQLSTATE\[[^\]]+\]:\s*[^:]+:\s*\d+\s*/', '', $msg);

        return trim((string) $msg) ?: 'SQL execution failed.';
    }

    private function judgeError(string $message): array
    {
        return [
            'ok' => false,
            'columns' => [],
            'rows' => [],
            'truncated' => false,
            'execution_time_ms' => 0.0,
            'error' => $message,
        ];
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
