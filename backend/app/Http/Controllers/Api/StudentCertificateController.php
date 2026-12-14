<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Certificate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

/**
 * Signed-in user's own unique AptRun ID and verifiable certificates.
 */
class StudentCertificateController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->ensureAptrunId();

        $certificates = Schema::hasTable('certificates')
            ? Certificate::query()
                ->where(function ($q) use ($user) {
                    $q->where('user_id', $user->id);
                    if (! empty($user->aptrun_id)) {
                        $q->orWhere('recipient_aptrun_id', $user->aptrun_id);
                    }
                })
                ->orderByDesc('issued_at')
                ->orderByDesc('id')
                ->get()
                ->map->publicPayload()
                ->values()
                ->all()
            : [];

        return response()->json([
            'aptrun_id' => $user->aptrun_id ?? null,
            'certificates' => $certificates,
        ]);
    }
}
