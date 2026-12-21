<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('college_assessment_assignments')) {
            return;
        }

        Schema::table('college_assessment_assignments', function (Blueprint $table) {
            if (! Schema::hasColumn('college_assessment_assignments', 'abandoned_locked_at')) {
                $table->timestamp('abandoned_locked_at')->nullable()->after('started_at');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'abandoned_lock_reason')) {
                $table->string('abandoned_lock_reason', 255)->nullable()->after('abandoned_locked_at');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'reaccess_granted_at')) {
                $table->timestamp('reaccess_granted_at')->nullable()->after('abandoned_lock_reason');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'reaccess_granted_by')) {
                $table->foreignId('reaccess_granted_by')
                    ->nullable()
                    ->after('reaccess_granted_at')
                    ->constrained('users')
                    ->nullOnDelete();
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'reaccess_count')) {
                $table->unsignedInteger('reaccess_count')->default(0)->after('reaccess_granted_by');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'last_heartbeat_at')) {
                $table->timestamp('last_heartbeat_at')->nullable()->after('reaccess_count');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('college_assessment_assignments')) {
            return;
        }

        Schema::table('college_assessment_assignments', function (Blueprint $table) {
            if (Schema::hasColumn('college_assessment_assignments', 'reaccess_granted_by')) {
                $table->dropConstrainedForeignId('reaccess_granted_by');
            }
            foreach ([
                'last_heartbeat_at',
                'reaccess_count',
                'reaccess_granted_at',
                'abandoned_lock_reason',
                'abandoned_locked_at',
            ] as $column) {
                if (Schema::hasColumn('college_assessment_assignments', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
