<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Certificate;
use App\Models\CertificateTemplate;
use App\Models\User;
use App\Services\CertificateMilestoneService;
use App\Services\CertificateService;
use App\Services\Vault\CuratedCatalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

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
                    ->orWhere('program_name', 'like', "%{$search}%")
                    ->orWhere('tech_stack', 'like', "%{$search}%");
            });
        }

        if ($userId = (int) $request->query('user_id', 0)) {
            $query->where('user_id', $userId);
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
            'template_id' => ['nullable', 'integer', 'exists:certificate_templates,id'],
            'tech_stack' => ['nullable', 'string', 'max:120'],
            'notify' => ['nullable', 'boolean'],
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

    /**
     * List all active achievement / event certificate templates with resolved tech stack options (cached for speed).
     */
    public function templates(CuratedCatalog $catalog): JsonResponse
    {
        $templates = Cache::remember(CertificateTemplate::CACHE_KEY, 3600, function () use ($catalog) {
            return CertificateTemplate::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->map(fn (CertificateTemplate $tpl) => $tpl->apiPayload($catalog))
                ->values()
                ->all();
        });

        return response()->json([
            'templates' => $templates,
            'categories' => collect(Certificate::CATEGORIES)
                ->map(fn (string $label, string $code) => ['code' => $code, 'label' => $label])
                ->values(),
        ]);
    }

    /**
     * Create a new reusable achievement / event certificate template.
     */
    public function storeTemplate(Request $request, CuratedCatalog $catalog): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'category' => ['required', 'string', Rule::in(array_keys(Certificate::CATEGORIES))],
            'icon' => ['nullable', 'string', 'max:40'],
            'badge_color' => ['nullable', 'string', 'max:24'],
            'requires_tech_stack' => ['boolean'],
            'tech_stack_label' => ['nullable', 'string', 'max:80'],
            'tech_stack_options' => ['nullable', 'array', 'max:50'],
            'tech_stack_options.*' => ['string', 'max:80'],
            'title_template' => ['required', 'string', 'max:200'],
            'program_template' => ['nullable', 'string', 'max:160'],
            'description_template' => ['nullable', 'string', 'max:1000'],
            'default_grade_or_score' => ['nullable', 'string', 'max:60'],
        ]);

        $baseSlug = Str::slug($validated['name']) ?: 'custom-achievement';
        $slug = $baseSlug;
        $suffix = 2;
        while (CertificateTemplate::query()->where('slug', $slug)->exists()) {
            $slug = $baseSlug.'-'.$suffix++;
        }

        $nextOrder = ((int) CertificateTemplate::query()->max('sort_order')) + 10;
        $requiresStack = (bool) ($validated['requires_tech_stack'] ?? false);
        $options = collect($validated['tech_stack_options'] ?? [])
            ->map(fn ($v) => trim((string) $v))
            ->filter()
            ->unique()
            ->values()
            ->all();

        $template = CertificateTemplate::create([
            'slug' => $slug,
            'name' => trim($validated['name']),
            'category' => $validated['category'],
            'icon' => $validated['icon'] ?: 'Award',
            'badge_color' => $validated['badge_color'] ?: 'indigo',
            'requires_tech_stack' => $requiresStack,
            'tech_stack_label' => $requiresStack ? (trim((string) ($validated['tech_stack_label'] ?? '')) ?: 'Select Tech Stack / Track') : null,
            'tech_stack_source' => $requiresStack ? 'custom_list' : null,
            'tech_stack_options' => $requiresStack && $options !== [] ? $options : null,
            'title_template' => trim($validated['title_template']),
            'program_template' => isset($validated['program_template']) && trim($validated['program_template']) !== '' ? trim($validated['program_template']) : null,
            'description_template' => isset($validated['description_template']) && trim($validated['description_template']) !== '' ? trim($validated['description_template']) : null,
            'default_grade_or_score' => isset($validated['default_grade_or_score']) && trim($validated['default_grade_or_score']) !== '' ? trim($validated['default_grade_or_score']) : null,
            'is_active' => true,
            'sort_order' => $nextOrder,
        ]);

        CertificateTemplate::flushCache();

        ActivityLog::record($request->user(), 'Created certificate achievement template', 'CertificateTemplate', $template->slug, [
            'template_id' => $template->id,
            'name' => $template->name,
        ]);

        return response()->json(['template' => $template->apiPayload($catalog)], 201);
    }

    /**
     * Delete any achievement certificate template (existing issued certificates stay intact via nullOnDelete).
     */
    public function destroyTemplate(Request $request, CertificateTemplate $template): JsonResponse
    {
        $id = $template->id;
        $slug = $template->slug;
        $name = $template->name;

        $template->delete();
        CertificateTemplate::flushCache();

        ActivityLog::record($request->user(), 'Deleted certificate achievement template', 'CertificateTemplate', $slug, [
            'template_id' => $id,
            'name' => $name,
        ]);

        return response()->json(['ok' => true, 'deleted_id' => $id]);
    }

    /**
     * Export filtered certificates as CSV for HR / TPO reporting.
     */
    public function export(Request $request): StreamedResponse
    {
        $query = Certificate::query()->latest('id');

        if ($search = trim((string) $request->query('search', ''))) {
            $norm = CertificateService::normalizeCode($search);
            $query->where(function ($q) use ($search, $norm) {
                $q->where('certificate_code', 'like', "%{$norm}%")
                    ->orWhere('recipient_aptrun_id', 'like', "%{$norm}%")
                    ->orWhere('recipient_name', 'like', "%{$search}%")
                    ->orWhere('recipient_email', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
                    ->orWhere('program_name', 'like', "%{$search}%")
                    ->orWhere('tech_stack', 'like', "%{$search}%");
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

        $filename = 'aptrun-certificates-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($query) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Certificate ID',
                'Recipient Name',
                'AptRun User ID',
                'Email',
                'College',
                'Category',
                'Title',
                'Tech Stack',
                'Program / Event',
                'Grade / Score',
                'Status',
                'Issued Date',
                'Notified At',
                'Emailed At',
            ]);

            $query->chunk(250, function ($certs) use ($handle) {
                foreach ($certs as $c) {
                    fputcsv($handle, [
                        $c->certificate_code,
                        $c->recipient_name,
                        $c->recipient_aptrun_id,
                        $c->recipient_email,
                        $c->college_name,
                        $c->categoryLabel(),
                        $c->title,
                        $c->tech_stack,
                        $c->program_name,
                        $c->grade_or_score,
                        $c->effectiveStatus(),
                        $c->issued_at?->toDateString(),
                        $c->notified_at?->toIso8601String(),
                        $c->emailed_at?->toIso8601String(),
                    ]);
                }
            });

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * One-click issue from an achievement template (e.g. Vault AI Interview + ReactJS).
     */
    public function quickIssue(Request $request, CertificateService $service): JsonResponse
    {
        $validated = $request->validate([
            'template_id' => ['required', 'integer', 'exists:certificate_templates,id'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'user_ids' => ['nullable', 'array', 'min:1', 'max:200'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'aptrun_id' => ['nullable', 'string', 'max:32'],
            'recipient_name' => ['nullable', 'string', 'max:255'],
            'recipient_email' => ['nullable', 'email', 'max:255'],
            'college_name' => ['nullable', 'string', 'max:255'],
            'tech_stack' => ['nullable', 'string', 'max:120'],
            'title' => ['nullable', 'string', 'max:200'],
            'program_name' => ['nullable', 'string', 'max:160'],
            'grade_or_score' => ['nullable', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:1000'],
            'issued_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date'],
            'notify' => ['nullable', 'boolean'],
        ]);

        $template = CertificateTemplate::query()->findOrFail($validated['template_id']);
        $techStack = trim((string) ($validated['tech_stack'] ?? ''));

        if ($template->requires_tech_stack && $techStack === '') {
            throw ValidationException::withMessages([
                'tech_stack' => [$template->tech_stack_label ? "{$template->tech_stack_label} is required for this achievement." : 'Please select a tech stack or track.'],
            ]);
        }

        $rendered = $template->renderFields(
            $techStack !== '' ? $techStack : null,
            $validated['grade_or_score'] ?? null,
            $validated['program_name'] ?? null,
            $validated['description'] ?? null,
        );

        $titleOverride = trim((string) ($validated['title'] ?? ''));

        $issuePayload = [
            'template_id' => $template->id,
            'category' => $template->category,
            'title' => $titleOverride !== '' ? $titleOverride : $rendered['title'],
            'program_name' => $rendered['program_name'],
            'tech_stack' => $techStack !== '' ? $techStack : null,
            'description' => $rendered['description'],
            'grade_or_score' => $rendered['grade_or_score'],
            'issued_at' => $validated['issued_at'] ?? null,
            'expires_at' => $validated['expires_at'] ?? null,
            'recipient_name' => $validated['recipient_name'] ?? null,
            'recipient_email' => $validated['recipient_email'] ?? null,
            'college_name' => $validated['college_name'] ?? null,
            'notify' => $validated['notify'] ?? true,
        ];

        $actor = $request->user();

        if (! empty($validated['user_ids'])) {
            $users = User::query()->with('college:id,name')->whereIn('id', $validated['user_ids'])->get();
            $issued = [];
            foreach ($users as $recipient) {
                $issued[] = $service->issue($issuePayload, $actor, $recipient)->load('issuer:id,name')->adminPayload();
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
            throw ValidationException::withMessages(['recipient_name' => ['Select an AptRun user or enter a recipient name.']]);
        }

        $cert = $service->issue($issuePayload, $actor, $recipient)->fresh('issuer:id,name');

        return response()->json([
            'certificate' => $cert->adminPayload(),
            'delivery' => [
                'notified' => $cert->notified_at !== null,
                'email_dispatched' => ($issuePayload['notify'] ?? true) && ! empty($cert->recipient_email),
                'recipient_email' => $cert->recipient_email,
            ],
        ], 201);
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
        $milestones->deliverNotificationAndEmail($certificate, syncEmail: true, isResend: true);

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
