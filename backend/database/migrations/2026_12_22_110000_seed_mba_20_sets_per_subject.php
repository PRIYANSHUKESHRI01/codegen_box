<?php

use Database\Seeders\MbaQuestionSetsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (
            !Schema::hasTable('core_question_sets')
            || !Schema::hasTable('core_question_set_items')
            || !Schema::hasTable('core_questions')
            || !Schema::hasTable('core_subjects')
        ) {
            return;
        }

        (new MbaQuestionSetsSeeder())->run();
    }

    public function down(): void
    {
        // Non-destructive seed migration
    }
};
