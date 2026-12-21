<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('contests')) {
            if (! Schema::hasColumn('contests', 'last_report_exported_at')) {
                Schema::table('contests', function (Blueprint $table) {
                    $afterCol = Schema::hasColumn('contests', 'finalized_at') ? 'finalized_at' : 'status';
                    $table->dateTime('last_report_exported_at')->nullable()->after($afterCol);
                });
            }

            if (
                Schema::hasColumns('contests', ['contest_type', 'owning_college_id', 'start_at'])
                && ! Schema::hasIndex('contests', 'contests_mock_report_idx')
            ) {
                Schema::table('contests', function (Blueprint $table) {
                    $table->index(['contest_type', 'owning_college_id', 'start_at'], 'contests_mock_report_idx');
                });
            }
        }

        if (
            Schema::hasTable('contest_submissions')
            && Schema::hasColumns('contest_submissions', ['contest_id', 'contest_problem_id', 'user_id', 'status'])
            && ! Schema::hasIndex('contest_submissions', 'contest_subs_report_matrix_idx')
        ) {
            Schema::table('contest_submissions', function (Blueprint $table) {
                $table->index(['contest_id', 'contest_problem_id', 'user_id', 'status'], 'contest_subs_report_matrix_idx');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('contests')) {
            if (Schema::hasIndex('contests', 'contests_mock_report_idx')) {
                Schema::table('contests', function (Blueprint $table) {
                    $table->dropIndex('contests_mock_report_idx');
                });
            }
            if (Schema::hasColumn('contests', 'last_report_exported_at')) {
                Schema::table('contests', function (Blueprint $table) {
                    $table->dropColumn('last_report_exported_at');
                });
            }
        }

        if (Schema::hasTable('contest_submissions') && Schema::hasIndex('contest_submissions', 'contest_subs_report_matrix_idx')) {
            Schema::table('contest_submissions', function (Blueprint $table) {
                $table->dropIndex('contest_subs_report_matrix_idx');
            });
        }
    }
};
