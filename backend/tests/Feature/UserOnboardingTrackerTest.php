<?php

namespace Tests\Feature;

use App\Mail\AccountCredentialsMail;
use App\Mail\WelcomeMail;
use App\Models\User;
use Database\Seeders\UserOnboardingTrackerSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class UserOnboardingTrackerTest extends TestCase
{
    use RefreshDatabase;

    public function test_direct_db_inserted_user_with_minimal_fields_gets_aptrun_id_and_welcome_email_once(): void
    {
        Mail::fake();

        // Simulate a raw SQL INSERT (from Mellow Vault or any external DB sync) with only minimal columns.
        $id = DB::table('users')->insertGetId([
            'name' => 'Dev From Vault',
            'email' => 'dev.vault@example.com',
            'password' => Hash::make('secret-pass-123'),
        ]);

        $this->assertNull(DB::table('users')->where('id', $id)->value('aptrun_id'));

        $this->artisan('users:track-new')->assertExitCode(0);

        $user = User::findOrFail($id);
        $this->assertSame(User::formatAptrunId($id, $user->created_at), $user->aptrun_id);
        $this->assertNotNull($user->welcome_email_sent_at);
        $this->assertNotNull($user->created_at);

        Mail::assertSent(WelcomeMail::class, function (WelcomeMail $mail) use ($user) {
            return $mail->hasTo('dev.vault@example.com')
                && str_contains($mail->render(), (string) $user->aptrun_id);
        });

        // Re-running tracker or seeder must be strictly idempotent and never send a second welcome email.
        $this->artisan('users:track-new')->assertExitCode(0);
        $this->seed(UserOnboardingTrackerSeeder::class);

        Mail::assertSentCount(1);
    }

    public function test_tracker_skips_tpo_provisioned_temporary_password_and_blocked_users(): void
    {
        Mail::fake();

        $tpoStudentId = DB::table('users')->insertGetId([
            'name' => 'Campus Student',
            'email' => 'campus.student@example.com',
            'password' => Hash::make('temp-123456'),
            'must_change_password' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $blockedId = DB::table('users')->insertGetId([
            'name' => 'Blocked User',
            'email' => 'blocked.user@example.com',
            'password' => Hash::make('pass-123456'),
            'is_blocked' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->artisan('users:track-new')->assertExitCode(0);

        $this->assertNotNull(User::findOrFail($tpoStudentId)->aptrun_id);
        $this->assertNotNull(User::findOrFail($blockedId)->aptrun_id);

        Mail::assertNothingSent();

        app()->call([new \App\Jobs\SendAccountCredentialsEmail($tpoStudentId, 'temp-123456'), 'handle']);

        $tpoStudent = User::findOrFail($tpoStudentId);
        $this->assertNotNull($tpoStudent->credentials_email_sent_at);
        $this->assertNotNull($tpoStudent->welcome_email_sent_at);
        Mail::assertSent(AccountCredentialsMail::class, 1);
        Mail::assertNotSent(WelcomeMail::class);
    }

    public function test_eloquent_created_user_gets_aptrun_id_immediately_and_gets_welcomed_by_tracker(): void
    {
        Mail::fake();

        $user = User::create([
            'name' => 'External Synced User',
            'email' => 'ext.sync@example.com',
            'password' => Hash::make('secret-pass-123'),
            'role' => User::ROLE_USER,
        ]);

        $this->assertNotEmpty($user->aptrun_id);
        $this->assertNull($user->welcome_email_sent_at);

        $this->artisan('users:track-new')->assertExitCode(0);

        $user->refresh();
        $this->assertNotNull($user->welcome_email_sent_at);
        Mail::assertSent(WelcomeMail::class, 1);
    }

    public function test_superadmin_users_list_and_me_auto_assign_aptrun_id_for_existing_users_missing_one(): void
    {
        $superadmin = User::factory()->create(['role' => User::ROLE_SUPERADMIN]);

        $mvUserId = DB::table('users')->insertGetId([
            'name' => 'Bademala Nikhil',
            'email' => 'nikhil.mv@example.com',
            'password' => Hash::make('pass-123456'),
            'mv_profile_percentage' => 20,
            'mv_skill' => 'Web Development (HTML, CSS)',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->assertNull(DB::table('users')->where('id', $mvUserId)->value('aptrun_id'));

        $this->actingAs($superadmin);
        $res = $this->getJson('/api/superadmin/users?search=nikhil.mv@example.com')->assertOk();
        $expectedId = User::formatAptrunId($mvUserId, now());

        $this->assertSame($expectedId, $res->json('data.0.aptrun_id'));
        $this->assertSame($expectedId, DB::table('users')->where('id', $mvUserId)->value('aptrun_id'));
    }
}
