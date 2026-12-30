<?php

namespace Database\Seeders;

use App\Models\College;
use App\Models\Contest;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillAssessmentQuestion;
use App\Models\SoftSkillQuestion;
use App\Models\User;
use App\Services\SoftSkillQuestionSetService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Idempotent backfill & demo seeder for unified Coding / SQL / Soft Skills
 * contests:
 *  1. Backfills `contest_format` on existing contests (coding | sql | coding_sql).
 *  2. Ensures a demo Soft Skills Mock Contest exists for Apex College so the
 *     unified TPO Mock Contests & SuperAdmin Contests views are testable out of
 *     the box.
 */
class ContestFormatBackfillSeeder extends Seeder
{
    public function run(): void
    {
        if (
            ! Schema::hasTable('contests')
            || ! Schema::hasColumn('contests', 'contest_format')
            || ! Schema::hasColumn('contests', 'soft_skill_assessment_id')
        ) {
            return;
        }

        $this->backfillContestFormats();
        $this->seedApexSoftSkillMockContest();
    }

    private function backfillContestFormats(): void
    {
        // Sync any contest linked to a SoftSkillAssessment first.
        DB::table('contests')
            ->whereNotNull('soft_skill_assessment_id')
            ->where('contest_format', '!=', Contest::FORMAT_SOFT_SKILLS)
            ->update(['contest_format' => Contest::FORMAT_SOFT_SKILLS]);

        if (! Schema::hasTable('contest_problems') || ! Schema::hasTable('problems') || ! Schema::hasColumn('problems', 'problem_type')) {
            return;
        }

        $typesByContest = DB::table('contest_problems as cp')
            ->join('problems as p', 'p.id', '=', 'cp.problem_id')
            ->select('cp.contest_id', DB::raw("COALESCE(NULLIF(p.problem_type, ''), 'coding') as problem_type"))
            ->distinct()
            ->get()
            ->groupBy('contest_id');

        foreach ($typesByContest as $contestId => $rows) {
            $types = $rows->pluck('problem_type')->unique()->values()->all();
            $hasSql = in_array('sql', $types, true);
            $hasCoding = in_array('coding', $types, true);

            $format = match (true) {
                $hasSql && $hasCoding => Contest::FORMAT_CODING_SQL,
                $hasSql => Contest::FORMAT_SQL,
                default => Contest::FORMAT_CODING,
            };

            DB::table('contests')
                ->where('id', (int) $contestId)
                ->whereNull('soft_skill_assessment_id')
                ->update(['contest_format' => $format]);
        }
    }

    private function seedApexSoftSkillMockContest(): void
    {
        $apex = College::where('short_code', 'APEX')->first();
        $tpo = User::where('email', 'tpo@apex.edu.in')->first();

        if (! $apex || ! $tpo) {
            return;
        }

        if (! SoftSkillQuestion::where('is_active', true)->exists()) {
            return;
        }

        $assessment = SoftSkillAssessment::updateOrCreate(
            ['slug' => 'apex-aptitude-soft-skills-mock'],
            [
                'title' => 'Apex Pre-Placement Aptitude & Soft Skills Mock',
                'description' => 'Timed campus mock covering Quantitative Aptitude, Logical Reasoning, and Verbal English.',
                'status' => SoftSkillAssessment::STATUS_PUBLISHED,
                'assessment_type' => SoftSkillAssessment::TYPE_TPO_MOCK,
                'is_question_set' => false,
                'owning_college_id' => $apex->id,
                'duration_minutes' => 45,
                'pass_percentage' => 60,
                'max_attempts' => null,
                'created_by' => $tpo->id,
            ]
        );

        if (! $assessment->assessmentQuestions()->exists()) {
            $firstSet = SoftSkillAssessment::questionSets()
                ->where('status', SoftSkillAssessment::STATUS_PUBLISHED)
                ->orderBy('question_set_number')
                ->first();

            if ($firstSet && $firstSet->assessmentQuestions()->exists()) {
                app(SoftSkillQuestionSetService::class)->attach($assessment, $firstSet, $tpo);
            } else {
                $order = 0;
                foreach ([
                    SoftSkillQuestion::CATEGORY_APTITUDE => 5,
                    SoftSkillQuestion::CATEGORY_REASONING => 5,
                    SoftSkillQuestion::CATEGORY_ENGLISH => 5,
                ] as $category => $limit) {
                    $picked = SoftSkillQuestion::where('category', $category)
                        ->where('is_active', true)
                        ->orderBy('id')
                        ->limit($limit)
                        ->get();
                    foreach ($picked as $question) {
                        SoftSkillAssessmentQuestion::create([
                            'soft_skill_assessment_id' => $assessment->id,
                            'soft_skill_question_id' => $question->id,
                            'display_order' => $order++,
                        ]);
                    }
                }
            }
        }

        Contest::updateOrCreate(
            ['slug' => 'apex-aptitude-soft-skills-mock'],
            [
                'title' => $assessment->title,
                'description' => $assessment->description,
                'start_at' => now()->subDays(1),
                'end_at' => now()->addDays(14),
                'is_rated' => false,
                'status' => Contest::STATUS_PUBLISHED,
                'contest_type' => Contest::CONTEST_TYPE_TPO_MOCK,
                'contest_format' => Contest::FORMAT_SOFT_SKILLS,
                'owning_college_id' => $apex->id,
                'soft_skill_assessment_id' => $assessment->id,
                'created_by' => $tpo->id,
            ]
        );
    }
}
