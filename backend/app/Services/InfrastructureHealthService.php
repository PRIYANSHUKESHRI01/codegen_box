<?php

namespace App\Services;

use App\Jobs\InfrastructureHeartbeatJob;
use App\Models\ActivityLog;
use App\Models\Contest;
use App\Models\GeminiApiKey;
use App\Models\Problem;
use App\Models\ProjectWorkspace;
use App\Models\User;
use App\Models\VaultScoreTransfer;
use App\Models\VaultSyncEvent;
use App\Services\Activity\AttentionService;
use App\Services\Judge\JudgeQueue;
use App\Services\Judge\JudgeStatusService;
use App\Services\Judge\PistonPool;
use App\Services\Sql\SqlExecutionService;
use App\Services\Workspaces\WorkspaceHosts;
use Carbon\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\Schema;
use Throwable;

/**
 * Live platform-wide infrastructure monitor & safe self-healing dispatcher
 * for SuperAdmin (`/superadmin?tab=infrastructure`).
 *
 * Every check performs a real probe or reads real persisted heartbeats —
 * never static/mocked numbers.
 */
class InfrastructureHealthService
{
    public const ALLOWED_FIXES = [
        'reset_piston_breakers',
        'retry_failed_jobs',
        'flush_failed_jobs',
        'probe_queue_worker',
        'run_scheduler',
        'cleanup_sql_sandbox',
        'reset_gemini_cooldowns',
        'clear_app_caches',
        'finalize_pending_contests',
        'sweep_integrity',
        'reap_workspaces',
    ];

    public function __construct(
        private readonly JudgeStatusService $judgeStatus,
        private readonly JudgeQueue $judgeQueue,
        private readonly PistonPool $pistonPool,
        private readonly SqlExecutionService $sqlExec,
        private readonly WorkspaceHosts $workspaceHosts,
        private readonly GeminiKeyRotationService $geminiRotation,
    ) {}

    /**
     * Probe every AptRun infrastructure component right now.
     *
     * @return array<string, mixed>
     */
    public function snapshot(): array
    {
        $judgeSnapshot = $this->judgeStatus->snapshot();

        $services = [
            $this->probeDatabase(),
            $this->probeCacheAndRedis(),
            $this->probeScheduler(),
            $this->probeQueues($judgeSnapshot['queues'] ?? []),
            $this->probePiston($judgeSnapshot),
            $this->probeSqlSandbox(),
            $this->probeGeminiPool(),
            $this->probeWorkspaces(),
            $this->probeStorageMailAndJobs(),
        ];

        $counts = ['healthy' => 0, 'degraded' => 0, 'offline' => 0, 'disabled' => 0];
        foreach ($services as $svc) {
            $st = $svc['status'];
            $counts[$st] = ($counts[$st] ?? 0) + 1;
        }

        $overall = $counts['offline'] > 0
            ? 'incident'
            : ($counts['degraded'] > 0 ? 'degraded' : 'operational');

        return [
            'overall_status' => $overall,
            'counts' => $counts,
            'total_services' => count($services),
            'services' => $services,
            'judge' => $judgeSnapshot,
            'server_timestamp' => now()->toIso8601String(),
        ];
    }

    /**
     * Run a safe self-healing / remediation action and return the updated health snapshot.
     *
     * @return array{action: string, message: string, health: array<string, mixed>}
     */
    public function runFix(string $action, User $actor): array
    {
        $message = match ($action) {
            'reset_piston_breakers' => $this->fixResetPistonBreakers(),
            'retry_failed_jobs' => $this->fixRetryFailedJobs(),
            'flush_failed_jobs' => $this->fixFlushFailedJobs(),
            'probe_queue_worker' => $this->fixProbeQueueWorker(),
            'run_scheduler' => $this->fixRunScheduler(),
            'cleanup_sql_sandbox' => $this->fixCleanupSqlSandbox(),
            'reset_gemini_cooldowns' => $this->fixResetGeminiCooldowns(),
            'clear_app_caches' => $this->fixClearAppCaches(),
            'finalize_pending_contests' => $this->fixFinalizePendingContests(),
            'sweep_integrity' => $this->fixSweepIntegrity(),
            'reap_workspaces' => $this->fixReapWorkspaces(),
            default => throw new \InvalidArgumentException("Unsupported infrastructure fix action: {$action}"),
        };

        ActivityLog::record($actor, "Infrastructure fix: {$action}", 'Infrastructure', $action, ['result' => $message]);

        return [
            'action' => $action,
            'message' => $message,
            'health' => $this->snapshot(),
        ];
    }

