<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LaunchpadProgram;
use App\Models\LaunchpadProgramEnrollment;
use App\Services\LaunchpadProgramService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Read-only Launchpad 2026 monitor for College TPOs (`role=admin_tpo`).
 * Always scoped strictly to `$request->user()->college_id`: lets the TPO see
 * how many students in their college attempted, completed, or have not attempted
 * yet, filter by branch/status/search, and export their college's read-only CSV.
 */
class TpoLaunchpadProgramController extends Controller
{
    public function __construct(private readonly LaunchpadProgramService $service) {}

    public function index(Request $request): JsonResponse
    {
        $collegeId = (int) $request->user()->college_id;
        abort_if($collegeId <= 0, 403, 'Your TPO account is not linked to a college.');

        $activeOnly = $request->boolean('active_only');

        $programs = LaunchpadProgram::query()
            ->where('status', '!=', LaunchpadProgram::STATUS_DRAFT)
            ->latest('id')
            ->get()
            ->filter(function (LaunchpadProgram $p) use ($collegeId, $activeOnly) {
                if (! $this->programTargetsCollege($p, $collegeId)) {
                    return false;
                }

                if ($activeOnly && ! $p->isOpenForTaking()) {
                    return false;
                }

                return true;
            })
            ->values();

        $payload = $programs->map(function (LaunchpadProgram $p) use ($collegeId) {
            $stats = $this->collegeSummaryCounts($p, $collegeId);

            return [
                'id' => $p->id,
                'slug' => $p->slug,
                'title' => $p->title,
                'subtitle' => $p->subtitle,
                'description' => $p->description,
                'track' => $p->track,
                'status' => $p->status,
                'is_open' => $p->isOpenForTaking(),
                'duration_days' => $p->duration_days,
                'min_readiness_percent' => $p->min_readiness_percent,
                'passing_score_percent' => $p->passing_score_percent,
                'starts_at' => $p->starts_at?->toIso8601String(),
                'ends_at' => $p->ends_at?->toIso8601String(),
                'published_at' => $p->published_at?->toIso8601String(),
                'read_only' => true,
                ...$stats,
            ];
        });

        return response()->json(['programs' => $payload]);
    }

