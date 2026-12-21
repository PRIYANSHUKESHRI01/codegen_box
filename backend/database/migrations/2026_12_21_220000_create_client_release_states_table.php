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
            Schema::create('client_release_states', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('cache_epoch')->default(1);
                $table->unsignedBigInteger('force_logout_epoch')->default(1);
                $table->string('notice', 255)->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();
            });

            DB::table('client_release_states')->insert([
                'id' => 1,
                'cache_epoch' => 1,
                'force_logout_epoch' => 1,
                'notice' => null,
                'updated_by' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('client_release_states');
    }
};
