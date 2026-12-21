<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'last_import_id')) {
                $table->unsignedBigInteger('last_import_id')->nullable()->after('college_id');
                $table->index(['college_id', 'last_import_id'], 'users_college_last_import_idx');
                $table->foreign('last_import_id')->references('id')->on('student_imports')->nullOnDelete();
            }

            if (! Schema::hasColumn('users', 'credentials_email_error')) {
                $table->string('credentials_email_error', 255)->nullable()->after('credentials_email_sent_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'last_import_id')) {
                $table->dropForeign(['last_import_id']);
                $table->dropIndex('users_college_last_import_idx');
                $table->dropColumn('last_import_id');
            }

            if (Schema::hasColumn('users', 'credentials_email_error')) {
                $table->dropColumn('credentials_email_error');
            }
        });
    }
};
