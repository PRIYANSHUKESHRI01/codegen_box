<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\ClientReleaseState;
use App\Models\Problem;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\PersonalAccessToken;
use Throwable;

/**
 * Tracks the global browser cache & session epochs so every deployment or
 * SuperAdmin emergency cache purge smoothly refreshes active clients.
 */
class ClientReleaseService
{
    public const CACHE_KEY = 'aptrun:client_release_state:v1';

    public const DEFAULT_WORKSPACE_LAUNCH_DATE = '2026-12-31';

    public const HEADER_CACHE_EPOCH = 'X-AptRun-Cache-Epoch';

    public const HEADER_LOGOUT_EPOCH = 'X-AptRun-Logout-Epoch';

    /**
     * Read the active client release state with a fast 5-second cache.
     * Falls back safely to defaults if migrations have not run yet.
     *
     * @return array{cache_epoch: int, force_logout_epoch: int, notice: string|null, workspace_live: bool, workspace_launch_date: string, updated_at: string|null}
     */
    public function current(): array
    {
        try {
            return Cache::remember(self::CACHE_KEY, now()->addSeconds(5), function () {
                return $this->readFromDatabase();
            });
        } catch (Throwable) {
            return [
                'cache_epoch' => 1,
                'force_logout_epoch' => 1,
                'notice' => null,
                'workspace_live' => false,
                'workspace_launch_date' => self::DEFAULT_WORKSPACE_LAUNCH_DATE,
                'updated_at' => null,
            ];
        }
    }

    /**
     * @return array<string, string>
     */
    public function currentHeaders(): array
    {
        $state = $this->current();

        return [
            self::HEADER_CACHE_EPOCH => (string) $state['cache_epoch'],
            self::HEADER_LOGOUT_EPOCH => (string) $state['force_logout_epoch'],
        ];
    }

    /**
     * Admin / SuperAdmin summary including live Sanctum session count.
     *
     * @return array<string, mixed>
     */
    public function adminSummary(): array
    {
        $state = $this->current();
        $activeSessions = 0;

        try {
            if (Schema::hasTable('personal_access_tokens')) {
                $activeSessions = PersonalAccessToken::query()
                    ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
                    ->count();
            }
        } catch (Throwable) {
            $activeSessions = 0;
        }

        return [
            ...$state,
            'active_sessions' => $activeSessions,
            'server_timestamp' => now()->toIso8601String(),
        ];
    }

    /**
     * Bump only `cache_epoch` so all open browsers clear cached UI assets and
     * reload the latest deployment without logging users out.
     *
     * @return array<string, mixed>
     */
    public function bumpCacheEpoch(?User $actor = null, ?string $notice = null, bool $clearBackendCaches = true): array
    {
        $cleanNotice = $this->normalizeNotice($notice) ?? 'AptRun was updated. Refreshing your workspace with the latest build.';

        $state = DB::transaction(function () use ($actor, $cleanNotice) {
            $row = $this->lockSingletonRow();
            $row->cache_epoch = ((int) $row->cache_epoch) + 1;
            $row->notice = $cleanNotice;
            $row->updated_by = $actor?->id;
            $row->save();

            return $row;
        });

        if ($clearBackendCaches) {
            $this->clearSafeBackendCaches();
        }

        $payload = $this->formatRow($state);
        $this->writeCache($payload);

        if ($actor) {
            ActivityLog::record(
                $actor,
                "Cleared all users' browser caches (epoch v{$payload['cache_epoch']})",
                'Infrastructure',
                "Cache Epoch v{$payload['cache_epoch']}"
            );
        }

        return $this->adminSummary();
    }

    /**
     * Bump BOTH `cache_epoch` and `force_logout_epoch` and revoke all other
     * Sanctum tokens so every user signs back in cleanly on fresh code.
     *
     * @return array{summary: array<string, mixed>, revoked_tokens: int}
     */
    public function forceLogoutAndClearCache(?User $actor = null, ?string $notice = null): array
    {
        $cleanNotice = $this->normalizeNotice($notice)
            ?? 'AptRun has been refreshed by an administrator. Please sign in again to continue.';

        $state = DB::transaction(function () use ($actor, $cleanNotice) {
            $row = $this->lockSingletonRow();
            $row->cache_epoch = ((int) $row->cache_epoch) + 1;
            $row->force_logout_epoch = ((int) $row->force_logout_epoch) + 1;
            $row->notice = $cleanNotice;
            $row->updated_by = $actor?->id;
            $row->save();

            return $row;
        });

        $currentToken = $actor?->currentAccessToken();
        $currentTokenId = $currentToken instanceof PersonalAccessToken ? $currentToken->id : null;
        $revokedTokens = 0;

        if (Schema::hasTable('personal_access_tokens')) {
            $query = PersonalAccessToken::query();
            if ($currentTokenId) {
                $query->where('id', '!=', $currentTokenId);
            }
            $revokedTokens = (int) $query->delete();
        }

        $this->clearSafeBackendCaches();

        $payload = $this->formatRow($state);
        $this->writeCache($payload);

        if ($actor) {
            ActivityLog::record(
                $actor,
                "Forced global cache clear & signed out all users ({$revokedTokens} session(s) revoked, logout epoch #{$payload['force_logout_epoch']})",
                'Infrastructure',
                "Logout Epoch #{$payload['force_logout_epoch']}"
            );
        }

        return [
            'summary' => $this->adminSummary(),
            'revoked_tokens' => $revokedTokens,
        ];
    }

