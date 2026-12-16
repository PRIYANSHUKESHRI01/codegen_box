<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('festivals', function (Blueprint $table) {
            $table->id();
            $table->string('key', 64)->unique();
            $table->string('name', 100);
            $table->boolean('is_active')->default(false)->index();
            $table->json('config')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        $now = now();
        $rows = [];

        foreach ((array) config('festivals.festivals', []) as $key => $definition) {
            $rows[] = [
                'key' => (string) $key,
                'name' => (string) ($definition['name'] ?? ucfirst((string) $key)),
                'is_active' => (bool) ($definition['default_active'] ?? false),
                'config' => json_encode($definition['default_config'] ?? []),
                'updated_by' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if ($rows !== []) {
            DB::table('festivals')->insert($rows);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('festivals');
    }
};
