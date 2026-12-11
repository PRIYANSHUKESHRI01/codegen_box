<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Certificate;
use App\Models\User;
use App\Services\CertificateMilestoneService;
use App\Services\CertificateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Superadmin → Certificates: issue verifiable certificates (single or batch) for any AptRun
 * milestone (Hackathons, Launchpad, Vault Readiness, Courses, Project Lab, Contests, Achievements),
 * search by Certificate ID / APTUSR ID / recipient, and revoke or reinstate credentials.
 */
class SuperAdminCertificateController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Certificate::query()->with('issuer:id,name');

        if ($search = trim((string) $request->query('search', ''))) {
            $norm = CertificateService::normalizeCode($search);
            $query->where(function ($q) use ($search, $norm) {
                $q->where('certificate_code', 'like', "%{$norm}%")
                    ->orWhere('recipient_aptrun_id', 'like', "%{$norm}%")
                    ->orWhere('recipient_name', 'like', "%{$search}%")
                    ->orWhere('recipient_email', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
                    ->orWhere('program_name', 'like', "%{$search}%");
            });
        }

        if ($category = trim((string) $request->query('category', ''))) {
            $query->where('category', $category);
        }

        if ($status = trim((string) $request->query('status', ''))) {
            if (in_array($status, [Certificate::STATUS_ACTIVE, Certificate::STATUS_REVOKED], true)) {
                $query->where('status', $status);
            }
        }

        $page = $query->latest('id')->paginate(30);
        $page->getCollection()->transform(fn (Certificate $c) => $c->adminPayload());

        $total = Certificate::count();
        $revoked = Certificate::where('status', Certificate::STATUS_REVOKED)->count();

        return response()->json([
            'certificates' => $page,
            'categories' => collect(Certificate::CATEGORIES)->map(fn (string $label, string $code) => ['code' => $code, 'label' => $label])->values(),
            'summary' => [
                'total' => $total,
                'active' => $total - $revoked,
                'revoked' => $revoked,
            ],
        ]);
    }

    public function store(Request $request, CertificateService $service): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'user_ids' => ['nullable', 'array', 'min:1', 'max:200'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'aptrun_id' => ['nullable', 'string', 'max:32'],
            'recipient_name' => ['nullable', 'string', 'max:255'],
            'recipient_email' => ['nullable', 'email', 'max:255'],
            'college_name' => ['nullable', 'string', 'max:255'],
            'category' => ['required', 'string', Rule::in(array_keys(Certificate::CATEGORIES))],
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:1000'],
            'program_name' => ['nullable', 'string', 'max:160'],
            'grade_or_score' => ['nullable', 'string', 'max:60'],
            'issued_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date'],
            'certificate_code' => ['nullable', 'string', 'max:32', 'regex:/^[A-Za-z0-9\-]+$/'],
        ]);

        $actor = $request->user();

        if (! empty($validated['user_ids'])) {
            if (! empty($validated['certificate_code'])) {
                throw ValidationException::withMessages(['certificate_code' => ['Custom Certificate ID can only be used when issuing one certificate at a time.']]);
            }

            $users = User::query()->with('college:id,name')->whereIn('id', $validated['user_ids'])->get();
            $issued = [];
            foreach ($users as $recipient) {
                $issued[] = $service->issue($validated, $actor, $recipient)->load('issuer:id,name')->adminPayload();
            }

            return response()->json([
                'issued_count' => count($issued),
                'certificates' => $issued,
            ], 201);
        }

        $recipient = null;
        if (! empty($validated['user_id'])) {
            $recipient = User::query()->with('college:id,name')->findOrFail($validated['user_id']);
        } elseif (! empty($validated['aptrun_id'])) {
            $code = CertificateService::normalizeCode($validated['aptrun_id']);
            $recipient = User::query()->with('college:id,name')->where('aptrun_id', $code)->first();
            if ($recipient === null) {
                throw ValidationException::withMessages(['aptrun_id' => ["No user found with AptRun ID {$code}."]]);
            }
        }

        if ($recipient === null && trim((string) ($validated['recipient_name'] ?? '')) === '') {
            throw ValidationException::withMessages(['recipient_name' => ['Select a student / AptRun user, or enter a recipient name.']]);
        }

        $cert = $service->issue($validated, $actor, $recipient)->load('issuer:id,name');

        return response()->json(['certificate' => $cert->adminPayload()], 201);
    }

    public function revoke(Request $request, Certificate $certificate, CertificateService $service): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:255'],
        ]);

        $updated = $service->revoke($certificate, $validated['reason'], $request->user())->load('issuer:id,name');

        return response()->json(['certificate' => $updated->adminPayload()]);
    }

    public function reinstate(Request $request, Certificate $certificate, CertificateService $service): JsonResponse
    {
        $updated = $service->reinstate($certificate, $request->user())->load('issuer:id,name');

        return response()->json(['certificate' => $updated->adminPayload()]);
    }

    public function show(Certificate $certificate): JsonResponse
    {
        $certificate->load('issuer:id,name');

        return response()->json(['certificate' => $certificate->adminPayload()]);
    }

    public function update(Request $request, Certificate $certificate): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['sometimes', 'required', 'string', Rule::in(array_keys(Certificate::CATEGORIES))],
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'program_name' => ['nullable', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:1000'],
            'grade_or_score' => ['nullable', 'string', 'max:60'],
            'issued_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date'],
            'college_name' => ['nullable', 'string', 'max:255'],
        ]);

        if (array_key_exists('program_name', $validated)) {
            $validated['program_name'] = trim((string) $validated['program_name']) ?: null;
        }
        if (array_key_exists('description', $validated)) {
            $validated['description'] = trim((string) $validated['description']) ?: null;
        }
        if (array_key_exists('grade_or_score', $validated)) {
            $validated['grade_or_score'] = trim((string) $validated['grade_or_score']) ?: null;
        }
        if (array_key_exists('college_name', $validated)) {
            $validated['college_name'] = trim((string) $validated['college_name']) ?: null;
        }

        $certificate->update($validated);
        ActivityLog::record($request->user(), 'Updated certificate details', 'Certificate', $certificate->certificate_code, [
            'certificate_id' => $certificate->id,
            'updated_fields' => array_keys($validated),
        ]);

        return response()->json(['certificate' => $certificate->fresh('issuer:id,name')->adminPayload()]);
    }

    public function resend(Request $request, Certificate $certificate, CertificateMilestoneService $milestones): JsonResponse
    {
        if ($certificate->status !== Certificate::STATUS_ACTIVE) {
            return response()->json(['message' => 'Only active certificates can be resent. Reinstate it first.'], 422);
        }

        $certificate->forceFill(['notified_at' => null, 'emailed_at' => null])->save();
        $milestones->deliverNotificationAndEmail($certificate);

        $fresh = $certificate->fresh('issuer:id,name');
        ActivityLog::record($request->user(), 'Resent certificate email and notification', 'Certificate', $certificate->certificate_code, [
            'certificate_id' => $certificate->id,
            'emailed' => $fresh->emailed_at !== null,
        ]);

        return response()->json([
            'ok' => true,
            'emailed' => $fresh->emailed_at !== null,
            'certificate' => $fresh->adminPayload(),
        ]);
    }

    public function destroy(Request $request, Certificate $certificate): JsonResponse
    {
        $code = $certificate->certificate_code;
        $recipient = $certificate->recipient_name;
        $id = $certificate->id;

        DB::transaction(fn () => $certificate->delete());

        ActivityLog::record($request->user(), 'Deleted a certificate', 'Certificate', $code, [
            'certificate_id' => $id,
            'recipient_name' => $recipient,
        ]);

        return response()->json(['ok' => true, 'deleted_id' => $id]);
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['integer', 'exists:certificates,id'],
        ]);

        $ids = array_values(array_unique($validated['ids']));
        $count = DB::transaction(fn () => Certificate::whereIn('id', $ids)->delete());

        ActivityLog::record($request->user(), "Bulk-deleted {$count} certificate(s)", 'Certificate', "{$count} record(s)", [
            'certificate_ids' => $ids,
        ]);

        return response()->json(['ok' => true, 'deleted_count' => $count]);
    }
}
