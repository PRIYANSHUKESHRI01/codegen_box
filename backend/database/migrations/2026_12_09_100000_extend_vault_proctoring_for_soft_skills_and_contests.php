<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vault_phone_pair_sessions', function (Blueprint $table) {
            $table->dropForeign(['interview_id']);
        });

        Schema::table('vault_phone_pair_sessions', function (Blueprint $table) {
            $table->string('surface', 24)->default('interview')->after('user_id');
            $table->unsignedBigInteger('interview_id')->nullable()->change();
            $table->foreign('interview_id')->references('id')->on('interviews')->cascadeOnDelete();

            $table->foreignId('soft_skill_assessment_id')
                ->nullable()
                ->after('interview_session_id')
                ->constrained('soft_skill_assessments')
                ->cascadeOnDelete();

            $table->foreignId('soft_skill_session_id')
                ->nullable()
                ->after('soft_skill_assessment_id')
                ->constrained('soft_skill_sessions')
                ->nullOnDelete();

            $table->foreignId('contest_id')
                ->nullable()
                ->after('soft_skill_session_id')
                ->constrained('contests')
                ->cascadeOnDelete();

            $table->foreignId('contest_participant_id')
                ->nullable()
                ->after('contest_id')
                ->constrained('contest_participants')
                ->nullOnDelete();

            $table->index(['user_id', 'soft_skill_assessment_id', 'status'], 'vpps_user_softskill_status_idx');
            $table->index(['user_id', 'contest_id', 'status'], 'vpps_user_contest_status_idx');
        });

        Schema::table('vault_proctoring_photos', function (Blueprint $table) {
            $table->dropForeign(['interview_id']);
        });

        Schema::table('vault_proctoring_photos', function (Blueprint $table) {
            $table->string('surface', 24)->default('interview')->after('user_id');
            $table->unsignedBigInteger('interview_id')->nullable()->change();
            $table->foreign('interview_id')->references('id')->on('interviews')->cascadeOnDelete();

            $table->foreignId('soft_skill_session_id')
                ->nullable()
                ->after('interview_session_id')
                ->constrained('soft_skill_sessions')
                ->cascadeOnDelete();

            $table->foreignId('contest_participant_id')
                ->nullable()
                ->after('soft_skill_session_id')
                ->constrained('contest_participants')
                ->cascadeOnDelete();

            $table->index(['soft_skill_session_id', 'camera_source', 'captured_at'], 'vpp_softskill_source_time_idx');
            $table->index(['contest_participant_id', 'camera_source', 'captured_at'], 'vpp_contest_source_time_idx');
        });
    }

    public function down(): void
    {
        Schema::table('vault_proctoring_photos', function (Blueprint $table) {
            $table->dropIndex('vpp_softskill_source_time_idx');
            $table->dropIndex('vpp_contest_source_time_idx');
            $table->dropConstrainedForeignId('contest_participant_id');
            $table->dropConstrainedForeignId('soft_skill_session_id');
            $table->dropColumn('surface');
        });

        Schema::table('vault_phone_pair_sessions', function (Blueprint $table) {
            $table->dropIndex('vpps_user_softskill_status_idx');
            $table->dropIndex('vpps_user_contest_status_idx');
            $table->dropConstrainedForeignId('contest_participant_id');
            $table->dropConstrainedForeignId('contest_id');
            $table->dropConstrainedForeignId('soft_skill_session_id');
            $table->dropConstrainedForeignId('soft_skill_assessment_id');
            $table->dropColumn('surface');
        });
    }
};
