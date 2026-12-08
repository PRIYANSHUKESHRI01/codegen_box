<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('campus_drives', function (Blueprint $table) {
            $table->timestamp('registration_starts_at')->nullable()->after('starts_at');
            $table->timestamp('registration_ends_at')->nullable()->after('registration_starts_at');
        });

        Schema::create('campus_drive_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campus_drive_id')->constrained('campus_drives')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('registered_at');
            $table->timestamps();

            $table->unique(['campus_drive_id', 'user_id'], 'campus_drive_reg_user_uniq');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campus_drive_registrations');
        Schema::table('campus_drives', function (Blueprint $table) {
            $table->dropColumn(['registration_starts_at', 'registration_ends_at']);
        });
    }
};
