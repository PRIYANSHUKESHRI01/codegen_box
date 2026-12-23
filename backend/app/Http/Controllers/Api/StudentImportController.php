<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SendAccountCredentialsEmail;
use App\Models\ActivityLog;
use App\Models\College;
use App\Models\Department;
use App\Models\StudentImport;
use App\Models\User;
use App\Services\CollegeDepartmentService;
use App\Services\IssuedCredentialVault;
use App\Services\MellowVaultUserSyncService;
use App\Services\StudentImportService;
use App\Support\AcademicYear;
use App\Support\BranchCatalog;
use App\Support\CredentialPasswordPreparer;
use App\Support\SingleMail;
use App\Support\StudentImportSheets;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Bulk student-roster CSV import — one implementation, two audiences:
 * a college's own TPO (self-serve, scoped to their own college), and Mellow
 * staff acting on a college's behalf (for a customer who'd rather send us
 * their spreadsheet than upload it themselves). Both paths funnel through
 * the same StudentImportService so there is exactly one place the actual
 * import logic lives.
 */
class StudentImportController extends Controller
{
    public function __construct(private readonly StudentImportService $service, private readonly CollegeDepartmentService $departments) {}

    // ---- TPO: acts on the caller's own college ----

    public function storeMine(Request $request)
    {
        return $this->storeFor($request, $this->ownCollege($request), isStaffAssisted: false);
    }

    public function indexMine(Request $request)
    {
        return $this->indexFor($this->ownCollege($request));
    }

    public function showMine(Request $request, StudentImport $studentImport)
    {
        $this->authorizeCollege($studentImport, $this->ownCollege($request));

        return $this->showFor($studentImport);
    }

    // ---- Mellow staff: acts on an explicit college ----

    public function storeForCollege(Request $request, College $college)
    {
        return $this->storeFor($request, $college, isStaffAssisted: true);
    }

    public function indexForCollege(College $college)
    {
        return $this->indexFor($college);
    }

    public function showForCollege(College $college, StudentImport $studentImport)
    {
        $this->authorizeCollege($studentImport, $college);

        return $this->showFor($studentImport);
    }

    public function credentialStatusMine(Request $request): JsonResponse
    {
        return $this->credentialStatusFor($request, $this->ownCollege($request));
    }

    public function credentialStatusForCollege(Request $request, College $college): JsonResponse
    {
        return $this->credentialStatusFor($request, $college);
    }

    public function resendOneMine(Request $request, User $student): JsonResponse
    {
        return $this->resendOneFor($request, $this->ownCollege($request), $student);
    }

    public function resendOneForCollege(Request $request, College $college, User $student): JsonResponse
    {
        return $this->resendOneFor($request, $college, $student);
    }

    public function bulkResendMine(Request $request): JsonResponse
    {
        return $this->bulkResendFor($request, $this->ownCollege($request));
    }

    public function bulkResendForCollege(Request $request, College $college): JsonResponse
    {
        return $this->bulkResendFor($request, $college);
    }

    // ---- shared ----

