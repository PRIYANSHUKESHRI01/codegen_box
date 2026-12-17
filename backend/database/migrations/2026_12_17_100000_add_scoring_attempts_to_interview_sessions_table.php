<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('interview_sessions') && ! Schema::hasColumn('interview_sessions', 'scoring_attempts')) {
            Schema::table('interview_sessions', function (Blueprint $table) {
                $table->unsignedTinyInteger('scoring_attempts')->default(0)->after('scoring_failed_at');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('interview_sessions') && Schema::hasColumn('interview_sessions', 'scoring_attempts')) {
            Schema::table('interview_sessions', function (Blueprint $table) {
                $table->dropColumn('scoring_attempts');
            });
        }
    }
};
