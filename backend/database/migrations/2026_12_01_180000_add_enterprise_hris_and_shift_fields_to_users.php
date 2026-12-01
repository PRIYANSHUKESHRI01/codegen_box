<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'employee_code')) {
                $table->string('employee_code', 32)->nullable()->unique();
            }
            if (! Schema::hasColumn('users', 'staff_department')) {
                $table->string('staff_department', 80)->nullable();
                $table->index('staff_department');
            }
            if (! Schema::hasColumn('users', 'designation')) {
                $table->string('designation', 120)->nullable();
            }
            if (! Schema::hasColumn('users', 'reporting_manager_id')) {
                $table->foreignId('reporting_manager_id')->nullable()->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('users', 'employment_type')) {
                $table->string('employment_type', 32)->default('full_time');
            }
            if (! Schema::hasColumn('users', 'employment_status')) {
                $table->string('employment_status', 32)->default('active');
                $table->index('employment_status');
            }
            if (! Schema::hasColumn('users', 'joined_at')) {
                $table->date('joined_at')->nullable();
            }
            if (! Schema::hasColumn('users', 'offboarded_at')) {
                $table->timestamp('offboarded_at')->nullable();
            }
            if (! Schema::hasColumn('users', 'work_hours_restricted')) {
                $table->boolean('work_hours_restricted')->default(false);
            }
            if (! Schema::hasColumn('users', 'work_hours_start')) {
                $table->string('work_hours_start', 5)->default('09:00');
            }
            if (! Schema::hasColumn('users', 'work_hours_end')) {
                $table->string('work_hours_end', 5)->default('20:00');
            }
            if (! Schema::hasColumn('users', 'work_days')) {
                $table->json('work_days')->nullable();
            }
            if (! Schema::hasColumn('users', 'work_timezone')) {
                $table->string('work_timezone', 64)->default('Asia/Kolkata');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'reporting_manager_id')) {
                $table->dropForeign(['reporting_manager_id']);
            }
            foreach (['employee_code', 'staff_department', 'designation', 'reporting_manager_id', 'employment_type', 'employment_status', 'joined_at', 'offboarded_at', 'work_hours_restricted', 'work_hours_start', 'work_hours_end', 'work_days', 'work_timezone'] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
