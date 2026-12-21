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
            if (! Schema::hasColumn('problems', 'is_public')) {
                $table->boolean('is_public')->default(true)->after('problem_type');
            }
            if (! Schema::hasColumn('problems', 'created_by_user_id')) {
                $table->foreignId('created_by_user_id')
                    ->nullable()
                    ->after('is_public')
                    ->constrained('users')
                    ->nullOnDelete();
            }
            if (! Schema::hasColumn('problems', 'created_by_college_id')) {
                $table->foreignId('created_by_college_id')
                    ->nullable()
                    ->after('created_by_user_id')
                    ->constrained('colleges')
                    ->nullOnDelete();
            }
        });

        if (! Schema::hasIndex('problems', 'problems_visibility_scope_idx')) {
            Schema::table('problems', function (Blueprint $table) {
                $table->index(['is_public', 'created_by_college_id', 'problem_type'], 'problems_visibility_scope_idx');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('problems')) {
            return;
        }

        Schema::table('problems', function (Blueprint $table) {
            try {
                $table->dropIndex('problems_visibility_scope_idx');
            } catch (\Throwable) {
            }
            if (Schema::hasColumn('problems', 'created_by_college_id')) {
                $table->dropConstrainedForeignId('created_by_college_id');
            }
            if (Schema::hasColumn('problems', 'created_by_user_id')) {
                $table->dropConstrainedForeignId('created_by_user_id');
            }
            if (Schema::hasColumn('problems', 'is_public')) {
                $table->dropColumn('is_public');
            }
        });
    }
};
