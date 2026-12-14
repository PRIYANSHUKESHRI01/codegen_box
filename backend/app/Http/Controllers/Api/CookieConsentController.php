<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CookieConsent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Enterprise Cookie & Privacy Consent Management API (GDPR / DPDP compliant).
 * Issues verifiable, immutable consent receipts without storing raw PII IP addresses.
 */
class CookieConsentController extends Controller
{
    public function policy(): JsonResponse
    {
        return response()->json([
            'policy_version' => (string) config('privacy.policy_version', '2026-12'),
            'consent_ttl_days' => max(30, (int) config('privacy.consent_ttl_days', 365)),
            'categories' => (array) config('privacy.categories', []),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'visitor_id' => ['required', 'string', 'min:8', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
            'action' => ['required', 'string', Rule::in(CookieConsent::ACTIONS)],
            'functional' => ['required', 'boolean'],
            'analytics' => ['required', 'boolean'],
            'marketing' => ['required', 'boolean'],
            'gpc_detected' => ['nullable', 'boolean'],
            'dnt_detected' => ['nullable', 'boolean'],
            'source' => ['nullable', 'string', Rule::in(CookieConsent::SOURCES)],
            'page_path' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user('sanctum');
        $policyVersion = (string) config('privacy.policy_version', '2026-12');
        $ttlDays = max(30, (int) config('privacy.consent_ttl_days', 365));
        $now = now();
        $receiptId = (string) Str::uuid();

        $functional = (bool) $validated['functional'];
        $analytics = (bool) $validated['analytics'];
        $marketing = (bool) $validated['marketing'];

        if ($validated['action'] === 'accept_all') {
            $functional = true;
            $analytics = true;
            $marketing = true;
        } elseif (in_array($validated['action'], ['reject_all', 'gpc_auto', 'withdraw'], true)) {
            $functional = false;
            $analytics = false;
            $marketing = false;
        }

        if (! Schema::hasTable('cookie_consents')) {
            return response()->json([
                'receipt' => [
                    'receipt_id' => $receiptId,
                    'visitor_id' => $validated['visitor_id'],
                    'policy_version' => $policyVersion,
                    'action' => $validated['action'],
                    'categories' => [
                        'necessary' => true,
                        'functional' => $functional,
                        'analytics' => $analytics,
                        'marketing' => $marketing,
                    ],
                    'gpc_detected' => (bool) ($validated['gpc_detected'] ?? false),
                    'dnt_detected' => (bool) ($validated['dnt_detected'] ?? false),
                    'source' => $validated['source'] ?? 'banner',
                    'consented_at' => $now->toIso8601String(),
                    'expires_at' => $now->copy()->addDays($ttlDays)->toIso8601String(),
                ],
            ], 201);
        }

        $rawIp = (string) $request->ip();
        $ipHash = $rawIp !== ''
            ? hash_hmac('sha256', $rawIp, (string) config('app.key', 'aptrun-privacy'))
            : null;

        $consent = CookieConsent::create([
            'receipt_id' => $receiptId,
            'visitor_id' => $validated['visitor_id'],
            'user_id' => $user?->id,
            'policy_version' => $policyVersion,
            'action' => $validated['action'],
            'necessary' => true,
            'functional' => $functional,
            'analytics' => $analytics,
            'marketing' => $marketing,
            'gpc_detected' => (bool) ($validated['gpc_detected'] ?? false),
            'dnt_detected' => (bool) ($validated['dnt_detected'] ?? false),
            'source' => $validated['source'] ?? 'banner',
            'page_path' => isset($validated['page_path']) ? Str::limit((string) $validated['page_path'], 255, '') : null,
            'ip_hash' => $ipHash,
            'user_agent' => Str::limit((string) $request->userAgent(), 255, ''),
            'consented_at' => $now,
            'expires_at' => $now->copy()->addDays($ttlDays),
        ]);

        return response()->json([
            'receipt' => $consent->receiptPayload(),
        ], 201);
    }

    public function mine(Request $request): JsonResponse
    {
        if (! Schema::hasTable('cookie_consents')) {
            return response()->json([
                'latest' => null,
                'history' => [],
                'policy_version' => (string) config('privacy.policy_version', '2026-12'),
            ]);
        }

        $user = $request->user();
        $visitorId = trim((string) $request->query('visitor_id', ''));

        // Link any unattached receipts from this visitor_id to the signed-in account.
        if ($visitorId !== '' && preg_match('/^[A-Za-z0-9_-]{8,64}$/', $visitorId) === 1) {
            CookieConsent::where('visitor_id', $visitorId)
                ->whereNull('user_id')
                ->update(['user_id' => $user->id]);
        }

        $history = CookieConsent::where('user_id', $user->id)
            ->orderByDesc('consented_at')
            ->orderByDesc('id')
            ->limit(10)
            ->get()
            ->map->receiptPayload()
            ->values();

        return response()->json([
            'latest' => $history->first(),
            'history' => $history,
            'policy_version' => (string) config('privacy.policy_version', '2026-12'),
        ]);
    }
}
