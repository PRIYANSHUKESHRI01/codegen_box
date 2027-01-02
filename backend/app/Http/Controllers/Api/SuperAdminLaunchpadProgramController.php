<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\College;
use App\Models\CollegeAssessment;
use App\Models\CollegeAssessmentAssignment;
use App\Models\LaunchpadProgram;
use App\Models\LaunchpadProgramEnrollment;
use App\Models\User;
use App\Services\CollegeAssessmentService;
use App\Services\LaunchpadProgramService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * SuperAdmin console for multi-assessment Launchpad campaigns
 * (Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026):
 *   - Tech Track (21 days, 3 rotated assessments x [Soft Skills + Coding + AI Interview])
 *   - Non-Tech Track (5 days, 3 rotated assessments x [Soft Skills & Aptitude + Role/HR AI Interview])
 * Targets Colleges -> Branches -> Students, rotates Sets 1/2/3 across each college cohort,
 * tracks 60%+ Readiness + Assessment scores, sends reminders, and exports CSV.
 */
class SuperAdminLaunchpadProgramController extends Controller
{
    public function __construct(private readonly LaunchpadProgramService $service) {}

    public function index(): JsonResponse
    {
        $programs = LaunchpadProgram::query()
            ->withCount([
                'enrollments as enrolled_count',
                'enrollments as in_progress_count' => fn ($q) => $q->where('status', LaunchpadProgramEnrollment::STATUS_IN_PROGRESS),
                'enrollments as completed_count' => fn ($q) => $q->where('status', LaunchpadProgramEnrollment::STATUS_COMPLETED),
            ])
            ->latest('id')
            ->get();

        $programIds = $programs->pluck('id')->all();
        $enrolledCollegesByProgram = $programIds !== []
            ? LaunchpadProgramEnrollment::query()
                ->whereIn('launchpad_program_id', $programIds)
                ->whereNotNull('college_id')
                ->select(['launchpad_program_id', 'college_id'])
                ->distinct()
                ->get()
                ->groupBy('launchpad_program_id')
                ->map(fn ($rows) => $rows->pluck('college_id')->map(fn ($v) => (int) $v)->unique()->values()->all())
            : collect();

        $allCollegeIds = $programs
            ->flatMap(function (LaunchpadProgram $p) use ($enrolledCollegesByProgram) {
                $scopeIds = array_map('intval', $p->target_scope['college_ids'] ?? []);
                $enrolledIds = $enrolledCollegesByProgram->get($p->id, []);

                return array_merge($scopeIds, $enrolledIds);
            })
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values()
            ->all();

        $collegeMap = $allCollegeIds !== []
            ? College::query()->whereIn('id', $allCollegeIds)->get(['id', 'name', 'short_code'])->keyBy('id')
            : collect();

        $payload = $programs->map(function (LaunchpadProgram $p) use ($enrolledCollegesByProgram, $collegeMap) {
            $scopeIds = array_values(array_unique(array_filter(array_map('intval', $p->target_scope['college_ids'] ?? []))));
            $resolvedIds = $scopeIds !== [] ? $scopeIds : ($enrolledCollegesByProgram->get($p->id, []));
            $targetColleges = collect($resolvedIds)
                ->map(fn (int $cid) => $collegeMap->get($cid))
                ->filter()
                ->values()
                ->map(fn (College $c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'short_code' => $c->short_code,
                ])
                ->all();

            return [
                'id' => $p->id,
                'slug' => $p->slug,
                'title' => $p->title,
                'subtitle' => $p->subtitle,
                'description' => $p->description,
                'track' => $p->track,
                'status' => $p->status,
                'duration_days' => $p->duration_days,
                'min_readiness_percent' => $p->min_readiness_percent,
                'passing_score_percent' => $p->passing_score_percent,
                'enforce_proctoring' => $p->enforce_proctoring,
                'target_scope' => $p->target_scope,
                'target_colleges' => $targetColleges,
                'starts_at' => $p->starts_at?->toIso8601String(),
                'ends_at' => $p->ends_at?->toIso8601String(),
                'published_at' => $p->published_at?->toIso8601String(),
                'scores_published' => $p->areScoresPublished(),
                'scores_published_at' => $p->scores_published_at?->toIso8601String(),
                'last_reminded_at' => $p->last_reminded_at?->toIso8601String(),
                'last_reminded_count' => $p->last_reminded_count !== null ? (int) $p->last_reminded_count : null,
                'last_push_mail_at' => $p->last_push_mail_at?->toIso8601String(),
                'last_push_mail_mode' => $p->last_push_mail_mode,
                'last_push_mail_count' => $p->last_push_mail_count !== null ? (int) $p->last_push_mail_count : null,
                'enrolled_count' => (int) $p->enrolled_count,
                'in_progress_count' => (int) $p->in_progress_count,
                'completed_count' => (int) $p->completed_count,
            ];
        });

        return response()->json(['programs' => $payload]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'subtitle' => ['sometimes', 'nullable', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'track' => ['required', Rule::in(LaunchpadProgram::TRACKS)],
            'duration_days' => ['sometimes', 'integer', 'min:1', 'max:90'],
            'min_readiness_percent' => ['sometimes', 'numeric', 'min:1', 'max:100'],
            'passing_score_percent' => ['sometimes', 'numeric', 'min:1', 'max:100'],
            'enforce_proctoring' => ['sometimes', 'boolean'],
            'publish_now' => ['sometimes', 'boolean'],
            'target_scope' => ['sometimes', 'array'],
            'target_scope.college_ids' => ['sometimes', 'array'],
            'target_scope.college_ids.*' => ['integer'],
            'target_scope.department_codes' => ['sometimes', 'array'],
            'target_scope.department_codes.*' => ['string'],
            'target_scope.branch_codes' => ['sometimes', 'array'],
            'target_scope.branch_codes.*' => ['string'],
            'target_scope.student_mode' => ['sometimes', 'in:all_matching,selected'],
            'target_scope.user_ids' => ['sometimes', 'array'],
            'target_scope.user_ids.*' => ['integer'],
        ]);

        $program = $this->service->createProgram($request->user(), $validated);

        return response()->json([
            'message' => 'Launchpad 2026 program created with 3 rotated assessment sets.',
            'program' => $program,
        ], 201);
    }

