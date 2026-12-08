<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tracks 12-hour push reminder emails sent for up to 7 days to 90%+ Mellow Vault
 * users who have been invited to take their Vault AI Interview but have not yet attempted it.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        Schema::table('users', function (Blueprint $table): void {
            if (! Schema::hasColumn('users', 'vault_ai_reminder_count')) {
                $table->unsignedSmallInteger('vault_ai_reminder_count')
                    ->default(0)
                    ->after('vault_ai_invite_stack_key');
            }
            if (! Schema::hasColumn('users', 'vault_ai_reminded_at')) {
                $table->timestamp('vault_ai_reminded_at')
                    ->nullable()
                    ->after('vault_ai_reminder_count')
                    ->index();
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        Schema::table('users', function (Blueprint $table): void {
            foreach (['vault_ai_reminded_at', 'vault_ai_reminder_count'] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
