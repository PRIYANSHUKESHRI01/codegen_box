<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BlogPost;
use App\Models\Certificate;
use App\Models\Problem;
use App\Services\CertificatePdfService;
use App\Services\CertificateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Schema;

/**
 * Unauthenticated public verification & global search endpoints.
 * Employers / HR use /api/public/verify to authenticate any AptRun Certificate ID (APTCERT...)
 * or AptRun User ID (APTUSR...). Never exposes private email/phone/roll numbers.
 */
class PublicVerifyController extends Controller
{
    public function verify(Request $request, CertificateService $certificates): JsonResponse
    {
        $query = trim((string) $request->query('q', $request->query('id', '')));

        return response()->json($certificates->verify($query));
    }

    public function search(Request $request, CertificateService $certificates): JsonResponse
    {
        $raw = trim((string) $request->query('q', ''));

        if ($raw === '') {
            return response()->json([
                'query' => '',
                'verification' => null,
                'articles' => [],
                'problems' => [],
            ]);
        }

        $normalized = CertificateService::normalizeCode($raw);
        $looksLikeCredential = str_starts_with($normalized, 'APTCERT') || str_starts_with($normalized, 'APTUSR');
        $verification = $looksLikeCredential ? $certificates->verify($raw) : null;

        $articles = [];
        $problems = [];

        if (! $looksLikeCredential && mb_strlen($raw) >= 2) {
            if (Schema::hasTable('blog_posts')) {
                $articles = BlogPost::query()
                    ->where('status', BlogPost::STATUS_PUBLISHED)
                    ->where(function ($q) use ($raw) {
                        $q->where('title', 'like', "%{$raw}%")
                            ->orWhere('excerpt', 'like', "%{$raw}%");
                    })
                    ->orderByDesc('published_at')
                    ->limit(5)
                    ->get(['slug', 'title', 'excerpt', 'published_at'])
                    ->map(fn (BlogPost $p) => [
                        'slug' => $p->slug,
                        'title' => $p->title,
                        'excerpt' => $p->excerpt,
                    ])
                    ->values()
                    ->all();
            }

            if (Schema::hasTable('problems')) {
                $problems = Problem::query()
                    ->where('title', 'like', "%{$raw}%")
                    ->orderBy('id')
                    ->limit(5)
                    ->get(['slug', 'title', 'difficulty'])
                    ->map(fn (Problem $p) => [
                        'slug' => $p->slug,
                        'title' => $p->title,
                        'difficulty' => $p->difficulty,
                    ])
                    ->values()
                    ->all();
            }
        }

        return response()->json([
            'query' => $raw,
            'verification' => $verification,
            'articles' => $articles,
            'problems' => $problems,
        ]);
    }

    /** Download official A4 Landscape PDF for any active, non-expired certificate. */
    public function download(string $code, Request $request, CertificatePdfService $pdfs): Response|JsonResponse
    {
        if (! Schema::hasTable('certificates')) {
            return response()->json(['message' => 'Certificate not found.'], 404);
        }

        $normalized = CertificateService::normalizeCode($code);
        $certificate = Certificate::query()->where('certificate_code', $normalized)->first();

        if (! $certificate) {
            return response()->json(['message' => 'Certificate not found.'], 404);
        }

        $status = $certificate->effectiveStatus();
        if ($status !== 'verified') {
            return response()->json([
                'message' => $status === 'revoked'
                    ? 'This certificate has been revoked and is not eligible for PDF download.'
                    : 'This certificate has expired.',
                'status' => $status,
            ], 410);
        }

        $pdf = $pdfs->render($certificate);
        $disposition = $request->boolean('view') ? 'inline' : 'attachment';

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "{$disposition}; filename=\"{$certificate->certificate_code}.pdf\"",
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
