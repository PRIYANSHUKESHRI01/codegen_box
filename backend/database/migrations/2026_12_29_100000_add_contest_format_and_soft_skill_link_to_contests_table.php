<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Adds `contest_format` (coding | sql | coding_sql | soft_skills) and
 * `soft_skill_assessment_id` to `contests` so TPO Mock Contests and
 * SuperAdmin/Platform Contests can unify Coding (DSA), SQL, and Soft Skills
 * test creation, management, scheduling, and reporting in one place.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('contests')) {
            return;
        }

        Schema::table('contests', function (Blueprint $table) {
            if (! Schema::hasColumn('contests', 'contest_format')) {
                $afterCol = Schema::hasColumn('contests', 'contest_type') ? 'contest_type' : 'status';
                $table->string('contest_format', 32)->default('coding')->after($afterCol);
                $table->index('contest_format', 'contests_contest_format_idx');
            }

            if (! Schema::hasColumn('contests', 'soft_skill_assessment_id')) {
                $afterCol = Schema::hasColumn('contests', 'placement_drive_id') ? 'placement_drive_id' : 'contest_format';
                $table->foreignId('soft_skill_assessment_id')
                    ->nullable()
                    ->after($afterCol)
                    ->constrained('soft_skill_assessments')
                    ->nullOnDelete();
                $table->index('soft_skill_assessment_id', 'contests_soft_skill_assessment_id_idx');
            }
        });

        // Backfill existing contests based on attached coding / SQL problems.
        if (Schema::hasTable('contest_problems') && Schema::hasTable('problems') && Schema::hasColumn('problems', 'problem_type')) {
            $typesByContest = DB::table('contest_problems as cp')
                ->join('problems as p', 'p.id', '=', 'cp.problem_id')
                ->select('cp.contest_id', DB::raw("COALESCE(NULLIF(p.problem_type, ''), 'coding') as problem_type"))
                ->distinct()
                ->get()
                ->groupBy('contest_id');

            foreach ($typesByContest as $contestId => $rows) {
                $types = $rows->pluck('problem_type')->unique()->values()->all();
                $hasSql = in_array('sql', $types, true);
                $hasCoding = in_array('coding', $types, true);

                $format = match (true) {
                    $hasSql && $hasCoding => 'coding_sql',
                    $hasSql => 'sql',
                    default => 'coding',
                };

                DB::table('contests')
                    ->where('id', (int) $contestId)
                    ->whereNull('soft_skill_assessment_id')
                    ->update(['contest_format' => $format]);
            }
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('contests')) {
            return;
        }

        Schema::table('contests', function (Blueprint $table) {
            if (Schema::hasColumn('contests', 'soft_skill_assessment_id')) {
                $table->dropForeign(['soft_skill_assessment_id']);
                $table->dropIndex('contests_soft_skill_assessment_id_idx');
                $table->dropColumn('soft_skill_assessment_id');
            }

            if (Schema::hasColumn('contests', 'contest_format')) {
                $table->dropIndex('contests_contest_format_idx');
                $table->dropColumn('contest_format');
            }
        });
    }
};
