<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('campus_partners')) {
            return;
        }

        $matchedCollege = null;
        if (Schema::hasTable('colleges')) {
            $matchedCollege = DB::table('colleges')
                ->where(function ($q) {
                    $q->whereRaw('UPPER(TRIM(short_code)) = ?', ['EU'])
                        ->orWhereRaw('LOWER(TRIM(name)) = ?', ['eternal university'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%eternal university%']);
                })
                ->orderBy('id')
                ->first();
        }

        $existing = DB::table('campus_partners')
            ->where(function ($q) use ($matchedCollege) {
                $q->where('slug', 'eternal-university-baru-sahib')
                    ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%eternal university%']);
                if ($matchedCollege) {
                    $q->orWhere('college_id', $matchedCollege->id);
                }
            })
            ->first();

        $now = now()->toDateTimeString();

        if ($existing) {
            $updates = [
                'logo_url' => '/images/partners/eternal-university.png',
                'logo_wide' => false,
                'website' => $existing->website ?: 'https://eternaluniversity.edu.in/',
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'updated_at' => $now,
            ];
            if (! $existing->college_id && $matchedCollege) {
                $updates['college_id'] = $matchedCollege->id;
            }
            if (! $existing->short_code) {
                $updates['short_code'] = $matchedCollege?->short_code ?: 'EU';
            }

            DB::table('campus_partners')
                ->where('id', $existing->id)
                ->update($updates);
        } else {
            DB::table('campus_partners')->insert([
                'college_id' => $matchedCollege?->id,
                'slug' => 'eternal-university-baru-sahib',
                'name' => $matchedCollege?->name ?: 'Eternal University',
                'short_code' => $matchedCollege?->short_code ?: 'EU',
                'city' => $matchedCollege?->city ?: 'Baru Sahib',
                'state' => $matchedCollege?->state ?: 'Himachal Pradesh',
                'address' => 'Baru Sahib, Distt. Sirmour, Himachal Pradesh - 173101, India',
                'website' => 'https://eternaluniversity.edu.in/',
                'logo_url' => '/images/partners/eternal-university.png',
                'logo_wide' => false,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 7,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        Cache::forget('public:campus-partners:v1');
    }

    public function down(): void
    {
        if (! Schema::hasTable('campus_partners')) {
            return;
        }

        DB::table('campus_partners')
            ->where('slug', 'eternal-university-baru-sahib')
            ->where('logo_url', '/images/partners/eternal-university.png')
            ->delete();

        Cache::forget('public:campus-partners:v1');
    }
};
