<?php

namespace Tests\Feature;

use App\Jobs\ProcessStudentImportJob;
use App\Models\ActivityLog;
use App\Models\College;
use App\Models\Plan;
use App\Models\StudentImport;
use App\Models\Subscription;
use App\Models\User;
use App\Services\CollegeDepartmentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Superadmin flexibility to shift students across departments and branches (individually,
 * in bulk, or via white-glove mixed-department CSV uploads), while keeping department/branch
 * integrity and college department visibility intact.
 */
class SuperadminDepartmentBranchShiftTest extends TestCase
{
    use RefreshDatabase;

    private function superadmin(): User
    {
        return User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
    }

    private function college(array $departments = ['engineering']): College
    {
        $college = College::create(['name' => 'Apex Institute', 'short_code' => 'APEX'.uniqid(), 'tier' => 'Standard']);
        app(CollegeDepartmentService::class)->initialise($college, $departments, $this->superadmin());

        $plan = Plan::create([
            'code' => 'shift-'.uniqid(), 'name' => 'Standard', 'audience' => Plan::AUDIENCE_INSTITUTION,
            'list_price' => null, 'annual_price' => 149000, 'duration_days' => 365,
            'is_active' => true, 'sort_order' => 1, 'drive_access' => true, 'max_students' => 500,
        ]);
        Subscription::create([
            'subscriber_type' => College::class, 'subscriber_id' => $college->id, 'plan_id' => $plan->id,
            'status' => Subscription::STATUS_ACTIVE, 'started_at' => now()->subMonth(), 'current_period_end' => now()->addYear(),
        ]);

        return $college;
    }

