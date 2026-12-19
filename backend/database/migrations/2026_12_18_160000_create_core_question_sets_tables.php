<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('core_question_sets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subject_id')->constrained('core_subjects')->cascadeOnDelete();
            $table->unsignedSmallInteger('set_number');
            $table->string('title', 200);
            $table->string('focus_topic', 200)->nullable();
            $table->string('difficulty', 20)->default('hard');
            $table->unsignedSmallInteger('estimated_minutes')->default(15);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['subject_id', 'set_number']);
            $table->index(['subject_id', 'is_active', 'set_number']);
        });

        Schema::create('core_question_set_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('core_question_set_id')->constrained('core_question_sets')->cascadeOnDelete();
            $table->foreignId('core_question_id')->constrained('core_questions')->cascadeOnDelete();
            $table->unsignedSmallInteger('position');
            $table->timestamps();

            $table->unique(['core_question_set_id', 'core_question_id'], 'cqsi_set_question_unique');
            $table->index(['core_question_set_id', 'position'], 'cqsi_set_pos_idx');
        });

        Schema::create('core_question_set_progress', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('core_question_set_id')->constrained('core_question_sets')->cascadeOnDelete();
            $table->unsignedSmallInteger('current_run')->default(1);
            $table->unsignedSmallInteger('completed_runs')->default(0);
            $table->decimal('last_score_percent', 5, 2)->nullable();
            $table->decimal('best_score_percent', 5, 2)->nullable();
            $table->dateTime('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'core_question_set_id'], 'cqsp_user_set_unique');
        });

        Schema::table('core_practice_answers', function (Blueprint $table) {
            $table->foreignId('core_question_set_id')
                ->nullable()
                ->after('study_sitting_id')
                ->constrained('core_question_sets')
                ->nullOnDelete();
            $table->unsignedSmallInteger('set_run')
                ->default(1)
                ->after('core_question_set_id');

            $table->index(['user_id', 'core_question_set_id', 'set_run'], 'cpa_user_set_run_idx');
        });
    }

    public function down(): void
    {
        Schema::table('core_practice_answers', function (Blueprint $table) {
            $table->dropIndex('cpa_user_set_run_idx');
            $table->dropConstrainedForeignId('core_question_set_id');
            $table->dropColumn('set_run');
        });

        Schema::dropIfExists('core_question_set_progress');
        Schema::dropIfExists('core_question_set_items');
        Schema::dropIfExists('core_question_sets');
    }
};
