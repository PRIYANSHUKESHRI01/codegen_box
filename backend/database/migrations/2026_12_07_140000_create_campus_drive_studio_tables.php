<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('campus_drives', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('title');
            $table->text('description')->nullable();
            $table->foreignId('college_id')->constrained('colleges')->cascadeOnDelete();
            $table->string('company_name')->nullable();
            $table->json('department_codes')->nullable();
            $table->json('branch_codes')->nullable();
            $table->json('study_years')->nullable();
            $table->string('status', 32)->default('draft'); // draft, published, completed, cancelled
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->decimal('passing_marks', 6, 2)->default(70.00);
            $table->boolean('enforce_round_sequence')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['college_id', 'status'], 'campus_drives_college_status_idx');
        });

        Schema::create('campus_drive_rounds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campus_drive_id')->constrained('campus_drives')->cascadeOnDelete();
            $table->unsignedInteger('round_number');
            $table->string('title');
            $table->string('round_type', 32)->default('soft_skills'); // soft_skills, coding, ai_interview
            $table->string('status', 32)->default('draft'); // draft, published, completed, cancelled
            $table->string('set_distribution_mode', 32)->default('roll_rotate'); // roll_rotate, single, random
            $table->decimal('max_marks', 6, 2)->default(100.00);
            $table->decimal('pass_marks', 6, 2)->default(70.00);
            $table->unsignedInteger('duration_minutes')->default(45);
            $table->timestamp('scheduled_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('shortlist_from_previous_round')->default(false);
            $table->decimal('min_previous_marks', 6, 2)->nullable();
            $table->json('config')->nullable();
            $table->foreignId('soft_skill_assessment_id')->nullable()->constrained('soft_skill_assessments')->nullOnDelete();
            $table->foreignId('contest_id')->nullable()->constrained('contests')->nullOnDelete();
            $table->foreignId('interview_id')->nullable()->constrained('interviews')->nullOnDelete();
            $table->timestamps();

            $table->unique(['campus_drive_id', 'round_number'], 'campus_drive_round_num_uniq');
        });

        Schema::create('campus_drive_round_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campus_drive_id')->constrained('campus_drives')->cascadeOnDelete();
            $table->foreignId('campus_drive_round_id')->constrained('campus_drive_rounds')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('college_id')->constrained('colleges')->cascadeOnDelete();
            $table->string('roll_number_snapshot', 100)->nullable();
            $table->unsignedTinyInteger('study_year_snapshot')->nullable();
            $table->string('branch_code_snapshot', 80)->nullable();
            $table->string('department_snapshot', 80)->nullable();
            $table->unsignedInteger('rotation_index')->default(0);
            $table->foreignId('assigned_question_set_id')->nullable()->constrained('soft_skill_assessments')->nullOnDelete();
            $table->unsignedInteger('assigned_set_number')->nullable();
            $table->string('assigned_set_label', 120)->nullable();
            $table->foreignId('soft_skill_assessment_id')->nullable()->constrained('soft_skill_assessments')->nullOnDelete();
            $table->foreignId('soft_skill_session_id')->nullable()->constrained('soft_skill_sessions')->nullOnDelete();
            $table->foreignId('contest_participant_id')->nullable()->constrained('contest_participants')->nullOnDelete();
            $table->foreignId('interview_session_id')->nullable()->constrained('interview_sessions')->nullOnDelete();
            $table->string('status', 32)->default('assigned'); // assigned, in_progress, completed, shortlisted, rejected
            $table->decimal('marks_obtained', 7, 2)->nullable();
            $table->decimal('score_percent', 5, 2)->nullable();
            $table->boolean('passed')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['campus_drive_round_id', 'user_id'], 'campus_drive_round_user_uniq');
            $table->index(['campus_drive_id', 'college_id', 'study_year_snapshot', 'branch_code_snapshot'], 'campus_drive_results_filter_idx');
            $table->index(['user_id', 'status'], 'campus_drive_user_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campus_drive_round_assignments');
        Schema::dropIfExists('campus_drive_rounds');
        Schema::dropIfExists('campus_drives');
    }
};
