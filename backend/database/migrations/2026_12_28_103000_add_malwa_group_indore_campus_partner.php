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
                    $q->whereRaw('LOWER(TRIM(name)) = ?', ['malwa group of institutions'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%malwa group of institutions%'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%malwa institute%']);
                })
                ->orderBy('id')
                ->first();
        }

        $existing = DB::table('campus_partners')
            ->where(function ($q) use ($matchedCollege) {
                $q->where('slug', 'malwa-group-indore')
                    ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%malwa group of institutions%']);
                if ($matchedCollege) {
                    $q->orWhere('college_id', $matchedCollege->id);
                }
            })
            ->first();

        $now = now()->toDateTimeString();

        if ($existing) {
            $updates = [
                'logo_url' => '/images/partners/mgi-indore.png',
                'logo_wide' => true,
                'website' => $existing->website ?: 'https://mgiindore.com/',
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'updated_at' => $now,
            ];
            if (! $existing->college_id && $matchedCollege) {
                $updates['college_id'] = $matchedCollege->id;
            }
            if (! $existing->short_code) {
                $updates['short_code'] = $matchedCollege?->short_code ?: 'MGI';
            }

            DB::table('campus_partners')
                ->where('id', $existing->id)
                ->update($updates);
        } else {
            DB::table('campus_partners')->insert([
                'college_id' => $matchedCollege?->id,
                'slug' => 'malwa-group-indore',
                'name' => $matchedCollege?->name ?: 'Malwa Group of Institutions',
                'short_code' => $matchedCollege?->short_code ?: 'MGI',
                'city' => $matchedCollege?->city ?: 'Indore',
                'state' => $matchedCollege?->state ?: 'Madhya Pradesh',
                'address' => 'Sanwer Road, Indore, Madhya Pradesh - 452001, India',
                'website' => 'https://mgiindore.com/',
                'logo_url' => '/images/partners/mgi-indore.png',
                'logo_wide' => true,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 9,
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
            ->where('slug', 'malwa-group-indore')
            ->delete();

        Cache::forget('public:campus-partners:v1');
    }
};
