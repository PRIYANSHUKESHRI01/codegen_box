<?php

namespace Database\Seeders;

use App\Models\CampusDrive;
use App\Models\CampusDriveRegistration;
use App\Models\CampusDriveRound;
use App\Models\CampusDriveRoundAssignment;
use App\Models\College;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillSession;
use App\Models\User;
use App\Services\CampusDriveService;
use App\Support\AcademicYear;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Idempotent demo seeder for Campus Drive Studio:
 *  - Ensures a clean B.Tech 4th-year Engineering CSE cohort with sequential roll numbers exists on Apex Institute
 *  - Creates a published Campus Placement Drive with Round 1 (Soft Skills) using Roll-Number Rotating Sets (Set 1, Set 2, Set 3)
 *  - Seeds realistic completed attempts spanning <70 and >=70 marks so Superadmin filters & CSV exports work immediately
 */
class CampusDriveDemoSeeder extends Seeder
{
    public function run(): void
    {
        $college = College::where('short_code', 'APEX')->first() ?? College::orderBy('id')->first();
        if (! $college) {
            return;
        }

        $actor = User::where('role', User::ROLE_SUPERADMIN)->first() ?? User::orderBy('id')->first();
        if (! $actor) {
            return;
        }

        $setIds = SoftSkillAssessment::questionSets()
            ->where('status', SoftSkillAssessment::STATUS_PUBLISHED)
            ->whereIn('question_set_number', [1, 2, 3])
            ->orderBy('question_set_number')
            ->pluck('id')
            ->all();

        if (count($setIds) < 3) {
            $setIds = SoftSkillAssessment::questionSets()
                ->where('status', SoftSkillAssessment::STATUS_PUBLISHED)
                ->orderBy('id')
                ->limit(3)
                ->pluck('id')
                ->all();
        }

        if ($setIds === []) {
            return;
        }

        $gradYear4th = AcademicYear::graduationYearFor(4);
        $sampleRoster = [
            ['roll' => 'APX26CS001', 'name' => 'Aarav Sharma', 'email' => 'aarav.cs001@apex.edu.in', 'cgpa' => 8.9, 'score' => 88.0],
            ['roll' => 'APX26CS002', 'name' => 'Diya Patel', 'email' => 'diya.cs002@apex.edu.in', 'cgpa' => 8.5, 'score' => 76.0],
            ['roll' => 'APX26CS003', 'name' => 'Rohan Nair', 'email' => 'rohan.cs003@apex.edu.in', 'cgpa' => 7.6, 'score' => 64.0],
            ['roll' => 'APX26CS004', 'name' => 'Meera Iyer', 'email' => 'meera.cs004@apex.edu.in', 'cgpa' => 9.1, 'score' => 92.0],
            ['roll' => 'APX26CS005', 'name' => 'Kabir Verma', 'email' => 'kabir.cs005@apex.edu.in', 'cgpa' => 7.2, 'score' => 56.0],
            ['roll' => 'APX26CS006', 'name' => 'Ananya Gupta', 'email' => 'ananya.cs006@apex.edu.in', 'cgpa' => 8.7, 'score' => 80.0],
        ];

        $studentsByEmail = [];
        foreach ($sampleRoster as $item) {
            $student = User::firstOrCreate(
                ['email' => $item['email']],
                [
                    'name' => $item['name'],
                    'handle' => strtolower($item['roll']),
                    'password' => Hash::make('StudentDemo#2026'),
                    'must_change_password' => false,
                    'role' => User::ROLE_USER,
                    'college_id' => $college->id,
                    'roll_number' => $item['roll'],
                    'branch' => 'Computer Science & Engineering',
                    'graduation_year' => $gradYear4th,
                    'cgpa' => $item['cgpa'],
                ]
            );
            $student->forceFill([
                'college_id' => $college->id,
                'department' => 'engineering',
                'branch' => 'Computer Science & Engineering',
                'branch_code' => 'cse',
                'graduation_year' => $gradYear4th,
                'roll_number' => $item['roll'],
                'cgpa' => $item['cgpa'],
            ])->saveQuietly();
            $studentsByEmail[$item['email']] = ['user' => $student, 'score' => $item['score']];
        }

        $existing = CampusDrive::where('slug', 'apex-btech-4th-year-campus-drive')->first();
        if (! $existing) {
            $service = app(CampusDriveService::class);
            $drive = $service->createDrive($actor, [
                'title' => 'Apex B.Tech 4th Year Campus Drive (CSE)',
                'description' => 'College placement drive with Round 1 Soft Skills & Aptitude rotating across Set 1, Set 2, and Set 3 by roll number.',
                'college_id' => $college->id,
                'company_name' => 'AptRun Campus Hiring',
                'department_codes' => ['engineering'],
                'branch_codes' => ['cse'],
                'study_years' => [4],
                'passing_marks' => 70,
                'enforce_round_sequence' => true,
                'publish_now' => true,
                'rounds' => [
                    [
                        'round_number' => 1,
                        'title' => 'Round 1 · Soft Skills & Aptitude Paper',
                        'round_type' => CampusDriveRound::TYPE_SOFT_SKILLS,
                        'set_distribution_mode' => CampusDriveRound::MODE_ROLL_ROTATE,
                        'max_marks' => 100,
                        'pass_marks' => 70,
                        'duration_minutes' => 45,
                        'config' => [
                            'question_set_ids' => $setIds,
                        ],
                    ],
                ],
            ]);
            $drive->update(['slug' => 'apex-btech-4th-year-campus-drive']);
            $round1 = $drive->rounds()->first();
        } else {
            $round1 = $existing->rounds()->first();
        }

        if ($round1) {
            app(CampusDriveService::class)->assignCohortToRound($round1->drive, $round1);
            // Backfill study_year_snapshot for any already-completed rows from earlier run
            CampusDriveRoundAssignment::where('campus_drive_round_id', $round1->id)
                ->whereNull('study_year_snapshot')
                ->update(['study_year_snapshot' => 4]);

            foreach ($studentsByEmail as $entry) {
                /** @var User $student */
                $student = $entry['user'];
                CampusDriveRegistration::firstOrCreate(
                    ['campus_drive_id' => $round1->campus_drive_id, 'user_id' => $student->id],
                    ['registered_at' => now()->subHours(2)]
                );
                $score = (float) $entry['score'];
                $assignment = CampusDriveRoundAssignment::where('campus_drive_round_id', $round1->id)
                    ->where('user_id', $student->id)
                    ->first();

                if (! $assignment || ! $assignment->soft_skill_assessment_id || $assignment->marks_obtained !== null) {
                    continue;
                }

                $session = SoftSkillSession::firstOrCreate(
                    [
                        'soft_skill_assessment_id' => $assignment->soft_skill_assessment_id,
                        'user_id' => $student->id,
                        'attempt_number' => 1,
                    ],
                    [
                        'status' => SoftSkillSession::STATUS_COMPLETED,
                        'started_at' => now()->subMinutes(40),
                        'completed_at' => now()->subMinutes(5),
                        'score_percent' => $score,
                        'passed' => $score >= 70.0,
                        'category_breakdown' => ['aptitude' => ['correct' => (int) round($score / 12), 'total' => 8]],
                    ]
                );

                app(CampusDriveService::class)->applySoftSkillSession($round1, $assignment, $session);
            }
        }

        $this->command?->info('CampusDriveDemoSeeder: Seeded Apex B.Tech 4th Year Campus Drive with Set 1/2/3 roll-number rotation.');
    }
}
