<?php

namespace App\Services;

use App\Models\User;
use App\Support\BranchCatalog;
use App\Support\BranchNormalizer;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Bulk and self-service writes of a student's resolved branch.
 *
 * Single saves go through User::resolveBranchFromLabel() (the `saving` hook).
 * This is for the cases that touch many rows at once — a TPO mapping an
 * unrecognised label for the whole college, staff adding a global spelling, the
 * `branches:resolve` command — plus the student's own "I study X" answer.
 *
 * Cost follows the number of distinct (college, label) pairs, never the number
 * of students: each pair is one indexed UPDATE on (college_id, branch_key).
 */
class BranchAssignmentService
{
    public function __construct(private readonly BranchCatalog $catalog) {}

    /**
     * Re-resolves staff/college-provided labels. Rows a student set themselves
     * (`branch_source = self`) are never touched here.
     *
     * @param  int|null  $collegeId  Limit to one college (a TPO mapping), or null for everyone.
     * @param  string|null  $key  Limit to one normalised label, or null for all.
     * @return int Students whose resolved branch now differs from before.
     */
    public function reresolve(?int $collegeId = null, ?string $key = null): int
    {
        $this->catalog->flush();

        $pairs = DB::table('users')
            ->where('role', User::ROLE_USER)
            ->where('branch_source', 'college')
            ->whereNotNull('branch_key')
            ->when($collegeId !== null, fn ($q) => $q->where('college_id', $collegeId))
            ->when($key !== null, fn ($q) => $q->where('branch_key', $key))
            ->select('college_id', 'branch_key', 'department')
            ->distinct()
            ->get();

        $changed = 0;

        foreach ($pairs as $pair) {
            // The department the roster was imported under decides ambiguous labels ("Finance"), and a recognised branch moves
            // the student to its own department; an unrecognised one keeps the department they already have.
            $code = $this->catalog->resolveKey($pair->branch_key, $pair->college_id, $pair->department);
            $discipline = $this->catalog->disciplineOf($code);
            $department = $this->catalog->departmentOf($code) ?? $pair->department;

            $query = DB::table('users')
                ->where('role', User::ROLE_USER)
                ->where('branch_source', 'college')
                ->where('branch_key', $pair->branch_key)
                ->where(function ($q) use ($code, $discipline, $department) {
                    // Only rows whose answer actually differs — keeps the count honest and writes minimal.
                    $q->whereRaw('1 = 0');
                    $code === null ? $q->orWhereNotNull('branch_code') : $q->orWhere('branch_code', '!=', $code)->orWhereNull('branch_code');
                    $discipline === null ? $q->orWhereNotNull('discipline') : $q->orWhere('discipline', '!=', $discipline)->orWhereNull('discipline');
                    $department === null ? $q->orWhereNotNull('department') : $q->orWhere('department', '!=', $department)->orWhereNull('department');
                });

            $pair->college_id === null ? $query->whereNull('college_id') : $query->where('college_id', $pair->college_id);
            $pair->department === null ? $query->whereNull('department') : $query->where('department', $pair->department);

            $changed += $query->update(['branch_code' => $code, 'discipline' => $discipline, 'department' => $department]);
        }

        return $changed;
    }

    /**
     * The student says what they study. Allowed only when the college hasn't
     * already told us (a recognised college label is authoritative); the
     * caller checks canDeclare() first.
     */
    public function declareSelf(User $student, string $branchCode): User
    {
        $branch = $this->catalog->branch($branchCode);
        abort_unless($branch !== null && $branch['is_active'], 422, 'That branch is not available.');

        $student->forceFill([
            // The raw column is the label every roster shows; a self-declared student has no college-typed one.
            'branch' => $branch['name'],
            'branch_key' => BranchNormalizer::key($branch['name']),
            'branch_code' => $branch['code'],
            'discipline' => $branch['discipline_code'],
            'department' => $this->catalog->departmentOfDiscipline($branch['discipline_code']),
            'branch_source' => 'self',
            'branch_confirmed_at' => now(),
            'branch_disputed_at' => null,
        ])->save();

        return $student;
    }

