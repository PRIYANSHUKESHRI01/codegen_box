<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Problem;
use App\Models\ProblemTestCase;
use App\Services\ClientReleaseService;
use App\Services\PublicCampusPartnersService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The only unauthenticated data surface in this API — everything else sits
 * behind auth:sanctum. Exists so the public marketing landing page can show
 * real numbers instead of the hardcoded marketing copy it used to ship with
 * (605 fake "1,400+ problems", a fake "42,000+ students placed", etc.).
 * Deliberately narrow: only aggregate counts and a handful of non-sensitive
 * problem fields (never a hidden test case, never anything auth-scoped).
 */
class PublicController extends Controller
{
    /**
     * Real, cached platform-depth numbers for the landing page's Stats
     * section. Cached for 10 minutes — this is hit by every anonymous
     * visitor (and bots), so it's a handful of COUNT queries away from the
     * request path, not on it. Language count reads `config('piston
     * .languages')` directly, so it can never drift out of sync with the
     * real judge again the way the old hardcoded 5-language frontend list
     * (which included Rust — never actually judge-supported) did.
     */
    public function stats(Request $request): JsonResponse
    {
        $payload = Cache::remember('public:landing-stats', now()->addMinutes(10), function () {
            $byDifficulty = Problem::query()
                ->selectRaw('difficulty, count(*) as count')
                ->groupBy('difficulty')
                ->pluck('count', 'difficulty');

            return [
                'problems_total' => Problem::count(),
                'problems_easy' => (int) ($byDifficulty['easy'] ?? 0),
                'problems_medium' => (int) ($byDifficulty['medium'] ?? 0),
                'problems_hard' => (int) ($byDifficulty['hard'] ?? 0),
                'topics_total' => Problem::query()->pluck('tags')->flatten()->unique()->count(),
                'test_cases_total' => ProblemTestCase::count(),
                'languages_total' => count(config('piston.languages', [])),
            ];
        });

        return $this->cacheablePublicJson($request, $payload, 300);
    }

    /**
     * A small, real, non-sensitive sample of the problem catalog for the
     * landing page's Problem Explorer and the navbar's search — 3 per
     * difficulty tier so the preview isn't all-easy or all-hard. Never
     * exposes `acceptance_rate`/`total_submissions` — see Problem's own
     * docblock: those are static seed flavor text, not real computed
     * numbers, and showing them here would reintroduce exactly the kind of
     * fake-looking-real stat this endpoint exists to get rid of.
     */
    public function sampleProblems(Request $request): JsonResponse
    {
        $payload = Cache::remember('public:sample-problems:v1', now()->addMinutes(10), function () {
            return [
                'problems' => collect(Problem::DIFFICULTIES)
                    ->flatMap(fn (string $difficulty) => Problem::where('difficulty', $difficulty)
                        ->orderBy('id')
                        ->limit(3)
                        ->get(['slug', 'title', 'difficulty', 'tags']))
                    ->values()
                    ->all(),
            ];
        });

        return $this->cacheablePublicJson($request, $payload, 300);
    }

    /**
     * Public directory of MoU universities/colleges and active onboarded AptRun campuses.
     * Exposes aggregate student counts and college metadata only — never any student PII.
     */
    public function partners(Request $request, PublicCampusPartnersService $service): JsonResponse
    {
        return $this->cacheablePublicJson($request, $service->publicPayload(), 0);
    }

    public function partnerLogo(string $filename): BinaryFileResponse
    {
        if (preg_match('/^[A-Za-z0-9._-]+$/', $filename) !== 1) {
            abort(404);
        }

        $relativePath = "campus-partners/{$filename}";
        if (! Storage::disk('public')->exists($relativePath)) {
            abort(404);
        }

        return response()->file(Storage::disk('public')->path($relativePath), [
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }

    /**
     * Uncached release & cache-busting epoch check for active browsers (even logged-out ones).
     */
    public function clientVersion(ClientReleaseService $release): JsonResponse
    {
        return response()
            ->json([
                ...$release->current(),
                'server_timestamp' => now()->toIso8601String(),
            ])
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }

    private function cacheablePublicJson(Request $request, array $payload, int $maxAgeSeconds): JsonResponse
    {
        $response = response()->json($payload);
        $response->setEtag(md5((string) $response->getContent()));
        $response->setPublic();
        if ($maxAgeSeconds <= 0) {
            $response->headers->set('Cache-Control', 'public, max-age=0, must-revalidate');
        } else {
            $response->setMaxAge($maxAgeSeconds);
            $response->setSharedMaxAge($maxAgeSeconds * 2);
        }
        $response->isNotModified($request);

        return $response;
    }
}
