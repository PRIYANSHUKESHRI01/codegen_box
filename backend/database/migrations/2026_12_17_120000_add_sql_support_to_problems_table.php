<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('problems')) {
            return;
        }

        Schema::table('problems', function (Blueprint $table) {
            if (! Schema::hasColumn('problems', 'problem_type')) {
                $table->string('problem_type', 20)->default('coding')->after('difficulty');
                $table->index(['problem_type']);
            }
            if (! Schema::hasColumn('problems', 'sql_schema')) {
                $table->longText('sql_schema')->nullable()->after('description');
            }
            if (! Schema::hasColumn('problems', 'sql_dialect')) {
                $table->string('sql_dialect', 20)->default('sqlite')->after('sql_schema');
            }
            if (! Schema::hasColumn('problems', 'sql_starter_query')) {
                $table->text('sql_starter_query')->nullable()->after('sql_dialect');
            }
            if (! Schema::hasColumn('problems', 'sql_order_sensitive')) {
                $table->boolean('sql_order_sensitive')->default(false)->after('sql_starter_query');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('problems')) {
            return;
        }

        Schema::table('problems', function (Blueprint $table) {
            foreach (['sql_order_sensitive', 'sql_starter_query', 'sql_dialect', 'sql_schema', 'problem_type'] as $col) {
                if (Schema::hasColumn('problems', $col)) {
                    if ($col === 'problem_type') {
                        $table->dropIndex(['problem_type']);
                    }
                    $table->dropColumn($col);
                }
            }
        });
    }
};
