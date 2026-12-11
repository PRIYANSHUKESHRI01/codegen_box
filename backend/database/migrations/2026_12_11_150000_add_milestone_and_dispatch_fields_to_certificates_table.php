<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('certificates')) {
            return;
        }

        Schema::table('certificates', function (Blueprint $table) {
            if (! Schema::hasColumn('certificates', 'milestone_key')) {
                $table->string('milestone_key', 160)->nullable()->unique()->after('certificate_code');
            }
            if (! Schema::hasColumn('certificates', 'notified_at')) {
                $table->timestamp('notified_at')->nullable()->after('issued_by');
            }
            if (! Schema::hasColumn('certificates', 'emailed_at')) {
                $table->timestamp('emailed_at')->nullable()->after('notified_at');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('certificates')) {
            return;
        }

        Schema::table('certificates', function (Blueprint $table) {
            if (Schema::hasColumn('certificates', 'milestone_key')) {
                $table->dropUnique(['milestone_key']);
                $table->dropColumn('milestone_key');
            }
            if (Schema::hasColumn('certificates', 'emailed_at')) {
                $table->dropColumn('emailed_at');
            }
            if (Schema::hasColumn('certificates', 'notified_at')) {
                $table->dropColumn('notified_at');
            }
        });
    }
};
