<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Festival;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FestivalSwitchTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    private function superadmin(): User
    {
        return User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
    }

    private function student(): User
    {
        return User::factory()->create(['role' => User::ROLE_USER, 'branch' => 'CSE']);
    }

    public function test_christmas_ships_active_and_is_exposed_on_public_landing_and_festival_endpoint(): void
    {
        $this->assertTrue((bool) Festival::where('key', 'christmas')->value('is_active'));

        $this->getJson('/api/public/festival')
            ->assertOk()
            ->assertJsonPath('festival.key', 'christmas')
            ->assertJsonPath('festival.name', 'Christmas')
            ->assertJsonPath('festival.config.intensity', 'balanced')
            ->assertJsonPath('festival.config.snow_enabled', true);

        $this->getJson('/api/public/landing')
            ->assertOk()
            ->assertJsonPath('festival.key', 'christmas');
    }

    public function test_superadmin_can_list_toggle_off_configure_and_re_enable_christmas(): void
    {
        Sanctum::actingAs($this->superadmin());

        $list = $this->getJson('/api/superadmin/festivals')->assertOk();
        $keys = collect($list->json('festivals'))->pluck('key')->all();
        $this->assertContains('christmas', $keys);
        $this->assertContains('diwali', $keys);
        $this->assertSame('christmas', $list->json('active_key'));

        // Turn OFF Christmas
        $this->putJson('/api/superadmin/festivals/christmas', ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('festival.is_active', false)
            ->assertJsonPath('active_key', null)
            ->assertJsonPath('changed', true);

        $this->getJson('/api/public/festival')
            ->assertOk()
            ->assertJsonPath('festival', null);

        $this->getJson('/api/public/landing')
            ->assertOk()
            ->assertJsonPath('festival', null);

        // Turn back ON with subtle intensity & custom config
        $this->putJson('/api/superadmin/festivals/christmas', [
            'is_active' => true,
            'config' => [
                'intensity' => 'subtle',
                'snow_enabled' => true,
                'logo_accent' => true,
                'banner_garland' => false,
            ],
        ])
            ->assertOk()
            ->assertJsonPath('festival.is_active', true)
            ->assertJsonPath('festival.config.intensity', 'subtle')
            ->assertJsonPath('festival.config.banner_garland', false);

        $this->getJson('/api/public/landing')
            ->assertOk()
            ->assertJsonPath('festival.key', 'christmas')
            ->assertJsonPath('festival.config.intensity', 'subtle')
            ->assertJsonPath('festival.config.banner_garland', false);

        $this->assertGreaterThanOrEqual(
            2,
            ActivityLog::where('target_type', 'Festival animation')->count()
        );
    }

    public function test_unimplemented_festivals_like_diwali_cannot_be_activated_yet(): void
    {
        Sanctum::actingAs($this->superadmin());

        $this->putJson('/api/superadmin/festivals/diwali', ['is_active' => true])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['is_active']);

        $this->assertFalse((bool) Festival::where('key', 'diwali')->value('is_active'));
    }

    public function test_disable_all_turns_off_active_festival_immediately(): void
    {
        Sanctum::actingAs($this->superadmin());

        $this->postJson('/api/superadmin/festivals/disable-all')
            ->assertOk()
            ->assertJsonPath('active_key', null)
            ->assertJsonPath('disabled_keys.0', 'christmas');

        $this->getJson('/api/public/festival')
            ->assertOk()
            ->assertJsonPath('festival', null);
    }

    public function test_non_superadmin_cannot_access_or_mutate_festivals(): void
    {
        Sanctum::actingAs($this->student());

        $this->getJson('/api/superadmin/festivals')->assertStatus(403);
        $this->putJson('/api/superadmin/festivals/christmas', ['is_active' => false])->assertStatus(403);
        $this->postJson('/api/superadmin/festivals/disable-all')->assertStatus(403);
    }

    public function test_missing_festivals_table_safely_returns_null_on_public_endpoints(): void
    {
        Schema::drop('festivals');
        Cache::flush();

        $this->getJson('/api/public/festival')
            ->assertOk()
            ->assertJsonPath('festival', null);

        $this->getJson('/api/public/landing')
            ->assertOk()
            ->assertJsonPath('festival', null);
    }
}
