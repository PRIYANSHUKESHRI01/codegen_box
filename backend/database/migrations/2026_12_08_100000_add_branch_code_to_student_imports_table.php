<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds an optional `branch_code` to `student_imports` so a bulk roster upload
 * (or template) can be scoped to Department -> Year -> Branch in one step,
 * and adds a composite index for fast per-college import history lookups.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('student_imports', function (Blueprint $table) {
            if (! Schema::hasColumn('student_imports', 'branch_code')) {
                $table->string('branch_code', 40)->nullable()->after('study_year');
            }
        });

        Schema::table('student_imports', function (Blueprint $table) {
            $table->index(['college_id', 'created_at'], 'student_imports_college_created_index');
        });
    }

    public function down(): void
    {
        Schema::table('student_imports', function (Blueprint $table) {
            $table->dropIndex('student_imports_college_created_index');
            if (Schema::hasColumn('student_imports', 'branch_code')) {
                $table->dropColumn('branch_code');
            }
        });
    }
};
