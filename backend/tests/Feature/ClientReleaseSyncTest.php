<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\ClientReleaseService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class ClientReleaseSyncTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::forget(ClientReleaseService::CACHE_KEY);
    }

    public function test_public_client_version_and_api_headers_report_release_epochs(): void
    {
        $res = $this->getJson('/api/public/client-version');

        $res->assertOk()
            ->assertJsonPath('cache_epoch', 1)
            ->assertJsonPath('force_logout_epoch', 1)
            ->assertHeader(ClientReleaseService::HEADER_CACHE_EPOCH, '1')
            ->assertHeader(ClientReleaseService::HEADER_LOGOUT_EPOCH, '1');
    }

    public function test_superadmin_can_clear_all_users_browser_cache_without_revoking_tokens(): void
    {
        $superadmin = User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
        $student = User::factory()->create(['role' => User::ROLE_USER]);

        $adminToken = $superadmin->createToken('admin')->plainTextToken;
        $studentToken = $student->createToken('student')->plainTextToken;

        $res = $this->withHeader('Authorization', 'Bearer '.$adminToken)
            ->postJson('/api/superadmin/infrastructure/clear-client-cache', [
                'notice' => 'Fresh release deployed',
            ]);

        $res->assertOk()
            ->assertJsonPath('release.cache_epoch', 2)
            ->assertJsonPath('release.force_logout_epoch', 1)
            ->assertJsonPath('release.notice', 'Fresh release deployed')
            ->assertHeader(ClientReleaseService::HEADER_CACHE_EPOCH, '2')
            ->assertHeader(ClientReleaseService::HEADER_LOGOUT_EPOCH, '1');

        // Student token remains valid for soft cache reload
        $this->withHeader('Authorization', 'Bearer '.$studentToken)
            ->getJson('/api/me')
            ->assertOk()
            ->assertHeader(ClientReleaseService::HEADER_CACHE_EPOCH, '2');
    }

    public function test_superadmin_force_logout_revokes_other_sessions_while_preserving_acting_token(): void
    {
        $superadmin = User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
        $student = User::factory()->create(['role' => User::ROLE_USER]);

        $adminToken = $superadmin->createToken('admin')->plainTextToken;
        $studentToken = $student->createToken('student')->plainTextToken;

        $res = $this->withHeader('Authorization', 'Bearer '.$adminToken)
            ->postJson('/api/superadmin/infrastructure/force-logout-all', [
                'notice' => 'Critical update requires re-login',
            ]);

        $res->assertOk()
            ->assertJsonPath('revoked_tokens', 1)
            ->assertJsonPath('release.cache_epoch', 2)
            ->assertJsonPath('release.force_logout_epoch', 2)
            ->assertHeader(ClientReleaseService::HEADER_CACHE_EPOCH, '2')
            ->assertHeader(ClientReleaseService::HEADER_LOGOUT_EPOCH, '2');

        // Student's personal_access_token was deleted
        $this->assertSame(1, $superadmin->tokens()->count());
        $this->assertSame(0, $student->tokens()->count());
        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $student->id]);
        $this->assertNotEmpty($studentToken);
    }

    public function test_non_superadmin_cannot_clear_global_browser_cache(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_USER]);
        $studentToken = $student->createToken('student')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$studentToken)
            ->postJson('/api/superadmin/infrastructure/clear-client-cache')
            ->assertForbidden();
    }

    public function test_artisan_release_bump_command_updates_cache_epoch(): void
    {
        $exit = Artisan::call('aptrun:release-bump', ['--notice' => 'Automated AWS deploy']);
        $this->assertSame(0, $exit);

        $this->getJson('/api/public/client-version')
            ->assertOk()
            ->assertJsonPath('cache_epoch', 2)
            ->assertJsonPath('force_logout_epoch', 1)
            ->assertJsonPath('notice', 'Automated AWS deploy');
    }
}
