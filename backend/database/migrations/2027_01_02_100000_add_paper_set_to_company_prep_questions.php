<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds year-wise paper set grouping (`set_number` and `set_label`) to `company_prep_questions`
 * so multi-year mock paper packs (e.g. Set 1 · 2025 .. Set 5 · 2021) render cleanly per round.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('company_prep_questions')) {
            return;
        }

        Schema::table('company_prep_questions', function (Blueprint $table) {
            if (! Schema::hasColumn('company_prep_questions', 'set_number')) {
                $table->unsignedTinyInteger('set_number')->default(1)->after('asked_year')->index();
            }
            if (! Schema::hasColumn('company_prep_questions', 'set_label')) {
                $table->string('set_label', 120)->nullable()->after('set_number');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('company_prep_questions')) {
            return;
        }

        Schema::table('company_prep_questions', function (Blueprint $table) {
            if (Schema::hasColumn('company_prep_questions', 'set_label')) {
                $table->dropColumn('set_label');
            }
            if (Schema::hasColumn('company_prep_questions', 'set_number')) {
                $table->dropIndex(['set_number']);
                $table->dropColumn('set_number');
            }
        });
    }
};