    /**
     * Update Project Lab workspace launch status & target launch date (shown on the
     * temporary Launching Soon screen whenever `workspace_live` is false).
     *
     * @return array<string, mixed>
     */
    public function updateWorkspaceLaunch(bool $workspaceLive, string $launchDate, ?User $actor = null): array
    {
        $state = DB::transaction(function () use ($workspaceLive, $launchDate, $actor) {
            $row = $this->lockSingletonRow();
            $row->workspace_live = $workspaceLive;
            $row->workspace_launch_date = $launchDate;
            $row->updated_by = $actor?->id;
            $row->save();

            return $row;
        });

        $payload = $this->formatRow($state);
        $this->writeCache($payload);

        if ($actor) {
            ActivityLog::record(
                $actor,
                $workspaceLive
                    ? 'Switched Project Lab Workspace LIVE'
                    : "Set Project Lab Workspace Launching Soon date to {$launchDate}",
                'Infrastructure',
                'Project Lab Workspace'
            );
        }

        return $this->adminSummary();
    }

    /**
     * @return array{cache_epoch: int, force_logout_epoch: int, notice: string|null, workspace_live: bool, workspace_launch_date: string, updated_at: string|null}
     */
    private function readFromDatabase(): array
    {
        if (! Schema::hasTable('client_release_states')) {
            return [
                'cache_epoch' => 1,
                'force_logout_epoch' => 1,
                'notice' => null,
                'workspace_live' => false,
                'workspace_launch_date' => self::DEFAULT_WORKSPACE_LAUNCH_DATE,
                'updated_at' => null,
            ];
        }

        $row = ClientReleaseState::query()->find(1);
        if (! $row) {
            $row = ClientReleaseState::query()->create([
                'id' => 1,
                'cache_epoch' => 1,
                'force_logout_epoch' => 1,
                'workspace_live' => false,
                'workspace_launch_date' => self::DEFAULT_WORKSPACE_LAUNCH_DATE,
            ]);
        }

        return $this->formatRow($row);
    }

    private function lockSingletonRow(): ClientReleaseState
    {
        $row = ClientReleaseState::query()->whereKey(1)->lockForUpdate()->first();
        if (! $row) {
            $row = ClientReleaseState::query()->create([
                'id' => 1,
                'cache_epoch' => 1,
                'force_logout_epoch' => 1,
                'workspace_live' => false,
                'workspace_launch_date' => self::DEFAULT_WORKSPACE_LAUNCH_DATE,
            ]);
            $row = ClientReleaseState::query()->whereKey(1)->lockForUpdate()->firstOrFail();
        }

        return $row;
    }

    /**
     * @return array{cache_epoch: int, force_logout_epoch: int, notice: string|null, workspace_live: bool, workspace_launch_date: string, updated_at: string|null}
     */
    private function formatRow(ClientReleaseState $row): array
    {
        $launchDate = $row->workspace_launch_date
            ? $row->workspace_launch_date->format('Y-m-d')
            : self::DEFAULT_WORKSPACE_LAUNCH_DATE;

        return [
            'cache_epoch' => max(1, (int) $row->cache_epoch),
            'force_logout_epoch' => max(1, (int) $row->force_logout_epoch),
            'notice' => $row->notice,
            'workspace_live' => (bool) ($row->workspace_live ?? false),
            'workspace_launch_date' => $launchDate,
            'updated_at' => $row->updated_at?->toIso8601String(),
        ];
    }

    private function writeCache(array $payload): void
    {
        try {
            Cache::put(self::CACHE_KEY, $payload, now()->addSeconds(5));
        } catch (Throwable) {
            // Best-effort cache write; DB remains source of truth.
        }
    }

    private function clearSafeBackendCaches(): void
    {
        try {
            Artisan::call('view:clear');
            Problem::flushCatalogCache();
            Cache::forget('public:landing-stats');
            Cache::forget('public:sample-problems:v1');
            Cache::forget('superadmin:overview:v1');
        } catch (Throwable) {
            // Never let optional cache flushes abort release bump.
        }
    }

    private function normalizeNotice(?string $notice): ?string
    {
        if ($notice === null) {
            return null;
        }
        $trimmed = trim($notice);

        return $trimmed === '' ? null : mb_substr($trimmed, 0, 250);
    }
}
