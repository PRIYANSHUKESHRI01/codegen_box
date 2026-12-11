<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\College;
use App\Models\Department;
use App\Models\StudentImport;
use App\Services\CollegeDepartmentService;
use App\Services\StudentImportService;
use App\Support\AcademicYear;
use App\Support\BranchCatalog;
use App\Support\StudentImportSheets;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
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

    private function indexFor(College $college)
    {
        return response()->json([
            'imports' => StudentImport::where('college_id', $college->id)->latest()->get(),
        ]);
    }

    private function showFor(StudentImport $studentImport)
    {
        return response()->json(['import' => $studentImport->fresh()]);
    }
}
