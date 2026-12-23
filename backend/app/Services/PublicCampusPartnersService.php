<?php

namespace App\Services;

use App\Models\CampusPartner;
use App\Models\College;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

/**
 * Single source of truth for the public /partners directory and landing marquee.
 * Combines curated MoU / manually managed CampusPartner entries (respecting `is_visible`)
 * with active onboarded colleges that have >= 1 non-blocked student imported (`show_as_public_partner = true`).
 */
class PublicCampusPartnersService
{
    public const CACHE_KEY = 'public:campus-partners:v1';

    public static function invalidateCache(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /** @return array{partners: list<array<string, mixed>>, summary: array{total: int, mou_count: int, active_campus_count: int}} */
    public function publicPayload(): array
    {
        return Cache::remember(self::CACHE_KEY, now()->addMinutes(5), function () {
            $hasColToggle = Schema::hasTable('colleges') && Schema::hasColumn('colleges', 'show_as_public_partner');
            $hasPartnersTable = Schema::hasTable('campus_partners');

            $dbCols = $hasColToggle
                ? College::query()
                    ->where('is_active', true)
                    ->withCount(['users as students_count' => fn ($q) => $q->where('role', User::ROLE_USER)->where('is_blocked', false)])
                    ->orderByDesc('students_count')
                    ->orderBy('name')
                    ->get(['id', 'name', 'short_code', 'city', 'state', 'show_as_public_partner'])
                : College::query()
                    ->where('is_active', true)
                    ->withCount(['users as students_count' => fn ($q) => $q->where('role', User::ROLE_USER)->where('is_blocked', false)])
                    ->orderByDesc('students_count')
                    ->orderBy('name')
                    ->get(['id', 'name', 'short_code', 'city', 'state']);

            $dbById = $dbCols->keyBy('id');
            $handledCollegeIds = [];
            $partners = [];

            if ($hasPartnersTable) {
                $customRows = CampusPartner::query()
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->get();

                foreach ($customRows as $row) {
                    $matchedCollege = $row->college_id ? $dbById->get($row->college_id) : null;
                    if (! $matchedCollege) {
                        $lowerName = mb_strtolower(trim($row->name));
                        $matchedCollege = $dbCols->first(fn (College $c) => mb_strtolower(trim($c->name)) === $lowerName);
                    }

                    if ($matchedCollege) {
                        $handledCollegeIds[] = $matchedCollege->id;
                    }

                    if (! $row->is_visible) {
                        continue;
                    }

                    $photos = collect(is_array($row->gallery_photos) ? $row->gallery_photos : [])
                        ->map(function ($item) {
                            if (is_string($item)) {
                                $u = trim($item);
                                return $u !== '' ? ['url' => $u, 'caption' => null] : null;
                            }
                            if (is_array($item) && ! empty($item['url'])) {
                                $cap = isset($item['caption']) ? trim((string) $item['caption']) : '';
                                return [
                                    'url' => trim((string) $item['url']),
                                    'caption' => $cap !== '' ? $cap : null,
                                ];
                            }
                            return null;
                        })
                        ->filter()
                        ->values()
                        ->all();

                    $studentsCount = $matchedCollege ? (int) $matchedCollege->students_count : 0;
                    $partners[] = [
                        'id' => $row->id,
                        'slug' => $row->slug,
                        'name' => $row->name,
                        'short_code' => $row->short_code,
                        'city' => $row->city,
                        'state' => $row->state,
                        'address' => $row->address ?: implode(', ', array_filter([$row->city, $row->state])) ?: 'India',
                        'collaboration_summary' => $row->collaboration_summary ? trim((string) $row->collaboration_summary) : null,
                        'website' => $row->website,
                        'domain' => $this->extractDomain($row->website),
                        'logo_src' => $row->logo_url,
                        'logo_wide' => (bool) $row->logo_wide,
                        'photos' => $photos,
                        'is_mou' => (bool) $row->is_mou,
                        'is_active_campus' => $studentsCount > 0,
                        'show_on_landing' => (bool) $row->show_on_landing,
                        'students_count' => $studentsCount,
                    ];
                }
            }

            foreach ($dbCols as $c) {
                if (in_array($c->id, $handledCollegeIds, true)) {
                    continue;
                }
                if ($hasColToggle && ! $c->show_as_public_partner) {
                    continue;
                }
                if ((int) $c->students_count <= 0) {
                    continue;
                }

                $trimmed = trim((string) $c->name);
                if ($trimmed === '' || preg_match('/^(test|demo|sample|dummy)\b/i', $trimmed)) {
                    continue;
                }

                $locationParts = array_filter([trim((string) $c->city), trim((string) $c->state)]);
                $partners[] = [
                    'id' => null,
                    'slug' => 'campus-' . $c->id,
                    'name' => $trimmed,
                    'short_code' => $c->short_code ? strtoupper(trim((string) $c->short_code)) : null,
                    'city' => $c->city ? trim((string) $c->city) : null,
                    'state' => $c->state ? trim((string) $c->state) : null,
                    'address' => $locationParts !== [] ? implode(', ', $locationParts) . ', India' : 'Verified AptRun Partner Campus',
                    'collaboration_summary' => null,
                    'website' => null,
                    'domain' => null,
                    'logo_src' => null,
                    'logo_wide' => false,
                    'photos' => [],
                    'is_mou' => false,
                    'is_active_campus' => true,
                    'show_on_landing' => true,
                    'students_count' => (int) $c->students_count,
                ];
            }

            return [
                'partners' => $partners,
                'summary' => [
                    'total' => count($partners),
                    'mou_count' => count(array_filter($partners, fn ($p) => $p['is_mou'])),
                    'active_campus_count' => count(array_filter($partners, fn ($p) => $p['is_active_campus'])),
                ],
            ];
        });
    }

    public function extractDomain(?string $url): ?string
    {
        if (! $url) {
            return null;
        }
        $host = parse_url($url, PHP_URL_HOST);
        if (! is_string($host) || $host === '') {
            return null;
        }

        return preg_replace('/^www\./i', '', $host);
    }
}