    private function probeDatabase(): array
    {
        $t0 = hrtime(true);
        $driver = (string) config('database.default', 'mysql');

        try {
            DB::selectOne('SELECT 1 AS ok');
            $latencyMs = round((hrtime(true) - $t0) / 1_000_000, 1);

            $version = null;
            $threadsConnected = null;
            if ($driver === 'mysql') {
                $vRow = DB::selectOne('SELECT VERSION() AS v');
                $version = $vRow?->v ?? null;
                try {
                    $tRow = DB::selectOne("SHOW STATUS LIKE 'Threads_connected'");
                    $threadsConnected = $tRow?->Value ?? null;
                } catch (Throwable) {
                    $threadsConnected = null;
                }
            }

            return [
                'key' => 'database',
                'name' => 'Primary Database',
                'category' => 'Core Data',
                'status' => $latencyMs > 250 ? 'degraded' : 'healthy',
                'latency_ms' => $latencyMs,
                'summary' => strtoupper($driver).($version ? " {$version}" : '').' connected cleanly',
                'details' => [
                    'driver' => $driver,
                    'database' => config("database.connections.{$driver}.database"),
                    'threads_connected' => $threadsConnected,
                ],
                'diagnostic' => $latencyMs > 250 ? "High DB ping ({$latencyMs}ms)" : null,
                'fix_actions' => [],
            ];
        } catch (Throwable $e) {
            return [
                'key' => 'database',
                'name' => 'Primary Database',
                'category' => 'Core Data',
                'status' => 'offline',
                'latency_ms' => null,
                'summary' => 'Database connection failed',
                'details' => ['driver' => $driver],
                'diagnostic' => $e->getMessage(),
                'fix_actions' => [],
            ];
        }
    }

    private function probeCacheAndRedis(): array
    {
        $store = (string) config('cache.default', 'database');
        $t0 = hrtime(true);
        $redisConfigured = $store === 'redis' || config('queue.default') === 'redis';
        $redisPingMs = null;
        $redisError = null;

        try {
            $probeKey = 'infra:cache_probe:'.uniqid('', true);
            Cache::put($probeKey, 'ok', 15);
            $readBack = Cache::get($probeKey);
            Cache::forget($probeKey);
            $cacheMs = round((hrtime(true) - $t0) / 1_000_000, 1);

            if ($redisConfigured) {
                $rt = hrtime(true);
                try {
                    Redis::connection()->ping();
                    $redisPingMs = round((hrtime(true) - $rt) / 1_000_000, 1);
                } catch (Throwable $re) {
                    $redisError = $re->getMessage();
                }
            }

            $ok = $readBack === 'ok' && $redisError === null;

            return [
                'key' => 'cache_redis',
                'name' => 'Cache & Redis',
                'category' => 'Performance',
                'status' => $ok ? 'healthy' : ($readBack === 'ok' ? 'degraded' : 'offline'),
                'latency_ms' => $redisPingMs ?? $cacheMs,
                'summary' => "Store: {$store}".($redisConfigured ? ($redisError ? ' · Redis unreachable' : " · Redis PONG ({$redisPingMs}ms)") : ''),
                'details' => [
                    'cache_store' => $store,
                    'cache_roundtrip_ms' => $cacheMs,
                    'redis_configured' => $redisConfigured,
                    'redis_ping_ms' => $redisPingMs,
                ],
                'diagnostic' => $redisError ?: ($readBack !== 'ok' ? 'Cache read/write check did not return probe value.' : null),
                'fix_actions' => [
                    ['action' => 'clear_app_caches', 'label' => 'Flush App Caches', 'tone' => 'secondary'],
                ],
            ];
        } catch (Throwable $e) {
            return [
                'key' => 'cache_redis',
                'name' => 'Cache & Redis',
                'category' => 'Performance',
                'status' => 'offline',
                'latency_ms' => null,
                'summary' => "Cache store '{$store}' failed",
                'details' => ['cache_store' => $store],
                'diagnostic' => $e->getMessage(),
                'fix_actions' => [
                    ['action' => 'clear_app_caches', 'label' => 'Flush App Caches', 'tone' => 'secondary'],
                ],
            ];
        }
    }

