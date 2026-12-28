<?php

namespace App\Services;

use App\Models\CampusPartner;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

/**
 * Single source of truth for the public /partners directory and landing marquee.
 * Returns ONLY partner colleges explicitly added and marked visible in `campus_partners`.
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
            $partners = [];

            if (Schema::hasTable('campus_partners')) {
                $rows = CampusPartner::query()
                    ->where('is_visible', true)
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->get();

                foreach ($rows as $row) {
                    $partners[] = [
                        'id' => $row->id,
                        'slug' => $row->slug,
                        'name' => $row->name,
                        'short_code' => $row->short_code,
                        'city' => $row->city,
                        'state' => $row->state,
                        'address' => $row->address ?: implode(', ', array_filter([$row->city, $row->state])) ?: 'India',
                        'collaboration_summary' => null,
                        'website' => $row->website,
                        'domain' => $this->extractDomain($row->website),
                        'logo_src' => $row->logo_url,
                        'logo_wide' => (bool) $row->logo_wide,
                        'photos' => [],
                        'is_mou' => true,
                        'is_active_campus' => false,
                        'show_on_landing' => (bool) $row->show_on_landing,
                        'students_count' => 0,
                    ];
                }
            }

            return [
                'partners' => $partners,
                'summary' => [
                    'total' => count($partners),
                    'mou_count' => count($partners),
                    'active_campus_count' => 0,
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