    public function test_superadmin_can_shift_a_student_from_engineering_to_management_with_branch_and_auto_enable_college_department(): void
    {
        $college = $this->college(['engineering']);
        $student = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $college->id,
            'branch' => 'CSE',
        ]);
        $this->assertSame(['engineering', 'cse'], [$student->department, $student->branch_code]);

        Sanctum::actingAs($this->superadmin());

        $this->putJson("/api/superadmin/users/{$student->id}", [
            'department' => 'management',
            'branch_code' => 'mba_finance',
        ])
            ->assertOk()
            ->assertJsonPath('user.department', 'management')
            ->assertJsonPath('user.branch_code', 'mba_finance')
            ->assertJsonPath('user.branch', 'MBA (Finance)');

        $fresh = $student->fresh();
        $this->assertSame('management', $fresh->department);
        $this->assertSame('mba_finance', $fresh->branch_code);
        $this->assertSame('mba', $fresh->discipline);
        $this->assertSame(['engineering', 'management'], $college->fresh()->departmentCodes());

        $log = ActivityLog::where('action', "Edited an account's details")->firstOrFail();
        $this->assertSame(['from' => 'engineering', 'to' => 'management'], $log->meta['changes']['department']);
    }

    public function test_shifting_department_alone_clears_incompatible_branch_or_reresolves_ambiguous_label(): void
    {
        $college = $this->college(['engineering', 'management']);
        $cseStudent = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $college->id,
            'branch' => 'CSE',
        ]);
        $financeStudent = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $college->id,
            'department' => 'commerce',
            'branch' => 'Finance',
        ]);
        $this->assertSame('bcom_accounting', $financeStudent->branch_code);

        Sanctum::actingAs($this->superadmin());

        $this->putJson("/api/superadmin/users/{$cseStudent->id}", ['department' => 'management'])
            ->assertOk()
            ->assertJsonPath('user.department', 'management')
            ->assertJsonPath('user.branch_code', null)
            ->assertJsonPath('user.branch', null);

        $this->putJson("/api/superadmin/users/{$financeStudent->id}", ['department' => 'management'])
            ->assertOk()
            ->assertJsonPath('user.department', 'management')
            ->assertJsonPath('user.branch_code', 'mba_finance');
    }

    public function test_cross_department_branch_combination_is_rejected(): void
    {
        $college = $this->college(['engineering', 'management']);
        $student = User::factory()->create([
            'role' => User::ROLE_USER,
            'college_id' => $college->id,
            'branch' => 'CSE',
        ]);

        Sanctum::actingAs($this->superadmin());

        $this->putJson("/api/superadmin/users/{$student->id}", [
            'department' => 'management',
            'branch_code' => 'cse',
        ])->assertStatus(422)->assertJsonValidationErrors('branch_code');

        $this->assertSame('engineering', $student->fresh()->department);
    }

    public function test_superadmin_can_filter_by_branch_and_bulk_shift_students(): void
    {
        $college = $this->college(['engineering']);
        $s1 = User::factory()->create(['role' => User::ROLE_USER, 'college_id' => $college->id, 'branch' => 'CSE']);
        $s2 = User::factory()->create(['role' => User::ROLE_USER, 'college_id' => $college->id, 'branch' => 'ECE']);
        $s3 = User::factory()->create(['role' => User::ROLE_USER, 'college_id' => $college->id, 'branch' => 'CSE']);

        Sanctum::actingAs($this->superadmin());

        $this->getJson("/api/superadmin/users?role=user&college_id={$college->id}&branch_code=cse")
            ->assertOk()
            ->assertJsonPath('total', 2);

        $this->postJson('/api/superadmin/users/bulk-action', [
            'user_ids' => [$s1->id, $s3->id],
            'action' => 'shift_cohort',
            'department' => 'management',
            'branch_mode' => 'set',
            'branch_code' => 'bba',
        ])->assertOk()->assertJsonPath('processed_count', 2);

        $this->assertSame('management', $s1->fresh()->department);
        $this->assertSame('bba', $s1->fresh()->branch_code);
        $this->assertSame('management', $s3->fresh()->department);
        $this->assertSame('bba', $s3->fresh()->branch_code);
        $this->assertSame('engineering', $s2->fresh()->department);
    }

    public function test_staff_auto_detect_csv_import_handles_mixed_departments_and_department_column(): void
    {
        Storage::fake('local');
        Queue::fake();

        $college = $this->college(['engineering']);
        $admin = $this->superadmin();
        Sanctum::actingAs($admin);

        $csv = "name,email,roll_number,branch,department,year\n"
            ."Asha Rao,asha@mix.test,24CS01,CSE,,3rd year\n"
            ."Meera Shah,meera@mix.test,24MB01,MBA (Marketing),,2nd year\n"
            ."Dev Menon,dev@mix.test,24CM01,Finance,Commerce,1st year\n";

        $id = $this->post("/api/admin/colleges/{$college->id}/students/import", [
            'department' => 'auto',
            'file' => UploadedFile::fake()->createWithContent('mixed.csv', $csv),
        ], ['Accept' => 'application/json'])->assertCreated()->json('import.id');

        (new ProcessStudentImportJob($id))->handle();
        $import = StudentImport::findOrFail($id);

        $this->assertSame(3, $import->successful_rows);
        $this->assertSame(0, $import->failed_rows);

        $this->assertSame(['engineering', 'cse'], [
            User::where('email', 'asha@mix.test')->value('department'),
            User::where('email', 'asha@mix.test')->value('branch_code'),
        ]);
        $this->assertSame(['management', 'mba_marketing'], [
            User::where('email', 'meera@mix.test')->value('department'),
            User::where('email', 'meera@mix.test')->value('branch_code'),
        ]);
        $this->assertSame(['commerce', 'bcom_accounting'], [
            User::where('email', 'dev@mix.test')->value('department'),
            User::where('email', 'dev@mix.test')->value('branch_code'),
        ]);
        $this->assertEqualsCanonicalizing(['engineering', 'management', 'commerce'], $college->fresh()->departmentCodes());
    }

    public function test_selecting_management_without_department_column_files_all_students_into_management_and_resolves_branches_from_csv_column(): void
    {
        Storage::fake('local');
        Queue::fake();

        $college = $this->college(['engineering']);
        Sanctum::actingAs($this->superadmin());

        $csv = "name,email,roll_number,branch,year\n"
            ."Aarav Mehta,aarav@mgmt.test,24BB01,BBA,2nd year\n"
            ."Neha Kapoor,neha@mgmt.test,24MB01,MBA (General),1st year\n"
            ."Rohan Joshi,rohan@mgmt.test,24FN01,Finance,2nd year\n"
            ."Kiran Nair,kiran@mgmt.test,24MK01,MBA (Marketing),2nd year\n"
            ."Sana Ali,sana@mgmt.test,24UN01,,1st year\n"
            ."Vikram Das,vikram@mgmt.test,24CS01,CSE,3rd year\n"; // Engineering branch must be rejected in Management import

        $id = $this->post("/api/admin/colleges/{$college->id}/students/import", [
            'department' => 'management',
            'file' => UploadedFile::fake()->createWithContent('management.csv', $csv),
        ], ['Accept' => 'application/json'])->assertCreated()->json('import.id');

        (new ProcessStudentImportJob($id))->handle();
        $import = StudentImport::findOrFail($id);

        $this->assertSame(5, $import->successful_rows);
        $this->assertSame(1, $import->failed_rows);
        $this->assertSame('vikram@mgmt.test', $import->errors[0]['email']);
        $this->assertDatabaseMissing('users', ['email' => 'vikram@mgmt.test']);

        $this->assertSame(['management', 'bba'], [User::where('email', 'aarav@mgmt.test')->value('department'), User::where('email', 'aarav@mgmt.test')->value('branch_code')]);
        $this->assertSame(['management', 'mba'], [User::where('email', 'neha@mgmt.test')->value('department'), User::where('email', 'neha@mgmt.test')->value('branch_code')]);
        $this->assertSame(['management', 'mba_finance'], [User::where('email', 'rohan@mgmt.test')->value('department'), User::where('email', 'rohan@mgmt.test')->value('branch_code')]);
        $this->assertSame(['management', 'mba_marketing'], [User::where('email', 'kiran@mgmt.test')->value('department'), User::where('email', 'kiran@mgmt.test')->value('branch_code')]);
        $this->assertSame(['management', null], [User::where('email', 'sana@mgmt.test')->value('department'), User::where('email', 'sana@mgmt.test')->value('branch_code')]);
        $this->assertSame(['engineering', 'management'], $college->fresh()->departmentCodes());
    }

    public function test_selecting_commerce_and_arts_files_all_valid_students_into_chosen_department_and_resolves_branches(): void
    {
        Storage::fake('local');
        Queue::fake();

        $college = $this->college(['engineering']);
        Sanctum::actingAs($this->superadmin());

        $commerceCsv = "name,email,roll_number,branch\n"
            ."Priya Shah,priya@com.test,24CM01,B.Com\n"
            ."Ankit Jain,ankit@com.test,24CM02,Finance\n"
            ."Divya Roy,divya@com.test,24CM03,CA\n"
            ."Bad Row,bad@com.test,24MB01,MBA (Finance)\n";

        $commerceId = $this->post("/api/admin/colleges/{$college->id}/students/import", [
            'department' => 'commerce',
            'file' => UploadedFile::fake()->createWithContent('commerce.csv', $commerceCsv),
        ], ['Accept' => 'application/json'])->assertCreated()->json('import.id');

        (new ProcessStudentImportJob($commerceId))->handle();
        $commerceImport = StudentImport::findOrFail($commerceId);

        $this->assertSame(3, $commerceImport->successful_rows);
        $this->assertSame(1, $commerceImport->failed_rows);
        $this->assertSame(['commerce', 'bcom'], [User::where('email', 'priya@com.test')->value('department'), User::where('email', 'priya@com.test')->value('branch_code')]);
        $this->assertSame(['commerce', 'bcom_accounting'], [User::where('email', 'ankit@com.test')->value('department'), User::where('email', 'ankit@com.test')->value('branch_code')]);
        $this->assertSame(['commerce', 'chartered_accountancy'], [User::where('email', 'divya@com.test')->value('department'), User::where('email', 'divya@com.test')->value('branch_code')]);
        $this->assertDatabaseMissing('users', ['email' => 'bad@com.test']);

        $artsCsv = "name,email,roll_number,branch\n"
            ."Ira Sen,ira@arts.test,24AR01,English\n"
            ."Kabir Verma,kabir@arts.test,24AR02,Psychology\n";

        $artsId = $this->post("/api/admin/colleges/{$college->id}/students/import", [
            'department' => 'arts',
            'file' => UploadedFile::fake()->createWithContent('arts.csv', $artsCsv),
        ], ['Accept' => 'application/json'])->assertCreated()->json('import.id');

        (new ProcessStudentImportJob($artsId))->handle();

        $this->assertSame(['arts', 'english'], [User::where('email', 'ira@arts.test')->value('department'), User::where('email', 'ira@arts.test')->value('branch_code')]);
        $this->assertSame(['arts', 'psychology'], [User::where('email', 'kabir@arts.test')->value('department'), User::where('email', 'kabir@arts.test')->value('branch_code')]);
    }

    public function test_staff_reimport_with_shift_department_flag_moves_existing_students_and_resolves_or_clears_branch(): void
    {
        Storage::fake('local');
        Queue::fake();

        $college = $this->college(['engineering', 'commerce', 'management']);
        $engStudent = User::factory()->create(['role' => User::ROLE_USER, 'college_id' => $college->id, 'email' => 's1@shift.test', 'branch' => 'CSE']);
        $engBlank = User::factory()->create(['role' => User::ROLE_USER, 'college_id' => $college->id, 'email' => 's2@shift.test', 'branch' => 'CSE']);
        $comFinance = User::factory()->create(['role' => User::ROLE_USER, 'college_id' => $college->id, 'email' => 's3@shift.test', 'department' => 'commerce', 'branch' => 'Finance']);
        $this->assertSame('bcom_accounting', $comFinance->branch_code);

        Sanctum::actingAs($this->superadmin());

        $csv = "name,email,roll_number,branch\n"
            ."Student One,s1@shift.test,R1,MBA (Marketing)\n"
            ."Student Two,s2@shift.test,R2,\n"
            ."Student Three,s3@shift.test,R3,Finance\n";

        // Without shift_department: blocked by cross-department safety guard.
        $blockedId = $this->post("/api/admin/colleges/{$college->id}/students/import", [
            'department' => 'management',
            'file' => UploadedFile::fake()->createWithContent('mgmt.csv', $csv),
        ], ['Accept' => 'application/json'])->assertCreated()->json('import.id');

        (new ProcessStudentImportJob($blockedId))->handle();
        $this->assertSame(3, StudentImport::findOrFail($blockedId)->failed_rows);
        $this->assertSame('engineering', $engStudent->fresh()->department);

        // With shift_department=1: shifts existing students in place and keeps same IDs.
        $shiftId = $this->post("/api/admin/colleges/{$college->id}/students/import", [
            'department' => 'management',
            'shift_department' => '1',
            'file' => UploadedFile::fake()->createWithContent('mgmt.csv', $csv),
        ], ['Accept' => 'application/json'])->assertCreated()->json('import.id');

        (new ProcessStudentImportJob($shiftId, true))->handle();
        $shifted = StudentImport::findOrFail($shiftId);

        $this->assertSame(3, $shifted->successful_rows);
        $this->assertSame(0, $shifted->failed_rows);
        $this->assertSame(['management', 'mba_marketing'], [$engStudent->fresh()->department, $engStudent->fresh()->branch_code]);
        $this->assertSame(['management', null, null], [$engBlank->fresh()->department, $engBlank->fresh()->branch_code, $engBlank->fresh()->branch]);
        $this->assertSame(['management', 'mba_finance'], [$comFinance->fresh()->department, $comFinance->fresh()->branch_code]);
    }
}
