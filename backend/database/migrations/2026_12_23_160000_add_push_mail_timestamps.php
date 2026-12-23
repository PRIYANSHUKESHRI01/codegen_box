<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('launchpad_programs')) {
            Schema::table('launchpad_programs', function (Blueprint $table) {
                if (! Schema::hasColumn('launchpad_programs', 'last_reminded_at')) {
                    $table->timestamp('last_reminded_at')->nullable()->after('scores_published_at');
                }
                if (! Schema::hasColumn('launchpad_programs', 'last_reminded_count')) {
                    $table->unsignedInteger('last_reminded_count')->nullable()->after('last_reminded_at');
                }
                if (! Schema::hasColumn('launchpad_programs', 'last_push_mail_at')) {
                    $table->timestamp('last_push_mail_at')->nullable()->after('last_reminded_count');
                }
                if (! Schema::hasColumn('launchpad_programs', 'last_push_mail_mode')) {
                    $table->string('last_push_mail_mode', 40)->nullable()->after('last_push_mail_at');
                }
                if (! Schema::hasColumn('launchpad_programs', 'last_push_mail_count')) {
                    $table->unsignedInteger('last_push_mail_count')->nullable()->after('last_push_mail_mode');
                }
            });
        }

        if (Schema::hasTable('colleges')) {
            Schema::table('colleges', function (Blueprint $table) {
                if (! Schema::hasColumn('colleges', 'last_credentials_push_at')) {
                    $table->timestamp('last_credentials_push_at')->nullable();
                }
                if (! Schema::hasColumn('colleges', 'last_credentials_push_mode')) {
                    $table->string('last_credentials_push_mode', 40)->nullable();
                }
                if (! Schema::hasColumn('colleges', 'last_credentials_push_count')) {
                    $table->unsignedInteger('last_credentials_push_count')->nullable();
                }
            });
        }

        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (! Schema::hasColumn('users', 'last_password_reset_mail_at')) {
                    $table->timestamp('last_password_reset_mail_at')->nullable();
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('launchpad_programs')) {
            Schema::table('launchpad_programs', function (Blueprint $table) {
                $cols = array_values(array_filter([
                    'last_reminded_at',
                    'last_reminded_count',
                    'last_push_mail_at',
                    'last_push_mail_mode',
                    'last_push_mail_count',
                ], fn (string $col) => Schema::hasColumn('launchpad_programs', $col)));

                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        if (Schema::hasTable('colleges')) {
            Schema::table('colleges', function (Blueprint $table) {
                $cols = array_values(array_filter([
                    'last_credentials_push_at',
                    'last_credentials_push_mode',
                    'last_credentials_push_count',
                ], fn (string $col) => Schema::hasColumn('colleges', $col)));

                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        if (Schema::hasTable('users') && Schema::hasColumn('users', 'last_password_reset_mail_at')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('last_password_reset_mail_at');
            });
        }
    }
};
