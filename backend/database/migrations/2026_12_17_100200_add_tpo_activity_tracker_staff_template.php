<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('staff_role_templates')) {
            return;
        }

        $now = now();
        $slug = 'tpo_activity_tracker';
        $payload = [
            'name' => 'College TPO Live Tracker (Read-Only)',
            'description' => 'Strictly read-only live monitoring of partner colleges, TPO logins, password activation, live online TPO screens, and TPO sign-in history.',
            'role' => User::ROLE_ADMIN_INTERNAL,
            'is_read_only' => true,
            'permissions' => json_encode([User::PERM_SA_TPO_ACTIVITY]),
            'sort_order' => 2,
            'is_active' => true,
            'updated_at' => $now,
        ];

        $existing = DB::table('staff_role_templates')->where('slug', $slug)->first();
        if ($existing) {
            DB::table('staff_role_templates')->where('slug', $slug)->update($payload);
        } else {
            DB::table('staff_role_templates')->insert($payload + [
                'slug' => $slug,
                'created_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('staff_role_templates')) {
            DB::table('staff_role_templates')->where('slug', 'tpo_activity_tracker')->delete();
        }
    }
};
