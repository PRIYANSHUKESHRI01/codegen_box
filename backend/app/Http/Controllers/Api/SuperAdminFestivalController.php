<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Services\FestivalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Superadmin -> Festivals: manage seasonal landing-page animations (Christmas, Diwali, New Year, etc.).
 *
 * Every mutation is explicit (`is_active` boolean and/or `config` options), audited in ActivityLog,
 * and flushes the public landing cache immediately so changes propagate in real time.
 */
class SuperAdminFestivalController extends Controller
{
    private const AUDIT_TARGET = 'Festival animation';

    public function __construct(
        private readonly FestivalService $festivals,
    ) {}

    public function index(): JsonResponse
    {
        return response()->json([
            'festivals' => $this->festivals->listForAdmin(),
            'active_key' => $this->festivals->active()['key'] ?? null,
            'history' => $this->history(),
        ]);
    }

    public function update(Request $request, string $key): JsonResponse
    {
        abort_unless($this->festivals->exists($key), 404, 'Festival not found.');

        $validated = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'config' => ['sometimes', 'array'],
            'config.intensity' => ['sometimes', 'string', Rule::in(FestivalService::INTENSITIES)],
            'config.snow_enabled' => ['sometimes', 'boolean'],
            'config.logo_accent' => ['sometimes', 'boolean'],
            'config.banner_garland' => ['sometimes', 'boolean'],
        ]);

        if (! array_key_exists('is_active', $validated) && ! array_key_exists('config', $validated)) {
            return response()->json([
                'message' => 'Provide is_active or config to update.',
            ], 422);
        }

        $result = $this->festivals->update(
            $key,
            array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : null,
            $validated['config'] ?? null,
            $request->user(),
        );

        if ($result['changed']) {
            $name = (string) ($result['festival']['name'] ?? $key);
            $activeNow = (bool) ($result['festival']['is_active'] ?? false);

            $action = $result['toggled']
                ? ($activeNow ? "Activated {$name} landing animation" : "Deactivated {$name} landing animation")
                : "Updated {$name} landing animation settings";

            ActivityLog::record(
                $request->user(),
                $action,
                self::AUDIT_TARGET,
                $name,
                [
                    'festival' => $key,
                    'is_active' => $activeNow,
                    'config' => $result['festival']['config'] ?? [],
                ]
            );
        }

        return response()->json([
            'festival' => $result['festival'],
            'festivals' => $this->festivals->listForAdmin(),
            'active_key' => $this->festivals->active()['key'] ?? null,
            'changed' => $result['changed'],
            'history' => $this->history(),
        ]);
    }

    public function disableAll(Request $request): JsonResponse
    {
        $disabledKeys = $this->festivals->disableAll($request->user());

        if ($disabledKeys !== []) {
            ActivityLog::record(
                $request->user(),
                'Turned off all landing page festival animations',
                self::AUDIT_TARGET,
                'All Festivals',
                ['disabled_keys' => $disabledKeys]
            );
        }

        return response()->json([
            'festivals' => $this->festivals->listForAdmin(),
            'active_key' => null,
            'disabled_keys' => $disabledKeys,
            'history' => $this->history(),
        ]);
    }

    /** @return list<array<string, mixed>> */
    private function history(): array
    {
        return ActivityLog::where('target_type', self::AUDIT_TARGET)
            ->latest('id')
            ->limit(12)
            ->get()
            ->map(fn (ActivityLog $row) => [
                'id' => $row->id,
                'action' => $row->action,
                'target' => $row->target_name,
                'is_active' => (bool) ($row->metadata['is_active'] ?? false),
                'actor_name' => $row->actor_name ?? 'Superadmin',
                'at' => $row->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }
}
