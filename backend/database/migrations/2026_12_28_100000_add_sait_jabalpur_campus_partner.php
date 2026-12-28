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
                    $q->whereRaw('UPPER(TRIM(short_code)) = ?', ['SAIT'])
                        ->orWhereRaw('LOWER(TRIM(name)) = ?', ['st. aloysius institute of technology'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%st. aloysius%'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%aloysius institute of technology%']);
                })
                ->orderBy('id')
                ->first();
        }

        $existing = DB::table('campus_partners')
            ->where(function ($q) use ($matchedCollege) {
                $q->where('slug', 'st-aloysius-jabalpur')
                    ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%st. aloysius%']);
                if ($matchedCollege) {
                    $q->orWhere('college_id', $matchedCollege->id);
                }
            })
            ->first();

        $now = now()->toDateTimeString();

        if ($existing) {
            $updates = [
                'logo_url' => '/images/partners/sait-jabalpur.png',
                'logo_wide' => true,
                'website' => $existing->website ?: 'https://saitjbp.in/',
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'updated_at' => $now,
            ];
            if (! $existing->college_id && $matchedCollege) {
                $updates['college_id'] = $matchedCollege->id;
            }
            if (! $existing->short_code) {
                $updates['short_code'] = $matchedCollege?->short_code ?: 'SAIT';
            }

            DB::table('campus_partners')
                ->where('id', $existing->id)
                ->update($updates);
        } else {
            DB::table('campus_partners')->insert([
                'college_id' => $matchedCollege?->id,
                'slug' => 'st-aloysius-jabalpur',
                'name' => $matchedCollege?->name ?: 'St. Aloysius Institute of Technology',
                'short_code' => $matchedCollege?->short_code ?: 'SAIT',
                'city' => $matchedCollege?->city ?: 'Jabalpur',
                'state' => $matchedCollege?->state ?: 'Madhya Pradesh',
                'address' => 'Gaur Bridge, Mandla Road, Jabalpur, Madhya Pradesh - 482020, India',
                'website' => 'https://saitjbp.in/',
                'logo_url' => '/images/partners/sait-jabalpur.png',
                'logo_wide' => true,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 8,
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
            ->where('slug', 'st-aloysius-jabalpur')
            ->delete();

        Cache::forget('public:campus-partners:v1');
    }
};
