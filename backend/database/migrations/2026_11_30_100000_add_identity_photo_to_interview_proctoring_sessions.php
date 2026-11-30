<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('interview_proctoring_sessions', function (Blueprint $table) {
            $table->string('identity_photo_path', 255)->nullable()->after('device_info');
            $table->timestamp('identity_photo_captured_at')->nullable()->after('identity_photo_path');
        });
    }

    public function down(): void
    {
        Schema::table('interview_proctoring_sessions', function (Blueprint $table) {
            $table->dropColumn(['identity_photo_path', 'identity_photo_captured_at']);
        });
    }
};
