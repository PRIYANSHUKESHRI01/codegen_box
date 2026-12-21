<?php

namespace App\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;

/**
 * Lightweight no-op job dispatched from SuperAdmin Infrastructure monitor to prove
 * a background queue worker (`queue:work` / Supervisor) is actively consuming jobs.
 */
class InfrastructureHeartbeatJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public const WORKER_HEARTBEAT_KEY = 'infra:worker:heartbeat';

    public int $tries = 1;

    public function handle(): void
    {
        Cache::put(self::WORKER_HEARTBEAT_KEY, now()->toIso8601String(), 3600);
    }
}
