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
            if (! Schema::hasColumn('college_assessment_assignments', 'raw_overall_score_percent')) {
                $table->decimal('raw_overall_score_percent', 5, 2)->nullable()->after('overall_score_percent');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'score_deduction_percent')) {
                $table->decimal('score_deduction_percent', 5, 2)->default(0)->after('raw_overall_score_percent');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'manual_soft_skill_score_percent')) {
                $table->decimal('manual_soft_skill_score_percent', 5, 2)->nullable()->after('score_deduction_percent');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'manual_coding_score_percent')) {
                $table->decimal('manual_coding_score_percent', 5, 2)->nullable()->after('manual_soft_skill_score_percent');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'manual_interview_score_percent')) {
                $table->decimal('manual_interview_score_percent', 5, 2)->nullable()->after('manual_coding_score_percent');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'score_adjustment_reason')) {
                $table->string('score_adjustment_reason', 255)->nullable()->after('manual_interview_score_percent');
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'score_adjusted_by')) {
                $table->foreignId('score_adjusted_by')
                    ->nullable()
                    ->after('score_adjustment_reason')
                    ->constrained('users')
                    ->nullOnDelete();
            }
            if (! Schema::hasColumn('college_assessment_assignments', 'score_adjusted_at')) {
                $table->timestamp('score_adjusted_at')->nullable()->after('score_adjusted_by');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('college_assessment_assignments')) {
            return;
        }

        Schema::table('college_assessment_assignments', function (Blueprint $table) {
            if (Schema::hasColumn('college_assessment_assignments', 'score_adjusted_by')) {
                $table->dropConstrainedForeignId('score_adjusted_by');
            }
            foreach ([
                'score_adjusted_at',
                'score_adjustment_reason',
                'manual_interview_score_percent',
                'manual_coding_score_percent',
                'manual_soft_skill_score_percent',
                'score_deduction_percent',
                'raw_overall_score_percent',
            ] as $column) {
                if (Schema::hasColumn('college_assessment_assignments', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
