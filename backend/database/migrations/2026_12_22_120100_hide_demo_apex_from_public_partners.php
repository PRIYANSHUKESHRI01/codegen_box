<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('colleges') && Schema::hasColumn('colleges', 'show_as_public_partner')) {
            DB::table('colleges')
                ->where(function ($q) {
                    $q->where('short_code', 'APEX')
                        ->orWhere('name', 'Apex Institute of Technology & Research');
                })
                ->update(['show_as_public_partner' => false]);

            Cache::forget('public:campus-partners:v1');
        }
    }

    public function down(): void
    {
        // Reversible only via SuperAdmin UI toggle
    }
};
