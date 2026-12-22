<?php

namespace App\Jobs;

use App\Services\BranchAssignmentService;
use App\Services\CollegeDepartmentService;
use App\Services\PublicCampusPartnersService;
use App\Services\IssuedCredentialVault;
use App\Services\Vault\MellowVaultUserSyncService;
use App\Support\AcademicYear;
use App\Support\BranchCatalog;
use App\Models\College;
use App\Models\StudentImport;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Parses one uploaded CSV and creates/updates the students it describes.
 * Runs in the background because bcrypt-hashing a password for ~1,900 new
 * accounts is CPU-bound work (bcrypt is deliberately slow) that would blow
 * past any reasonable HTTP request timeout if done inline in the upload
 * request — the controller only ever stores the file and dispatches this.
 *
 * Deliberately NOT retried automatically ($tries = 1): a partially-applied
 * re-run of someone else's half-finished import is far more confusing than
 * a clearly failed one a human can inspect and re-upload.
 */
class ProcessStudentImportJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 1;

    public int $timeout = 1800; // 30 minutes - generous headroom for a very large roster

    public function __construct(public int $studentImportId, public bool $shiftDepartment = false) {}

    public function handle(): void
    {
        $import = StudentImport::findOrFail($this->studentImportId);
        $import->update(['status' => StudentImport::STATUS_PROCESSING]);

        try {
            $this->process($import);
        } catch (Throwable $e) {
            $import->update([
                'status' => StudentImport::STATUS_FAILED,
                'errors' => [['row' => null, 'email' => null, 'error' => 'Import failed: '.$e->getMessage()]],
                'completed_at' => now(),
            ]);
            throw $e;
        }
    }

    private function process(StudentImport $import): void
    {
        $path = Storage::disk('local')->path("student-imports/{$import->id}.csv");
        $rawContents = file_get_contents($path);
        if ($rawContents === false || trim($rawContents) === '') {
            $import->update([
                'status' => StudentImport::STATUS_FAILED,
                'errors' => [['row' => 1, 'email' => null, 'error' => 'Uploaded file is empty.']],
                'completed_at' => now(),
            ]);

            return;
        }

        // Normalize Mac/Windows line endings and UTF-8 NBSP before CSV parsing.
        $normalized = str_replace(["\r\n", "\r"], "\n", $rawContents);
        $normalized = preg_replace('/^\xEF\xBB\xBF/', '', $normalized) ?? $normalized;
        $delimiter = $this->detectDelimiter($normalized);

        $handle = fopen('php://temp', 'r+');
        fwrite($handle, $normalized);
        rewind($handle);

        $header = array_map(function ($h) {
            $clean = str_replace("\xC2\xA0", ' ', (string) $h);
            $clean = preg_replace('/[\s.\-\/()%]+/', '_', strtolower(trim($clean))) ?? strtolower(trim($clean));

            return trim($clean, '_');
        }, fgetcsv($handle, 0, $delimiter) ?: []);

        $nameKeys = ['name', 'full_name', 'student_name'];
        $emailKeys = ['email', 'email_id', 'email_address', 'mail'];
        $hasNameCol = count(array_intersect($nameKeys, $header)) > 0;
        $hasEmailCol = count(array_intersect($emailKeys, $header)) > 0;

        if (! $hasNameCol || ! $hasEmailCol) {
            fclose($handle);
            $import->update([
                'status' => StudentImport::STATUS_FAILED,
                'errors' => [['row' => 1, 'email' => null, 'error' => 'CSV must have "name" and "email" columns.']],
                'completed_at' => now(),
            ]);

            return;
        }

        $errors = [];
        $emailJobs = [];
        $successCount = 0;
        $rowNumber = 1;

        // The plan's seat cap, resolved once. StudentImportService already
        // rejects the whole upload upfront when the college is already at
        // (or past) this limit — $remaining here instead catches a batch
        // that CROSSES the cap partway through (e.g. 495 existing + this
        // 500-seat plan + a 10-row file: rows 1-5 succeed, rows 6-10 fail
        // with the message below). Same-college existing-email rows are
        // idempotent updates, not new seats, so they never touch $remaining.
        $college = College::find($import->college_id);
        // A college with no active subscription at all must block every new
        // row, not just ones past a seat cap — $limit/$remaining below are
        // null for an expired college exactly the same way they'd be null
        // for a genuinely unlimited active plan, so this has to be checked
        // separately (see StudentImportService::import() for the same fix
        // on the upfront, whole-batch rejection path).
        $subscriptionExpired = $college === null || ! $college->hasActiveSubscription();
        $limit = $college?->studentLimit();
        $remaining = $limit === null ? null : max(0, $limit - ($college?->studentCount() ?? 0));
        $planName = $college?->activePlan()?->name;

        // The department this whole roster belongs to (null on an import queued before departments existed: then nothing is enforced
        // and each student's department follows their branch, falling back to engineering).
        $departments = app(CollegeDepartmentService::class);
        $assignments = app(BranchAssignmentService::class);
        $catalog = BranchCatalog::instance();
        $department = $import->department_code;
        $departmentName = $department !== null ? ($catalog->department($department)['name'] ?? $department) : null;
        $allowShift = $this->shiftDepartment || (bool) ($import->shift_department ?? false);

        // Optional branch selected for the whole file (Step 3 of bulk import).
        $fileBranchCode = $import->branch_code ?: null;
        $fileBranchLabel = $fileBranchCode !== null ? ($catalog->labelOf($fileBranchCode) ?? $fileBranchCode) : null;

        // Optional per-row department column (`department`, `dept`, etc.) — used in auto-detect mixed rosters or verified against fixed-department rosters.
        $departmentColumn = null;
        foreach (['department', 'dept', 'department_code', 'stream', 'faculty'] as $candidate) {
            if (in_array($candidate, $header, true)) {
                $departmentColumn = $candidate;
                break;
            }
        }
        $enabledForCollege = [];
        $fallbackDepartment = (string) config('departments.fallback', 'engineering');

        // The year of study. The whole file may be for one year (chosen at upload), each row may name its own (a `year` column), or both:
        // a row that names a different year from the file's is a mistake worth stopping at the door, not a quiet override.
        $fileYear = $import->study_year !== null ? (int) $import->study_year : null;
        $yearColumn = null;
        foreach (['year', 'study_year', 'year_of_study', 'graduation_year', 'passout_year', 'passing_out_year', 'batch_year'] as $candidate) {
            if (in_array($candidate, $header, true)) {
                $yearColumn = $candidate;
                break;
            }
        }
        $yearsSupported = User::hasYearColumn();

        while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
            $rowNumber++;

            if (count(array_filter($row, fn ($v) => trim(str_replace("\xC2\xA0", ' ', (string) $v)) !== '')) === 0) {
                continue; // skip blank rows
            }

            $data = array_combine($header, array_pad($row, count($header), null));
            $col = static function (string ...$keys) use ($data): string {
                foreach ($keys as $k) {
                    if (array_key_exists($k, $data) && $data[$k] !== null) {
                        $val = trim(str_replace("\xC2\xA0", ' ', (string) $data[$k]));
                        if ($val !== '') {
                            return $val;
                        }
                    }
                }

                return '';
            };

            $name = $col(...$nameKeys);
            $email = Str::lower($col(...$emailKeys));

            if ($name === '' || $email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = ['row' => $rowNumber, 'email' => $email ?: null, 'error' => 'Missing or invalid name/email.'];

                continue;
            }

            $cgpaRaw = $col('cgpa', 'gpa', 'aggregate_cgpa');
            $cgpa = ($cgpaRaw !== '' && is_numeric($cgpaRaw)) ? round((float) $cgpaRaw, 2) : null;

            if ($cgpa !== null && ($cgpa < 0 || $cgpa > 10)) {
                $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => 'CGPA must be between 0 and 10.'];

                continue;
            }

            $backlogsRaw = $col('backlogs', 'active_backlogs', 'arrears', 'kt');
            $backlogs = ($backlogsRaw !== '' && is_numeric($backlogsRaw)) ? (int) $backlogsRaw : null;

            $parsePct = function (string ...$keys) use ($col): ?float {
                $raw = $col(...$keys);
                if ($raw !== '' && is_numeric($raw)) {
                    $val = round((float) $raw, 2);
                    if ($val >= 0 && $val <= 100) {
                        return $val;
                    }
                }

                return null;
            };
            $tenthPct = $parsePct('tenth_percentage', '10th_percentage', '10th_percent', '10th', 'tenth', 'ssc_percentage', 'ssc');
            $twelfthPct = $parsePct('twelfth_percentage', '12th_percentage', '12th_percent', '12th', 'twelfth', 'hsc_percentage', 'hsc', 'inter_percentage');

            $rowYearRaw = $yearColumn !== null ? $col($yearColumn) : '';
            $rowYear = $rowYearRaw !== '' ? AcademicYear::parse($rowYearRaw) : null;

            if ($rowYearRaw !== '' && $rowYear === null) {
                $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => "Year \"{$rowYearRaw}\" isn't recognised - write it as 1st, 2nd, 3rd or 4th year."];

                continue;
            }

            if ($rowYear !== null && $fileYear !== null && $rowYear !== $fileYear) {
                $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => 'This row says '.AcademicYear::label($rowYear).' but this file is being imported as '.AcademicYear::label($fileYear).'.'];

                continue;
            }

            $studyYear = $rowYear ?? $fileYear;
            $graduationYear = $studyYear !== null && $yearsSupported ? AcademicYear::graduationYearFor($studyYear) : null;

            $existing = User::where('email', $email)->first();

            if ($existing && $existing->college_id && $existing->college_id !== $import->college_id) {
                $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => 'This email is already registered to a different college.'];

                continue;
            }

            $rowBranchRaw = $col('branch', 'programme', 'program', 'course', 'specialization', 'specialisation');
            $rowDeptRaw = $departmentColumn !== null ? $col($departmentColumn) : '';
            $rowDept = null;
            if ($rowDeptRaw !== '') {
                $rowDept = $departments->resolveCode($rowDeptRaw);
                if ($rowDept === null) {
                    $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => "Department \"{$rowDeptRaw}\" isn't recognised (use Engineering, Management, Commerce, or Arts)."];

                    continue;
                }
            }

            if ($department !== null && $rowDept !== null && $rowDept !== $department) {
                $rowDeptName = $catalog->department($rowDept)['name'] ?? $rowDept;
                $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => "This row says {$rowDeptName} but this file is being imported for {$departmentName}."];

                continue;
            }

            if ($fileBranchCode !== null) {
                if ($rowBranchRaw !== '') {
                    $resolvedRowBranch = $catalog->resolve($rowBranchRaw, $import->college_id, $department ?? $rowDept);
                    if ($resolvedRowBranch !== null && $resolvedRowBranch !== $fileBranchCode) {
                        $rowBranchName = $catalog->labelOf($resolvedRowBranch) ?? $resolvedRowBranch;
                        $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => "This row says \"{$rowBranchRaw}\" ({$rowBranchName}) but this file is being imported for {$fileBranchLabel}."];

                        continue;
                    }
                }
                $resolvedBranchInput = $fileBranchLabel;
            } else {
                $resolvedBranchInput = $rowBranchRaw ?: null;
            }

            $academicFields = [
                'roll_number' => $col('roll_number', 'roll_no', 'rollno', 'usn', 'reg_no', 'registration_no', 'registration_number', 'prn', 'enroll_no', 'enrollment_number') ?: null,
                'branch' => $resolvedBranchInput,
                'section' => $col('section', 'sec', 'div', 'division', 'batch') ?: null,
                'cgpa' => $cgpa,
                'tenth_percentage' => $tenthPct,
                'twelfth_percentage' => $twelfthPct,
                'backlogs' => $backlogs,
                'phone' => $col('phone', 'phone_number', 'mobile', 'mobile_no', 'mobile_number', 'contact', 'contact_no') ?: null,
                'parent_phone' => $col('parent_phone', 'parent_mobile', 'parent_contact', 'guardian_phone', 'father_phone') ?: null,
            ];

            $effectiveRowDept = $department;
            if ($effectiveRowDept === null && $college !== null) {
                if ($rowDept !== null) {
                    $effectiveRowDept = $rowDept;
                } elseif ($fileBranchCode !== null) {
                    $effectiveRowDept = $catalog->departmentOf($fileBranchCode) ?? $fallbackDepartment;
                } elseif ($academicFields['branch'] !== null) {
                    $inferredBranch = $catalog->resolve($academicFields['branch'], $import->college_id);
                    $effectiveRowDept = ($inferredBranch !== null ? $catalog->departmentOf($inferredBranch) : null) ?? $fallbackDepartment;
                } else {
                    $effectiveRowDept = $fallbackDepartment;
                }
            }

            if ($effectiveRowDept !== null && $college !== null) {
                // A branch that clearly names another department's programme is a mistake worth stopping at the door.
                if (($conflict = $departments->labelConflict($college, $academicFields['branch'], $effectiveRowDept)) !== null) {
                    $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => $conflict];

                    continue;
                }

                if ($department !== null && $existing && $existing->department !== null && $existing->department !== $effectiveRowDept && ! $allowShift) {
                    $theirs = $catalog->department($existing->department)['name'] ?? $existing->department;
                    $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => "This student is already registered in the {$theirs} department; it cannot be re-imported under {$departmentName}."];

                    continue;
                }

                if ($department === null && ! isset($enabledForCollege[$effectiveRowDept])) {
                    $departments->ensureEnabled($college, $effectiveRowDept, $import->uploadedBy);
                    $enabledForCollege[$effectiveRowDept] = true;
                }
            }

            if ($existing) {
                // Idempotent re-upload: refresh their academic data, but never
                // touch their password or re-send the welcome email.
                $scalarUpdates = array_filter([
                    'name' => $name,
                    'college_id' => $import->college_id,
                    ...array_filter(collect($academicFields)->except('branch')->all(), fn ($v) => $v !== null),
                ], fn ($v) => $v !== null);

                $existing->fill($scalarUpdates);
                // Re-importing a student under a year moves them to it (a correction, or a promotion); no year in the file leaves theirs alone.
                // Not mass-assignable on purpose: only a roster the college's staff upload may say which year someone is in.
                if ($graduationYear !== null) {
                    $existing->forceFill(['graduation_year' => $graduationYear]);
                }

                $isShiftingDept = $effectiveRowDept !== null
                    && $existing->department !== $effectiveRowDept
                    && ($allowShift || ($department === null && ($rowDept !== null || $academicFields['branch'] !== null)));

                if ($isShiftingDept) {
                    $assignments->shiftDepartmentAndBranch(
                        student: $existing,
                        department: $effectiveRowDept,
                        departmentExplicit: true,
                        branchCode: $fileBranchCode,
                        branchCodeExplicit: $fileBranchCode !== null,
                        branchLabel: $academicFields['branch'],
                        branchLabelExplicit: $fileBranchCode === null && $academicFields['branch'] !== null,
                        actor: $import->uploadedBy,
                        branchMode: ($fileBranchCode !== null || $academicFields['branch'] !== null) ? 'set' : 'keep',
                    );
                } else {
                    $existing->departmentHint = $effectiveRowDept;
                    if ($academicFields['branch'] !== null) {
                        $existing->branch = $academicFields['branch'];
                        if (! $existing->isDirty('branch') && $existing->branch_code === null) {
                            $existing->resolveBranchFromLabel();
                        }
                    }
                    $existing->save();
                }

                $successCount++;
            } else {
                if ($subscriptionExpired) {
                    $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => "{$college?->name}'s subscription has expired — new students can't be added until it's renewed. Contact Mellow Vault."];

                    continue;
                }

                if ($remaining !== null && $remaining <= 0) {
                    $errors[] = ['row' => $rowNumber, 'email' => $email, 'error' => "Your college's {$planName} plan allows up to {$limit} students — this row wasn't added. Upgrade your plan to add more."];

                    continue;
                }

                $plainPassword = Str::password(12);

                $user = new User([
                    'name' => $name,
                    'email' => $email,
                    'handle' => Str::slug($name).'-'.Str::lower(Str::random(4)),
                    'password' => Hash::make($plainPassword),
                    'must_change_password' => true,
                    'role' => User::ROLE_USER,
                    'college_id' => $import->college_id,
                    ...$academicFields,
                ]);
                // Not an attribute: tells the saving hook which department this row is being filed under.
                $user->departmentHint = $effectiveRowDept;
                if ($graduationYear !== null) {
                    $user->forceFill(['graduation_year' => $graduationYear]);
                }
                if (User::hasImportTrackingColumns()) {
                    $user->forceFill([
                        'last_import_id' => $import->id,
                        'credentials_email_error' => null,
                    ]);
                }
                $user->save();

                app(IssuedCredentialVault::class)->keep($user, $plainPassword, 'import');

                try {
                    app(MellowVaultUserSyncService::class)->syncUser($user, $plainPassword);
                } catch (Throwable) {
                    // Fail soft: Mellow Vault sync never aborts a roster import row.
                }

                $emailJobs[] = new SendAccountCredentialsEmail($user->id, $plainPassword);
                $successCount++;

                if ($remaining !== null) {
                    $remaining--;
                }
            }

            if ($rowNumber % 50 === 0) {
                $import->update(['processed_rows' => $rowNumber - 1]);
            }
        }

        fclose($handle);

        $hadRowErrors = count($errors) > 0;
        $finalStatus = $hadRowErrors ? StudentImport::STATUS_COMPLETED_WITH_ERRORS : StudentImport::STATUS_COMPLETED;

        $import->update([
            'total_rows' => $rowNumber - 1,
            'processed_rows' => $rowNumber - 1,
            'successful_rows' => $successCount,
            'failed_rows' => count($errors),
            'errors' => $errors,
        ]);

        if ($successCount > 0) {
            PublicCampusPartnersService::invalidateCache();
        }

        if (empty($emailJobs)) {
            $import->update([
                'status' => $finalStatus,
                'completed_at' => now(),
            ]);

            return;
        }

        // Dispatch welcome emails in a fault-tolerant batch (allowFailures ensures one bounced address
        // never cancels the rest of the cohort), and mark the roster import finished once all student
        // rows are committed so the dashboard refreshes immediately rather than waiting 10+ minutes.
        $batch = Bus::batch($emailJobs)
            ->name("student-import-{$import->id}-welcome-emails")
            ->allowFailures()
            ->dispatch();

        $import->update([
            'email_batch_id' => $batch->id,
            'status' => $finalStatus,
            'completed_at' => now(),
        ]);
    }

    private function detectDelimiter(string $contents): string
    {
        $firstLine = strtok($contents, "\n") ?: '';
        $counts = [
            ',' => substr_count($firstLine, ','),
            ';' => substr_count($firstLine, ';'),
            "\t" => substr_count($firstLine, "\t"),
        ];
        arsort($counts);
        $top = array_key_first($counts);

        return ($top !== null && $counts[$top] > 0) ? $top : ',';
    }
}
