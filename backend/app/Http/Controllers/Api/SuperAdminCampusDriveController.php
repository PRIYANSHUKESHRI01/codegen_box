<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CampusDrive;
use App\Models\CampusDriveRegistration;
use App\Models\CampusDriveRound;
use App\Models\CampusDriveRoundAssignment;
use App\Services\CampusDriveService;
use App\Support\AcademicYear;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SuperAdminCampusDriveController extends Controller
{
    public function __construct(private readonly CampusDriveService $service) {}

    public function builderOptions(): JsonResponse
    {
        return response()->json($this->service->builderOptions());
    }

    public function cohortPreview(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'college_id' => ['required', 'integer'],
            'department_codes' => ['sometimes', 'array'],
            'department_codes.*' => ['string'],
            'branch_codes' => ['sometimes', 'array'],
            'branch_codes.*' => ['string'],
            'study_years' => ['sometimes', 'array'],
            'study_years.*' => ['integer', 'min:1', 'max:6'],
            'question_set_ids' => ['sometimes', 'array'],
            'question_set_ids.*' => ['integer'],
            'set_distribution_mode' => ['sometimes', Rule::in(CampusDriveRound::DISTRIBUTION_MODES)],
            'round_type' => ['sometimes', Rule::in(CampusDriveRound::TYPES)],
            'set_count' => ['sometimes', 'integer', 'min:1', 'max:5'],
        ]);

        return response()->json($this->service->cohortPreview($filters));
    }

    public function index(Request $request): JsonResponse
    {
        $collegeId = $request->query('college_id');
        $status = $request->query('status');
        $search = trim((string) $request->query('q', ''));

        $drives = CampusDrive::query()
            ->with([
                'college:id,name,short_code,city',
                'rounds' => fn ($q) => $q->withCount([
                    'assignments',
                    'assignments as completed_count' => fn ($aq) => $aq->whereNotNull('marks_obtained'),
                    'assignments as passed_count' => fn ($aq) => $aq->where('passed', true),
                ]),
            ])
            ->withCount('registrations')
            ->when($collegeId, fn ($q) => $q->where('college_id', (int) $collegeId))
            ->when($status && $status !== 'all', fn ($q) => $q->where('status', $status))
            ->when($search !== '', fn ($q) => $q->where(fn ($sub) => $sub
                ->where('title', 'like', "%{$search}%")
                ->orWhere('company_name', 'like', "%{$search}%")
                ->orWhereHas('college', fn ($c) => $c->where('name', 'like', "%{$search}%")->orWhere('short_code', 'like', "%{$search}%"))))
            ->latest('id')
            ->get()
            ->map(function (CampusDrive $d) {
                $totalAssigned = $d->rounds->first()?->assignments_count ?? 0;
                $completed = $d->rounds->first()?->completed_count ?? 0;

                return [
                    'id' => $d->id,
                    'slug' => $d->slug,
                    'title' => $d->title,
                    'description' => $d->description,
                    'company_name' => $d->company_name,
                    'college_id' => $d->college_id,
                    'college' => $d->college,
                    'department_codes' => $d->department_codes ?? [],
                    'branch_codes' => $d->branch_codes ?? [],
                    'study_years' => $d->study_years ?? [],
                    'status' => $d->status,
                    'drive_ended' => $d->hasEnded(),
                    'is_active_window' => $d->isActiveWindow(),
                    'registration_open' => $d->isRegistrationOpen(),
                    'registration_status' => $d->registrationStatus(),
                    'passing_marks' => (float) $d->passing_marks,
                    'enforce_round_sequence' => (bool) $d->enforce_round_sequence,
                    'starts_at' => $d->starts_at?->toIso8601String(),
                    'registration_starts_at' => $d->registration_starts_at?->toIso8601String(),
                    'registration_ends_at' => $d->registration_ends_at?->toIso8601String(),
                    'ends_at' => $d->ends_at?->toIso8601String(),
                    'published_at' => $d->published_at?->toIso8601String(),
                    'candidates_count' => (int) $totalAssigned,
                    'registered_count' => (int) ($d->registrations_count ?? 0),
                    'completed_count' => (int) $completed,
                    'rounds' => $d->rounds->map(fn (CampusDriveRound $r) => [
                        'id' => $r->id,
                        'round_number' => $r->round_number,
                        'title' => $r->title,
                        'round_type' => $r->round_type,
                        'status' => $r->status,
                        'set_distribution_mode' => $r->set_distribution_mode,
                        'max_marks' => (float) $r->max_marks,
                        'pass_marks' => (float) $r->pass_marks,
                        'duration_minutes' => $r->duration_minutes,
                        'scheduled_at' => $r->scheduled_at?->toIso8601String(),
                        'ends_at' => $r->ends_at?->toIso8601String(),
                        'shortlist_from_previous_round' => (bool) $r->shortlist_from_previous_round,
                        'min_previous_marks' => $r->min_previous_marks !== null ? (float) $r->min_previous_marks : null,
                        'question_set_ids' => $r->config['question_set_ids'] ?? [],
                        'coding_sets' => $r->config['coding_sets'] ?? [],
                        'selection_mode' => $r->config['selection_mode'] ?? 'manual',
                        'problem_ids' => $r->config['problem_ids'] ?? [],
                        'assignments_count' => (int) $r->assignments_count,
                        'completed_count' => (int) $r->completed_count,
                        'passed_count' => (int) $r->passed_count,
                    ])->values(),
                    'created_at' => $d->created_at?->toIso8601String(),
                ];
            });

        return response()->json(['drives' => $drives]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'college_id' => ['required', 'integer', 'exists:colleges,id'],
            'company_name' => ['nullable', 'string', 'max:180'],
            'department_codes' => ['sometimes', 'array'],
            'department_codes.*' => ['string'],
            'branch_codes' => ['sometimes', 'array'],
            'branch_codes.*' => ['string'],
            'study_years' => ['sometimes', 'array'],
            'study_years.*' => ['integer', 'min:1', 'max:6'],
            'passing_marks' => ['sometimes', 'numeric', 'min:0', 'max:1000'],
            'enforce_round_sequence' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'registration_starts_at' => ['nullable', 'date'],
            'registration_ends_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'publish_now' => ['sometimes', 'boolean'],
            'rounds' => ['required', 'array', 'min:1'],
            'rounds.*.round_number' => ['sometimes', 'integer', 'min:1', 'max:10'],
            'rounds.*.title' => ['required', 'string', 'max:255'],
            'rounds.*.round_type' => ['required', Rule::in(CampusDriveRound::TYPES)],
            'rounds.*.set_distribution_mode' => ['sometimes', Rule::in(CampusDriveRound::DISTRIBUTION_MODES)],
            'rounds.*.max_marks' => ['sometimes', 'numeric', 'min:1', 'max:1000'],
            'rounds.*.pass_marks' => ['sometimes', 'numeric', 'min:0', 'max:1000'],
            'rounds.*.duration_minutes' => ['sometimes', 'integer', 'min:5', 'max:300'],
            'rounds.*.scheduled_at' => ['nullable', 'date'],
            'rounds.*.ends_at' => ['nullable', 'date'],
            'rounds.*.shortlist_from_previous_round' => ['sometimes', 'boolean'],
            'rounds.*.min_previous_marks' => ['nullable', 'numeric', 'min:0', 'max:1000'],
            'rounds.*.config' => ['sometimes', 'array'],
        ]);

        if (! empty($validated['registration_starts_at']) && ! empty($validated['registration_ends_at'])) {
            if (Carbon::parse($validated['registration_ends_at'])->lte(Carbon::parse($validated['registration_starts_at']))) {
                throw ValidationException::withMessages([
                    'registration_ends_at' => ['Registration Deadline must be after Registration Opens At.'],
                ]);
            }
        }
        if (! empty($validated['starts_at']) && ! empty($validated['ends_at'])) {
            if (Carbon::parse($validated['ends_at'])->lte(Carbon::parse($validated['starts_at']))) {
                throw ValidationException::withMessages([
                    'ends_at' => ['Drive Window Ends At must be after Drive Window Starts At.'],
                ]);
            }
        }
        if (! empty($validated['registration_ends_at']) && ! empty($validated['ends_at'])) {
            if (Carbon::parse($validated['registration_ends_at'])->gt(Carbon::parse($validated['ends_at']))) {
                throw ValidationException::withMessages([
                    'registration_ends_at' => ['Registration Deadline cannot be after Drive Window Ends At.'],
                ]);
            }
        }
        foreach ($validated['rounds'] as $idx => $round) {
            if (! empty($round['scheduled_at']) && ! empty($round['ends_at'])) {
                if (Carbon::parse($round['ends_at'])->lte(Carbon::parse($round['scheduled_at']))) {
                    throw ValidationException::withMessages([
                        "rounds.{$idx}.ends_at" => ['Round Closes At must be after Scheduled Opens At.'],
                    ]);
                }
            }
            if (! empty($round['ends_at']) && ! empty($validated['ends_at'])) {
                if (Carbon::parse($round['ends_at'])->gt(Carbon::parse($validated['ends_at']))) {
                    throw ValidationException::withMessages([
                        "rounds.{$idx}.ends_at" => ['Round Closes At cannot be after Drive Window Ends At.'],
                    ]);
                }
            }
        }

        $drive = $this->service->createDrive($request->user(), $validated);

        return response()->json([
            'message' => 'Campus placement drive created and assigned successfully.',
            'drive' => $drive,
        ], 201);
    }

    public function addRound(Request $request, CampusDrive $campusDrive): JsonResponse
    {
        $validated = $request->validate([
            'round_number' => ['sometimes', 'integer', 'min:1', 'max:10'],
            'title' => ['required', 'string', 'max:255'],
            'round_type' => ['required', Rule::in(CampusDriveRound::TYPES)],
            'set_distribution_mode' => ['sometimes', Rule::in(CampusDriveRound::DISTRIBUTION_MODES)],
            'max_marks' => ['sometimes', 'numeric', 'min:1', 'max:1000'],
            'pass_marks' => ['sometimes', 'numeric', 'min:0', 'max:1000'],
            'duration_minutes' => ['sometimes', 'integer', 'min:5', 'max:300'],
            'scheduled_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'shortlist_from_previous_round' => ['sometimes', 'boolean'],
            'min_previous_marks' => ['nullable', 'numeric', 'min:0', 'max:1000'],
            'publish_now' => ['sometimes', 'boolean'],
            'config' => ['sometimes', 'array'],
        ]);

        if (! empty($validated['scheduled_at']) && ! empty($validated['ends_at'])) {
            if (Carbon::parse($validated['ends_at'])->lte(Carbon::parse($validated['scheduled_at']))) {
                throw ValidationException::withMessages([
                    'ends_at' => ['Round Closes At must be after Scheduled Opens At.'],
                ]);
            }
        }
        if (! empty($validated['ends_at']) && $campusDrive->ends_at !== null) {
            if (Carbon::parse($validated['ends_at'])->gt($campusDrive->ends_at)) {
                throw ValidationException::withMessages([
                    'ends_at' => ['Round Closes At cannot be after Drive Window Ends At.'],
                ]);
            }
        }

        $round = $this->service->upsertRound($request->user(), $campusDrive, $validated);

        return response()->json([
            'message' => "Round {$round->round_number} scheduled successfully.",
            'round' => $round,
        ], 201);
    }

    public function publish(CampusDrive $campusDrive): JsonResponse
    {
        $drive = $this->service->publishDrive($campusDrive);

        return response()->json([
            'message' => 'Campus placement drive published.',
            'drive' => $drive,
        ]);
    }

    public function syncAssignments(CampusDrive $campusDrive): JsonResponse
    {
        $count = $this->service->syncDriveAssignments($campusDrive);

        return response()->json([
            'message' => "Cohort assignments synced ({$count} round-student records).",
            'count' => $count,
        ]);
    }

    public function results(Request $request): JsonResponse
    {
        $filters = $this->validateResultFilters($request);
        $rows = $this->service->filteredResults($filters);

        $completed = $rows->whereNotNull('marks_obtained');
        $passed = $rows->where('passed', true);
        $avgMarks = $completed->isNotEmpty() ? round((float) $completed->avg('marks_obtained'), 2) : null;

        $setStats = $rows
            ->filter(fn (CampusDriveRoundAssignment $r) => $r->assigned_set_label !== null)
            ->groupBy('assigned_set_label')
            ->map(function ($group, $label) {
                $done = $group->whereNotNull('marks_obtained');

                return [
                    'set_label' => $label,
                    'assigned' => $group->count(),
                    'completed' => $done->count(),
                    'avg_marks' => $done->isNotEmpty() ? round((float) $done->avg('marks_obtained'), 2) : null,
                ];
            })
            ->values()
            ->all();

        return response()->json([
            'summary' => [
                'total' => $rows->count(),
                'completed' => $completed->count(),
                'passed' => $passed->count(),
                'avg_marks' => $avgMarks,
                'set_breakdown' => $setStats,
            ],
            'rows' => $rows->map(function (CampusDriveRoundAssignment $a) {
                $gate = $this->service->canResumeAssignment($a);

                return [
                    'id' => $a->id,
                    'drive' => [
                        'id' => $a->drive?->id,
                        'slug' => $a->drive?->slug,
                        'title' => $a->drive?->title,
                    ],
                    'round' => [
                        'id' => $a->round?->id,
                        'round_number' => $a->round?->round_number,
                        'title' => $a->round?->title,
                        'round_type' => $a->round?->round_type,
                        'max_marks' => $a->round ? (float) $a->round->max_marks : 100.0,
                        'pass_marks' => $a->round ? (float) $a->round->pass_marks : 0.0,
                    ],
                    'college' => $a->college ? [
                        'id' => $a->college->id,
                        'name' => $a->college->name,
                        'short_code' => $a->college->short_code,
                    ] : null,
                    'student' => [
                        'id' => $a->user?->id,
                        'name' => $a->user?->name,
                        'email' => $a->user?->email,
                        'roll_number' => $a->roll_number_snapshot ?? $a->user?->roll_number,
                        'department' => $a->department_snapshot ?? $a->user?->department,
                        'branch' => $a->user?->branch ?? $a->branch_code_snapshot,
                        'branch_code' => $a->branch_code_snapshot ?? $a->user?->branch_code,
                        'study_year' => $a->study_year_snapshot ?? $a->user?->study_year,
                        'study_year_label' => AcademicYear::label($a->study_year_snapshot ?? $a->user?->study_year),
                        'cgpa' => $a->user?->cgpa !== null ? (float) $a->user->cgpa : null,
                    ],
                    'rotation_index' => $a->rotation_index,
                    'assigned_set_number' => $a->assigned_set_number,
                    'assigned_set_label' => $a->assigned_set_label,
                    'status' => $a->status,
                    'marks_obtained' => $a->marks_obtained !== null ? (float) $a->marks_obtained : null,
                    'score_percent' => $a->score_percent !== null ? (float) $a->score_percent : null,
                    'passed' => $a->passed,
                    'is_proctoring_locked' => $this->service->isProctoringLocked($a),
                    'can_resume' => $gate['can_resume'],
                    'drive_ended' => $gate['drive_ended'],
                    'resume_disabled_reason' => $gate['reason'],
                    'violation_count' => $this->service->violationCountFor($a),
                    'started_at' => $a->started_at?->toIso8601String(),
                    'completed_at' => $a->completed_at?->toIso8601String(),
                ];
            })->values(),
        ]);
    }

    public function analytics(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'college_id' => ['sometimes', 'nullable', 'integer', 'exists:colleges,id'],
        ]);

        return response()->json(
            $this->service->collegeAnalytics(! empty($validated['college_id']) ? (int) $validated['college_id'] : null)
        );
    }

    public function resumeTest(Request $request, CampusDriveRoundAssignment $assignment): JsonResponse
    {
        $resumed = $this->service->resumeBlockedAssignment($assignment, $request->user());

        return response()->json([
            'message' => 'Student test resumed. Candidate can click Resume Test on their dashboard to continue right where they left off.',
            'assignment' => [
                'id' => $resumed->id,
                'status' => $resumed->status,
                'is_proctoring_locked' => false,
            ],
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $filters = $this->validateResultFilters($request);
        $includeScores = filter_var($request->query('include_scores', '1'), FILTER_VALIDATE_BOOLEAN);
        $rows = $this->service->filteredResults($filters);

        $minTag = isset($filters['min_marks']) && $filters['min_marks'] !== '' && $filters['min_marks'] !== null
            ? '-min'.((int) $filters['min_marks']).'marks'
            : '';
        $scoreTag = $includeScores ? '' : '-roster-only';
        $filename = 'campus-drive-results'.$minTag.$scoreTag.'-'.now()->format('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($rows, $includeScores) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");

            $headers = [
                'Drive Title',
                'Round Number',
                'Round Title',
                'Round Type',
                'College',
                'College Code',
                'Department',
                'Branch',
                'Study Year',
                'Roll Number',
                'Student Name',
                'Email',
                'Assigned Set',
                'Set Number',
                'Status',
            ];

            if ($includeScores) {
                array_push($headers, 'Marks Obtained', 'Max Marks', 'Score (%)', 'Started At', 'Completed At');
            }

            fputcsv($out, $headers);

            foreach ($rows as $a) {
                $studyYear = $a->study_year_snapshot ?? $a->user?->study_year;

                $line = [
                    $a->drive?->title ?? '',
                    $a->round?->round_number !== null ? (string) $a->round->round_number : '',
                    $a->round?->title ?? '',
                    $a->round?->round_type ?? '',
                    $a->college?->name ?? '',
                    $a->college?->short_code ?? '',
                    $a->department_snapshot ?? ($a->user?->department ?? ''),
                    $a->user?->branch ?? ($a->branch_code_snapshot ?? ''),
                    AcademicYear::label($studyYear) ?? ($studyYear !== null ? (string) $studyYear : ''),
                    $a->roll_number_snapshot ?? ($a->user?->roll_number ?? ''),
                    $a->user?->name ?? '',
                    $a->user?->email ?? '',
                    $a->assigned_set_label ?? '',
                    $a->assigned_set_number !== null ? (string) $a->assigned_set_number : '',
                    $a->status,
                ];

                if ($includeScores) {
                    array_push(
                        $line,
                        $a->marks_obtained !== null ? number_format((float) $a->marks_obtained, 2, '.', '') : '',
                        $a->round ? number_format((float) $a->round->max_marks, 2, '.', '') : '100.00',
                        $a->score_percent !== null ? number_format((float) $a->score_percent, 2, '.', '') : '',
                        $a->started_at?->toIso8601String() ?? '',
                        $a->completed_at?->toIso8601String() ?? '',
                    );
                }

                fputcsv($out, $line);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function destroy(CampusDrive $campusDrive): JsonResponse
    {
        $campusDrive->delete();

        return response()->json(['message' => 'Campus placement drive deleted.']);
    }

    /** @return array<string, mixed> */
    private function validateResultFilters(Request $request): array
    {
        return $request->validate([
            'campus_drive_id' => ['sometimes', 'nullable', 'integer'],
            'college_id' => ['sometimes', 'nullable', 'integer'],
            'round_number' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'study_year' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:6'],
            'department_code' => ['sometimes', 'nullable', 'string', 'max:80'],
            'branch_code' => ['sometimes', 'nullable', 'string', 'max:80'],
            'set_number' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'min_marks' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:1000'],
            'max_marks' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:1000'],
            'status' => ['sometimes', 'nullable', 'string', 'max:40'],
            'sort' => ['sometimes', 'nullable', 'in:marks_desc,marks_asc,roll_asc,recent'],
            'q' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);
    }
}