    public function show(Request $request, LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $filters = $request->validate([
            'user_id' => ['sometimes', 'nullable', 'integer'],
            'college_id' => ['sometimes', 'nullable', 'integer'],
            'branch_code' => ['sometimes', 'nullable', 'string'],
            'status' => ['sometimes', 'nullable', 'string'],
            'qualification' => ['sometimes', 'nullable', 'in:fully_qualified,readiness_ready,below_benchmark'],
            'min_readiness' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'max_readiness' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'min_avg_score' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'max_avg_score' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'sort' => ['sometimes', 'nullable', 'in:avg_desc,avg_asc,readiness_desc,readiness_asc'],
            'q' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);

        $dataset = $this->service->resultsDataset($launchpadProgram, $filters);

        return response()->json([
            'program' => [
                ...$launchpadProgram->toArray(),
                'scores_published' => $launchpadProgram->areScoresPublished(),
            ],
            'summary' => $dataset['summary'],
            'rows' => $dataset['rows'],
        ]);
    }

    public function publish(Request $request, LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $validated = $request->validate([
            'track' => ['sometimes', Rule::in(LaunchpadProgram::TRACKS)],
            'duration_days' => ['sometimes', 'integer', 'min:1', 'max:90'],
            'target_scope' => ['sometimes', 'array'],
            'target_scope.college_ids' => ['sometimes', 'array'],
            'target_scope.college_ids.*' => ['integer'],
            'target_scope.department_codes' => ['sometimes', 'array'],
            'target_scope.department_codes.*' => ['string'],
            'target_scope.branch_codes' => ['sometimes', 'array'],
            'target_scope.branch_codes.*' => ['string'],
            'target_scope.student_mode' => ['sometimes', 'in:all_matching,selected'],
            'target_scope.user_ids' => ['sometimes', 'array'],
            'target_scope.user_ids.*' => ['integer'],
        ]);

        $published = $this->service->publish(
            $launchpadProgram,
            $request->user(),
            $validated['track'] ?? null,
            $validated['target_scope'] ?? null,
            isset($validated['duration_days']) ? (int) $validated['duration_days'] : null,
        );

        return response()->json([
            'message' => 'Program published! Students have been notified and their countdown has started.',
            'program' => $published,
        ]);
    }

    public function close(LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $closed = $this->service->close($launchpadProgram);

        return response()->json([
            'message' => 'Program closed.',
            'program' => $closed,
        ]);
    }

    public function unpublish(LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $unpublished = $this->service->unpublish($launchpadProgram);

        return response()->json([
            'message' => 'Program unpublished. Publishing again will restart the full countdown timer.',
            'program' => $unpublished,
        ]);
    }

    public function publishScores(LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $updated = $this->service->publishScores($launchpadProgram);

        return response()->json([
            'message' => 'Scores published! Students can now see their live assessment results & scores.',
            'program' => [
                ...$updated->toArray(),
                'scores_published' => $updated->areScoresPublished(),
            ],
        ]);
    }

    public function unpublishScores(LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $updated = $this->service->unpublishScores($launchpadProgram);

        return response()->json([
            'message' => 'Scores hidden from students while under review.',
            'program' => [
                ...$updated->toArray(),
                'scores_published' => $updated->areScoresPublished(),
            ],
        ]);
    }

    public function remind(LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $count = $this->service->sendDeadlineReminders($launchpadProgram, force: true);
        $fresh = $launchpadProgram->fresh();

        return response()->json([
            'message' => "Deadline reminder sent to {$count} pending student(s).",
            'reminded_count' => $count,
            'last_reminded_at' => $fresh?->last_reminded_at?->toIso8601String(),
            'last_reminded_count' => $fresh?->last_reminded_count !== null ? (int) $fresh->last_reminded_count : null,
        ]);
    }

    public function pushMail(Request $request, LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $validated = $request->validate([
            'target_mode' => ['required', Rule::in(['not_attempted', 'incomplete', 'all', 'selected'])],
            'user_ids' => ['sometimes', 'array'],
            'user_ids.*' => ['integer'],
            'college_id' => ['sometimes', 'nullable', 'integer'],
            'branch_code' => ['sometimes', 'nullable', 'string', 'max:60'],
            'q' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);

        $result = $this->service->pushEmails($launchpadProgram, $validated, $request->user());

        return response()->json($result);
    }

    public function syncAssignments(Request $request, LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $validated = $request->validate([
            'target_scope' => ['required', 'array'],
            'target_scope.college_ids' => ['sometimes', 'array'],
            'target_scope.college_ids.*' => ['integer'],
            'target_scope.department_codes' => ['sometimes', 'array'],
            'target_scope.department_codes.*' => ['string'],
            'target_scope.branch_codes' => ['sometimes', 'array'],
            'target_scope.branch_codes.*' => ['string'],
            'target_scope.student_mode' => ['sometimes', 'in:all_matching,selected'],
            'target_scope.user_ids' => ['sometimes', 'array'],
            'target_scope.user_ids.*' => ['integer'],
            'prune_unstarted' => ['sometimes', 'boolean'],
        ]);

        $launchpadProgram->update(['target_scope' => $validated['target_scope']]);
        $count = $this->service->syncEnrollments(
            $launchpadProgram,
            $validated['target_scope'],
            (bool) ($validated['prune_unstarted'] ?? false),
            notifyNew: true
        );

        return response()->json([
            'message' => "Synced {$count} target student(s) with rotated sets.",
            'enrolled_count' => $launchpadProgram->enrollments()->count(),
        ]);
    }

    public function destroy(Request $request, LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $snapshot = [
            'id' => $launchpadProgram->id,
            'slug' => $launchpadProgram->slug,
            'title' => $launchpadProgram->title,
            'track' => $launchpadProgram->track,
            'status' => $launchpadProgram->status,
            'enrollments_count' => $launchpadProgram->enrollments()->count(),
        ];

        $this->service->deleteProgram($launchpadProgram);

        if ($request->user()) {
            ActivityLog::record(
                $request->user(),
                'launchpad_program.deleted',
                LaunchpadProgram::class,
                "{$snapshot['title']} ({$snapshot['slug']})",
                $snapshot
            );
        }

        return response()->json(['message' => 'Launchpad program deleted.']);
    }

    public function studentProctoring(LaunchpadProgram $launchpadProgram, User $user): JsonResponse
    {
        return response()->json(
            $this->service->studentProctoringDetails($launchpadProgram, $user)
        );
    }

    public function grantReaccess(
        Request $request,
        LaunchpadProgram $launchpadProgram,
        User $user,
        CollegeAssessment $collegeAssessment,
        CollegeAssessmentService $assessments
    ): JsonResponse {
        $enrollment = LaunchpadProgramEnrollment::query()
            ->where('launchpad_program_id', $launchpadProgram->id)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $allowedIds = array_filter([
            $enrollment->assessment_1_id,
            $enrollment->assessment_2_id,
            $enrollment->assessment_3_id,
        ]);
        abort_unless(in_array($collegeAssessment->id, $allowedIds, true), 404);

        $assignment = CollegeAssessmentAssignment::query()
            ->where('college_assessment_id', $collegeAssessment->id)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $updated = $assessments->grantReaccess($assignment, $request->user());

        return response()->json([
            'message' => "Re-access granted to {$user->name} for {$collegeAssessment->title}. They can now resume remaining rounds in one sitting.",
            'assignment' => [
                'id' => $updated->id,
                'status' => $updated->status,
                'abandoned_locked' => $updated->isAbandonedLocked(),
                'reaccess_granted' => $updated->reaccess_granted_at !== null,
                'reaccess_count' => (int) $updated->reaccess_count,
            ],
        ]);
    }

    public function adjustScore(
        Request $request,
        LaunchpadProgram $launchpadProgram,
        User $user,
        CollegeAssessment $collegeAssessment,
        CollegeAssessmentService $assessments
    ): JsonResponse {
        $enrollment = LaunchpadProgramEnrollment::query()
            ->where('launchpad_program_id', $launchpadProgram->id)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $allowedIds = array_filter([
            $enrollment->assessment_1_id,
            $enrollment->assessment_2_id,
            $enrollment->assessment_3_id,
        ]);
        abort_unless(in_array($collegeAssessment->id, $allowedIds, true), 404);

        $validated = $request->validate([
            'soft_skill_score_percent' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'coding_score_percent' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'interview_score_percent' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'score_deduction_percent' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'reason' => ['sometimes', 'nullable', 'string', 'max:240'],
            'reset_to_raw' => ['sometimes', 'boolean'],
        ]);

        $assignment = CollegeAssessmentAssignment::query()
            ->where('college_assessment_id', $collegeAssessment->id)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $updated = $assessments->adjustScores($assignment, $request->user(), $validated);
        $this->service->syncProgramProgress($launchpadProgram);

        return response()->json([
            'message' => "Marks updated for {$user->name} ({$collegeAssessment->title}). Live scorecards & student dashboard updated.",
            'assignment' => [
                'id' => $updated->id,
                'status' => $updated->status,
                'soft_skill_score_percent' => $updated->soft_skill_score_percent,
                'coding_score_percent' => $updated->coding_score_percent,
                'interview_score_percent' => $updated->interview_score_percent,
                'raw_overall_score_percent' => $updated->raw_overall_score_percent,
                'score_deduction_percent' => (float) ($updated->score_deduction_percent ?? 0),
                'score_adjustment_reason' => $updated->score_adjustment_reason,
                'score_adjusted_at' => $updated->score_adjusted_at?->toIso8601String(),
                'overall_score_percent' => $updated->overall_score_percent,
            ],
        ]);
    }

    public function exportCsv(Request $request, LaunchpadProgram $launchpadProgram): StreamedResponse
    {
        $filters = $request->validate([
            'user_id' => ['sometimes', 'nullable', 'integer'],
            'college_id' => ['sometimes', 'nullable', 'integer'],
            'branch_code' => ['sometimes', 'nullable', 'string'],
            'status' => ['sometimes', 'nullable', 'string'],
            'qualification' => ['sometimes', 'nullable', 'in:fully_qualified,readiness_ready,below_benchmark'],
            'min_readiness' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'max_readiness' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'min_avg_score' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'max_avg_score' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'sort' => ['sometimes', 'nullable', 'in:avg_desc,avg_asc,readiness_desc,readiness_asc'],
            'q' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);

        $dataset = $this->service->resultsDataset($launchpadProgram, $filters);
        $userSuffix = ! empty($filters['user_id']) ? '-student-'.(int) $filters['user_id'] : '';
        $filename = $launchpadProgram->slug.$userSuffix.'-report-'.now()->format('Ymd-His').'.csv';

        $fmtScore = static fn ($val): string => $val !== null ? number_format((float) $val, 2, '.', '') : '';
        $fmtSlotStatus = static fn (array $slot): string => ! empty($slot['blocked_by_proctoring'])
            ? 'blocked_by_proctoring'
            : (string) ($slot['status'] ?? 'assigned');

        return response()->streamDownload(function () use ($launchpadProgram, $dataset, $fmtScore, $fmtSlotStatus) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");

            fputcsv($out, [
                'Program',
                'Track',
                'Student Name',
                'Email',
                'Roll Number',
                'College',
                'Department',
                'Branch',
                'Enrollment Status',
                'Readiness Score (%)',
                'Readiness >= 60%',
                'Assessment 1 Set',
                'Assessment 1 Status',
                'Assessment 1 Soft Skills (%)',
                'Assessment 1 Coding (%)',
                'Assessment 1 AI Interview (%)',
                'Assessment 1 Overall (%)',
                'Assessment 2 Set',
                'Assessment 2 Status',
                'Assessment 2 Soft Skills (%)',
                'Assessment 2 Coding (%)',
                'Assessment 2 AI Interview (%)',
                'Assessment 2 Overall (%)',
                'Assessment 3 Set',
                'Assessment 3 Status',
                'Assessment 3 Soft Skills (%)',
                'Assessment 3 Coding (%)',
                'Assessment 3 AI Interview (%)',
                'Assessment 3 Overall (%)',
                'Assessments Completed',
                'Program Avg Score (%)',
                'Final Qualification',
                'Front Cam Photos',
                'Back Phone Photos',
                'Suspicious Photos',
                'Proctoring Violations',
            ]);

            foreach ($dataset['rows'] as $row) {
                $s = $row['student'];
                $a1 = $row['assessment_1'];
                $a2 = $row['assessment_2'];
                $a3 = $row['assessment_3'];

                fputcsv($out, [
                    $launchpadProgram->title,
                    strtoupper($launchpadProgram->track),
                    $s['name'] ?? '',
                    $s['email'] ?? '',
                    $s['roll_number'] ?? '',
                    $s['college']['name'] ?? '',
                    $s['department'] ?? '',
                    $s['branch'] ?? ($s['branch_code'] ?? ''),
                    $row['status'],
                    number_format((float) $row['readiness_score'], 2, '.', ''),
                    $row['readiness_qualified'] ? 'Yes' : 'No',
                    'Set '.$a1['set'],
                    $fmtSlotStatus($a1),
                    $fmtScore($a1['soft_skill_score_percent'] ?? null),
                    $fmtScore($a1['coding_score_percent'] ?? null),
                    $fmtScore($a1['interview_score_percent'] ?? null),
                    $fmtScore($a1['overall_score_percent'] ?? null),
                    'Set '.$a2['set'],
                    $fmtSlotStatus($a2),
                    $fmtScore($a2['soft_skill_score_percent'] ?? null),
                    $fmtScore($a2['coding_score_percent'] ?? null),
                    $fmtScore($a2['interview_score_percent'] ?? null),
                    $fmtScore($a2['overall_score_percent'] ?? null),
                    'Set '.$a3['set'],
                    $fmtSlotStatus($a3),
                    $fmtScore($a3['soft_skill_score_percent'] ?? null),
                    $fmtScore($a3['coding_score_percent'] ?? null),
                    $fmtScore($a3['interview_score_percent'] ?? null),
                    $fmtScore($a3['overall_score_percent'] ?? null),
                    $row['assessments_completed'].'/3',
                    $fmtScore($row['program_avg_score'] ?? null),
                    $row['fully_qualified'] ? 'Qualified' : 'Pending / Below Benchmark',
                    (int) ($row['total_front_photos'] ?? 0),
                    (int) ($row['total_back_photos'] ?? 0),
                    (int) ($row['total_suspicious_photos'] ?? 0),
                    (int) ($row['total_violations'] ?? 0),
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
