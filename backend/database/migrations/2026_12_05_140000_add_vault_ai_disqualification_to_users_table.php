<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds Vault AI disqualification audit columns to `users` when a Superadmin
 * disqualifies a candidate after reviewing dual-camera proctoring photos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            if (! Schema::hasColumn('users', 'vault_ai_disqualified_at')) {
                $table->timestamp('vault_ai_disqualified_at')
                    ->nullable()
                    ->after('vault_ai_extra_stacks');
            }
            if (! Schema::hasColumn('users', 'vault_ai_disqualified_reason')) {
                $table->string('vault_ai_disqualified_reason', 500)
                    ->nullable()
                    ->after('vault_ai_disqualified_at');
            }
            if (! Schema::hasColumn('users', 'vault_ai_disqualified_by')) {
                $table->unsignedBigInteger('vault_ai_disqualified_by')
                    ->nullable()
                    ->after('vault_ai_disqualified_reason');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            foreach (['vault_ai_disqualified_by', 'vault_ai_disqualified_reason', 'vault_ai_disqualified_at'] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
