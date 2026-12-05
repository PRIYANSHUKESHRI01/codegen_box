<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds `vault_ai_extra_stacks` on `users` to support the strict 2-tech-stack
 * Vault AI Interview limit per student, plus Superadmin +1 / +2 stack re-grants.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'vault_ai_extra_stacks')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->unsignedSmallInteger('vault_ai_extra_stacks')
                    ->default(0)
                    ->after('vault_ai_invite_sent_at');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'vault_ai_extra_stacks')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->dropColumn('vault_ai_extra_stacks');
            });
        }
    }
};
