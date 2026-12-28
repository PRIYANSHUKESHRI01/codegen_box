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
                    $q->whereRaw('UPPER(TRIM(short_code)) = ?', ['HITAM'])
                        ->orWhereRaw('LOWER(TRIM(name)) = ?', ['hyderabad institute of technology and management'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%hyderabad institute of technology and management%']);
                })
                ->orderBy('id')
                ->first();
        }

        $existing = DB::table('campus_partners')
            ->where(function ($q) use ($matchedCollege) {
                $q->where('slug', 'hitam-hyderabad')
                    ->orWhereRaw('LOWER(TRIM(name)) = ?', ['hyderabad institute of technology and management']);
                if ($matchedCollege) {
                    $q->orWhere('college_id', $matchedCollege->id);
                }
            })
            ->first();

        $now = now()->toDateTimeString();

        if ($existing) {
            $updates = [
                'logo_url' => '/images/partners/hitam.png',
                'logo_wide' => false,
                'website' => $existing->website ?: 'https://hitam.org/',
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'updated_at' => $now,
            ];
            if (! $existing->college_id && $matchedCollege) {
                $updates['college_id'] = $matchedCollege->id;
            }
            if (! $existing->short_code) {
                $updates['short_code'] = $matchedCollege?->short_code ?: 'HITAM';
            }

            DB::table('campus_partners')
                ->where('id', $existing->id)
                ->update($updates);
        } else {
            DB::table('campus_partners')->insert([
                'college_id' => $matchedCollege?->id,
                'slug' => 'hitam-hyderabad',
                'name' => $matchedCollege?->name ?: 'Hyderabad Institute of Technology and Management',
                'short_code' => $matchedCollege?->short_code ?: 'HITAM',
                'city' => $matchedCollege?->city ?: 'Hyderabad',
                'state' => $matchedCollege?->state ?: 'Telangana',
                'address' => 'Gowdavelly, Medchal, Medchal-Malkajgiri (Dist.), Telangana - 501401, India',
                'website' => 'https://hitam.org/',
                'logo_url' => '/images/partners/hitam.png',
                'logo_wide' => false,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 5,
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
            ->where('slug', 'hitam-hyderabad')
            ->where('logo_url', '/images/partners/hitam.png')
            ->delete();

        Cache::forget('public:campus-partners:v1');
    }
};
