<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CampusPartner;
use App\Models\College;
use App\Models\User;
use App\Services\PublicCampusPartnersService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SuperAdminCampusPartnerController extends Controller
{
    public function index(PublicCampusPartnersService $service): JsonResponse
    {
        $custom = CampusPartner::query()
            ->with(['college:id,name,short_code'])
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $colleges = College::query()
            ->where('is_active', true)
            ->withCount(['users as students_count' => fn ($q) => $q->where('role', User::ROLE_USER)->where('is_blocked', false)])
            ->orderByDesc('students_count')
            ->orderBy('name')
            ->get(['id', 'name', 'short_code', 'city', 'state', 'show_as_public_partner']);

        $studentsByCollegeId = $colleges->pluck('students_count', 'id');
        $linkedCollegeIds = $custom->pluck('college_id')->filter()->values()->all();

        $customPayload = $custom->map(function (CampusPartner $p) use ($studentsByCollegeId) {
            $count = $p->college_id ? (int) ($studentsByCollegeId[$p->college_id] ?? 0) : 0;

            return [
                'id' => $p->id,
                'college_id' => $p->college_id,
                'slug' => $p->slug,
                'name' => $p->name,
                'short_code' => $p->short_code,
                'city' => $p->city,
                'state' => $p->state,
                'address' => $p->address,
                'collaboration_summary' => $p->collaboration_summary,
                'website' => $p->website,
                'logo_url' => $p->logo_url,
                'logo_wide' => (bool) $p->logo_wide,
                'gallery_photos' => $this->normalizePhotos($p->gallery_photos),
                'is_mou' => (bool) $p->is_mou,
                'is_visible' => (bool) $p->is_visible,
                'show_on_landing' => (bool) $p->show_on_landing,
                'sort_order' => (int) $p->sort_order,
                'students_count' => $count,
            ];
        })->values();

        $onboardedPayload = $colleges
            ->filter(fn (College $c) => ! preg_match('/^(test|demo|sample|dummy)\b/i', trim((string) $c->name)))
            ->map(function (College $c) use ($linkedCollegeIds) {
                $count = (int) $c->students_count;

                return [
                    'id' => $c->id,
                    'name' => $c->name,
                    'short_code' => $c->short_code,
                    'city' => $c->city,
                    'state' => $c->state,
                    'students_count' => $count,
                    'eligible_by_students' => $count >= 1,
                    'show_as_public_partner' => (bool) $c->show_as_public_partner,
                    'is_linked_custom' => in_array($c->id, $linkedCollegeIds, true),
                ];
            })
            ->values();

        return response()->json([
            'custom_partners' => $customPayload,
            'onboarded_colleges' => $onboardedPayload,
            'public_preview' => $service->publicPayload(),
        ]);
    }

    public function store(Request $request, PublicCampusPartnersService $service): JsonResponse
    {
        $validated = $this->validatePartner($request);
        $logoUrl = $this->resolveLogo($request, $validated['logo_url'] ?? null);

        $baseSlug = Str::slug($validated['name']) ?: 'partner';
        $slug = $baseSlug;
        $i = 1;
        while (CampusPartner::where('slug', $slug)->exists()) {
            $slug = "{$baseSlug}-{$i}";
            $i++;
        }

        $attrs = [
            'college_id' => $validated['college_id'] ?? null,
            'slug' => $slug,
            'name' => trim($validated['name']),
            'short_code' => isset($validated['short_code']) ? strtoupper(trim($validated['short_code'])) : null,
            'city' => $validated['city'] ?? null,
            'state' => $validated['state'] ?? null,
            'address' => $validated['address'] ?? null,
            'website' => $validated['website'] ?? null,
            'logo_url' => $logoUrl,
            'logo_wide' => (bool) ($validated['logo_wide'] ?? false),
            'is_mou' => (bool) ($validated['is_mou'] ?? true),
            'is_visible' => (bool) ($validated['is_visible'] ?? true),
            'show_on_landing' => (bool) ($validated['show_on_landing'] ?? true),
            'sort_order' => (int) ($validated['sort_order'] ?? ((int) CampusPartner::max('sort_order') + 1)),
        ];

        if (Schema::hasColumn('campus_partners', 'collaboration_summary')) {
            $attrs['collaboration_summary'] = isset($validated['collaboration_summary']) && trim((string) $validated['collaboration_summary']) !== ''
                ? trim((string) $validated['collaboration_summary'])
                : null;
        }
        if (Schema::hasColumn('campus_partners', 'gallery_photos')) {
            $attrs['gallery_photos'] = $this->resolveGalleryPhotos($request, []);
        }

        $partner = CampusPartner::create($attrs);

        PublicCampusPartnersService::invalidateCache();
        ActivityLog::record($request->user(), 'Added campus partner', CampusPartner::class, $partner->name);

        return $this->index($service)->setStatusCode(201);
    }

    public function update(Request $request, CampusPartner $campusPartner, PublicCampusPartnersService $service): JsonResponse
    {
        $validated = $this->validatePartner($request, updating: true);

        $updates = collect($validated)->except([
            'logo',
            'logo_url',
            'gallery_photos',
            'gallery_captions',
            'retained_gallery_photos',
        ])->all();
        if (array_key_exists('name', $updates)) {
            $updates['name'] = trim((string) $updates['name']);
        }
        if (array_key_exists('short_code', $updates)) {
            $updates['short_code'] = $updates['short_code'] ? strtoupper(trim((string) $updates['short_code'])) : null;
        }
        if (! Schema::hasColumn('campus_partners', 'collaboration_summary')) {
            unset($updates['collaboration_summary']);
        }

        if ($request->hasFile('logo') || array_key_exists('logo_url', $validated)) {
            $updates['logo_url'] = $this->resolveLogo($request, $validated['logo_url'] ?? $campusPartner->logo_url);
        }

        if (
            Schema::hasColumn('campus_partners', 'gallery_photos') &&
            ($request->hasFile('gallery_photos') || $request->exists('retained_gallery_photos'))
        ) {
            $updates['gallery_photos'] = $this->resolveGalleryPhotos(
                $request,
                is_array($campusPartner->gallery_photos) ? $campusPartner->gallery_photos : []
            );
        }

        $campusPartner->fill($updates)->save();

        PublicCampusPartnersService::invalidateCache();
        ActivityLog::record($request->user(), 'Updated campus partner', CampusPartner::class, $campusPartner->name);

        return $this->index($service);
    }

    public function destroy(Request $request, CampusPartner $campusPartner, PublicCampusPartnersService $service): JsonResponse
    {
        $name = $campusPartner->name;
        $campusPartner->delete();

        PublicCampusPartnersService::invalidateCache();
        ActivityLog::record($request->user(), 'Removed campus partner', CampusPartner::class, $name);

        return $this->index($service);
    }

    public function toggleCollegeVisibility(Request $request, College $college, PublicCampusPartnersService $service): JsonResponse
    {
        $validated = $request->validate([
            'show_as_public_partner' => ['sometimes', 'boolean'],
        ]);

        $next = array_key_exists('show_as_public_partner', $validated)
            ? (bool) $validated['show_as_public_partner']
            : ! (bool) $college->show_as_public_partner;

        $college->forceFill(['show_as_public_partner' => $next])->save();
        CampusPartner::where('college_id', $college->id)->update(['is_visible' => $next]);

        PublicCampusPartnersService::invalidateCache();
        ActivityLog::record(
            $request->user(),
            $next ? 'Shown college in Public Campus Partners' : 'Hidden college from Public Campus Partners',
            College::class,
            $college->name
        );

        return $this->index($service);
    }

    /**
     * Upload or update logo/website directly for an onboarded college by linking/creating
     * a CampusPartner record tied to its `college_id`.
     */
    public function upsertCollegePartner(Request $request, College $college, PublicCampusPartnersService $service): JsonResponse
    {
        $validated = $request->validate([
            'logo' => ['sometimes', 'nullable', 'file', 'mimes:png,jpg,jpeg,webp,svg', 'max:2048'],
            'logo_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'logo_wide' => ['sometimes', 'boolean'],
            'website' => ['sometimes', 'nullable', 'url', 'max:500'],
            'collaboration_summary' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'gallery_photos' => ['sometimes', 'array', 'max:15'],
            'gallery_photos.*' => ['file', 'mimes:png,jpg,jpeg,webp', 'max:4096'],
            'gallery_captions' => ['sometimes', 'array'],
            'gallery_captions.*' => ['nullable', 'string', 'max:180'],
            'retained_gallery_photos' => ['sometimes', 'nullable', 'string'],
            'is_mou' => ['sometimes', 'boolean'],
        ]);

        $partner = CampusPartner::where('college_id', $college->id)->first()
            ?? CampusPartner::whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim($college->name))])->first();
        $logoUrl = ($request->hasFile('logo') || array_key_exists('logo_url', $validated))
            ? $this->resolveLogo($request, $validated['logo_url'] ?? $partner?->logo_url)
            : $partner?->logo_url;

        $hasSummary = Schema::hasColumn('campus_partners', 'collaboration_summary');
        $hasGallery = Schema::hasColumn('campus_partners', 'gallery_photos');

        if (! $partner) {
            $baseSlug = Str::slug($college->name) ?: "campus-{$college->id}";
            $slug = $baseSlug;
            $i = 1;
            while (CampusPartner::where('slug', $slug)->exists()) {
                $slug = "{$baseSlug}-{$i}";
                $i++;
            }

            $locationParts = array_filter([trim((string) $college->city), trim((string) $college->state)]);
            $attrs = [
                'college_id' => $college->id,
                'slug' => $slug,
                'name' => $college->name,
                'short_code' => $college->short_code ? strtoupper(trim((string) $college->short_code)) : null,
                'city' => $college->city,
                'state' => $college->state,
                'address' => $locationParts !== [] ? implode(', ', $locationParts) . ', India' : null,
                'website' => $validated['website'] ?? null,
                'logo_url' => $logoUrl,
                'logo_wide' => (bool) ($validated['logo_wide'] ?? false),
                'is_mou' => (bool) ($validated['is_mou'] ?? false),
                'is_visible' => (bool) $college->show_as_public_partner,
                'show_on_landing' => true,
                'sort_order' => (int) CampusPartner::max('sort_order') + 1,
            ];
            if ($hasSummary) {
                $attrs['collaboration_summary'] = isset($validated['collaboration_summary']) && trim((string) $validated['collaboration_summary']) !== ''
                    ? trim((string) $validated['collaboration_summary'])
                    : null;
            }
            if ($hasGallery) {
                $attrs['gallery_photos'] = $this->resolveGalleryPhotos($request, []);
            }
            $partner = CampusPartner::create($attrs);
        } else {
            $updates = [];
            if (! $partner->college_id) {
                $updates['college_id'] = $college->id;
            }
            if ($logoUrl !== null || array_key_exists('logo_url', $validated) || $request->hasFile('logo')) {
                $updates['logo_url'] = $logoUrl;
            }
            if (array_key_exists('logo_wide', $validated)) {
                $updates['logo_wide'] = (bool) $validated['logo_wide'];
            }
            if (array_key_exists('website', $validated)) {
                $updates['website'] = $validated['website'] ?: null;
            }
            if ($hasSummary && array_key_exists('collaboration_summary', $validated)) {
                $updates['collaboration_summary'] = $validated['collaboration_summary']
                    ? trim((string) $validated['collaboration_summary'])
                    : null;
            }
            if ($hasGallery && ($request->hasFile('gallery_photos') || $request->exists('retained_gallery_photos'))) {
                $updates['gallery_photos'] = $this->resolveGalleryPhotos(
                    $request,
                    is_array($partner->gallery_photos) ? $partner->gallery_photos : []
                );
            }
            if (array_key_exists('is_mou', $validated)) {
                $updates['is_mou'] = (bool) $validated['is_mou'];
            }
            if ($updates !== []) {
                $partner->fill($updates)->save();
            }
        }

        PublicCampusPartnersService::invalidateCache();
        ActivityLog::record($request->user(), 'Updated onboarded college logo/details', College::class, $college->name);

        return $this->index($service);
    }

    /** @return array<string, mixed> */
    private function validatePartner(Request $request, bool $updating = false): array
    {
        return $request->validate([
            'college_id' => ['sometimes', 'nullable', 'integer', 'exists:colleges,id'],
            'name' => [$updating ? 'sometimes' : 'required', 'string', 'max:255'],
            'short_code' => ['sometimes', 'nullable', 'string', 'max:32'],
            'city' => ['sometimes', 'nullable', 'string', 'max:120'],
            'state' => ['sometimes', 'nullable', 'string', 'max:120'],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'collaboration_summary' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'website' => ['sometimes', 'nullable', 'url', 'max:500'],
            'logo_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'logo' => ['sometimes', 'nullable', 'file', 'mimes:png,jpg,jpeg,webp,svg', 'max:2048'],
            'logo_wide' => ['sometimes', 'boolean'],
            'gallery_photos' => ['sometimes', 'array', 'max:15'],
            'gallery_photos.*' => ['file', 'mimes:png,jpg,jpeg,webp', 'max:4096'],
            'gallery_captions' => ['sometimes', 'array'],
            'gallery_captions.*' => ['nullable', 'string', 'max:180'],
            'retained_gallery_photos' => ['sometimes', 'nullable', 'string'],
            'is_mou' => ['sometimes', 'boolean'],
            'is_visible' => ['sometimes', 'boolean'],
            'show_on_landing' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:9999'],
        ]);
    }

    private function resolveLogo(Request $request, ?string $fallbackUrl): ?string
    {
        if ($request->hasFile('logo')) {
            $path = $request->file('logo')->store('campus-partners', 'public');

            return '/api/public/partners/logo/' . basename($path);
        }

        $trimmed = $fallbackUrl !== null ? trim($fallbackUrl) : '';

        return $trimmed !== '' ? $trimmed : null;
    }

    /**
     * @param  mixed  $raw
     * @return list<array{url: string, caption: string|null}>
     */
    private function normalizePhotos(mixed $raw): array
    {
        if (! is_array($raw)) {
            return [];
        }

        $out = [];
        foreach ($raw as $item) {
            if (is_string($item) && trim($item) !== '') {
                $out[] = ['url' => trim($item), 'caption' => null];
            } elseif (is_array($item) && ! empty($item['url'])) {
                $caption = isset($item['caption']) && trim((string) $item['caption']) !== ''
                    ? trim((string) $item['caption'])
                    : null;
                $out[] = ['url' => trim((string) $item['url']), 'caption' => $caption];
            }
        }

        return $out;
    }

    /**
     * @param  array<int, mixed>  $existing
     * @return list<array{url: string, caption: string|null}>
     */
    private function resolveGalleryPhotos(Request $request, array $existing): array
    {
        $base = $this->normalizePhotos($existing);
        if ($request->exists('retained_gallery_photos')) {
            $decoded = json_decode((string) $request->input('retained_gallery_photos', '[]'), true);
            $base = is_array($decoded) ? $this->normalizePhotos($decoded) : [];
        }

        $files = $request->file('gallery_photos', []);
        if (! is_array($files)) {
            $files = $files ? [$files] : [];
        }
        $captions = $request->input('gallery_captions', []);
        if (! is_array($captions)) {
            $captions = [];
        }

        foreach (array_values($files) as $idx => $file) {
            if (! $file || ! $file->isValid()) {
                continue;
            }
            $storedPath = $file->store('campus-partners', 'public');
            $rawCaption = isset($captions[$idx]) ? trim((string) $captions[$idx]) : '';
            $base[] = [
                'url' => '/api/public/partners/logo/' . basename($storedPath),
                'caption' => $rawCaption !== '' ? $rawCaption : null,
            ];
        }

        return array_slice($base, 0, 15);
    }
}
