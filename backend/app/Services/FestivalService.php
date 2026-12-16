<?php

namespace App\Services;

use App\Models\Festival;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Controls which seasonal festival animation (config/festivals.php) is active on the public landing page.
 *
 * Guarantees:
 *   - At most ONE festival is active at any time.
 *   - Unimplemented ("Coming Soon") festivals cannot be activated in production.
 *   - A missing `festivals` table (e.g., code deployed before migration) safely resolves to `null` (no animation) instead of erroring.
 */
class FestivalService
{
    public const CACHE_KEY = 'public:festival:active:v1';

    public const INTENSITIES = ['subtle', 'balanced', 'festive'];

    /** @return array<string, array<string, mixed>> */
    public function definitions(): array
    {
        return (array) config('festivals.festivals', []);
    }

    public function exists(string $key): bool
    {
        return array_key_exists($key, $this->definitions());
    }

    public function isImplemented(string $key): bool
    {
        return (bool) ($this->definitions()[$key]['implemented'] ?? false);
    }

    /**
     * Publicly exposed active festival payload for the landing page, or null when all festival animations are off.
     *
     * @return array{key: string, name: string, tagline: string, config: array<string, mixed>}|null
     */
    public function active(): ?array
    {
        try {
            if (! Schema::hasTable('festivals')) {
                return null;
            }

            return Cache::remember(self::CACHE_KEY, 60, function (): ?array {
                $row = Festival::query()
                    ->where('is_active', true)
                    ->orderByDesc('updated_at')
                    ->first();

                if ($row === null) {
                    return null;
                }

                $definition = $this->definitions()[$row->key] ?? null;
                if ($definition === null || ! ($definition['implemented'] ?? false)) {
                    return null;
                }

                return [
                    'key' => (string) $row->key,
                    'name' => (string) ($definition['name'] ?? $row->name),
                    'tagline' => (string) ($definition['tagline'] ?? ''),
                    'config' => $this->normalizeConfig($row->key, is_array($row->config) ? $row->config : []),
                ];
            });
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * Full festival catalogue merged with persisted DB state for the SuperAdmin Festivals console.
     *
     * @return list<array<string, mixed>>
     */
    public function listForAdmin(): array
    {
        $rows = collect();

        try {
            if (Schema::hasTable('festivals')) {
                $rows = Festival::with('updatedBy:id,name')->get()->keyBy('key');
            }
        } catch (Throwable) {
            $rows = collect();
        }

        $out = [];

        foreach ($this->definitions() as $key => $definition) {
            /** @var Festival|null $row */
            $row = $rows->get($key);
            $implemented = (bool) ($definition['implemented'] ?? false);
            $isActive = $implemented && ($row ? (bool) $row->is_active : (bool) ($definition['default_active'] ?? false));

            $out[] = [
                'key' => (string) $key,
                'name' => (string) ($definition['name'] ?? ucfirst((string) $key)),
                'tagline' => (string) ($definition['tagline'] ?? ''),
                'description' => (string) ($definition['description'] ?? ''),
                'season_window' => (string) ($definition['season_window'] ?? ''),
                'accent_color' => (string) ($definition['accent_color'] ?? '#4F46E5'),
                'secondary_color' => (string) ($definition['secondary_color'] ?? '#0284C7'),
                'implemented' => $implemented,
                'is_active' => $isActive,
                'config' => $this->normalizeConfig((string) $key, is_array($row?->config) ? $row->config : []),
                'updated_by_name' => $row?->updatedBy?->name,
                'updated_at' => $row?->updated_at?->toIso8601String(),
            ];
        }

        return $out;
    }

    /**
     * Enable, disable, or reconfigure a festival. Activating one festival automatically deactivates any other.
     *
     * @param  array<string, mixed>|null  $configPatch
     * @return array{changed: bool, toggled: bool, festival: array<string, mixed>}
     */
    public function update(string $key, ?bool $isActive, ?array $configPatch, User $actor): array
    {
        $definition = $this->definitions()[$key] ?? null;
        abort_if($definition === null, 404, 'Festival not found.');

        $implemented = (bool) ($definition['implemented'] ?? false);
        if ($isActive === true && ! $implemented) {
            throw ValidationException::withMessages([
                'is_active' => ["{$definition['name']} animations are planned for a future release and cannot be activated yet."],
            ]);
        }

        $changed = false;
        $toggled = false;

        DB::transaction(function () use ($key, $definition, $isActive, $configPatch, $actor, &$changed, &$toggled): void {
            $row = Festival::firstOrNew(['key' => $key]);
            $wasActive = $row->exists ? (bool) $row->is_active : (bool) ($definition['default_active'] ?? false);
            $prevConfig = $this->normalizeConfig($key, is_array($row->config) ? $row->config : []);

            $nextActive = $isActive ?? $wasActive;
            $nextConfig = $configPatch !== null
                ? $this->normalizeConfig($key, array_merge($prevConfig, $configPatch))
                : $prevConfig;

            if ($nextActive) {
                Festival::query()
                    ->where('key', '!=', $key)
                    ->where('is_active', true)
                    ->update(['is_active' => false, 'updated_by' => $actor->id]);
            }

            $toggled = $wasActive !== $nextActive;
            $changed = $toggled || $prevConfig !== $nextConfig || ! $row->exists;

            $row->name = (string) ($definition['name'] ?? $key);
            $row->is_active = $nextActive;
            $row->config = $nextConfig;
            $row->updated_by = $actor->id;
            $row->save();
        });

        $this->flushCache();

        $updated = collect($this->listForAdmin())->firstWhere('key', $key);

        return [
            'changed' => $changed,
            'toggled' => $toggled,
            'festival' => $updated,
        ];
    }

    /**
     * Master off-switch: turns off every active festival animation on the landing page immediately.
     *
     * @return list<string> Keys of festivals that were active and turned off
     */
    public function disableAll(User $actor): array
    {
        $previouslyActive = [];

        if (Schema::hasTable('festivals')) {
            $previouslyActive = Festival::query()
                ->where('is_active', true)
                ->pluck('key')
                ->all();

            if ($previouslyActive !== []) {
                Festival::query()
                    ->where('is_active', true)
                    ->update([
                        'is_active' => false,
                        'updated_by' => $actor->id,
                        'updated_at' => now(),
                    ]);
            }
        }

        $this->flushCache();

        return $previouslyActive;
    }

    public function flushCache(): void
    {
        Cache::forget(self::CACHE_KEY);
        Cache::forget('public:landing:live:v1');
    }

    /**
     * @param  array<string, mixed>  $raw
     * @return array<string, mixed>
     */
    private function normalizeConfig(string $key, array $raw): array
    {
        $defaults = (array) ($this->definitions()[$key]['default_config'] ?? []);
        $merged = array_merge($defaults, $raw);

        $intensity = (string) ($merged['intensity'] ?? 'balanced');
        if (! in_array($intensity, self::INTENSITIES, true)) {
            $intensity = 'balanced';
        }

        $out = ['intensity' => $intensity];

        foreach (['snow_enabled', 'logo_accent', 'banner_garland'] as $boolKey) {
            if (array_key_exists($boolKey, $merged)) {
                $out[$boolKey] = (bool) $merged[$boolKey];
            }
        }

        return $out;
    }
}
