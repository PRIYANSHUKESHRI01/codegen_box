<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('client_release_states')) {
            return;
        }

        Schema::table('client_release_states', function (Blueprint $table) {
            if (! Schema::hasColumn('client_release_states', 'workspace_live')) {
                $table->boolean('workspace_live')->default(false)->after('notice');
            }
            if (! Schema::hasColumn('client_release_states', 'workspace_launch_date')) {
                $table->date('workspace_launch_date')->nullable()->after('workspace_live');
            }
        });

        DB::table('client_release_states')
            ->whereNull('workspace_launch_date')
            ->update(['workspace_launch_date' => '2026-12-31']);
    }

    public function down(): void
    {
        if (! Schema::hasTable('client_release_states')) {
            return;
        }

        Schema::table('client_release_states', function (Blueprint $table) {
            if (Schema::hasColumn('client_release_states', 'workspace_launch_date')) {
                $table->dropColumn('workspace_launch_date');
            }
            if (Schema::hasColumn('client_release_states', 'workspace_live')) {
                $table->dropColumn('workspace_live');
            }
        });
    }
};
