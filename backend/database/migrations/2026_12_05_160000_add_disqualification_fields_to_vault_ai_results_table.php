<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('vault_ai_results')) {
            return;
        }

        Schema::table('vault_ai_results', function (Blueprint $table) {
            if (! Schema::hasColumn('vault_ai_results', 'disqualified_at')) {
                $table->dateTime('disqualified_at')->nullable()->after('ever_qualified');
            }
            if (! Schema::hasColumn('vault_ai_results', 'disqualification_reason')) {
                $table->string('disqualification_reason', 500)->nullable()->after('disqualified_at');
            }
            if (! Schema::hasColumn('vault_ai_results', 'disqualified_by')) {
                $table->unsignedBigInteger('disqualified_by')->nullable()->after('disqualification_reason');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('vault_ai_results')) {
            return;
        }

        Schema::table('vault_ai_results', function (Blueprint $table) {
            foreach (['disqualified_by', 'disqualification_reason', 'disqualified_at'] as $col) {
                if (Schema::hasColumn('vault_ai_results', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
