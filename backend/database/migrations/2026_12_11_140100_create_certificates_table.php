<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Verifiable certificates issued across AptRun (Hackathons, Launchpad, Vault Readiness,
 * Project Lab, Contests, Learning Tracks, Achievements) for employer / HR verification.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('certificates', function (Blueprint $table) {
            $table->id();
            $table->string('certificate_code', 32)->unique();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('college_id')->nullable()->constrained('colleges')->nullOnDelete();
            $table->string('recipient_name', 255);
            $table->string('recipient_email', 255)->nullable();
            $table->string('recipient_aptrun_id', 32)->nullable()->index();
            $table->string('college_name', 255)->nullable();
            $table->string('category', 40)->index();
            $table->string('title', 200);
            $table->text('description')->nullable();
            $table->string('program_name', 160)->nullable();
            $table->string('grade_or_score', 60)->nullable();
            $table->date('issued_at');
            $table->date('expires_at')->nullable();
            $table->string('status', 20)->default('active')->index();
            $table->timestamp('revoked_at')->nullable();
            $table->string('revoked_reason', 255)->nullable();
            $table->foreignId('issued_by')->nullable()->constrained('users')->nullOnDelete();
            $table->json('meta')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('certificates');
    }
};
