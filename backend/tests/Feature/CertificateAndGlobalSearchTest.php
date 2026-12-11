<?php

namespace Tests\Feature;

use App\Mail\CertificateIssuedMail;
use App\Mail\VaultExtraChanceMail;
use App\Models\BlogPost;
use App\Models\Certificate;
use App\Models\College;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\WeeklyRewardWinner;
use App\Services\CertificateMilestoneService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CertificateAndGlobalSearchTest extends TestCase
{
    use RefreshDatabase;

    private function superadmin(): User
    {
        return User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
    }

    public function test_new_user_receives_unique_aptrun_id_automatically(): void
    {
        $u1 = User::factory()->create();
        $u2 = User::factory()->create();

        $this->assertNotNull($u1->aptrun_id);
        $this->assertMatchesRegularExpression('/^APTUSR\d{6,}$/', $u1->aptrun_id);
        $this->assertNotSame($u1->aptrun_id, $u2->aptrun_id);
        $this->assertSame(User::formatAptrunId($u1->id, $u1->created_at), $u1->aptrun_id);
    }

    public function test_backfill_command_and_seeder_assign_missing_aptrun_ids_idempotently(): void
    {
        $u1 = User::factory()->create();
        $original = $u1->aptrun_id;

        $u2 = User::factory()->create();
        DB::table('users')->where('id', $u2->id)->update(['aptrun_id' => null]);

        $this->artisan('users:backfill-aptrun-ids')
            ->assertExitCode(0);

        $this->assertSame($original, $u1->fresh()->aptrun_id);
        $this->assertSame(User::formatAptrunId($u2->id, $u2->created_at), $u2->fresh()->aptrun_id);

        DB::table('users')->where('id', $u2->id)->update(['aptrun_id' => null]);
        $this->artisan('db:seed', ['--class' => 'Database\\Seeders\\AptrunIdBackfillSeeder'])
            ->assertExitCode(0);

        $this->assertSame(User::formatAptrunId($u2->id, $u2->created_at), $u2->fresh()->aptrun_id);
    }

    public function test_superadmin_can_issue_revoke_reinstate_and_batch_issue_certificates(): void
    {
        $admin = $this->superadmin();
        $college = College::create(['name' => 'Apex Institute', 'short_code' => 'APEX']);
        $studentA = User::factory()->create(['name' => 'Asha Rao', 'college_id' => $college->id]);
        $studentB = User::factory()->create(['name' => 'Bala Iyer', 'college_id' => $college->id]);

        Sanctum::actingAs($admin);

        // Single issue by APTUSR ID
        $single = $this->postJson('/api/superadmin/certificates', [
            'aptrun_id' => $studentA->aptrun_id,
            'category' => 'hackathon',
            'title' => 'National Campus Hackathon Winner',
            'program_name' => 'AptRun BuildSprint 2026',
            'grade_or_score' => '1st Place',
        ]);

        $single->assertCreated()
            ->assertJsonPath('certificate.recipient_name', 'Asha Rao')
            ->assertJsonPath('certificate.recipient_aptrun_id', $studentA->aptrun_id)
            ->assertJsonPath('certificate.college_name', 'Apex Institute');

        $certId = $single->json('certificate.id');
        $certCode = $single->json('certificate.certificate_code');
        $this->assertStringStartsWith('APTCERT', $certCode);

        // Batch issue
        $batch = $this->postJson('/api/superadmin/certificates', [
            'user_ids' => [$studentA->id, $studentB->id],
            'category' => 'launchpad',
            'title' => 'Launchpad Placement Readiness Certificate',
        ]);

        $batch->assertCreated()->assertJsonPath('issued_count', 2);

        // Revoke + Reinstate
        $this->postJson("/api/superadmin/certificates/{$certId}/revoke", [
            'reason' => 'Duplicate entry',
        ])->assertOk()->assertJsonPath('certificate.status', 'revoked');

        $this->postJson("/api/superadmin/certificates/{$certId}/reinstate")
            ->assertOk()
            ->assertJsonPath('certificate.status', 'active');
    }

    public function test_public_verify_authenticates_certificate_and_user_id_without_leaking_pii(): void
    {
        $admin = $this->superadmin();
        $college = College::create(['name' => 'Apex Institute', 'short_code' => 'APEX']);
        $student = User::factory()->create([
            'name' => 'Meera Shah',
            'email' => 'secret.meera@apex.edu',
            'phone' => '9876543210',
            'roll_number' => 'ROLL9988',
            'college_id' => $college->id,
        ]);

        Sanctum::actingAs($admin);
        $issued = $this->postJson('/api/superadmin/certificates', [
            'user_id' => $student->id,
            'category' => 'vault',
            'title' => 'Mellow Vault Verified Talent',
        ])->assertCreated();

        $code = $issued->json('certificate.certificate_code');
        $certId = $issued->json('certificate.id');

        // Unauthenticated HR verification by certificate code (lowercase + hyphens normalized)
        $lowercaseSpaced = strtolower(substr($code, 0, 7)).'-'.strtolower(substr($code, 7));
        $verifyCert = $this->getJson('/api/public/verify?q='.urlencode($lowercaseSpaced));

        $verifyCert->assertOk()
            ->assertJsonPath('found', true)
            ->assertJsonPath('kind', 'certificate')
            ->assertJsonPath('verified', true)
            ->assertJsonPath('certificate.certificate_code', $code)
            ->assertJsonPath('certificate.recipient_name', 'Meera Shah')
            ->assertJsonPath('certificate.recipient_aptrun_id', $student->aptrun_id);

        // Ensure zero private PII leaks publicly
        $rawBody = $verifyCert->getContent();
        $this->assertStringNotContainsString('secret.meera@apex.edu', $rawBody);
        $this->assertStringNotContainsString('9876543210', $rawBody);
        $this->assertStringNotContainsString('ROLL9988', $rawBody);

        // Verify by APTUSR ID
        $verifyUser = $this->getJson('/api/public/verify?q='.urlencode($student->aptrun_id));
        $verifyUser->assertOk()
            ->assertJsonPath('found', true)
            ->assertJsonPath('kind', 'user')
            ->assertJsonPath('holder.aptrun_id', $student->aptrun_id)
            ->assertJsonPath('holder.name', 'Meera Shah')
            ->assertJsonCount(1, 'certificates');

        $this->assertStringNotContainsString('secret.meera@apex.edu', $verifyUser->getContent());

        // Revoked status shows cleanly on verify
        Sanctum::actingAs($admin);
        $this->postJson("/api/superadmin/certificates/{$certId}/revoke", ['reason' => 'Replaced'])
            ->assertOk();

        $revokedCheck = $this->getJson('/api/public/verify?q='.urlencode($code));
        $revokedCheck->assertOk()
            ->assertJsonPath('found', true)
            ->assertJsonPath('verified', false)
            ->assertJsonPath('certificate.status', 'revoked')
            ->assertJsonPath('certificate.revoked_reason', 'Replaced');

        // Authenticated student sees their own certificates
        Sanctum::actingAs($student);
        $this->getJson('/api/me/certificates')
            ->assertOk()
            ->assertJsonPath('aptrun_id', $student->aptrun_id)
            ->assertJsonCount(1, 'certificates');
    }

    public function test_public_global_search_supports_credential_ids_and_content(): void
    {
        $student = User::factory()->create(['name' => 'Rohan Verma']);
        $cert = Certificate::create([
            'certificate_code' => 'APTCERT26TEST99',
            'user_id' => $student->id,
            'recipient_name' => $student->name,
            'recipient_aptrun_id' => $student->aptrun_id,
            'category' => 'course',
            'title' => 'System Design Track',
            'issued_at' => now()->toDateString(),
            'status' => Certificate::STATUS_ACTIVE,
        ]);

        if (\Illuminate\Support\Facades\Schema::hasTable('blog_posts')) {
            BlogPost::create([
                'slug' => 'dsa-interview-guide',
                'title' => 'DSA Interview Preparation Guide',
                'excerpt' => 'Master trees and graphs for campus interviews.',
                'body' => 'Content here',
                'status' => BlogPost::STATUS_PUBLISHED,
                'published_at' => now(),
                'author_id' => $student->id,
            ]);
        }

        // Credential ID query
        $this->getJson('/api/public/search?q=APTCERT26TEST99')
            ->assertOk()
            ->assertJsonPath('verification.found', true)
            ->assertJsonPath('verification.certificate.certificate_code', $cert->certificate_code);

        // Topic query
        $topicRes = $this->getJson('/api/public/search?q=DSA');
        $topicRes->assertOk()->assertJsonPath('verification', null);
    }

    public function test_milestones_auto_issue_certificates_send_email_notification_and_stream_pdf(): void
    {
        Mail::fake();

        $student = User::factory()->create([
            'name' => 'Kavya Menon',
            'email' => 'kavya@apex.edu',
            'role' => User::ROLE_USER,
        ]);

        /** @var CertificateMilestoneService $milestones */
        $milestones = app(CertificateMilestoneService::class);

        // 1. Cross 60% readiness -> issued once with notification & email
        $readinessCert = $milestones->awardReadinessMilestone($student, 68, 60);
        $this->assertNotNull($readinessCert);
        $this->assertSame(Certificate::CATEGORY_LAUNCHPAD, $readinessCert->category);
        $this->assertNotNull($readinessCert->fresh()->emailed_at);

        // Idempotent second call creates nothing
        $this->assertNull($milestones->awardReadinessMilestone($student, 74, 60));

        // 2. Vault AI Interview cleared
        $vaultCert = $milestones->awardVaultAiCleared($student, 'fullstack', 'Full Stack Engineer', 82.5);
        $this->assertNotNull($vaultCert);
        $this->assertSame(Certificate::CATEGORY_VAULT, $vaultCert->category);

        // 3. Weekly Contest #1 Champion
        $winner = WeeklyRewardWinner::create([
            'week_key' => now()->startOfWeek()->toDateString(),
            'rank' => 1,
            'user_id' => $student->id,
            'user_name' => $student->name,
            'email' => $student->email,
            'contest_score' => 520,
            'card' => 'dominos',
            'brand' => 'Dominos',
            'amount' => 299,
            'status' => WeeklyRewardWinner::PENDING,
        ]);
        $contestCert = $milestones->awardWeeklyContestChampion($winner, $student);
        $this->assertNotNull($contestCert);
        $this->assertSame(Certificate::CATEGORY_CONTEST, $contestCert->category);

        Mail::assertSent(CertificateIssuedMail::class, 3);

        $this->assertSame(
            3,
            UserNotification::where('user_id', $student->id)
                ->where('type', 'certificate.issued')
                ->count()
        );

        // Public PDF download endpoint works without authentication
        $pdfRes = $this->get('/api/public/certificates/'.urlencode($contestCert->certificate_code).'/download');
        $pdfRes->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $pdfRes->getContent());

        // Revoked certificate blocks PDF download cleanly
        $contestCert->update(['status' => Certificate::STATUS_REVOKED, 'revoked_at' => now(), 'revoked_reason' => 'Test']);
        $this->getJson('/api/public/certificates/'.urlencode($contestCert->certificate_code).'/download')
            ->assertStatus(410);
    }

    public function test_superadmin_can_inspect_edit_resend_delete_and_vault_extra_chance_flow(): void
    {
        Mail::fake();

        $admin = $this->superadmin();
        $student = User::factory()->create([
            'name' => 'Arjun Nair',
            'email' => 'arjun@apex.edu',
            'role' => User::ROLE_USER,
            'vault_ai_score' => 86,
        ]);

        Sanctum::actingAs($admin);

        // Send Vault AI certificate manually after proctoring photo review
        $sent = $this->postJson("/api/superadmin/vault-ai/students/{$student->id}/send-certificate", [
            'stack_key' => 'fullstack',
            'score_percent' => 86,
        ])->assertCreated();

        $certId = $sent->json('certificate.id');
        $certCode = $sent->json('certificate.certificate_code');

        // Inspect full certificate record
        $this->getJson("/api/superadmin/certificates/{$certId}")
            ->assertOk()
            ->assertJsonPath('certificate.certificate_code', $certCode);

        // Edit details
        $this->putJson("/api/superadmin/certificates/{$certId}", [
            'title' => 'Updated Full Stack Qualification',
            'grade_or_score' => '88% Top Tier',
        ])->assertOk()
            ->assertJsonPath('certificate.title', 'Updated Full Stack Qualification');

        // Resend email & notification
        $this->postJson("/api/superadmin/certificates/{$certId}/resend")
            ->assertOk()
            ->assertJsonPath('ok', true);

        // Disqualifying student revokes their Vault AI certificate & zeroes score
        $this->postJson("/api/superadmin/vault-ai/students/{$student->id}/disqualify", [
            'reason' => 'Secondary phone visible on desk during back camera review',
        ])->assertOk();

        $this->assertSame('revoked', Certificate::findOrFail($certId)->status);
        $this->assertSame(0.0, (float) $student->fresh()->vault_ai_score);

        // Grant Re-Access & +1 Extra Chance -> clears disqualification, increments extra stacks & sends VaultExtraChanceMail
        $extra = $this->postJson("/api/superadmin/vault-ai/students/{$student->id}/grant-extra-chance", [
            'reason' => 'Appeal accepted',
            'custom_note' => 'Please ensure phone stays mounted behind you.',
        ])->assertOk()
            ->assertJsonPath('extra_chance_meta.ok', true)
            ->assertJsonPath('extra_chance_meta.total_extra_stacks', 1);

        $this->assertNull($student->fresh()->vault_ai_disqualified_at);
        $this->assertSame(1, (int) $student->fresh()->vault_ai_extra_stacks);
        Mail::assertSent(VaultExtraChanceMail::class, 1);

        // Permanent certificate delete + bulk delete
        $this->deleteJson("/api/superadmin/certificates/{$certId}")
            ->assertOk()
            ->assertJsonPath('deleted_id', $certId);
        $this->assertNull(Certificate::find($certId));
    }
}