    private function probeScheduler(): array
    {
        $beat = Cache::get(AttentionService::HEARTBEAT_KEY);
        $now = Carbon::now();

        if ($beat === null) {
            return [
                'key' => 'scheduler',
                'name' => 'Cron Scheduler',
                'category' => 'Automation',
                'status' => 'offline',
                'latency_ms' => null,
                'summary' => 'No scheduler heartbeat recorded yet',
                'details' => ['last_heartbeat_at' => null, 'age_seconds' => null],
                'diagnostic' => 'Ensure `* * * * * php artisan schedule:run` cron is running on the server, or trigger a manual tick below.',
                'fix_actions' => [
                    ['action' => 'run_scheduler', 'label' => 'Run Scheduler Now', 'tone' => 'primary'],
                ],
            ];
        }

        $beatAt = Carbon::parse($beat);
        $ageSeconds = max(0, (int) $beatAt->diffInSeconds($now));
        $status = $ageSeconds <= 180 ? 'healthy' : ($ageSeconds <= 600 ? 'degraded' : 'offline');

        return [
            'key' => 'scheduler',
            'name' => 'Cron Scheduler',
            'category' => 'Automation',
            'status' => $status,
            'latency_ms' => null,
            'summary' => $status === 'healthy'
                ? 'Active · last beat '.$beatAt->diffForHumans()
                : 'Stale heartbeat · last beat '.$beatAt->diffForHumans(),
            'details' => [
                'last_heartbeat_at' => $beatAt->toIso8601String(),
                'age_seconds' => $ageSeconds,
            ],
            'diagnostic' => $status !== 'healthy'
                ? "Scheduler heartbeat is {$ageSeconds}s old. Check server crontab for `php artisan schedule:run`."
                : null,
            'fix_actions' => [
                ['action' => 'run_scheduler', 'label' => 'Tick Scheduler Now', 'tone' => $status === 'healthy' ? 'ghost' : 'primary'],
            ],
        ];
    }

    /**
     * @param  array<string, array{name: string, depth: int}>  $judgeQueues
     */
    private function probeQueues(array $judgeQueues): array
    {
        $conn = (string) config('queue.default', 'database');
        $workerBeat = Cache::get(InfrastructureHeartbeatJob::WORKER_HEARTBEAT_KEY);
        $pendingJobs = 0;
        $oldestAgeSec = null;
        $failed24h = 0;
        $failedTotal = 0;

        try {
            if ($conn === 'database' && Schema::hasTable('jobs')) {
                $pendingJobs = (int) DB::table('jobs')->count();
                $oldest = DB::table('jobs')->min('created_at');
                if ($oldest !== null) {
                    $oldestAgeSec = max(0, time() - (int) $oldest);
                }
            } elseif ($conn !== 'sync') {
                $pendingJobs = array_sum(array_map(fn ($q) => max(0, (int) ($q['depth'] ?? 0)), $judgeQueues));
            }

            if (Schema::hasTable('failed_jobs')) {
                $failedTotal = (int) DB::table('failed_jobs')->count();
                $failed24h = (int) DB::table('failed_jobs')->where('failed_at', '>=', now()->subDay())->count();
            }

            $stalled = $conn !== 'sync' && $pendingJobs > 0 && $oldestAgeSec !== null && $oldestAgeSec > 180;
            $status = match (true) {
                $stalled => 'offline',
                $failed24h > 0 => 'degraded',
                default => 'healthy',
            };

            $beatSummary = $workerBeat ? 'last job '.Carbon::parse($workerBeat)->diffForHumans() : 'no worker beat yet';

            $fixes = [
                ['action' => 'probe_queue_worker', 'label' => 'Ping Worker', 'tone' => 'ghost'],
            ];
            if ($failedTotal > 0) {
                $fixes[] = ['action' => 'retry_failed_jobs', 'label' => "Retry Failed ({$failedTotal})", 'tone' => 'primary'];
                $fixes[] = ['action' => 'flush_failed_jobs', 'label' => 'Clear Failed', 'tone' => 'danger'];
            }

            return [
                'key' => 'queue_workers',
                'name' => 'Queue & Workers',
                'category' => 'Background Jobs',
                'status' => $status,
                'latency_ms' => null,
                'summary' => "Driver: {$conn} · {$pendingJobs} pending · {$failedTotal} failed ({$beatSummary})",
                'details' => [
                    'connection' => $conn,
                    'pending_jobs' => $pendingJobs,
                    'oldest_pending_seconds' => $oldestAgeSec,
                    'failed_24h' => $failed24h,
                    'failed_total' => $failedTotal,
                    'worker_heartbeat_at' => $workerBeat,
                ],
                'diagnostic' => $stalled
                    ? "Oldest queued job has waited {$oldestAgeSec}s without pickup — check Supervisor / `queue:work`."
                    : ($failed24h > 0 ? "{$failed24h} job(s) failed in the last 24 hours." : null),
                'fix_actions' => $fixes,
            ];
        } catch (Throwable $e) {
            return [
                'key' => 'queue_workers',
                'name' => 'Queue & Workers',
                'category' => 'Background Jobs',
                'status' => 'offline',
                'latency_ms' => null,
                'summary' => 'Queue inspection failed',
                'details' => ['connection' => $conn],
                'diagnostic' => $e->getMessage(),
                'fix_actions' => [],
            ];
        }
    }

