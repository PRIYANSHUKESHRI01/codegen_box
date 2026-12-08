<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('colleges') && ! Schema::hasColumn('colleges', 'tpo_push_mail_enabled')) {
            Schema::table('colleges', function (Blueprint $table) {
                $table->boolean('tpo_push_mail_enabled')->default(true)->after('is_active');
            });
        }

        if (Schema::hasTable('feature_flags')) {
            $exists = DB::table('feature_flags')->where('key', 'tpo-login-push-mail')->exists();
            if (! $exists) {
                $now = now();
                DB::table('feature_flags')->insert([
                    'key' => 'tpo-login-push-mail',
                    'name' => 'TPO Auto Push Mail (24h–7d)',
                    'description' => 'Automatically emails onboarded college TPOs every 24 hours if they have not logged in and set their permanent password, stopping automatically after 7 days.',
                    'category' => 'Campus Onboarding',
                    'enabled' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('colleges') && Schema::hasColumn('colleges', 'tpo_push_mail_enabled')) {
            Schema::table('colleges', function (Blueprint $table) {
                $table->dropColumn('tpo_push_mail_enabled');
            });
        }

        if (Schema::hasTable('feature_flags')) {
            DB::table('feature_flags')->where('key', 'tpo-login-push-mail')->delete();
        }
    }
};
