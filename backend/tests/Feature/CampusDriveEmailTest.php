<?php

namespace Tests\Feature;

use App\Jobs\SendCampusDriveMail;
use App\Mail\CampusDriveScheduledMail;
use App\Models\CampusDrive;
use App\Models\CampusDriveRound;
use App\Models\College;
use App\Models\SoftSkillAssessment;
use App\Models\User;
use App\Services\CampusDriveService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class CampusDriveEmailTest extends TestCase
{
    use RefreshDatabase;

    private College $college;

    private College $otherCollege;

    private User $admin;

    private SoftSkillAssessment $set1;

    protected function setUp(): void
    {
        parent::setUp();

        $this->college = College::create(['name' => 'Apex Institute', 'short_code' => 'APEX']);
        $this->otherCollege = College::create(['name' => 'Other Institute', 'short_code' => 'OTH']);
        $this->admin = User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
        $this->set1 = SoftSkillAssessment::create([
            'slug' => 'drive-email-set-1',
            'title' => 'Soft Skill Assessment - Set 1',
            'duration_minutes' => 30,
            'pass_percentage' => 60,
            'status' => SoftSkillAssessment::STATUS_PUBLISHED,
            'question_set_number' => 1,
        ]);
    }

    public function test_scheduling_published_drive_emails_matched_cohort_without_passing_marks(): void
    {
        Mail::fake();

        $eligible = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $this->college->id,
            'department' => 'engineering',
            'branch_code' => 'cse',
            'is_blocked' => false,
            'email' => 'eligible@apex.test',
        ]);
        $blocked = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $this->college->id,
            'department' => 'engineering',
            'branch_code' => 'cse',
            'is_blocked' => true,
            'email' => 'blocked@apex.test',
        ]);
        $otherCollegeStudent = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $this->otherCollege->id,
            'department' => 'engineering',
            'branch_code' => 'cse',
            'is_blocked' => false,
            'email' => 'other@oth.test',
        ]);

        $drive = app(CampusDriveService::class)->createDrive($this->admin, [
            'title' => 'Apex Spring Placement Drive',
            'company_name' => 'Acme Tech',
            'college_id' => $this->college->id,
            'department_codes' => ['engineering'],
            'branch_codes' => ['cse'],
            'publish_now' => true,
            'passing_marks' => 73.5,
            'starts_at' => now()->addDay(),
            'registration_ends_at' => now()->addHours(12),
            'ends_at' => now()->addDays(2),
            'rounds' => [
                [
                    'round_number' => 1,
                    'title' => 'Aptitude & Soft Skills',
                    'round_type' => CampusDriveRound::TYPE_SOFT_SKILLS,
                    'duration_minutes' => 45,
                    'pass_marks' => 73.5,
                    'config' => ['question_set_ids' => [$this->set1->id]],
                ],
            ],
        ]);

        Mail::assertSent(CampusDriveScheduledMail::class, 1);
        Mail::assertSent(CampusDriveScheduledMail::class, function (CampusDriveScheduledMail $mail) use ($eligible, $drive) {
            $html = $mail->render();

            return $mail->hasTo($eligible->email)
                && $mail->drive->id === $drive->id
                && $mail->kind === SendCampusDriveMail::KIND_DRIVE_SCHEDULED
                && str_contains($html, 'Apex Spring Placement Drive')
                && str_contains($html, 'Acme Tech')
                && str_contains($html, '/dashboard/drives?campusDrive='.$drive->slug)
                && ! str_contains($html, '73.5')
                && ! str_contains($html, 'pass_marks')
                && ! str_contains($html, 'passing_marks')
                && ! str_contains($html, 'Passing Marks');
        });
        Mail::assertNotSent(CampusDriveScheduledMail::class, fn ($mail) => $mail->hasTo($blocked->email));
        Mail::assertNotSent(CampusDriveScheduledMail::class, fn ($mail) => $mail->hasTo($otherCollegeStudent->email));
    }

    public function test_draft_drive_emails_only_when_published_and_followup_round_sends_round_email(): void
    {
        Mail::fake();

        $student = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $this->college->id,
            'department' => 'engineering',
            'branch_code' => 'cse',
            'is_blocked' => false,
            'email' => 'student@apex.test',
        ]);

        $service = app(CampusDriveService::class);
        $drive = $service->createDrive($this->admin, [
            'title' => 'Draft Then Publish Drive',
            'college_id' => $this->college->id,
            'department_codes' => ['engineering'],
            'branch_codes' => ['cse'],
            'publish_now' => false,
            'rounds' => [
                [
                    'round_number' => 1,
                    'title' => 'Round 1 Soft Skills',
                    'round_type' => CampusDriveRound::TYPE_SOFT_SKILLS,
                    'duration_minutes' => 30,
                    'config' => ['question_set_ids' => [$this->set1->id]],
                ],
            ],
        ]);

        Mail::assertNothingSent();

        $service->publishDrive($drive);

        Mail::assertSent(CampusDriveScheduledMail::class, function (CampusDriveScheduledMail $mail) use ($student) {
            return $mail->hasTo($student->email) && $mail->kind === SendCampusDriveMail::KIND_DRIVE_SCHEDULED;
        });

        $round2 = $service->upsertRound($this->admin, $drive->fresh(), [
            'round_number' => 2,
            'title' => 'Round 2 AI Interview',
            'round_type' => CampusDriveRound::TYPE_AI_INTERVIEW,
            'duration_minutes' => 30,
            'publish_now' => true,
        ]);

        Mail::assertSent(CampusDriveScheduledMail::class, function (CampusDriveScheduledMail $mail) use ($student, $round2) {
            return $mail->hasTo($student->email)
                && $mail->kind === SendCampusDriveMail::KIND_ROUND_SCHEDULED
                && $mail->round?->id === $round2->id;
        });
    }

    public function test_large_cohort_batches_campus_drive_emails_via_bus(): void
    {
        Bus::fake();

        for ($i = 1; $i <= 26; $i++) {
            User::factory()->create([
                'role' => User::ROLE_USER,
                'college_id' => $this->college->id,
                'department' => 'engineering',
                'branch_code' => 'cse',
                'is_blocked' => false,
                'email' => "student{$i}@apex.test",
            ]);
        }

        app(CampusDriveService::class)->createDrive($this->admin, [
            'title' => 'Large Batch Drive',
            'college_id' => $this->college->id,
            'department_codes' => ['engineering'],
            'branch_codes' => ['cse'],
            'publish_now' => true,
            'rounds' => [
                [
                    'round_number' => 1,
                    'title' => 'Round 1 Soft Skills',
                    'round_type' => CampusDriveRound::TYPE_SOFT_SKILLS,
                    'duration_minutes' => 30,
                    'config' => ['question_set_ids' => [$this->set1->id]],
                ],
            ],
        ]);

        Bus::assertBatched(function ($batch) {
            return $batch->jobs->count() === 26
                && $batch->jobs->every(fn ($job) => $job instanceof SendCampusDriveMail);
        });
    }
}
