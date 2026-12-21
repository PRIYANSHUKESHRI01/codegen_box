<?php

return [
    /*
    |--------------------------------------------------------------------------
    | SQL Compiler & Judge Engine
    |--------------------------------------------------------------------------
    |
    | executor:
    |   'sqlite' -> Hardened in-memory SQLite3 engine with SQLite3::setAuthorizer(),
    |               MySQL-compatible scalar UDFs (CONCAT, YEAR, DATEDIFF, IF, ...),
    |               strict row caps, and recursive-CTE safety guards. Runs in <5ms
    |               with zero external container dependency or RDS risk.
    |   'mysql'  -> Isolated per-call MySQL TEMPORARY TABLE sandbox on the
    |               configured `mysql` connection (used automatically as a fallback
    |               when `ext-sqlite3` is not installed in production PHP builds).
    |   'piston' -> Executes the exact same SQLite runner script inside Piston's
    |               isolated Python 3 sandbox node (requires healthy Piston pool).
    |   'auto'   -> Uses SQLite3 when available, otherwise falls back to MySQL sandbox.
    */
    'executor' => env('SQL_EXECUTOR', 'sqlite'),
    'mysql_connection' => env('SQL_MYSQL_CONNECTION', 'mysql'),

    'limits' => [
        'max_query_length' => (int) env('SQL_MAX_QUERY_LENGTH', 32768),
        'max_playground_rows' => (int) env('SQL_MAX_PLAYGROUND_ROWS', 500),
        'max_judge_rows' => (int) env('SQL_MAX_JUDGE_ROWS', 2000),
        'max_recursive_rows' => (int) env('SQL_MAX_RECURSIVE_ROWS', 10000),
        'max_nested_scans' => (int) env('SQL_MAX_NESTED_SCANS', 6),
        'max_judge_suite_ms' => (int) env('SQL_MAX_SUITE_MS', 4000),
        'max_statements' => (int) env('SQL_MAX_STATEMENTS', 40),
        'float_epsilon' => (float) env('SQL_FLOAT_EPSILON', 1e-5),
    ],
];
