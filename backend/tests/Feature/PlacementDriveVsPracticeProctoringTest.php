<?php

namespace Tests\Feature;

use App\Models\CampusDriveRound;
use App\Models\College;
use App\Models\Company;
use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\ContestProblem;
use App\Models\DriveCollegeMapping;
use App\Models\Interview;
use App\Models\PlacementDrive;
use App\Models\Problem;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillAssessmentQuestion;
use App\Models\SoftSkillQuestion;
use App\Models\User;
use App\Services\CampusDriveService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlacementDriveVsPracticeProctoringTest extends TestCase
{
    use RefreshDatabase;

    private College $college;

    private User $student;

    private User $superadmin;

    private User $tpo;

    private User $staff;

    protected function setUp(): void
    {
        parent::setUp();

        $this->college = College::create(['name' => 'Apex College', 'short_code' => 'APEX']);
        $this->student = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $this->college->id,
            'department' => 'engineering',
            'branch_code' => 'cse',
        ]);
        $this->superadmin = User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
        $this->staff = User::factory()->create([
            'role' => User::ROLE_ADMIN_INTERNAL,
            'permissions' => [User::PERM_SOFT_SKILLS, User::PERM_CONTESTS, User::PERM_DRIVES],
        ]);
        $this->tpo = User::factory()->create([
            'role' => User::ROLE_ADMIN_TPO,
            'college_id' => $this->college->id,
        ]);
    }

    public function test_practice_soft_skills_disables_dual_phone_camera_while_campus_and_staff_tpo_drives_require_it(): void
    {
        $question = SoftSkillQuestion::create([
            'category' => 'aptitude',
            'question_text' => '2 + 2 = ?',
            'options' => ['3', '4', '5', '6'],
            'correct_index' => 1,
            'is_active' => true,
        ]);

        // 1. Practice Library Set (opened from Soft Skills section)
        $practiceSet = SoftSkillAssessment::create([
            'slug' => 'practice-set-1',
            'title' => 'Soft Skill Assessment - Set 1',
            'status' => SoftSkillAssessment::STATUS_PUBLISHED,
            'assessment_type' => SoftSkillAssessment::TYPE_GENERAL,
            'is_question_set' => true,
            'question_set_number' => 1,
            'duration_minutes' => 30,
            'pass_percentage' => 60,
        ]);
        SoftSkillAssessmentQuestion::create([
            'soft_skill_assessment_id' => $practiceSet->id,
            'soft_skill_question_id' => $question->id,
            'display_order' => 0,
        ]);

        Sanctum::actingAs($this->student);

        $this->getJson("/api/soft-skills/{$practiceSet->slug}")
            ->assertOk()
            ->assertJsonPath('dual_camera_required', false);

        // Cannot pair phone camera for practice soft skills
        $this->postJson('/api/vault-proctoring/pair-session', [
            'surface' => 'soft_skill',
            'soft_skill_slug' => $practiceSet->slug,
        ])->assertStatus(422);

        $startPractice = $this->postJson("/api/soft-skills/{$practiceSet->slug}/start")
            ->assertOk()
            ->assertJsonPath('dual_camera_required', false);

        $sessionId = $startPractice->json('session.id');

        // Proctoring starts cleanly WITHOUT phone pairing for practice Soft Skills
        $this->postJson("/api/soft-skills/sessions/{$sessionId}/proctoring/start", [])
            ->assertOk();

        // 2. SuperAdmin Campus Drive Studio Soft Skills round (built from the SAME Set 1!)
        app(CampusDriveService::class)->createDrive($this->superadmin, [
            'title' => 'Apex Campus Drive',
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
                    'config' => ['question_set_ids' => [$practiceSet->id]],
                ],
            ],
        ]);

        // Set 1 itself remains practice-only when opened from Soft Skills section
        $this->getJson("/api/soft-skills/{$practiceSet->slug}")
            ->assertOk()
            ->assertJsonPath('dual_camera_required', false);

        // Isolated drive assessment requires ALL proctoring + dual phone camera
        $driveAssessment = SoftSkillAssessment::where('assessment_type', SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT)->firstOrFail();

        $this->getJson("/api/soft-skills/{$driveAssessment->slug}")
            ->assertOk()
            ->assertJsonPath('proctoring_required', true)
            ->assertJsonPath('dual_camera_required', true);

        $driveSessionRes = $this->postJson("/api/soft-skills/{$driveAssessment->slug}/start")
            ->assertOk()
            ->assertJsonPath('proctoring_required', true)
            ->assertJsonPath('dual_camera_required', true);

        $driveSessionId = $driveSessionRes->json('session.id');
        $this->postJson("/api/soft-skills/sessions/{$driveSessionId}/proctoring/start", [])
            ->assertStatus(428)
            ->assertJsonPath('code', 'back_camera_required');

        // 3. AptRun Staff & TPO placement-drive-linked Soft Skills also enforce dual camera
        $company = Company::create(['name' => 'Acme Corp', 'slug' => 'acme-corp']);
        $drive = PlacementDrive::create([
            'company_id' => $company->id,
            'title' => 'Acme TPO Drive',
            'role_title' => 'SDE',
            'status' => PlacementDrive::STATUS_PUBLISHED,
            'source' => PlacementDrive::SOURCE_TPO_CREATED,
            'owning_college_id' => $this->college->id,
            'created_by' => $this->tpo->id,
        ]);
        DriveCollegeMapping::create([
            'placement_drive_id' => $drive->id,
            'college_id' => $this->college->id,
            'status' => DriveCollegeMapping::STATUS_APPROVED,
            'is_active' => true,
        ]);

        $tpoDriveSoft = SoftSkillAssessment::create([
            'slug' => 'tpo-drive-soft-skills',
            'title' => 'TPO Placement Drive Soft Skills',
            'status' => SoftSkillAssessment::STATUS_PUBLISHED,
            'assessment_type' => SoftSkillAssessment::TYPE_TPO_MOCK,
            'owning_college_id' => $this->college->id,
            'placement_drive_id' => $drive->id,
            'duration_minutes' => 30,
            'pass_percentage' => 60,
        ]);
        $staffDriveSoft = SoftSkillAssessment::create([
            'slug' => 'staff-drive-soft-skills',
            'title' => 'Staff Placement Drive Soft Skills',
            'status' => SoftSkillAssessment::STATUS_PUBLISHED,
            'assessment_type' => SoftSkillAssessment::TYPE_GENERAL,
            'placement_drive_id' => $drive->id,
            'duration_minutes' => 30,
            'pass_percentage' => 60,
        ]);

        $this->getJson("/api/soft-skills/{$tpoDriveSoft->slug}")
            ->assertOk()
            ->assertJsonPath('proctoring_required', true)
            ->assertJsonPath('dual_camera_required', true);

        $this->getJson("/api/soft-skills/{$staffDriveSoft->slug}")
            ->assertOk()
            ->assertJsonPath('proctoring_required', true)
            ->assertJsonPath('dual_camera_required', true);
    }

    public function test_daily_challenge_disables_dual_camera_while_placement_drive_coding_and_ai_interviews_require_it(): void
    {
        $problem = Problem::create([
            'slug' => 'sum-two',
            'title' => 'Sum Two',
            'difficulty' => 'easy',
            'description' => 'Add two numbers',
            'examples' => [['input' => '1 2', 'output' => '3']],
            'constraints' => [],
            'hints' => [],
            'tags' => ['math'],
            'starter_code' => ['python' => 'print(1)'],
            'serial_number' => 1,
        ]);

        $dailyContest = Contest::create([
            'title' => 'AptRun Daily Challenge',
            'slug' => 'aptrun-daily-1',
            'contest_type' => Contest::CONTEST_TYPE_DAILY,
            'status' => Contest::STATUS_PUBLISHED,
            'start_at' => now()->subMinute(),
            'end_at' => now()->addHour(),
        ]);
        $dailyCp = ContestProblem::create([
            'contest_id' => $dailyContest->id,
            'problem_id' => $problem->id,
            'points' => 100,
            'display_order' => 0,
        ]);
        ContestParticipant::create([
            'contest_id' => $dailyContest->id,
            'user_id' => $this->student->id,
            'registered_at' => now(),
        ]);

        $company = Company::create(['name' => 'Orbit Tech', 'slug' => 'orbit-tech']);
        $drive = PlacementDrive::create([
            'company_id' => $company->id,
            'title' => 'Orbit Hiring Drive',
            'role_title' => 'Developer',
            'status' => PlacementDrive::STATUS_PUBLISHED,
            'source' => PlacementDrive::SOURCE_CATALOG,
            'created_by' => $this->staff->id,
        ]);
        DriveCollegeMapping::create([
            'placement_drive_id' => $drive->id,
            'college_id' => $this->college->id,
            'status' => DriveCollegeMapping::STATUS_APPROVED,
            'is_active' => true,
        ]);

        $driveContest = Contest::create([
            'title' => 'Orbit Coding Round',
            'slug' => 'orbit-coding-round',
            'contest_type' => Contest::CONTEST_TYPE_COMPANY,
            'company_id' => $company->id,
            'placement_drive_id' => $drive->id,
            'status' => Contest::STATUS_PUBLISHED,
            'start_at' => now()->subMinute(),
            'end_at' => now()->addHour(),
        ]);
        $driveContest->colleges()->attach($this->college->id);
        $driveCp = ContestProblem::create([
            'contest_id' => $driveContest->id,
            'problem_id' => $problem->id,
            'points' => 100,
            'display_order' => 0,
        ]);
        ContestParticipant::create([
            'contest_id' => $driveContest->id,
            'user_id' => $this->student->id,
            'registered_at' => now(),
        ]);

        Sanctum::actingAs($this->student);

        // Daily Challenge has NO dual phone camera
        $this->getJson("/api/contests/{$dailyContest->slug}")
            ->assertOk()
            ->assertJsonPath('dual_camera_required', false);

        $this->postJson("/api/contests/{$dailyContest->slug}/problems/{$dailyCp->id}/proctoring/start", [])
            ->assertOk();

        // Placement Drive Coding Round enforces dual phone camera
        $this->getJson("/api/contests/{$driveContest->slug}")
            ->assertOk()
            ->assertJsonPath('dual_camera_required', true)
            ->assertJsonPath('is_placement_drive', true);

        $this->postJson("/api/contests/{$driveContest->slug}/problems/{$driveCp->id}/proctoring/start", [])
            ->assertStatus(428)
            ->assertJsonPath('code', 'back_camera_required');

        // Launchpad AI interview & Campus Drive AI Interview both enforce dual-camera proctoring
        $launchpadInterview = Interview::create([
            'title' => 'Launchpad AI',
            'slug' => 'launchpad-ai',
            'interview_type' => Interview::INTERVIEW_TYPE_COLLEGE_ASSESSMENT,
            'status' => Interview::STATUS_PUBLISHED,
        ]);
        $this->assertTrue($launchpadInterview->requiresDualCameraProctoring());

        $campusDriveInterview = Interview::create([
            'title' => 'Campus Drive AI Round',
            'slug' => 'campus-drive-ai-round',
            'interview_type' => Interview::INTERVIEW_TYPE_COLLEGE_ASSESSMENT,
            'placement_drive_id' => $drive->id,
            'status' => Interview::STATUS_PUBLISHED,
        ]);
        $this->assertTrue($campusDriveInterview->requiresDualCameraProctoring());
    }
}
