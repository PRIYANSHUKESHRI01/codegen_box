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
                    $q->whereRaw('UPPER(TRIM(short_code)) = ?', ['MIT'])
                        ->orWhereRaw('LOWER(TRIM(name)) = ?', ['maharashtra institute of technology'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%maharashtra institute of technology%'])
                        ->orWhereRaw('LOWER(TRIM(name)) = ?', ['mit pune']);
                })
                ->orderBy('id')
                ->first();
        }

        $existing = DB::table('campus_partners')
            ->where(function ($q) use ($matchedCollege) {
                $q->where('slug', 'mit-pune')
                    ->orWhereRaw('LOWER(TRIM(name)) = ?', ['maharashtra institute of technology']);
                if ($matchedCollege) {
                    $q->orWhere('college_id', $matchedCollege->id);
                }
            })
            ->first();

        $now = now()->toDateTimeString();

        if ($existing) {
            $updates = [
                'logo_url' => '/images/partners/mit-pune.png',
                'logo_wide' => false,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'updated_at' => $now,
            ];
            if (! $existing->college_id && $matchedCollege) {
                $updates['college_id'] = $matchedCollege->id;
            }
            if (! $existing->short_code) {
                $updates['short_code'] = $matchedCollege?->short_code ?: 'MIT';
            }

            DB::table('campus_partners')
                ->where('id', $existing->id)
                ->update($updates);
        } else {
            $city = $matchedCollege?->city ?: 'Pune';
            $state = $matchedCollege?->state ?: 'Maharashtra';

            DB::table('campus_partners')->insert([
                'college_id' => $matchedCollege?->id,
                'slug' => 'mit-pune',
                'name' => $matchedCollege?->name ?: 'Maharashtra Institute of Technology',
                'short_code' => $matchedCollege?->short_code ?: 'MIT',
                'city' => $city,
                'state' => $state,
                'address' => 'Paud Road, Kothrud, Pune - 411038 (Maharashtra), India',
                'website' => null,
                'logo_url' => '/images/partners/mit-pune.png',
                'logo_wide' => false,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 4,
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
            ->where('slug', 'mit-pune')
            ->where('logo_url', '/images/partners/mit-pune.png')
            ->delete();

        Cache::forget('public:campus-partners:v1');
    }
};