    public function show(Request $request, LaunchpadProgram $launchpadProgram): JsonResponse
    {
        $collegeId = (int) $request->user()->college_id;
        abort_if($collegeId <= 0, 403, 'Your TPO account is not linked to a college.');
        abort_if($launchpadProgram->status === LaunchpadProgram::STATUS_DRAFT, 404);
        abort_unless($this->programTargetsCollege($launchpadProgram, $collegeId), 404);

        $filters = $request->validate([
            'branch_code' => ['sometimes', 'nullable', 'string'],
            'status' => ['sometimes', 'nullable', 'in:enrolled,in_progress,completed,attempted'],
            'qualification' => ['sometimes', 'nullable', 'in:fully_qualified,readiness_ready,below_benchmark'],
            'sort' => ['sometimes', 'nullable', 'in:avg_desc,avg_asc,readiness_desc,readiness_asc'],
            'q' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);

        // Force college_id to this TPO's own college; handle "attempted" shortcut filter cleanly.
        $serviceFilters = $filters;
        unset($serviceFilters['status']);
        if (! empty($filters['status']) && $filters['status'] !== 'attempted') {
            $serviceFilters['status'] = $filters['status'];
        }
        $serviceFilters['college_id'] = $collegeId;

        $dataset = $this->service->resultsDataset($launchpadProgram, $serviceFilters);
        $rows = $dataset['rows'];

        if (($filters['status'] ?? null) === 'attempted') {
            $rows = array_values(array_filter(
                $rows,
                fn (array $r) => in_array($r['status'], [LaunchpadProgramEnrollment::STATUS_IN_PROGRESS, LaunchpadProgramEnrollment::STATUS_COMPLETED], true)
            ));
        }

        $notStartedCount = collect($dataset['rows'])
            ->where('status', LaunchpadProgramEnrollment::STATUS_ENROLLED)
            ->count();
        $inProgressCount = collect($dataset['rows'])
            ->where('status', LaunchpadProgramEnrollment::STATUS_IN_PROGRESS)
            ->count();
        $completedCount = collect($dataset['rows'])
            ->where('status', LaunchpadProgramEnrollment::STATUS_COMPLETED)
            ->count();

        $allForCollege = LaunchpadProgramEnrollment::query()
            ->where('launchpad_program_id', $launchpadProgram->id)
            ->where('college_id', $collegeId)
            ->with('user:id,branch_code,branch')
            ->get();

        $branches = $allForCollege
            ->pluck('user')
            ->filter()
            ->map(fn ($u) => ['code' => $u->branch_code, 'label' => $u->branch ?: $u->branch_code])
            ->filter(fn ($b) => ! empty($b['code']))
            ->unique('code')
            ->sortBy('code')
            ->values();

        return response()->json([
            'program' => [
                'id' => $launchpadProgram->id,
                'slug' => $launchpadProgram->slug,
                'title' => $launchpadProgram->title,
                'subtitle' => $launchpadProgram->subtitle,
                'track' => $launchpadProgram->track,
                'status' => $launchpadProgram->status,
                'duration_days' => $launchpadProgram->duration_days,
                'min_readiness_percent' => $launchpadProgram->min_readiness_percent,
                'passing_score_percent' => $launchpadProgram->passing_score_percent,
                'starts_at' => $launchpadProgram->starts_at?->toIso8601String(),
                'ends_at' => $launchpadProgram->ends_at?->toIso8601String(),
                'read_only' => true,
            ],
            'summary' => [
                ...$dataset['summary'],
                'not_started' => $notStartedCount,
                'attempted' => $inProgressCount + $completedCount,
            ],
            'branches' => $branches,
            'rows' => $rows,
        ]);
    }

    public function exportCsv(Request $request, LaunchpadProgram $launchpadProgram): StreamedResponse
    {
        $collegeId = (int) $request->user()->college_id;
        abort_if($collegeId <= 0, 403, 'Your TPO account is not linked to a college.');
        abort_if($launchpadProgram->status === LaunchpadProgram::STATUS_DRAFT, 404);
        abort_unless($this->programTargetsCollege($launchpadProgram, $collegeId), 404);

        $filters = $request->validate([
            'branch_code' => ['sometimes', 'nullable', 'string'],
            'status' => ['sometimes', 'nullable', 'in:enrolled,in_progress,completed'],
            'q' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);
        $filters['college_id'] = $collegeId;

        $dataset = $this->service->resultsDataset($launchpadProgram, $filters);
        $filename = $launchpadProgram->slug.'-college-'.$collegeId.'-report-'.now()->format('Ymd-His').'.csv';
        $fmtScore = static fn ($val): string => $val !== null ? number_format((float) $val, 2, '.', '') : '';

        return response()->streamDownload(function () use ($launchpadProgram, $dataset, $fmtScore) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");

            fputcsv($out, [
                'Program',
                'Track',
                'Student Name',
                'Email',
                'Roll Number',
                'Branch',
                'Attempt Status',
                'Readiness Score (%)',
                'Readiness >= 60%',
                'Assessment 1 (%)',
                'Assessment 2 (%)',
                'Assessment 3 (%)',
                'Assessments Completed',
                'Program Avg Score (%)',
                'Qualification',
            ]);

            foreach ($dataset['rows'] as $row) {
                $s = $row['student'];
                fputcsv($out, [
                    $launchpadProgram->title,
                    strtoupper($launchpadProgram->track),
                    $s['name'] ?? '',
                    $s['email'] ?? '',
                    $s['roll_number'] ?? '',
                    $s['branch'] ?? ($s['branch_code'] ?? ''),
                    $row['status'] === 'enrolled' ? 'Not Attempted Yet' : ucfirst(str_replace('_', ' ', $row['status'])),
                    number_format((float) $row['readiness_score'], 2, '.', ''),
                    $row['readiness_qualified'] ? 'Yes' : 'No',
                    $fmtScore($row['assessment_1']['overall_score_percent'] ?? null),
                    $fmtScore($row['assessment_2']['overall_score_percent'] ?? null),
                    $fmtScore($row['assessment_3']['overall_score_percent'] ?? null),
                    $row['assessments_completed'].'/3',
                    $fmtScore($row['program_avg_score'] ?? null),
                    $row['fully_qualified'] ? 'Qualified' : 'Pending / Below Benchmark',
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function programTargetsCollege(LaunchpadProgram $program, int $collegeId): bool
    {
        $scopeIds = array_values(array_unique(array_filter(array_map('intval', $program->target_scope['college_ids'] ?? []))));
        if ($scopeIds !== []) {
            return in_array($collegeId, $scopeIds, true);
        }

        return LaunchpadProgramEnrollment::query()
            ->where('launchpad_program_id', $program->id)
            ->where('college_id', $collegeId)
            ->exists();
    }

    /** @return array<string, mixed> */
    private function collegeSummaryCounts(LaunchpadProgram $program, int $collegeId): array
    {
        // Keep statuses synced cleanly with CollegeAssessmentAssignments before counting
        $this->service->syncProgramProgress($program);

        $enrollments = LaunchpadProgramEnrollment::query()
            ->where('launchpad_program_id', $program->id)
            ->where('college_id', $collegeId)
            ->get(['status']);

        $enrolledTotal = $enrollments->count();
        $notStarted = $enrollments->where('status', LaunchpadProgramEnrollment::STATUS_ENROLLED)->count();
        $inProgress = $enrollments->where('status', LaunchpadProgramEnrollment::STATUS_IN_PROGRESS)->count();
        $completed = $enrollments->where('status', LaunchpadProgramEnrollment::STATUS_COMPLETED)->count();

        return [
            'enrolled_count' => $enrolledTotal,
            'attempted_count' => $inProgress + $completed,
            'not_started_count' => $notStarted,
            'in_progress_count' => $inProgress,
            'completed_count' => $completed,
        ];
    }
}