    /**
     * The student's branch is not in the catalogue, so they wrote it. Kept as their own words (`branch`), with no branch code or family
     * — nothing is guessed — in the department they chose (or already had). It counts as answered, so they are not asked again, and
     * their TPO still sees the text on the roster.
     *
     * Written with a plain UPDATE on purpose: saving the model would run the `saving` hook, which reads a changed `branch` as a label a
     * college typed and re-resolves it as one.
     */
    public function declareOther(User $student, string $label, ?string $department = null): User
    {
        $values = [
            'branch' => mb_substr($label, 0, 80),
            'branch_key' => BranchNormalizer::key($label),
            'branch_code' => null,
            'discipline' => null,
            'branch_source' => 'self',
            'branch_confirmed_at' => now(),
            'branch_disputed_at' => null,
        ];

        if ($department !== null) {
            $values['department'] = $department;
        }

        $student->newQuery()->whereKey($student->getKey())->update($values);
        $student->forceFill($values)->syncOriginalAttributes(array_keys($values));

        return $student;
    }

    /** A college's recognised label is final; everything else the student may state or change. */
    public function canDeclare(User $student): bool
    {
        return $student->branch_source !== 'college' || $student->branch_code === null;
    }

    /**
     * Shift a student's department and/or branch cleanly (used by both single-account edits and bulk shifts).
     * Guarantees `department`, `branch`, `branch_key`, `branch_code`, and `discipline` stay consistent, and
     * enables the destination department on the student's college if it was not yet enabled.
     *
     * @return array<string, array{from: mixed, to: mixed}>
     *
     * @throws ValidationException
     */
    public function shiftDepartmentAndBranch(
        User $student,
        ?string $department = null,
        bool $departmentExplicit = false,
        ?string $branchCode = null,
        bool $branchCodeExplicit = false,
        ?string $branchLabel = null,
        bool $branchLabelExplicit = false,
        ?User $actor = null,
        string $branchMode = 'keep',
    ): array {
        if ($student->role !== User::ROLE_USER) {
            throw ValidationException::withMessages(['user' => ['Only student accounts have a department and branch.']]);
        }

        $knownDepts = array_column($this->catalog->departments(activeOnly: false), 'code');

        if ($departmentExplicit) {
            $department = is_string($department) ? trim($department) : null;
            if ($department === null || $department === '' || ! in_array($department, $knownDepts, true)) {
                throw ValidationException::withMessages(['department' => ['Choose a valid department.']]);
            }
            $targetDept = $department;
        } else {
            $targetDept = $student->department;
        }

        $next = [];

        if ($branchMode === 'clear' || ($branchCodeExplicit && ($branchCode === null || trim($branchCode) === '') && ! ($branchLabelExplicit && trim((string) $branchLabel) !== ''))) {
            $next = [
                'department' => $targetDept,
                'branch' => null,
                'branch_key' => null,
                'branch_code' => null,
                'discipline' => null,
                'branch_source' => null,
            ];
        } elseif ($branchCodeExplicit && $branchCode !== null && trim($branchCode) !== '') {
            $code = trim($branchCode);
            $branch = $this->catalog->branch($code);
            if ($branch === null || (! ($branch['is_active'] ?? true) && $code !== $student->branch_code)) {
                throw ValidationException::withMessages(['branch_code' => ['Choose a valid active branch.']]);
            }

            $branchDept = $this->catalog->departmentOf($code);
            if ($departmentExplicit && $branchDept !== $targetDept) {
                $deptName = $this->catalog->department($targetDept)['name'] ?? $targetDept;
                throw ValidationException::withMessages(['branch_code' => ["{$branch['name']} does not belong to {$deptName}."]]);
            }

            $targetDept = $branchDept ?? $targetDept;
            $next = [
                'department' => $targetDept,
                'branch' => $branch['name'],
                'branch_key' => BranchNormalizer::key($branch['name']),
                'branch_code' => $branch['code'],
                'discipline' => $branch['discipline_code'],
                'branch_source' => 'college',
            ];
        } elseif ($branchLabelExplicit) {
            $trimmed = trim((string) $branchLabel);
            if ($trimmed === '') {
                $next = [
                    'department' => $targetDept,
                    'branch' => null,
                    'branch_key' => null,
                    'branch_code' => null,
                    'discipline' => null,
                    'branch_source' => null,
                ];
            } else {
                $trimmed = mb_substr($trimmed, 0, 255);
                $resolvedCode = $this->catalog->resolve($trimmed, $student->college_id, $targetDept);
                $resolvedDept = $resolvedCode !== null ? $this->catalog->departmentOf($resolvedCode) : null;

                if ($departmentExplicit && $resolvedDept !== null && $resolvedDept !== $targetDept) {
                    $otherDept = $this->catalog->department($resolvedDept)['name'] ?? $resolvedDept;
                    $targetDeptName = $this->catalog->department($targetDept)['name'] ?? $targetDept;
                    throw ValidationException::withMessages(['branch' => ["“{$trimmed}” belongs to {$otherDept}, not {$targetDeptName}."]]);
                }

                if (! $departmentExplicit && $resolvedDept !== null) {
                    $targetDept = $resolvedDept;
                }

                $next = [
                    'department' => $targetDept,
                    'branch' => $trimmed,
                    'branch_key' => BranchNormalizer::key($trimmed),
                    'branch_code' => $resolvedCode,
                    'discipline' => $this->catalog->disciplineOf($resolvedCode),
                    'branch_source' => 'college',
                ];
            }
        } elseif ($departmentExplicit) {
            // Department shifted without specifying a new branch: re-resolve ambiguous labels in the target department,
            // and clear an existing canonical branch if it belonged to a different department.
            $next = ['department' => $targetDept];
            if ($student->branch_key !== null) {
                $resolvedCode = $this->catalog->resolveKey($student->branch_key, $student->college_id, $targetDept);
                $resolvedDept = $resolvedCode !== null ? $this->catalog->departmentOf($resolvedCode) : null;

                if ($resolvedCode !== null && $resolvedDept === $targetDept) {
                    $next['branch_code'] = $resolvedCode;
                    $next['discipline'] = $this->catalog->disciplineOf($resolvedCode);
                    $next['branch_source'] = 'college';
                } elseif ($student->branch_code !== null && $this->catalog->departmentOf($student->branch_code) !== $targetDept) {
                    $next['branch'] = null;
                    $next['branch_key'] = null;
                    $next['branch_code'] = null;
                    $next['discipline'] = null;
                    $next['branch_source'] = null;
                }
            } elseif ($student->branch_code !== null && $this->catalog->departmentOf($student->branch_code) !== $targetDept) {
                $next['branch'] = null;
                $next['branch_key'] = null;
                $next['branch_code'] = null;
                $next['discipline'] = null;
                $next['branch_source'] = null;
            }
        }

        if ($next === []) {
            return [];
        }

        $before = $student->only(['department', 'branch', 'branch_code', 'discipline']);
        $student->forceFill($next);

        $changes = [];
        foreach (['department', 'branch', 'branch_code', 'discipline'] as $field) {
            if ($student->isDirty($field)) {
                $changes[$field] = ['from' => $before[$field] ?? null, 'to' => $student->getAttribute($field)];
            }
        }

        if ($student->isDirty()) {
            $student->skipBranchResolution = true;
            $student->save();
        }

        if ($student->college_id !== null && $student->department !== null) {
            $student->loadMissing('college');
            if ($student->college !== null) {
                app(CollegeDepartmentService::class)->ensureEnabled($student->college, $student->department, $actor);
            }
        }

        return $changes;
    }
}
