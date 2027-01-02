<?php

namespace Database\Seeders;

use App\Models\StaffRoleTemplate;
use App\Models\User;
use Illuminate\Database\Seeder;

class StaffRoleTemplateSeeder extends Seeder
{
    public function run(): void
    {
        $templates = [
            [
                'slug' => 'data_analyst',
                'name' => 'Data Visualizer & Analytics',
                'description' => 'Read-only access to Platform Usage charts, Traffic Pulse, Live Activity telemetry, Vault AI analytics, and executive KPIs.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => true,
                'permissions' => [
                    User::PERM_SA_OVERVIEW,
                    User::PERM_SA_ANALYTICS,
                    User::PERM_SA_ACTIVITY,
                ],
                'sort_order' => 1,
            ],
            [
                'slug' => 'tpo_activity_tracker',
                'name' => 'College TPO Live Tracker (Read-Only)',
                'description' => 'Strictly read-only live monitoring of partner colleges, TPO logins, password activation, live online TPO screens, and TPO sign-in history.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => true,
                'permissions' => [
                    User::PERM_SA_TPO_ACTIVITY,
                ],
                'sort_order' => 2,
            ],
            [
                'slug' => 'college_students_tracker',
                'name' => 'College Students Live Tracker (Read-Only)',
                'description' => 'Read-only college-wise student roster, academic & readiness stats, live online student feed, current screen tracking, and individual student session timelines.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => true,
                'permissions' => [
                    User::PERM_SA_COLLEGE_STUDENTS_ACTIVITY,
                ],
                'sort_order' => 3,
            ],
            [
                'slug' => 'college_complete_tracker',
                'name' => 'College TPO + Students Live Tracker (Read-Only)',
                'description' => 'Complete strictly read-only college tracking: partner college TPO logins & onboarding alongside college-wise students and their real-time live activity.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => true,
                'permissions' => [
                    User::PERM_SA_TPO_ACTIVITY,
                    User::PERM_SA_COLLEGE_STUDENTS_ACTIVITY,
                ],
                'sort_order' => 4,
            ],
            [
                'slug' => 'content_curator',
                'name' => 'Content & Curriculum Curator',
                'description' => 'Author and curate Coding Problem Bank, Contests, AI Interviews, Soft Skills, Project Lab, Hackathons, Core Prep, and Articles.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => false,
                'permissions' => [
                    User::PERM_PROBLEM_BANK,
                    User::PERM_CONTESTS,
                    User::PERM_INTERVIEWS,
                    User::PERM_SOFT_SKILLS,
                    User::PERM_PROJECT_LAB,
                    User::PERM_HACKATHONS,
                    User::PERM_CORE_PREP,
                    User::PERM_ARTICLES,
                ],
                'sort_order' => 2,
            ],
            [
                'slug' => 'campus_ops',
                'name' => 'Campus Operations Manager',
                'description' => 'Onboard partner colleges & TPOs, manage platform users, placement drives, converted customers, and Vault candidate oversight.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => false,
                'permissions' => [
                    User::PERM_COLLEGES,
                    User::PERM_PLATFORM_USERS,
                    User::PERM_PLACEMENTS,
                    User::PERM_CUSTOMERS,
                    User::PERM_VAULT,
                    User::PERM_SA_OVERVIEW,
                    User::PERM_SA_USERS_DIR,
                    User::PERM_SA_ACADEMICS_VIEW,
                ],
                'sort_order' => 3,
            ],
            [
                'slug' => 'senior_staff',
                'name' => 'Senior Staff (90% Ops + Read-Only Superadmin)',
                'description' => 'Full AptRun Staff operations plus strictly read-only visibility across all Superadmin monitoring panels (Usage, Live Activity, Billing, Audit & Infra). Never mutates Superadmin governance or credentials.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => false,
                'permissions' => array_values([
                    ...User::PERMISSIONS_INTERNAL,
                    ...User::PERMISSIONS_SUPERADMIN_INSIGHTS,
                ]),
                'sort_order' => 4,
            ],
            [
                'slug' => 'superadmin_observer',
                'name' => 'Executive Read-Only Observer',
                'description' => '100% read-only access across every AptRun Staff & Superadmin monitoring dashboard — can inspect data & export reports without modifying any records.',
                'role' => User::ROLE_ADMIN_INTERNAL,
                'is_read_only' => true,
                'permissions' => array_values([
                    ...User::PERMISSIONS_INTERNAL,
                    ...User::PERMISSIONS_SUPERADMIN_INSIGHTS,
                ]),
                'sort_order' => 5,
            ],
        ];

        foreach ($templates as $tpl) {
            StaffRoleTemplate::updateOrCreate(
                ['slug' => $tpl['slug']],
                $tpl + ['is_active' => true]
            );
        }
    }
}