    /**
     * @param  array<string, mixed>  $judgeSnapshot
     */
    private function probePiston(array $judgeSnapshot): array
    {
        $totals = $judgeSnapshot['totals'] ?? [];
        $nodes = $judgeSnapshot['nodes'] ?? [];
        $totalNodes = (int) ($totals['nodes'] ?? 0);
        $healthyNodes = (int) ($totals['healthy_nodes'] ?? 0);
        $breakersOpen = count(array_filter($nodes, fn ($n) => ! empty($n['breaker_open'])));

        $status = match (true) {
            $totalNodes === 0 || $healthyNodes === 0 => 'offline',
            $healthyNodes < $totalNodes || $breakersOpen > 0 => 'degraded',
            default => 'healthy',
        };

        $latencies = array_values(array_filter(array_map(fn ($n) => $n['latency_ms'] ?? null, $nodes), fn ($v) => $v !== null));
        $avgLatency = count($latencies) > 0 ? round(array_sum($latencies) / count($latencies), 1) : null;

        return [
            'key' => 'piston_judge',
            'name' => 'Piston Code Execution',
            'category' => 'Code Judge',
            'status' => $status,
            'latency_ms' => $avgLatency,
            'summary' => $totalNodes === 0
                ? 'No PISTON_NODES / PISTON_BASE_URL configured'
                : "{$healthyNodes}/{$totalNodes} nodes healthy · {$totals['capacity']} slots · {$totals['in_flight']} running",
            'details' => [
                'nodes' => $totalNodes,
                'healthy_nodes' => $healthyNodes,
                'breakers_open' => $breakersOpen,
                'capacity' => (int) ($totals['capacity'] ?? 0),
                'queued' => (int) ($totals['queued'] ?? 0),
            ],
            'diagnostic' => $totalNodes === 0
                ? 'Code submissions in C++/Java/Python/JS cannot execute without Piston nodes.'
                : ($breakersOpen > 0 ? "{$breakersOpen} node(s) currently tripped in circuit-breaker cooldown." : ($healthyNodes < $totalNodes ? 'One or more Piston nodes are unreachable.' : null)),
            'fix_actions' => $totalNodes > 0 ? [
                ['action' => 'reset_piston_breakers', 'label' => 'Reset Circuit Breakers', 'tone' => $breakersOpen > 0 ? 'primary' : 'ghost'],
            ] : [],
        ];
    }

