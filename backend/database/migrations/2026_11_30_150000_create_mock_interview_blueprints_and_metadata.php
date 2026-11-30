<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mock_interview_blueprints', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 80)->unique();
            $table->string('title', 160);
            $table->text('description')->nullable();
            $table->string('role_title', 150);
            $table->json('tech_stack');
            $table->string('difficulty', 20)->default('mixed');
            $table->json('categories');
            $table->unsignedTinyInteger('question_count')->default(6);
            $table->unsignedSmallInteger('duration_seconds')->default(120);
            $table->string('discipline', 30)->nullable();
            $table->text('prompt_hint')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
        });

        Schema::table('interviews', function (Blueprint $table) {
            $table->string('target_role', 150)->nullable()->after('description');
            $table->json('tech_stack')->nullable()->after('target_role');
            $table->string('difficulty_level', 20)->nullable()->after('tech_stack');
        });
    }

    public function down(): void
    {
        Schema::table('interviews', function (Blueprint $table) {
            $table->dropColumn(['target_role', 'tech_stack', 'difficulty_level']);
        });

        Schema::dropIfExists('mock_interview_blueprints');
    }
};