    /**
     * A ready-to-fill CSV so a TPO/staff member never has to guess column
     * names — the only thing standing between "no way to add 1,890
     * students" and a working import.
     */
    public function template(Request $request, BranchCatalog $catalog): Response
    {
        // ?department=commerce&year=3&branch=bcom_hons (or ?department=auto&include_department=1 for mixed rosters).
        $requested = $request->query('department');
        $autoMode = $requested === 'auto';
        $department = ! $autoMode && is_string($requested) && $catalog->department($requested) !== null ? $requested : null;
        $effectiveDepartment = $autoMode ? null : ($department ?? Department::ENGINEERING);
        $departmentName = $department === null ? null : $catalog->department($department)['name'];
        $includeDepartment = $request->boolean('include_department') || $autoMode;

        $requestedYear = $request->query('year');
        $year = is_numeric($requestedYear) && AcademicYear::isSelectable((int) $requestedYear) ? (int) $requestedYear : null;

        $requestedBranch = $request->query('branch');
        $branch = is_string($requestedBranch) && $requestedBranch !== '' ? $catalog->branch($requestedBranch) : null;
        if ($branch !== null && (! ($branch['is_active'] ?? true) || ($effectiveDepartment !== null && $catalog->departmentOf($branch['code']) !== $effectiveDepartment))) {
            $branch = null;
        }

        $disciplines = collect($catalog->disciplines($effectiveDepartment))->keyBy('code');
        $inDepartment = array_values(array_filter($catalog->branches(), fn (array $b) => isset($disciplines[$b['discipline_code']])));
        $first = $branch ?? ($inDepartment[0] ?? null);

        // Engineering keeps the default examples when nothing specific is chosen; otherwise tailor the sample to the selection.
        $ownSample = $branch !== null || ($department !== null && $department !== Department::ENGINEERING && $first !== null);
        $yearLabel = $year !== null ? AcademicYear::label($year) : '3rd year';
        $batchPrefix = $year !== null
            ? substr((string) (AcademicYear::graduationYearFor($year) - AcademicYear::programmeYears()), -2)
            : ($ownSample ? '24' : '21');
        $branchTag = $first !== null
            ? strtoupper(substr((string) preg_replace('/[^A-Za-z0-9]/', '', $first['short'] ?: $first['code']), 0, 5))
            : 'CS';
        $sampleBranch = $ownSample && $first !== null ? $first['name'] : 'CSE';
        $sampleRoll = $ownSample ? ($batchPrefix.$branchTag.'1042') : ($year !== null ? $batchPrefix.'CS1042' : '21CS1042');

        $suffixParts = array_filter([
            $autoMode ? 'all-departments' : $department,
            $year !== null ? "year-{$year}" : null,
            $branch !== null ? $branch['code'] : null,
        ]);
        $suffix = $suffixParts !== [] ? '-'.implode('-', $suffixParts) : '';

        // ?format=xlsx: an Excel workbook with a Branches sheet and a drop-down on the branch column.
        if ($request->query('format') === 'xlsx') {
            $orderedBranches = $inDepartment;
            if ($branch !== null) {
                $orderedBranches = array_values(array_merge(
                    array_filter($inDepartment, fn (array $b) => $b['code'] === $branch['code']),
                    array_filter($inDepartment, fn (array $b) => $b['code'] !== $branch['code']),
                ));
            }
            $branches = array_map(fn (array $b) => [
                'name' => $b['name'],
                'discipline' => $disciplines[$b['discipline_code']]['name'] ?? '',
            ], $orderedBranches);

            return response(StudentImportSheets::template(
                $branches,
                $departmentName,
                $ownSample ? [$sampleBranch, $sampleRoll] : null,
                $yearLabel,
                $includeDepartment,
                $departmentName ?? 'Engineering & Technology',
            ), 200, [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => "attachment; filename=\"student-import-template{$suffix}.xlsx\"",
            ]);
        }

        $csvBranch = str_contains($sampleBranch, ',') || str_contains($sampleBranch, '"') || str_contains($sampleBranch, ' ')
            ? '"'.str_replace('"', '""', $sampleBranch).'"'
            : $sampleBranch;

        $header = 'name,email,roll_number,branch,section,cgpa,backlogs,phone,parent_phone,year,tenth_percentage,twelfth_percentage'
            .($includeDepartment ? ',department' : '');
        $sampleRow = "Alex Chen,alex.chen@student.example.edu,{$sampleRoll},{$csvBranch},A,8.4,0,+91-9876543210,+91-9876500000,{$yearLabel},91.2,88.5"
            .($includeDepartment ? ','.($departmentName ?? 'Engineering & Technology') : '');
        $csv = "{$header}\n{$sampleRow}\n";

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"student-import-template{$suffix}.csv\"",
        ]);
    }

    private function ownCollege(Request $request): College
    {
        abort_unless($request->user()->college_id, 422, 'Your account is not linked to a college.');

        return College::findOrFail($request->user()->college_id);
    }

    private function authorizeCollege(StudentImport $studentImport, College $college): void
    {
        abort_unless($studentImport->college_id === $college->id, 404);
    }

    private function storeFor(Request $request, College $college, bool $isStaffAssisted = false)
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx,xls', 'max:5120'],
            'department' => ['nullable', 'string', 'max:30'],
            // The year of study the whole roster is for (1st-4th). Optional: a file may carry a `year` column instead.
            'year' => ['nullable', 'integer', Rule::in(AcademicYear::selectableYears())],
            // The canonical branch code the whole roster is for. Optional: a file may carry a `branch` column instead.
            'branch' => ['nullable', 'string', 'max:40'],
            // Staff-only: when true, re-importing an existing student moves them into this department instead of skipping.
            'shift_department' => ['sometimes', 'boolean'],
        ]);

        $catalog = BranchCatalog::instance();
        $requestedDept = $request->filled('department') ? trim((string) $request->input('department')) : null;

        if ($isStaffAssisted && $requestedDept === 'auto') {
            // Staff white-glove mixed import: department is detected per row from `department` or `branch` column.
            $department = null;
        } elseif ($isStaffAssisted && $requestedDept !== null) {
            if ($catalog->department($requestedDept) === null) {
                throw ValidationException::withMessages(['department' => ['Choose a valid active department.']]);
            }
            $this->departments->ensureEnabled($college, $requestedDept, $request->user());
            $department = $requestedDept;
        } else {
            // Which department this roster is for. A college running one department needs no answer; one running several must give it.
            $department = $this->departments->requested($college, $request->input('department'));
        }

        $branchCode = $request->filled('branch') ? trim((string) $request->input('branch')) : null;
        if ($branchCode !== null) {
            $branch = $catalog->branch($branchCode);
            if ($branch === null || ! ($branch['is_active'] ?? true)) {
                throw ValidationException::withMessages(['branch' => ['Choose a valid active branch.']]);
            }
            if ($department === null) {
                $department = $catalog->departmentOf($branchCode);
                if ($isStaffAssisted && $department !== null) {
                    $this->departments->ensureEnabled($college, $department, $request->user());
                }
            } elseif ($catalog->departmentOf($branchCode) !== $department) {
                $deptName = $catalog->department($department)['name'] ?? $department;
                throw ValidationException::withMessages(['branch' => ["{$branch['name']} does not belong to {$deptName}."]]);
            }
        }

        $shiftDepartment = $isStaffAssisted && $request->boolean('shift_department');

        $studentImport = $this->service->import(
            $college,
            $request->file('file'),
            $request->user(),
            $department,
            $request->filled('year') ? (int) $request->input('year') : null,
            $branchCode,
            $shiftDepartment,
        );

        return response()->json(['import' => $studentImport], 201);
    }

    private function indexFor(College $college): JsonResponse
    {
        $imports = StudentImport::where('college_id', $college->id)->latest()->get();

        return response()->json([
            'imports' => $this->attachEmailStats($imports),
        ]);
    }

    private function showFor(StudentImport $studentImport): JsonResponse
    {
        $fresh = $studentImport->fresh();

        return response()->json([
            'import' => $this->attachEmailStats(collect([$fresh]))->first(),
        ]);
    }

    public function collegesCredentialOverview(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:120'],
            'only_pending' => ['sometimes', 'boolean'],
            'department' => ['sometimes', 'nullable', 'string', 'max:40'],
        ]);

        $search = isset($validated['search']) ? trim((string) $validated['search']) : '';
        $onlyPending = (bool) ($validated['only_pending'] ?? false);
        $department = isset($validated['department']) && trim((string) $validated['department']) !== ''
            ? trim((string) $validated['department'])
            : null;

        $hasTracking = User::hasImportTrackingColumns();
        $failedSelect = $hasTracking
            ? 'SUM(CASE WHEN u.must_change_password = 1 AND u.credentials_email_sent_at IS NULL AND u.credentials_email_error IS NOT NULL THEN 1 ELSE 0 END) as failed'
            : '0 as failed';

        $statsQuery = DB::table('users as u')
            ->where('u.role', User::ROLE_USER)
            ->where('u.is_blocked', false)
            ->whereNotNull('u.college_id');

        if ($department !== null) {
            if ($department === Department::ENGINEERING) {
                $statsQuery->where(fn ($q) => $q->whereNull('u.department')->orWhere('u.department', Department::ENGINEERING));
            } else {
                $statsQuery->where('u.department', $department);
            }
        }

        $statsByCollege = $statsQuery
            ->groupBy('u.college_id')
            ->selectRaw("
                u.college_id,
                COUNT(*) as total_students,
                SUM(CASE WHEN u.must_change_password = 0 THEN 1 ELSE 0 END) as activated,
                SUM(CASE WHEN u.must_change_password = 1 THEN 1 ELSE 0 END) as pending_activation,
                SUM(CASE WHEN u.must_change_password = 1 AND u.credentials_email_sent_at IS NOT NULL THEN 1 ELSE 0 END) as sent_pending,
                SUM(CASE WHEN u.must_change_password = 1 AND u.credentials_email_sent_at IS NULL THEN 1 ELSE 0 END) as not_received,
                MAX(u.credentials_email_sent_at) as latest_credentials_sent_at,
                {$failedSelect}
            ")
            ->get()
            ->keyBy('college_id');

        $latestImports = DB::table('student_imports')
            ->selectRaw('college_id, MAX(created_at) as latest_import_at, COUNT(*) as import_count')
            ->groupBy('college_id')
            ->get()
            ->keyBy('college_id');

        $collegeQuery = College::query()->orderBy('name');
        if ($search !== '') {
            $like = '%'.addcslashes($search, '%_\\').'%';
            $collegeQuery->where(function ($q) use ($like) {
                $q->where('name', 'like', $like)
                    ->orWhere('short_code', 'like', $like)
                    ->orWhere('city', 'like', $like);
            });
        }

        $hasPushCols = Schema::hasColumn('colleges', 'last_credentials_push_at');
        $collegeSelect = ['id', 'name', 'short_code', 'city', 'state'];
        if ($hasPushCols) {
            array_push(
                $collegeSelect,
                'last_credentials_push_at',
                'last_credentials_push_mode',
                'last_credentials_push_count'
            );
        }

        $colleges = $collegeQuery->get($collegeSelect)->map(function (College $college) use ($statsByCollege, $latestImports) {
            $st = $statsByCollege->get($college->id);
            $imp = $latestImports->get($college->id);
            $fallbackSentAt = $st?->latest_credentials_sent_at
                ? \Illuminate\Support\Carbon::parse($st->latest_credentials_sent_at)->toIso8601String()
                : null;

            return [
                'college_id' => $college->id,
                'college_name' => $college->name,
                'short_code' => $college->short_code,
                'city' => $college->city,
                'state' => $college->state,
                'total_students' => (int) ($st->total_students ?? 0),
                'activated' => (int) ($st->activated ?? 0),
                'pending_activation' => (int) ($st->pending_activation ?? 0),
                'sent_pending' => (int) ($st->sent_pending ?? 0),
                'not_received' => (int) ($st->not_received ?? 0),
                'failed' => (int) ($st->failed ?? 0),
                'import_count' => (int) ($imp->import_count ?? 0),
                'latest_import_at' => $imp?->latest_import_at ? (string) $imp->latest_import_at : null,
                'last_push_mail_at' => $college->last_credentials_push_at?->toIso8601String() ?? $fallbackSentAt,
                'last_push_mail_mode' => $college->last_credentials_push_mode ?? null,
                'last_push_mail_count' => $college->last_credentials_push_count !== null
                    ? (int) $college->last_credentials_push_count
                    : null,
            ];
        });

        if ($onlyPending) {
            $colleges = $colleges->filter(fn (array $row) => $row['pending_activation'] > 0);
        }

        $colleges = $colleges
            ->sortBy([
                ['pending_activation', 'desc'],
                ['total_students', 'desc'],
                ['college_name', 'asc'],
            ])
            ->values();

        return response()->json([
            'colleges' => $colleges,
            'totals' => [
                'colleges' => $colleges->count(),
                'total_students' => $colleges->sum('total_students'),
                'activated' => $colleges->sum('activated'),
                'pending_activation' => $colleges->sum('pending_activation'),
                'sent_pending' => $colleges->sum('sent_pending'),
                'not_received' => $colleges->sum('not_received'),
                'failed' => $colleges->sum('failed'),
            ],
        ]);
    }

    private function credentialStatusFor(Request $request, College $college): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'string', Rule::in(['not_received', 'pending_activation', 'sent', 'failed', 'activated', 'all'])],
            'import_id' => ['sometimes', 'nullable', 'integer'],
            'department' => ['sometimes', 'nullable', 'string', 'max:40'],
            'study_year' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:10'],
            'branch_code' => ['sometimes', 'nullable', 'string', 'max:40'],
            'search' => ['sometimes', 'nullable', 'string', 'max:120'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $statusFilter = $validated['status'] ?? 'not_received';
        $importId = isset($validated['import_id']) ? (int) $validated['import_id'] : null;
        $department = isset($validated['department']) && trim((string) $validated['department']) !== ''
            ? trim((string) $validated['department'])
            : null;
        $studyYear = isset($validated['study_year']) ? (int) $validated['study_year'] : null;
        $branchCode = isset($validated['branch_code']) && trim((string) $validated['branch_code']) !== ''
            ? trim((string) $validated['branch_code'])
            : null;
        $search = isset($validated['search']) ? trim((string) $validated['search']) : '';
        $perPage = (int) ($validated['per_page'] ?? 25);

        $hasTracking = User::hasImportTrackingColumns();

        if ($importId !== null && ! $hasTracking) {
            $importId = null;
        }

        $query = User::query()
            ->where('role', User::ROLE_USER)
            ->where('college_id', $college->id);

        if ($importId !== null) {
            $query->where('last_import_id', $importId);
        }
        $this->applyOptionalStudentFilters($query, $department, $studyYear, $branchCode);

        if ($search !== '') {
            $like = '%'.addcslashes($search, '%_\\').'%';
            $query->where(function ($q) use ($like) {
                $q->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('roll_number', 'like', $like);
            });
        }

        match ($statusFilter) {
            'not_received' => $query->where('must_change_password', true)->whereNull('credentials_email_sent_at'),
            'pending_activation' => $query->where('must_change_password', true),
            'failed' => $hasTracking
                ? $query->where('must_change_password', true)->whereNull('credentials_email_sent_at')->whereNotNull('credentials_email_error')
                : $query->whereRaw('1 = 0'),
            'sent' => $query->where('must_change_password', true)->whereNotNull('credentials_email_sent_at'),
            'activated' => $query->where('must_change_password', false),
            default => null,
        };

        $columns = [
            'id', 'name', 'email', 'roll_number', 'branch', 'graduation_year',
            'must_change_password', 'credentials_email_sent_at', 'is_blocked', 'last_seen_at', 'created_at',
        ];
        if ($hasTracking) {
            $columns[] = 'last_import_id';
            $columns[] = 'credentials_email_error';
        }

        $paginator = $query
            ->orderByRaw('CASE WHEN credentials_email_sent_at IS NULL AND must_change_password = 1 THEN 0 WHEN must_change_password = 1 THEN 1 ELSE 2 END')
            ->orderByDesc('id')
            ->paginate($perPage, $columns);

        return response()->json([
            'college' => ['id' => $college->id, 'name' => $college->name],
            'summary' => $this->collegeCredentialSummary($college, $importId, $department, $studyYear, $branchCode),
            'imports' => StudentImport::where('college_id', $college->id)
                ->latest()
                ->limit(25)
                ->get(['id', 'original_filename', 'successful_rows', 'created_at']),
            'students' => collect($paginator->items())->map(fn (User $u) => $this->formatCredentialRow($u))->values(),
            'meta' => [
                'page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    private function resendOneFor(Request $request, College $college, User $student): JsonResponse
    {
        abort_unless($student->role === User::ROLE_USER && (int) $student->college_id === (int) $college->id, 404);
        abort_if($student->is_blocked, 422, 'This student account is blocked. Unblock it before sending login credentials.');

        $plain = $this->prepareCredentialPassword($student, $request->user());
        $emailed = SingleMail::now(new SendAccountCredentialsEmail($student->id, $plain));

        if ($emailed) {
            $this->recordCollegePushMail($college, 'single', 1);
        }

        $fresh = $student->fresh();
        if (! $emailed && User::hasImportTrackingColumns() && $fresh && $fresh->credentials_email_error === null) {
            $fresh->forceFill([
                'credentials_email_error' => 'Mail could not be sent immediately; queued for retry.',
            ])->save();
            $fresh = $fresh->fresh();
        }

        ActivityLog::record($request->user(), 'Re-sent student login credentials', 'User', $student->name, [
            'college_id' => $college->id,
            'user_id' => $student->id,
            'emailed' => $emailed,
        ]);

        return response()->json([
            'emailed' => $emailed,
            'student' => $this->formatCredentialRow($fresh ?? $student),
            'summary' => $this->collegeCredentialSummary($college),
            'message' => $emailed
                ? "Login credentials re-sent to {$student->email}."
                : "Could not deliver immediately to {$student->email} — queued for automatic retry.",
        ]);
    }

    private function bulkResendFor(Request $request, College $college): JsonResponse
    {
        $validated = $request->validate([
            'import_id' => ['sometimes', 'nullable', 'integer'],
            'user_ids' => ['sometimes', 'nullable', 'array', 'max:500'],
            'user_ids.*' => ['integer', 'distinct'],
            'include_already_sent' => ['sometimes', 'boolean'],
            'target_mode' => ['sometimes', 'string', Rule::in(['not_received', 'pending_activation', 'sent_not_activated'])],
            'department' => ['sometimes', 'nullable', 'string', 'max:40'],
            'study_year' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:10'],
            'branch_code' => ['sometimes', 'nullable', 'string', 'max:40'],
        ]);

        $importId = isset($validated['import_id']) ? (int) $validated['import_id'] : null;
        $userIds = $validated['user_ids'] ?? null;
        $includeAlreadySent = (bool) ($validated['include_already_sent'] ?? false);
        $targetMode = $validated['target_mode'] ?? ($includeAlreadySent ? 'pending_activation' : 'not_received');
        $department = isset($validated['department']) && trim((string) $validated['department']) !== ''
            ? trim((string) $validated['department'])
            : null;
        $studyYear = isset($validated['study_year']) ? (int) $validated['study_year'] : null;
        $branchCode = isset($validated['branch_code']) && trim((string) $validated['branch_code']) !== ''
            ? trim((string) $validated['branch_code'])
            : null;

        // Strictly target unactivated students (`must_change_password = true`) so students who
        // have already set their password (`must_change_password = false`) are NEVER emailed.
        $query = User::query()
            ->where('role', User::ROLE_USER)
            ->where('college_id', $college->id)
            ->where('is_blocked', false)
            ->where('must_change_password', true);

        if ($targetMode === 'not_received') {
            $query->whereNull('credentials_email_sent_at');
        } elseif ($targetMode === 'sent_not_activated') {
            $query->whereNotNull('credentials_email_sent_at');
        }

        if ($importId !== null && User::hasImportTrackingColumns()) {
            $query->where('last_import_id', $importId);
        }
        $this->applyOptionalStudentFilters($query, $department, $studyYear, $branchCode);

        if (is_array($userIds) && $userIds !== []) {
            $query->whereIn('id', $userIds);
        }

        $targetIds = $query->orderBy('id')->pluck('id')->all();
        if ($targetIds === []) {
            return response()->json([
                'queued' => 0,
                'sent_immediately' => 0,
                'summary' => $this->collegeCredentialSummary($college, $importId, $department, $studyYear, $branchCode),
                'message' => 'Every matching student has already set their password or already received this email.',
            ]);
        }

        if (count($targetIds) === 1) {
            $student = User::findOrFail($targetIds[0]);
            $plain = CredentialPasswordPreparer::prepare($student, $request->user());
            $sent = SingleMail::now(new SendAccountCredentialsEmail($student->id, $plain));
            $this->recordCollegePushMail($college, $targetMode ?: 'single', 1);
            ActivityLog::record($request->user(), 'Re-sent student login credentials (single)', 'College', $college->name, [
                'college_id' => $college->id,
                'user_id' => $student->id,
                'target_mode' => $targetMode,
                'emailed' => $sent,
            ]);

            return response()->json([
                'queued' => 1,
                'sent_immediately' => $sent ? 1 : 0,
                'summary' => $this->collegeCredentialSummary($college, $importId, $department, $studyYear, $branchCode),
                'message' => $sent
                    ? "Push login email sent to {$student->email}."
                    : "Queued push login retry for {$student->email}.",
            ]);
        }

        // Bulk reset delivery timestamps in one query per chunk so summary updates immediately
        // and heavy bcrypt/vault/mail work runs asynchronously in the queue worker without timing out.
        $resetCols = ['credentials_email_sent_at' => null];
        if (User::hasImportTrackingColumns()) {
            $resetCols['credentials_email_error'] = null;
        }
        foreach (array_chunk($targetIds, 500) as $idChunk) {
            User::query()->whereIn('id', $idChunk)->update($resetCols);
        }

        $actorId = $request->user()?->id;
        $jobs = array_map(
            fn (int $id) => new SendAccountCredentialsEmail($id, null, $actorId),
            $targetIds
        );

        $batchIds = [];
        foreach (array_chunk($jobs, 500) as $chunkIdx => $jobChunk) {
            try {
                $batch = Bus::batch($jobChunk)
                    ->name("college-{$college->id}-resend-credentials-" . ($chunkIdx + 1))
                    ->allowFailures()
                    ->dispatch();
                $batchIds[] = $batch->id;
            } catch (\Throwable $e) {
                report($e);
                foreach ($jobChunk as $job) {
                    dispatch($job);
                }
            }
        }
        $batchId = $batchIds[0] ?? null;

        $this->recordCollegePushMail($college, $targetMode ?: 'bulk', count($jobs));

        ActivityLog::record($request->user(), 'Bulk pushed student password setup emails', 'College', $college->name, [
            'college_id' => $college->id,
            'import_id' => $importId,
            'department' => $department,
            'target_mode' => $targetMode,
            'count' => count($jobs),
            'batch_id' => $batchId,
            'batch_ids' => $batchIds,
        ]);

        return response()->json([
            'queued' => count($jobs),
            'batch_id' => $batchId,
            'summary' => $this->collegeCredentialSummary($college, $importId, $department, $studyYear, $branchCode),
            'message' => 'Queued password setup push emails for '.count($jobs).' pending student(s) (activated logins skipped).',
        ]);
    }

    /**
     * Reuse the unexpired temporary password if Vault still holds it (so any earlier email stays valid),
     * resetting `credentials_email_sent_at = null` so the queued mailer sends cleanly. Otherwise issue
     * a fresh temporary password so the push login email works immediately.
     */
    private function prepareCredentialPassword(User $student, ?User $actor = null): string
    {
        return CredentialPasswordPreparer::prepare($student, $actor);
    }

    private function applyOptionalStudentFilters($query, ?string $department, ?int $studyYear, ?string $branchCode): void
    {
        if ($department !== null) {
            if ($department === Department::ENGINEERING) {
                $query->where(fn ($q) => $q->whereNull('department')->orWhere('department', Department::ENGINEERING));
            } else {
                $query->where('department', $department);
            }
        }
        if ($studyYear !== null) {
            $gradYear = AcademicYear::graduationYearFor($studyYear);
            if ($gradYear !== null) {
                $query->where('graduation_year', $gradYear);
            }
        }
        if ($branchCode !== null) {
            $query->where('branch_code', $branchCode);
        }
    }

    /** @return array<string, mixed> */
    private function collegeCredentialSummary(
        College $college,
        ?int $importId = null,
        ?string $department = null,
        ?int $studyYear = null,
        ?string $branchCode = null
    ): array {
        $hasTracking = User::hasImportTrackingColumns();
        $base = User::query()->where('role', User::ROLE_USER)->where('college_id', $college->id);
        if ($importId !== null && $hasTracking) {
            $base->where('last_import_id', $importId);
        }
        $this->applyOptionalStudentFilters($base, $department, $studyYear, $branchCode);

        $errorSelect = $hasTracking
            ? 'SUM(CASE WHEN must_change_password = 1 AND credentials_email_sent_at IS NULL AND credentials_email_error IS NOT NULL THEN 1 ELSE 0 END) as failed'
            : '0 as failed';

        $row = (clone $base)->selectRaw("
            COUNT(*) as total_students,
            SUM(CASE WHEN credentials_email_sent_at IS NOT NULL THEN 1 ELSE 0 END) as email_sent,
            SUM(CASE WHEN must_change_password = 1 THEN 1 ELSE 0 END) as pending_activation,
            SUM(CASE WHEN must_change_password = 1 AND credentials_email_sent_at IS NOT NULL THEN 1 ELSE 0 END) as sent_pending,
            SUM(CASE WHEN must_change_password = 1 AND credentials_email_sent_at IS NULL THEN 1 ELSE 0 END) as not_received,
            SUM(CASE WHEN must_change_password = 0 THEN 1 ELSE 0 END) as activated,
            MAX(credentials_email_sent_at) as latest_credentials_sent_at,
            {$errorSelect}
        ")->first();

        $total = (int) ($row->total_students ?? 0);
        $sent = (int) ($row->email_sent ?? 0);
        $pendingActivation = (int) ($row->pending_activation ?? 0);
        $sentPending = (int) ($row->sent_pending ?? 0);
        $notReceived = (int) ($row->not_received ?? 0);
        $activated = (int) ($row->activated ?? 0);
        $failed = (int) ($row->failed ?? 0);
        $fallbackPushAt = $row?->latest_credentials_sent_at
            ? \Illuminate\Support\Carbon::parse($row->latest_credentials_sent_at)->toIso8601String()
            : null;

        return [
            'total_students' => $total,
            'email_sent' => $sent,
            'pending_activation' => $pendingActivation,
            'sent_pending' => $sentPending,
            'not_received' => $notReceived,
            'failed' => $failed,
            'activated' => $activated,
            'last_push_mail_at' => $college->last_credentials_push_at?->toIso8601String() ?? $fallbackPushAt,
            'last_push_mail_mode' => $college->last_credentials_push_mode ?? null,
            'last_push_mail_count' => $college->last_credentials_push_count !== null
                ? (int) $college->last_credentials_push_count
                : null,
        ];
    }

    private function recordCollegePushMail(College $college, string $mode, int $count): void
    {
        if (! Schema::hasColumn('colleges', 'last_credentials_push_at')) {
            return;
        }

        $college->forceFill([
            'last_credentials_push_at' => now(),
            'last_credentials_push_mode' => $mode,
            'last_credentials_push_count' => $count,
        ])->save();
    }

    /** @param  \Illuminate\Support\Collection<int, StudentImport>  $imports */
    private function attachEmailStats($imports)
    {
        if ($imports->isEmpty()) {
            return $imports;
        }

        $hasTracking = User::hasImportTrackingColumns();
        $byImport = collect();

        if ($hasTracking) {
            $ids = $imports->pluck('id')->all();
            $byImport = User::query()
                ->where('role', User::ROLE_USER)
                ->whereIn('last_import_id', $ids)
                ->groupBy('last_import_id')
                ->selectRaw('
                    last_import_id,
                    COUNT(*) as total,
                    SUM(CASE WHEN credentials_email_sent_at IS NOT NULL THEN 1 ELSE 0 END) as sent,
                    SUM(CASE WHEN must_change_password = 1 AND credentials_email_sent_at IS NULL THEN 1 ELSE 0 END) as not_received,
                    SUM(CASE WHEN must_change_password = 1 AND credentials_email_sent_at IS NULL AND credentials_email_error IS NOT NULL THEN 1 ELSE 0 END) as failed,
                    SUM(CASE WHEN must_change_password = 0 THEN 1 ELSE 0 END) as activated
                ')
                ->get()
                ->keyBy('last_import_id');
        }

        return $imports->map(function (StudentImport $imp) use ($byImport) {
            $stats = $byImport->get($imp->id);
            $batch = $imp->emailBatch();
            $arr = $imp->toArray();
            $arr['email_stats'] = [
                'tracked_users' => (int) ($stats->total ?? 0),
                'sent' => (int) ($stats->sent ?? ($batch ? max(0, $batch->processedJobs() - $batch->failedJobs) : 0)),
                'not_received' => (int) ($stats->not_received ?? ($batch ? $batch->pendingJobs + $batch->failedJobs : 0)),
                'failed' => (int) ($stats->failed ?? ($batch ? $batch->failedJobs : 0)),
                'activated' => (int) ($stats->activated ?? 0),
                'batch_pending' => $batch ? $batch->pendingJobs : 0,
            ];

            return $arr;
        })->values();
    }

    /** @return array<string, mixed> */
    private function formatCredentialRow(User $u): array
    {
        $error = User::hasImportTrackingColumns() ? $u->credentials_email_error : null;
        $status = ! $u->must_change_password
            ? 'activated'
            : ($u->credentials_email_sent_at !== null
                ? 'sent'
                : ($error !== null ? 'failed' : 'not_received'));

        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'roll_number' => $u->roll_number,
            'branch' => $u->branch,
            'study_year' => $u->study_year,
            'last_import_id' => User::hasImportTrackingColumns() ? $u->last_import_id : null,
            'email_status' => $status,
            'credentials_email_sent_at' => $u->credentials_email_sent_at?->toIso8601String(),
            'credentials_email_error' => $error,
            'must_change_password' => (bool) $u->must_change_password,
            'is_blocked' => (bool) $u->is_blocked,
            'last_seen_at' => $u->last_seen_at?->toIso8601String(),
            'created_at' => $u->created_at?->toIso8601String(),
        ];
    }
}
