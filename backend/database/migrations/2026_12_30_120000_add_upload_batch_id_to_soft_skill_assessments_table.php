<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Links uploaded Soft Skills Question Sets back to their `QuestionUploadBatch`
 * so the Question Bank & Question Set library clearly display which college
 * and TPO uploaded each contributed set.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('soft_skill_assessments')) {
            Schema::table('soft_skill_assessments', function (Blueprint $table) {
                if (! Schema::hasColumn('soft_skill_assessments', 'upload_batch_id')) {
                    $afterCol = Schema::hasColumn('soft_skill_assessments', 'set_category') ? 'set_category' : 'question_set_number';
                    $table->foreignId('upload_batch_id')
                        ->nullable()
                        ->after($afterCol)
                        ->constrained('question_upload_batches')
                        ->nullOnDelete();
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('soft_skill_assessments')) {
            Schema::table('soft_skill_assessments', function (Blueprint $table) {
                if (Schema::hasColumn('soft_skill_assessments', 'upload_batch_id')) {
                    $table->dropConstrainedForeignId('upload_batch_id');
                }
            });
        }
    }
};