    private function probeSqlSandbox(): array
    {
        $usesMysql = $this->sqlExec->shouldUseMysqlSandbox();
        $engineLabel = $usesMysql ? 'MySQL Ephemeral Sandbox' : 'In-Memory SQLite3';
        $t0 = hrtime(true);

        $leftoverCount = 0;
        if (config('database.default') === 'mysql') {
            try {
                $leftoverCount = count(DB::select("SHOW TABLES LIKE '_sbx_%'"));
            } catch (Throwable) {
                $leftoverCount = 0;
            }
        }

        $res = $this->sqlExec->runJudgeQuery(
            'CREATE TABLE InfraProbe (v INT);',
            'INSERT INTO InfraProbe VALUES (1);',
            'SELECT v FROM InfraProbe;'
        );
        $latencyMs = round((hrtime(true) - $t0) / 1_000_000, 1);

        $ok = (bool) ($res['ok'] ?? false);
        $status = ! $ok ? 'offline' : ($leftoverCount > 10 ? 'degraded' : 'healthy');

        $fixes = [];
        if ($leftoverCount > 0 || $usesMysql) {
            $fixes[] = [
                'action' => 'cleanup_sql_sandbox',
                'label' => $leftoverCount > 0 ? "Clean Orphaned ({$leftoverCount})" : 'Cleanup Sandbox Tables',
                'tone' => $leftoverCount > 0 ? 'primary' : 'ghost',
            ];
        }

        return [
            'key' => 'sql_sandbox',
            'name' => 'SQL Compiler & Judge',
            'category' => 'Code Judge',
            'status' => $status,
            'latency_ms' => $latencyMs,
            'summary' => $ok
                ? "{$engineLabel} verified ({$latencyMs}ms)".($leftoverCount > 0 ? " · {$leftoverCount} orphaned table(s)" : '')
                : "{$engineLabel} probe failed",
            'details' => [
                'engine' => $usesMysql ? 'mysql_sandbox' : 'sqlite3',
                'ext_sqlite3_loaded' => class_exists(\SQLite3::class),
                'orphaned_tables' => $leftoverCount,
            ],
            'diagnostic' => ! $ok ? ($res['error'] ?? 'SQL probe query failed') : ($leftoverCount > 10 ? "{$leftoverCount} orphaned _sbx_ tables detected from interrupted runs." : null),
            'fix_actions' => $fixes,
        ];
    }

    private function probeGeminiPool(): array
    {
        if (! Schema::hasTable('gemini_api_keys')) {
            return [
                'key' => 'gemini_ai',
                'name' => 'Gemini AI Key Pool',
                'category' => 'AI Services',
                'status' => 'disabled',
                'latency_ms' => null,
                'summary' => 'Gemini key table not migrated',
                'details' => [],
                'diagnostic' => null,
                'fix_actions' => [],
            ];
        }

        $total = GeminiApiKey::count();
        $active = GeminiApiKey::where('is_active', true)->count();
        $exhausted = GeminiApiKey::where('is_active', true)->where('is_exhausted', true)->count();
        $ready = max(0, $active - $exhausted);
        $activeSlot = $this->geminiRotation->peekActiveKey();

        $status = match (true) {
            $active === 0 || $ready === 0 => 'offline',
            $exhausted > 0 => 'degraded',
            default => 'healthy',
        };

        return [
            'key' => 'gemini_ai',
            'name' => 'Gemini AI Key Pool',
            'category' => 'AI Services',
            'status' => $status,
            'latency_ms' => null,
            'summary' => $active === 0
                ? 'No active Gemini keys configured'
                : "{$ready}/{$active} active keys ready".($activeSlot ? " · Slot: {$activeSlot->label}" : ''),
            'details' => [
                'total_keys' => $total,
                'active_keys' => $active,
                'exhausted_keys' => $exhausted,
                'active_label' => $activeSlot?->label,
            ],
            'diagnostic' => $active === 0
                ? 'Add at least one Gemini API key in Gemini Keys tab for AI Interviews & Content generation.'
                : ($exhausted > 0 ? "{$exhausted} key(s) currently marked exhausted/cooldown." : null),
            'fix_actions' => $exhausted > 0 ? [
                ['action' => 'reset_gemini_cooldowns', 'label' => "Reset Cooldowns ({$exhausted})", 'tone' => 'primary'],
            ] : [],
        ];
    }

