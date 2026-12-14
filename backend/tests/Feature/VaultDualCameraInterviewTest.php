<?php

namespace Tests\Feature;

use App\Models\Interview;
use App\Models\InterviewQuestion;
use App\Models\InterviewQuestionBank;
use App\Models\InterviewSession;
use App\Models\User;
use App\Models\VaultProctoringPhoto;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class VaultDualCameraInterviewTest extends TestCase
{
    use RefreshDatabase;

    private function createMinimalJpeg(string $name = 'cam.jpg'): UploadedFile
    {
        if (function_exists('imagecreatetruecolor')) {
            $img = imagecreatetruecolor(64, 48);
            ob_start();
            imagejpeg($img, null, 75);
            $bytes = (string) ob_get_clean();
            imagedestroy($img);
        } else {
            // Minimal valid 1x1 JPEG bytes padded over 100 bytes if GD is unavailable.
            $bytes = base64_decode(
                '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
            );
            $bytes = str_pad($bytes, 120, "\0");
        }

        return UploadedFile::fake()->createWithContent($name, $bytes);
    }

    private function seedInterview(User $student, array $practiceConfig, string $slug): Interview
    {
        $question = InterviewQuestionBank::create([
            'question_text' => 'Explain dependency injection.',
            'category' => 'technical',
            'difficulty' => 'medium',
            'expected_duration_seconds' => 90,
            'discipline' => 'software',
            'is_active' => true,
        ]);

        $interview = Interview::create([
            'title' => 'Test AI Interview',
            'slug' => $slug,
            'status' => Interview::STATUS_PUBLISHED,
            'interview_type' => Interview::INTERVIEW_TYPE_PRACTICE,
            'is_mock' => true,
            'created_by' => $student->id,
            'audience_scope' => Interview::AUDIENCE_SCOPE_ALL,
            'discipline' => 'software',
            'practice_config' => $practiceConfig,
        ]);

        InterviewQuestion::create([
            'interview_id' => $interview->id,
            'interview_question_bank_id' => $question->id,
            'display_order' => 0,
        ]);

        return $interview;
    }

    public function test_vault_ai_and_mock_ai_interviews_require_dual_camera_while_study_and_plain_practice_do_not(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_USER]);

        $vaultInterview = $this->seedInterview($student, [
            'source' => 'curated_set',
            'qualification_id' => 99,
            'duration_minutes' => 15,
        ], 'vault-ai-qual-1');

        $mockInterview = $this->seedInterview($student, [
            'source' => 'mock_round',
            'mock_round_id' => 'mock-laravel-r1',
            'duration_minutes' => 15,
        ], 'mock-ai-round-1');

        $studyInterview = $this->seedInterview($student, [
            'source' => 'mock_round',
            'mock_round_id' => 'mock-orals-r1',
            'study' => true,
            'duration_minutes' => 15,
        ], 'study-orals-1');

        $plainPractice = $this->seedInterview($student, [
            'role' => 'backend',
            'kind' => 'technical',
            'difficulty' => 'mixed',
        ], 'plain-practice-1');

        $this->assertTrue($vaultInterview->requiresDualCameraProctoring());
        $this->assertTrue($mockInterview->requiresDualCameraProctoring());
        $this->assertFalse($studyInterview->requiresDualCameraProctoring());
        $this->assertFalse($plainPractice->requiresDualCameraProctoring());

        Sanctum::actingAs($student);

        $this->getJson("/api/interviews/{$vaultInterview->slug}")
            ->assertOk()
            ->assertJsonPath('dual_camera_required', true);

        $this->getJson("/api/interviews/{$mockInterview->slug}")
            ->assertOk()
            ->assertJsonPath('dual_camera_required', true);

        $this->getJson("/api/interviews/{$studyInterview->slug}")
            ->assertOk()
            ->assertJsonPath('dual_camera_required', false);
    }

    public function test_mock_ai_and_vault_ai_enforce_phone_pair_support_30s_slots_and_sync_suspicious_captures(): void
    {
        $student = User::factory()->create(['role' => User::ROLE_USER]);
        $mockInterview = $this->seedInterview($student, [
            'source' => 'mock_round',
            'mock_round_id' => 'mock-laravel-r1',
            'duration_minutes' => 15,
        ], 'mock-ai-dual-cam-test');

        $session = InterviewSession::create([
            'interview_id' => $mockInterview->id,
            'user_id' => $student->id,
            'status' => InterviewSession::STATUS_IN_PROGRESS,
            'started_at' => now(),
            'current_question_order' => 0,
        ]);

        Sanctum::actingAs($student);

        // 1. Proctoring start refuses without live back phone camera.
        $this->postJson("/api/interviews/{$mockInterview->slug}/proctoring/start", [])
            ->assertStatus(428)
            ->assertJsonPath('code', 'back_camera_required');

        // 2. Create QR pair session and verify 30-second schedule metadata.
        $pairRes = $this->postJson('/api/vault-proctoring/pair-session', [
            'surface' => 'interview',
            'interview_slug' => $mockInterview->slug,
        ])->assertOk();

        $pairToken = $pairRes->json('pair_token');
        $this->assertSame(30, $pairRes->json('scheduled_interval_seconds'));
        $this->assertSame(30, $pairRes->json('scheduled_photos_target'));

        // 3. Connect phone and start proctoring cleanly.
        $this->postJson("/api/proctor-cam/{$pairToken}/connect", [
            'camera_label' => 'Back Camera',
        ])->assertOk();

        $this->postJson("/api/interviews/{$mockInterview->slug}/proctoring/start", [
            'pair_token' => $pairToken,
        ])->assertOk();

        // 4. Scheduled 30s captures past slot 10 (e.g. slot 12) succeed on both front & back and sync via heartbeat.
        $this->post("/api/vault-proctoring/photos", [
            'image' => $this->createMinimalJpeg('front-12.jpg'),
            'surface' => 'interview',
            'interview_slug' => $mockInterview->slug,
            'capture_trigger' => 'scheduled',
            'slot_index' => 12,
            'pair_token' => $pairToken,
        ])->assertOk()->assertJsonPath('stored', true);

        $beatScheduled = $this->postJson("/api/proctor-cam/{$pairToken}/heartbeat", [])->assertOk();
        $this->assertSame('scheduled', $beatScheduled->json('pending_capture.trigger'));
        $this->assertSame(12, $beatScheduled->json('pending_capture.slot_index'));

        $this->post("/api/proctor-cam/{$pairToken}/photo", [
            'image' => $this->createMinimalJpeg('back-12.jpg'),
            'capture_trigger' => 'scheduled',
            'slot_index' => 12,
        ])->assertOk()->assertJsonPath('stored', true);

        // 5. Suspicious activity on desktop queues instant capture on phone -> both stored.
        $this->post("/api/vault-proctoring/photos", [
            'image' => $this->createMinimalJpeg('front-sus.jpg'),
            'surface' => 'interview',
            'interview_slug' => $mockInterview->slug,
            'capture_trigger' => 'suspicious',
            'suspicious_reason' => 'phone_detected',
            'pair_token' => $pairToken,
        ])->assertOk()->assertJsonPath('stored', true);

        $beatSuspicious = $this->postJson("/api/proctor-cam/{$pairToken}/heartbeat", [])->assertOk();
        $this->assertSame('suspicious', $beatSuspicious->json('pending_capture.trigger'));
        $this->assertSame('phone_detected', $beatSuspicious->json('pending_capture.reason'));

        $this->post("/api/proctor-cam/{$pairToken}/photo", [
            'image' => $this->createMinimalJpeg('back-sus.jpg'),
            'capture_trigger' => 'suspicious',
            'suspicious_reason' => 'phone_detected',
        ])->assertOk()->assertJsonPath('stored', true);

        // 6. Phone-detected occlusion triggers desktop capture command via status polling.
        $this->post("/api/proctor-cam/{$pairToken}/photo", [
            'image' => $this->createMinimalJpeg('back-blocked.jpg'),
            'capture_trigger' => 'suspicious',
            'suspicious_reason' => 'back_camera_blocked',
        ])->assertOk()->assertJsonPath('stored', true);

        $statusRes = $this->getJson("/api/vault-proctoring/pair-session/{$pairToken}/status?preview=0")->assertOk();
        $this->assertSame('suspicious', $statusRes->json('pending_desktop_capture.trigger'));
        $this->assertSame('back_camera_blocked', $statusRes->json('pending_desktop_capture.reason'));

        $this->assertSame(
            5,
            VaultProctoringPhoto::where('interview_session_id', $session->id)->count()
        );
    }
}
