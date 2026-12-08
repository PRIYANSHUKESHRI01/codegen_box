<?php

namespace Tests\Feature;

use App\Console\Commands\RemindPendingTpoPasswords;
use App\Mail\TpoPasswordSetupReminderMail;
use App\Models\College;
use App\Models\FeatureFlag;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class TpoPushMailControlTest extends TestCase
{
    use RefreshDatabase;

    public function test_reminders_run_after_24h_and_stop_after_7_days_and_respect_superadmin_toggles(): void
    {
        Mail::fake();

        $superadmin = User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
        $activeCollege = College::create(['name' => 'Active Campus', 'short_code' => 'ACT', 'tier' => 'Standard', 'is_active' => true]);
        $expiredCollege = College::create(['name' => 'Old Campus', 'short_code' => 'OLD', 'tier' => 'Standard', 'is_active' => true]);
        $freshCollege = College::create(['name' => 'New Campus', 'short_code' => 'NEW', 'tier' => 'Standard', 'is_active' => true]);

        $dueTpo = User::factory()->create([
            'role' => User::ROLE_ADMIN_TPO,
            'college_id' => $activeCollege->id,
            'must_change_password' => true,
            'is_blocked' => false,
            'credentials_email_sent_at' => now()->subDays(2),
            'tpo_password_reminder_count' => 1,
            'tpo_password_reminded_at' => now()->subHours(25),
        ]);

        // Issued more than 7 days ago: must be skipped permanently for this cycle.
        $expiredTpo = User::factory()->create([
            'role' => User::ROLE_ADMIN_TPO,
            'college_id' => $expiredCollege->id,
            'must_change_password' => true,
            'is_blocked' => false,
            'credentials_email_sent_at' => now()->subDays(8),
            'tpo_password_reminder_count' => 6,
            'tpo_password_reminded_at' => now()->subDays(2),
        ]);

        // Issued less than 24h ago: not due yet.
        $freshTpo = User::factory()->create([
            'role' => User::ROLE_ADMIN_TPO,
            'college_id' => $freshCollege->id,
            'must_change_password' => true,
            'is_blocked' => false,
            'credentials_email_sent_at' => now()->subHours(10),
        ]);

        // Deactivate globally via Superadmin endpoint -> zero emails sent.
        $this->actingAs($superadmin)
            ->postJson('/api/v1/superadmin/tpo-push-mail/toggle')
            ->assertOk()
            ->assertJson(['enabled' => false]);

        $this->artisan('tpo:remind-password-setup')->assertSuccessful();
        Mail::assertNothingSent();

        // Reactivate globally -> only dueTpo (2d old) receives mail, not expiredTpo (8d old) or freshTpo (10h old).
        $this->actingAs($superadmin)
            ->postJson('/api/v1/superadmin/tpo-push-mail/toggle')
            ->assertOk()
            ->assertJson(['enabled' => true]);

        $this->artisan('tpo:remind-password-setup')->assertSuccessful();

        Mail::assertSent(TpoPasswordSetupReminderMail::class, 1);
        Mail::assertSent(TpoPasswordSetupReminderMail::class, fn ($m) => $m->hasTo($dueTpo->email));
        Mail::assertNotSent(TpoPasswordSetupReminderMail::class, fn ($m) => $m->hasTo($expiredTpo->email));
        Mail::assertNotSent(TpoPasswordSetupReminderMail::class, fn ($m) => $m->hasTo($freshTpo->email));

        $dueTpo->refresh();
        $this->assertSame(2, (int) $dueTpo->tpo_password_reminder_count);

        // Pause for activeCollege specifically and fast-forward 25h -> skipped.
        $this->actingAs($superadmin)
            ->postJson("/api/v1/superadmin/colleges/{$activeCollege->id}/push-mail/toggle")
            ->assertOk()
            ->assertJson(['push_mail_enabled' => false]);

        $dueTpo->forceFill(['tpo_password_reminded_at' => now()->subHours(25)])->save();
        Mail::fake();
        $this->artisan('tpo:remind-password-setup')->assertSuccessful();
        Mail::assertNothingSent();

        // Re-enable for activeCollege -> dueTpo now gets #3.
        $this->actingAs($superadmin)
            ->postJson("/api/v1/superadmin/colleges/{$activeCollege->id}/push-mail/toggle")
            ->assertOk()
            ->assertJson(['push_mail_enabled' => true]);

        $this->assertTrue(RemindPendingTpoPasswords::isGloballyEnabled());
        $this->assertTrue((bool) FeatureFlag::where('key', RemindPendingTpoPasswords::FEATURE_FLAG_KEY)->value('enabled'));

        $this->artisan('tpo:remind-password-setup')->assertSuccessful();
        Mail::assertSent(TpoPasswordSetupReminderMail::class, 1);
    }
}