    private function probeWorkspaces(): array
    {
        $enabled = (bool) config('workspaces.enabled', true);
        $runtime = (string) config('workspaces.runtime', 'docker');
        $hosts = $this->workspaceHosts->all();
        $liveContainers = Schema::hasTable('project_workspaces')
            ? ProjectWorkspace::whereIn('status', ProjectWorkspace::LIVE)->count()
            : 0;

        if (! $enabled || $runtime === 'fake') {
            return [
                'key' => 'workspaces',
                'name' => 'Project Lab Workspaces',
                'category' => 'Sandboxes',
                'status' => 'disabled',
                'latency_ms' => null,
                'summary' => ! $enabled ? 'Workspaces disabled by config' : 'Running with fake/in-memory runtime',
                'details' => ['enabled' => $enabled, 'runtime' => $runtime, 'hosts' => count($hosts), 'live' => $liveContainers],
                'diagnostic' => null,
                'fix_actions' => [],
            ];
        }

        $totalCap = array_sum(array_map(fn ($h) => $h->capacity, $hosts));
        $staleRunning = Schema::hasTable('project_workspaces')
            ? ProjectWorkspace::whereIn('status', ProjectWorkspace::LIVE)
                ->where('last_heartbeat_at', '<', now()->subMinutes(15))
                ->count()
            : 0;

        $status = $staleRunning > 0 ? 'degraded' : 'healthy';

        return [
            'key' => 'workspaces',
            'name' => 'Project Lab Workspaces',
            'category' => 'Sandboxes',
            'status' => $status,
            'latency_ms' => null,
            'summary' => count($hosts)." host(s) · {$liveContainers}/{$totalCap} live containers",
            'details' => ['runtime' => $runtime, 'hosts' => count($hosts), 'capacity' => $totalCap, 'live' => $liveContainers, 'stale' => $staleRunning],
            'diagnostic' => $staleRunning > 0 ? "{$staleRunning} workspace container(s) appear idle/stale (>15m without heartbeat)." : null,
            'fix_actions' => [
                ['action' => 'reap_workspaces', 'label' => 'Reap Idle Workspaces', 'tone' => $staleRunning > 0 ? 'primary' : 'ghost'],
            ],
        ];
    }

    private function probeStorageMailAndJobs(): array
    {
        $logsWritable = is_writable(storage_path('logs'));
        $cacheWritable = is_writable(storage_path('framework/cache'));
        $freeBytes = @disk_free_space(storage_path()) ?: null;
        $totalBytes = @disk_total_space(storage_path()) ?: null;
        $freeGb = $freeBytes !== null ? round($freeBytes / (1024 ** 3), 2) : null;
        $freePct = ($freeBytes && $totalBytes) ? round(($freeBytes / $totalBytes) * 100, 1) : null;
        $mailer = (string) config('mail.default', 'smtp');

        $unfinalizedContests = Schema::hasTable('contests')
            ? Contest::where('status', Contest::STATUS_PUBLISHED)
                ->whereNull('finalized_at')
                ->where('end_at', '<', now()->subMinutes(10))
                ->count()
            : 0;

        $failedVaultTransfers = Schema::hasTable('vault_score_transfers')
            ? VaultScoreTransfer::where('created_at', '>=', now()->subDay())
                ->where('delivery_status', 'failed')
                ->count()
            : 0;

        $pendingVaultOutbox = Schema::hasTable('vault_sync_events')
            ? VaultSyncEvent::where('status', 'pending')->count()
            : 0;

        $lowDisk = $freePct !== null && $freePct < 10.0;
        $status = match (true) {
            ! $logsWritable || ! $cacheWritable => 'offline',
            $lowDisk || $unfinalizedContests > 0 || $failedVaultTransfers > 0 => 'degraded',
            default => 'healthy',
        };

        $fixes = [
            ['action' => 'sweep_integrity', 'label' => 'Sweep Stale Proctoring', 'tone' => 'ghost'],
        ];
        if ($unfinalizedContests > 0) {
            $fixes[] = ['action' => 'finalize_pending_contests', 'label' => "Finalize Contests ({$unfinalizedContests})", 'tone' => 'primary'];
        }

        return [
            'key' => 'storage_mail',
            'name' => 'Storage, Mail & Pipelines',
            'category' => 'Platform Ops',
            'status' => $status,
            'latency_ms' => null,
            'summary' => "Mail: {$mailer}".($freeGb !== null ? " · {$freeGb} GB free ({$freePct}%)" : '')." · {$pendingVaultOutbox} vault outbox",
            'details' => [
                'logs_writable' => $logsWritable,
                'cache_writable' => $cacheWritable,
                'disk_free_gb' => $freeGb,
                'disk_free_pct' => $freePct,
                'mailer' => $mailer,
                'unfinalized_ended_contests' => $unfinalizedContests,
                'failed_vault_transfers_24h' => $failedVaultTransfers,
                'pending_vault_outbox' => $pendingVaultOutbox,
            ],
            'diagnostic' => ! $logsWritable || ! $cacheWritable
                ? 'Storage directory is not writable by PHP.'
                : ($lowDisk ? "Low disk space ({$freePct}% remaining)." : ($unfinalizedContests > 0 ? "{$unfinalizedContests} ended contest(s) still awaiting finalization." : ($failedVaultTransfers > 0 ? "{$failedVaultTransfers} failed Vault transfers in last 24h." : null))),
            'fix_actions' => $fixes,
        ];
    }

