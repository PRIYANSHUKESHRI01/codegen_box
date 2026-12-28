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
                    $q->whereRaw('UPPER(TRIM(short_code)) = ?', ['BSIOTR'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%bsiotr%'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%bhivarabai sawant%']);
                })
                ->orderBy('id')
                ->first();
        }

        $existing = DB::table('campus_partners')
            ->where(function ($q) use ($matchedCollege) {
                $q->where('slug', 'jspm-bsiotr-pune')
                    ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%bsiotr%'])
                    ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%bhivarabai sawant%']);
                if ($matchedCollege) {
                    $q->orWhere('college_id', $matchedCollege->id);
                }
            })
            ->first();

        $now = now()->toDateTimeString();

        if ($existing) {
            $updates = [
                'logo_url' => '/images/partners/jspm-bsiotr.png',
                'logo_wide' => false,
                'website' => $existing->website ?: 'https://jspmbsiotr.edu.in/',
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'updated_at' => $now,
            ];
            if (! $existing->college_id && $matchedCollege) {
                $updates['college_id'] = $matchedCollege->id;
            }
            if (! $existing->short_code) {
                $updates['short_code'] = $matchedCollege?->short_code ?: 'BSIOTR';
            }

            DB::table('campus_partners')
                ->where('id', $existing->id)
                ->update($updates);
        } else {
            DB::table('campus_partners')->insert([
                'college_id' => $matchedCollege?->id,
                'slug' => 'jspm-bsiotr-pune',
                'name' => $matchedCollege?->name ?: "JSPM's Bhivarabai Sawant Institute of Technology & Research",
                'short_code' => $matchedCollege?->short_code ?: 'BSIOTR',
                'city' => $matchedCollege?->city ?: 'Pune',
                'state' => $matchedCollege?->state ?: 'Maharashtra',
                'address' => 'Gate No. 720/2, Nagar Road, Wagholi, Pune, Maharashtra - 412207, India',
                'website' => 'https://jspmbsiotr.edu.in/',
                'logo_url' => '/images/partners/jspm-bsiotr.png',
                'logo_wide' => false,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 11,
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
            ->where('slug', 'jspm-bsiotr-pune')
            ->delete();

        Cache::forget('public:campus-partners:v1');
    }
};
