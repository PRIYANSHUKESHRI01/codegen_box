<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Adds a human-readable, verifiable unique identifier (`aptrun_id`, e.g. APTUSR260001)
 * to every user account and backfills existing production rows in chunks so AWS RDS
 * updates stay fast and lock-free.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'aptrun_id')) {
                $table->string('aptrun_id', 32)->nullable()->unique()->after('id');
            }
        });

        DB::table('users')
            ->whereNull('aptrun_id')
            ->orderBy('id')
            ->select(['id', 'created_at'])
            ->chunkById(500, function ($rows) {
                foreach ($rows as $row) {
                    DB::table('users')
                        ->where('id', $row->id)
                        ->whereNull('aptrun_id')
                        ->update(['aptrun_id' => User::formatAptrunId((int) $row->id, $row->created_at)]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'aptrun_id')) {
                $table->dropUnique(['aptrun_id']);
                $table->dropColumn('aptrun_id');
            }
        });
    }
};