    private function fixResetPistonBreakers(): string
    {
        $count = $this->pistonPool->resetBreakers();

        return "Cleared circuit breakers and transient failure counters on {$count} Piston node(s).";
    }

    private function fixRetryFailedJobs(): string
    {
        Artisan::call('queue:retry', ['id' => ['all']]);

        return 'Re-queued all failed background jobs for retry.';
    }

    private function fixFlushFailedJobs(): string
    {
        Artisan::call('queue:flush');

        return 'Cleared all entries from the failed_jobs table.';
    }

    private function fixProbeQueueWorker(): string
    {
        InfrastructureHeartbeatJob::dispatch();
        if (config('queue.default') === 'sync') {
            return 'Queue driver is `sync`; probe executed immediately.';
        }

        return 'Dispatched InfrastructureHeartbeatJob to the queue — refresh in a few seconds to confirm worker pickup.';
    }

    private function fixRunScheduler(): string
    {
        Cache::put(AttentionService::HEARTBEAT_KEY, now()->toIso8601String(), 3600);
        Artisan::call('schedule:run');

        return 'Scheduler ticked (`schedule:run`) and heartbeat refreshed.';
    }

    private function fixCleanupSqlSandbox(): string
    {
        $dropped = 0;
        if (config('database.default') === 'mysql') {
            $tables = DB::select("SHOW TABLES LIKE '_sbx_%'");
            foreach ($tables as $row) {
                $name = array_values((array) $row)[0] ?? null;
                if (is_string($name) && str_starts_with($name, '_sbx_')) {
                    DB::statement('DROP TABLE IF EXISTS `'.str_replace('`', '``', $name).'`');
                    $dropped++;
                }
            }
        }

        return $dropped > 0
            ? "Dropped {$dropped} orphaned SQL sandbox table(s)."
            : 'SQL sandbox is already clean (0 orphaned tables).';
    }

    private function fixResetGeminiCooldowns(): string
    {
        if (! Schema::hasTable('gemini_api_keys')) {
            return 'Gemini API key table is not present.';
        }
        $updated = GeminiApiKey::where('is_active', true)
            ->where(fn ($q) => $q->where('is_exhausted', true)->orWhereNotNull('exhausted_until'))
            ->update([
                'is_exhausted' => false,
                'exhausted_until' => null,
            ]);

        return "Reset cooldown status on {$updated} active Gemini API key(s).";
    }

    private function fixClearAppCaches(): string
    {
        $beat = Cache::get(AttentionService::HEARTBEAT_KEY);
        $workerBeat = Cache::get(InfrastructureHeartbeatJob::WORKER_HEARTBEAT_KEY);

        Artisan::call('config:clear');
        Artisan::call('route:clear');
        Artisan::call('view:clear');
        Problem::flushCatalogCache();

        if ($beat) {
            Cache::put(AttentionService::HEARTBEAT_KEY, $beat, 3600);
        }
        if ($workerBeat) {
            Cache::put(InfrastructureHeartbeatJob::WORKER_HEARTBEAT_KEY, $workerBeat, 3600);
        }

        return 'Cleared route, config, view, and problem catalog caches (heartbeats preserved).';
    }

    private function fixFinalizePendingContests(): string
    {
        Artisan::call('contests:finalize');

        return trim(Artisan::output()) ?: 'Executed contests:finalize.';
    }

    private function fixSweepIntegrity(): string
    {
        Artisan::call('integrity:sweep');

        return trim(Artisan::output()) ?: 'Swept abandoned proctoring/integrity sessions.';
    }

    private function fixReapWorkspaces(): string
    {
        Artisan::call('workspaces:reap');

        return trim(Artisan::output()) ?: 'Executed workspace reaper.';
    }
}
