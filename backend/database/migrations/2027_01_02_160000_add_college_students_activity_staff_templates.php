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
        $templates = [
            [
                'slug' => 'college_students_tracker',
                'name' => 'College Students Live Tracker (Read-Only)',
                'description' => 'Read-only college-wise student roster, academic & readiness stats, live online student feed, current screen tracking, and individual student session timelines.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => true,
                'permissions' => json_encode([User::PERM_SA_COLLEGE_STUDENTS_ACTIVITY]),
                'sort_order' => 3,
                'is_active' => true,
                'updated_at' => $now,
            ],
            [
                'slug' => 'college_complete_tracker',
                'name' => 'College TPO + Students Live Tracker (Read-Only)',
                'description' => 'Complete strictly read-only college tracking: partner college TPO logins & onboarding alongside college-wise students and their real-time live activity.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => true,
                'permissions' => json_encode([
                    User::PERM_SA_TPO_ACTIVITY,
                    User::PERM_SA_COLLEGE_STUDENTS_ACTIVITY,
                ]),
                'sort_order' => 4,
                'is_active' => true,
                'updated_at' => $now,
            ],
        ];

        foreach ($templates as $tpl) {
            $slug = $tpl['slug'];
            unset($tpl['slug']);
            $existing = DB::table('staff_role_templates')->where('slug', $slug)->first();
            if ($existing) {
                DB::table('staff_role_templates')->where('slug', $slug)->update($tpl);
            } else {
                DB::table('staff_role_templates')->insert($tpl + [
                    'slug' => $slug,
                    'created_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('staff_role_templates')) {
            DB::table('staff_role_templates')
                ->whereIn('slug', ['college_students_tracker', 'college_complete_tracker'])
                ->delete();
        }
    }
};
