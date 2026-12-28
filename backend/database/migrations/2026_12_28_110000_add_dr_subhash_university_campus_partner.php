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
                    $q->whereRaw('UPPER(TRIM(short_code)) = ?', ['DSU'])
                        ->orWhereRaw('LOWER(TRIM(name)) = ?', ['dr. subhash university'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%dr. subhash%'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%subhash university%']);
                })
                ->orderBy('id')
                ->first();
        }

        $existing = DB::table('campus_partners')
            ->where(function ($q) use ($matchedCollege) {
                $q->where('slug', 'dr-subhash-university-junagadh')
                    ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%dr. subhash%']);
                if ($matchedCollege) {
                    $q->orWhere('college_id', $matchedCollege->id);
                }
            })
            ->first();

        $now = now()->toDateTimeString();

        if ($existing) {
            $updates = [
                'logo_url' => '/images/partners/dsu-junagadh.svg',
                'logo_wide' => true,
                'website' => $existing->website ?: 'https://dsuni.ac.in/',
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'updated_at' => $now,
            ];
            if (! $existing->college_id && $matchedCollege) {
                $updates['college_id'] = $matchedCollege->id;
            }
            if (! $existing->short_code) {
                $updates['short_code'] = $matchedCollege?->short_code ?: 'DSU';
            }

            DB::table('campus_partners')
                ->where('id', $existing->id)
                ->update($updates);
        } else {
            DB::table('campus_partners')->insert([
                'college_id' => $matchedCollege?->id,
                'slug' => 'dr-subhash-university-junagadh',
                'name' => $matchedCollege?->name ?: 'Dr. Subhash University',
                'short_code' => $matchedCollege?->short_code ?: 'DSU',
                'city' => $matchedCollege?->city ?: 'Junagadh',
                'state' => $matchedCollege?->state ?: 'Gujarat',
                'address' => 'Dr. Subhash Road, Near Khamdhrol Railway Crossing, Junagadh, Gujarat - 362001, India',
                'website' => 'https://dsuni.ac.in/',
                'logo_url' => '/images/partners/dsu-junagadh.svg',
                'logo_wide' => true,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 10,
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
            ->where('slug', 'dr-subhash-university-junagadh')
            ->delete();

        Cache::forget('public:campus-partners:v1');
    }
};
