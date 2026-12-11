<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Allows staff/superadmin white-glove imports to explicitly shift existing college
 * students from another department into the imported department on re-upload.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('student_imports', function (Blueprint $table) {
            if (! Schema::hasColumn('student_imports', 'shift_department')) {
                $table->boolean('shift_department')->default(false)->after('branch_code');
            }
        });
    }

    public function down(): void
    {
        Schema::table('student_imports', function (Blueprint $table) {
            if (Schema::hasColumn('student_imports', 'shift_department')) {
                $table->dropColumn('shift_department');
            }
        });
    }
};
