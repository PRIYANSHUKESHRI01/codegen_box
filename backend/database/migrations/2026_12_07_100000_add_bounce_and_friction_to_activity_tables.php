<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('activity_visits')) {
            Schema::table('activity_visits', function (Blueprint $table) {
                if (! Schema::hasColumn('activity_visits', 'entry_section')) {
                    $table->string('entry_section', 80)->nullable()->after('entry_path');
                }
                if (! Schema::hasColumn('activity_visits', 'exit_path')) {
                    $table->string('exit_path', 190)->nullable()->after('current_section');
                }
                if (! Schema::hasColumn('activity_visits', 'exit_section')) {
                    $table->string('exit_section', 80)->nullable()->after('exit_path');
                }
                if (! Schema::hasColumn('activity_visits', 'is_bounce')) {
                    $table->boolean('is_bounce')->default(true)->after('pages');
                }
                if (! Schema::hasColumn('activity_visits', 'duration_seconds')) {
                    $table->unsignedInteger('duration_seconds')->default(0)->after('active_seconds');
                }
            });

            DB::table('activity_visits')
                ->whereNull('exit_path')
                ->update([
                    'exit_path' => DB::raw('current_path'),
                    'exit_section' => DB::raw('current_section'),
                    'is_bounce' => DB::raw('CASE WHEN pages <= 1 THEN 1 ELSE 0 END'),
                    'duration_seconds' => DB::raw('GREATEST(active_seconds, TIMESTAMPDIFF(SECOND, started_at, last_seen_at))'),
                ]);
        }

        if (Schema::hasTable('activity_page_views')) {
            Schema::table('activity_page_views', function (Blueprint $table) {
                if (! Schema::hasColumn('activity_page_views', 'prev_path')) {
                    $table->string('prev_path', 190)->nullable()->after('section');
                }
                if (! Schema::hasColumn('activity_page_views', 'is_exit')) {
                    $table->boolean('is_exit')->default(false)->after('max_scroll');
                }
                if (! Schema::hasColumn('activity_page_views', 'quick_back')) {
                    $table->boolean('quick_back')->default(false)->after('is_exit');
                }
                if (! Schema::hasColumn('activity_page_views', 'rage_clicks')) {
                    $table->unsignedSmallInteger('rage_clicks')->default(0)->after('quick_back');
                }
                if (! Schema::hasColumn('activity_page_views', 'leaving_reported')) {
                    $table->boolean('leaving_reported')->default(false)->after('rage_clicks');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('activity_page_views')) {
            Schema::table('activity_page_views', function (Blueprint $table) {
                foreach (['leaving_reported', 'rage_clicks', 'quick_back', 'is_exit', 'prev_path'] as $col) {
                    if (Schema::hasColumn('activity_page_views', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('activity_visits')) {
            Schema::table('activity_visits', function (Blueprint $table) {
                foreach (['duration_seconds', 'is_bounce', 'exit_section', 'exit_path', 'entry_section'] as $col) {
                    if (Schema::hasColumn('activity_visits', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
