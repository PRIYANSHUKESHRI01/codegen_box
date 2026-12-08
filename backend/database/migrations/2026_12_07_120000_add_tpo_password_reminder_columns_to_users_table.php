<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'tpo_password_reminder_count')) {
                $table->unsignedInteger('tpo_password_reminder_count')->default(0)->after('credentials_email_sent_at');
            }
            if (! Schema::hasColumn('users', 'tpo_password_reminded_at')) {
                $table->timestamp('tpo_password_reminded_at')->nullable()->after('tpo_password_reminder_count');
            }
            $table->index(['role', 'must_change_password', 'tpo_password_reminded_at'], 'users_tpo_pwd_reminder_idx');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex('users_tpo_pwd_reminder_idx');
            $columns = array_values(array_filter([
                Schema::hasColumn('users', 'tpo_password_reminder_count') ? 'tpo_password_reminder_count' : null,
                Schema::hasColumn('users', 'tpo_password_reminded_at') ? 'tpo_password_reminded_at' : null,
            ]));
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
