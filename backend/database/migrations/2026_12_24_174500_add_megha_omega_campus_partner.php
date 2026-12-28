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
                    $q->whereRaw('UPPER(TRIM(short_code)) IN (?, ?)', ['MOGI', 'MOI'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%megha & omega%'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%megha and omega%'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%megha omega%'])
                        ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%megha institute of engineering%']);
                })
                ->orderBy('id')
                ->first();
        }

        $existing = DB::table('campus_partners')
            ->where(function ($q) use ($matchedCollege) {
                $q->where('slug', 'megha-omega-hyderabad')
                    ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%megha & omega%'])
                    ->orWhereRaw('LOWER(TRIM(name)) LIKE ?', ['%megha and omega%']);
                if ($matchedCollege) {
                    $q->orWhere('college_id', $matchedCollege->id);
                }
            })
            ->first();

        $now = now()->toDateTimeString();

        if ($existing) {
            $updates = [
                'logo_url' => '/images/partners/megha-omega.png',
                'logo_wide' => false,
                'website' => $existing->website ?: 'https://meghaomegagroup.org/',
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'updated_at' => $now,
            ];
            if (! $existing->college_id && $matchedCollege) {
                $updates['college_id'] = $matchedCollege->id;
            }
            if (! $existing->short_code) {
                $updates['short_code'] = $matchedCollege?->short_code ?: 'MOGI';
            }

            DB::table('campus_partners')
                ->where('id', $existing->id)
                ->update($updates);
        } else {
            DB::table('campus_partners')->insert([
                'college_id' => $matchedCollege?->id,
                'slug' => 'megha-omega-hyderabad',
                'name' => $matchedCollege?->name ?: 'Megha & Omega Group of Institutions',
                'short_code' => $matchedCollege?->short_code ?: 'MOGI',
                'city' => $matchedCollege?->city ?: 'Hyderabad',
                'state' => $matchedCollege?->state ?: 'Telangana',
                'address' => 'Habsiguda, Ramanthapur, Boduppal & Ghatkesar, Hyderabad, Telangana, India',
                'website' => 'https://meghaomegagroup.org/',
                'logo_url' => '/images/partners/megha-omega.png',
                'logo_wide' => false,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 6,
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
            ->where('slug', 'megha-omega-hyderabad')
            ->where('logo_url', '/images/partners/megha-omega.png')
            ->delete();

        Cache::forget('public:campus-partners:v1');
    }
};
