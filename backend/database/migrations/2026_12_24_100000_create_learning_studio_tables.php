<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Google AI Studio-inspired "AI Study Studio" tables for the Learning Centre:
 *  - learning_studio_templates: curated system-instruction presets & starter prompts
 *  - learning_studio_threads: persistent per-student AI studio sessions + run settings
 *  - learning_studio_messages: multi-turn messages, structured study artifacts (flashcards/quizzes), and Gemini telemetry
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('learning_studio_templates')) {
            Schema::create('learning_studio_templates', function (Blueprint $table) {
                $table->id();
                $table->string('slug', 64)->unique();
                $table->string('title', 100);
                $table->string('tagline', 220);
                $table->string('category', 32)->default('tutor'); // tutor | roleplay | forge | review | career
                $table->string('mode', 32)->default('socratic'); // socratic | deep_dive | roleplay | flashcards | reviewer
                $table->string('icon', 40)->default('Sparkles');
                $table->string('color_tone', 24)->default('indigo');
                $table->text('system_instruction');
                $table->text('starter_prompt')->nullable();
                $table->json('suggested_prompts')->nullable();
                $table->string('default_model', 64)->default('gemini-2.5-flash');
                $table->decimal('default_temperature', 3, 2)->default(0.70);
                $table->string('default_thinking_level', 16)->default('medium'); // low | medium | high
                $table->boolean('is_featured')->default(false);
                $table->boolean('is_active')->default(true);
                $table->unsignedSmallInteger('sort_order')->default(0);
                $table->timestamps();

                $table->index(['is_active', 'sort_order']);
            });
        }

        if (! Schema::hasTable('learning_studio_threads')) {
            Schema::create('learning_studio_threads', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('template_slug', 64)->nullable();
                $table->string('title', 120);
                $table->string('mode', 32)->default('socratic');
                $table->string('model', 64)->default('gemini-2.5-flash');
                $table->string('thinking_level', 16)->default('medium');
                $table->decimal('temperature', 3, 2)->default(0.70);
                $table->string('response_style', 32)->default('guided'); // guided | concise | eli5 | exam_ready
                $table->text('system_instruction')->nullable();
                $table->string('context_type', 32)->nullable(); // article | speaking | listening | vocabulary | custom
                $table->unsignedBigInteger('context_ref_id')->nullable();
                $table->string('context_title', 140)->nullable();
                $table->text('context_excerpt')->nullable();
                $table->boolean('pinned')->default(false);
                $table->timestamp('last_message_at')->nullable();
                $table->timestamps();

                $table->index(['user_id', 'last_message_at']);
            });
        }

        if (! Schema::hasTable('learning_studio_messages')) {
            Schema::create('learning_studio_messages', function (Blueprint $table) {
                $table->id();
                $table->foreignId('thread_id')->constrained('learning_studio_threads')->cascadeOnDelete();
                $table->string('role', 16); // user | model
                $table->longText('content');
                $table->json('structured_payload')->nullable();
                $table->string('model_used', 64)->nullable();
                $table->text('thinking_summary')->nullable();
                $table->unsignedInteger('input_tokens')->nullable();
                $table->unsignedInteger('output_tokens')->nullable();
                $table->unsignedInteger('latency_ms')->nullable();
                $table->timestamps();

                $table->index(['thread_id', 'id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('learning_studio_messages');
        Schema::dropIfExists('learning_studio_threads');
        Schema::dropIfExists('learning_studio_templates');
    }
};
