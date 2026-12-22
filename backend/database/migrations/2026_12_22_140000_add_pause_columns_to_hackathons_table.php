<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('hackathons')) {
            return;
        }

        Schema::table('hackathons', function (Blueprint $table) {
            if (! Schema::hasColumn('hackathons', 'paused_at')) {
                $table->timestamp('paused_at')->nullable()->after('published_at');
            }
            if (! Schema::hasColumn('hackathons', 'pause_reason')) {
                $table->string('pause_reason', 300)->nullable()->after('paused_at');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('hackathons')) {
            return;
        }

        Schema::table('hackathons', function (Blueprint $table) {
            if (Schema::hasColumn('hackathons', 'pause_reason')) {
                $table->dropColumn('pause_reason');
            }
            if (Schema::hasColumn('hackathons', 'paused_at')) {
                $table->dropColumn('paused_at');
            }
        });
    }
};
