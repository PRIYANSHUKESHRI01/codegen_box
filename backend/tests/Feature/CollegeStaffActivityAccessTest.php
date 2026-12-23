<?php

namespace Tests\Feature;

use App\Models\College;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CollegeStaffActivityAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_read_only_colleges_staff_can_view_all_college_activity_and_imports(): void
    {
        $college = College::create([
            'name' => 'Apex Institute of Technology',
            'short_code' => 'APEX',
            'city' => 'Noida',
            'state' => 'UP',
            'is_active' => true,
        ]);

        $tpo = User::factory()->create([
            'role' => User::ROLE_ADMIN_TPO,
            'college_id' => $college->id,
            'must_change_password' => false,
        ]);

        $collegeStudent = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $college->id,
            'must_change_password' => false,
        ]);

        $independentStudent = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => null,
        ]);

        $staff = User::factory()->create([
            'role' => User::ROLE_ADMIN_INTERNAL,
            'permissions' => [User::PERM_COLLEGES, User::PERM_PLACEMENTS],
            'is_read_only_staff' => true,
        ]);

        Sanctum::actingAs($staff);

        $this->getJson('/api/superadmin/activity/colleges')
            ->assertOk()
            ->assertJsonStructure(['rows', 'counts']);

        $this->getJson("/api/superadmin/activity/colleges/{$college->id}")
            ->assertOk()
            ->assertJsonStructure(['college', 'accounts', 'students', 'imports', 'sections', 'recent']);

        $this->getJson("/api/superadmin/activity/colleges/{$college->id}/people")
            ->assertOk()
            ->assertJsonFragment(['id' => $tpo->id])
            ->assertJsonFragment(['id' => $collegeStudent->id]);

        $this->getJson("/api/superadmin/activity/users/{$tpo->id}")->assertOk();
        $this->getJson("/api/superadmin/activity/users/{$collegeStudent->id}")->assertOk();
        $this->get("/api/superadmin/users/{$tpo->id}/export-report")->assertOk();
        $this->get("/api/superadmin/users/{$collegeStudent->id}/export-report")->assertOk();
        $this->getJson('/api/superadmin/activity/live')->assertOk();
        $this->getJson('/api/superadmin/activity/sign-ins')->assertOk();

        // Independent (non-college) student & platform-wide analytics remain restricted without sa_activity / sa_analytics.
        $this->getJson("/api/superadmin/activity/users/{$independentStudent->id}")->assertForbidden();
        $this->get("/api/superadmin/users/{$independentStudent->id}/export-report")->assertForbidden();
        $this->getJson('/api/superadmin/activity/patterns')->assertForbidden();
    }
}
