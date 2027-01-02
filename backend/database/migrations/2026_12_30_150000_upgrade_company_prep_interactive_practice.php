<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Upgrades Company PYQs from read-only archives to interactive, proctored practice:
 * - `company_prep_questions.problem_slug` links Coding PYQs directly to real AptRun `Problem` rows with full test suites.
 * - `company_prep_practice_attempts` stores a student's solved/practiced state per PYQ (MCQ choices, STAR/communication
 *   responses, and optional `study_sitting_id` when completed in proctored practice mode without dual phone).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('company_prep_questions') && ! Schema::hasColumn('company_prep_questions', 'problem_slug')) {
            Schema::table('company_prep_questions', function (Blueprint $table) {
                $table->string('problem_slug', 120)->nullable()->after('round_name')->index();
            });
        }

        if (! Schema::hasTable('company_prep_practice_attempts')) {
            Schema::create('company_prep_practice_attempts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('company_prep_question_id')->constrained('company_prep_questions')->cascadeOnDelete();
                $table->unsignedBigInteger('study_sitting_id')->nullable()->index();
                $table->string('mode', 20)->default('inline'); // inline | proctored
                $table->string('selected_option', 8)->nullable();
                $table->text('response_text')->nullable();
                $table->boolean('is_correct')->nullable();
                $table->json('meta')->nullable();
                $table->timestamp('practiced_at')->nullable();
                $table->timestamps();

                $table->unique(['user_id', 'company_prep_question_id'], 'cp_practice_user_question_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('company_prep_practice_attempts');

        if (Schema::hasTable('company_prep_questions') && Schema::hasColumn('company_prep_questions', 'problem_slug')) {
            Schema::table('company_prep_questions', function (Blueprint $table) {
                $table->dropIndex(['problem_slug']);
                $table->dropColumn('problem_slug');
            });
        }
    }
};
