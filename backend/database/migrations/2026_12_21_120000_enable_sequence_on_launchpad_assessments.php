<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('launchpad_program_slots') || ! Schema::hasTable('college_assessments')) {
            return;
        }

        $slotAssessmentIds = DB::table('launchpad_program_slots')
            ->pluck('college_assessment_id')
            ->filter()
            ->all();

        if ($slotAssessmentIds !== []) {
            DB::table('college_assessments')
                ->whereIn('id', $slotAssessmentIds)
                ->update(['enforce_sequence' => true]);
        }
    }

    public function down(): void
    {
        // Keep sequential enforcement intact cleanly on rollback.
    }
};
