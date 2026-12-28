<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds optional Gemini AI coaching fields to existing Learning Centre tables
 * so Speaking, Listening, and Vocabulary store generated rewrites, takeaways,
 * and mnemonics cleanly in AWS production without breaking existing rows.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('speaking_attempts')) {
            Schema::table('speaking_attempts', function (Blueprint $table) {
                if (! Schema::hasColumn('speaking_attempts', 'ai_ideal_rewrite')) {
                    $table->text('ai_ideal_rewrite')->nullable()->after('word_feedback');
                }
            });
        }

        if (Schema::hasTable('listening_lessons')) {
            Schema::table('listening_lessons', function (Blueprint $table) {
                if (! Schema::hasColumn('listening_lessons', 'ai_takeaways')) {
                    $table->json('ai_takeaways')->nullable()->after('script');
                }
            });
        }

        if (Schema::hasTable('vocabulary_words')) {
            Schema::table('vocabulary_words', function (Blueprint $table) {
                if (! Schema::hasColumn('vocabulary_words', 'ai_mnemonic')) {
                    $table->text('ai_mnemonic')->nullable()->after('note');
                }
                if (! Schema::hasColumn('vocabulary_words', 'ai_nuance_note')) {
                    $table->text('ai_nuance_note')->nullable()->after('ai_mnemonic');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('speaking_attempts') && Schema::hasColumn('speaking_attempts', 'ai_ideal_rewrite')) {
            Schema::table('speaking_attempts', function (Blueprint $table) {
                $table->dropColumn('ai_ideal_rewrite');
            });
        }

        if (Schema::hasTable('listening_lessons') && Schema::hasColumn('listening_lessons', 'ai_takeaways')) {
            Schema::table('listening_lessons', function (Blueprint $table) {
                $table->dropColumn('ai_takeaways');
            });
        }

        if (Schema::hasTable('vocabulary_words')) {
            Schema::table('vocabulary_words', function (Blueprint $table) {
                $cols = array_values(array_filter([
                    Schema::hasColumn('vocabulary_words', 'ai_mnemonic') ? 'ai_mnemonic' : null,
                    Schema::hasColumn('vocabulary_words', 'ai_nuance_note') ? 'ai_nuance_note' : null,
                ]));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
