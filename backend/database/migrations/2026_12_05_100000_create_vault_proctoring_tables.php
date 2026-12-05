<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Dual-camera proctoring & 30-day compressed photo evidence for Vault AI Interviews.
 *
 *  - vault_phone_pair_sessions  tracks QR-paired back-side phone cameras during a Vault AI Interview
 *  - vault_proctoring_photos    stores compressed JPEG thumbnails from both front_webcam and back_phone
 *                               directly in the database with a strict 30-day expires_at auto-purge window.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vault_phone_pair_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('interview_id')->constrained()->cascadeOnDelete();
            $table->foreignId('interview_session_id')->nullable()->constrained()->nullOnDelete();
            $table->string('pair_token', 64)->unique();
            $table->string('pair_code', 12)->index();
            $table->string('status', 20)->default('pending'); // pending | connected | disconnected | expired | completed
            $table->string('camera_label', 180)->nullable();
            $table->json('device_meta')->nullable();
            $table->dateTime('connected_at')->nullable();
            $table->dateTime('last_heartbeat_at')->nullable()->index();
            $table->dateTime('last_capture_at')->nullable();
            $table->unsignedSmallInteger('scheduled_count')->default(0);
            $table->unsignedSmallInteger('suspicious_count')->default(0);
            $table->dateTime('expires_at')->index();
            $table->timestamps();

            $table->index(['user_id', 'interview_id', 'status'], 'vpps_user_interview_status_idx');
            $table->index(['status', 'expires_at'], 'vpps_status_expires_idx');
        });

        Schema::create('vault_proctoring_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('interview_id')->constrained()->cascadeOnDelete();
            $table->foreignId('interview_session_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('integrity_session_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('phone_pair_session_id')->nullable()->constrained('vault_phone_pair_sessions')->nullOnDelete();
            $table->string('camera_source', 20); // front_webcam | back_phone
            $table->string('capture_trigger', 20); // scheduled | suspicious
            $table->string('suspicious_reason', 64)->nullable();
            $table->unsignedTinyInteger('slot_index')->nullable();
            $table->string('mime_type', 32)->default('image/jpeg');
            $table->unsignedSmallInteger('width')->default(0);
            $table->unsignedSmallInteger('height')->default(0);
            $table->unsignedInteger('size_bytes');
            $table->char('sha256', 64);
            $table->binary('image_data');
            $table->json('meta')->nullable();
            $table->dateTime('captured_at')->index();
            $table->dateTime('expires_at')->index();
            $table->timestamps();

            $table->index(['interview_session_id', 'camera_source', 'captured_at'], 'vpp_session_source_time_idx');
            $table->index(['user_id', 'captured_at'], 'vpp_user_time_idx');
            $table->index(['capture_trigger', 'captured_at'], 'vpp_trigger_time_idx');
        });

        // Laravel's Schema::binary() creates BLOB (64 KB max) on MySQL/MariaDB.
        // Upgrade to MEDIUMBLOB (16 MB max) so compressed JPEGs never risk truncation.
        $driver = DB::getDriverName();
        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::statement('ALTER TABLE `vault_proctoring_photos` MODIFY `image_data` MEDIUMBLOB NOT NULL');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('vault_proctoring_photos');
        Schema::dropIfExists('vault_phone_pair_sessions');
    }
};
