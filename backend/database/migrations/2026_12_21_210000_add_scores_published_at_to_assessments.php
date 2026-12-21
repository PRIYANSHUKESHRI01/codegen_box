<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('college_assessments') && ! Schema::hasColumn('college_assessments', 'scores_published_at')) {
            Schema::table('college_assessments', function (Blueprint $table) {
                $table->timestamp('scores_published_at')->nullable()->after('published_at');
            });
        }

        if (Schema::hasTable('launchpad_programs') && ! Schema::hasColumn('launchpad_programs', 'scores_published_at')) {
            Schema::table('launchpad_programs', function (Blueprint $table) {
                $table->timestamp('scores_published_at')->nullable()->after('published_at');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('college_assessments') && Schema::hasColumn('college_assessments', 'scores_published_at')) {
            Schema::table('college_assessments', function (Blueprint $table) {
                $table->dropColumn('scores_published_at');
            });
        }

        if (Schema::hasTable('launchpad_programs') && Schema::hasColumn('launchpad_programs', 'scores_published_at')) {
            Schema::table('launchpad_programs', function (Blueprint $table) {
                $table->dropColumn('scores_published_at');
            });
        }
    }
};
