<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds `question_upload_batches` and provenance columns across
 * `soft_skill_questions`, `problems`, and `contests` so College TPOs and
 * SuperAdmins/Platform Ops can upload plain-text questions from templates,
 * permanently grow the AptRun question bank, and schedule proctored contests
 * using uploaded batches.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('question_upload_batches')) {
            Schema::create('question_upload_batches', function (Blueprint $table) {
                $table->id();
                $table->char('uuid', 36)->unique();
                $table->string('title');
                $table->string('contest_format', 32); // soft_skills | sql
                $table->string('track', 32); // combined | aptitude | reasoning | english | situational | sql
                $table->string('original_filename');
                $table->string('file_format', 16)->default('xlsx'); // xlsx | csv | txt
                $table->unsignedInteger('total_rows')->default(0);
                $table->unsignedInteger('saved_count')->default(0);
                $table->unsignedInteger('duplicate_count')->default(0);
                $table->unsignedInteger('error_count')->default(0);
                $table->json('question_ids')->nullable();
                $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('college_id')->nullable()->constrained('colleges')->nullOnDelete();
                $table->string('uploader_role', 32)->nullable();
                $table->timestamps();

                $table->index(['college_id', 'contest_format', 'created_at'], 'qub_college_format_created_idx');
                $table->index(['uploaded_by', 'created_at'], 'qub_uploader_created_idx');
            });
        }

        if (Schema::hasTable('soft_skill_questions')) {
            Schema::table('soft_skill_questions', function (Blueprint $table) {
                if (! Schema::hasColumn('soft_skill_questions', 'source_origin')) {
                    $table->string('source_origin', 32)->default('bank')->after('is_active');
                }
                if (! Schema::hasColumn('soft_skill_questions', 'upload_batch_id')) {
                    $table->foreignId('upload_batch_id')
                        ->nullable()
                        ->after('source_origin')
                        ->constrained('question_upload_batches')
                        ->nullOnDelete();
                }
                if (! Schema::hasColumn('soft_skill_questions', 'created_by_college_id')) {
                    $table->foreignId('created_by_college_id')
                        ->nullable()
                        ->after('created_by')
                        ->constrained('colleges')
                        ->nullOnDelete();
                }
            });
        }

        if (Schema::hasTable('problems')) {
            Schema::table('problems', function (Blueprint $table) {
                if (! Schema::hasColumn('problems', 'source_origin')) {
                    $table->string('source_origin', 32)->default('bank')->after('is_public');
                }
                if (! Schema::hasColumn('problems', 'upload_batch_id')) {
                    $table->foreignId('upload_batch_id')
                        ->nullable()
                        ->after('source_origin')
                        ->constrained('question_upload_batches')
                        ->nullOnDelete();
                }
            });
        }

        if (Schema::hasTable('contests')) {
            Schema::table('contests', function (Blueprint $table) {
                if (! Schema::hasColumn('contests', 'question_source')) {
                    $afterCol = Schema::hasColumn('contests', 'contest_format') ? 'contest_format' : 'status';
                    $table->string('question_source', 32)->default('aptrun_bank')->after($afterCol);
                }
                if (! Schema::hasColumn('contests', 'upload_batch_id')) {
                    $afterCol = Schema::hasColumn('contests', 'question_source') ? 'question_source' : 'status';
                    $table->foreignId('upload_batch_id')
                        ->nullable()
                        ->after($afterCol)
                        ->constrained('question_upload_batches')
                        ->nullOnDelete();
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('contests')) {
            Schema::table('contests', function (Blueprint $table) {
                if (Schema::hasColumn('contests', 'upload_batch_id')) {
                    $table->dropConstrainedForeignId('upload_batch_id');
                }
                if (Schema::hasColumn('contests', 'question_source')) {
                    $table->dropColumn('question_source');
                }
            });
        }

        if (Schema::hasTable('problems')) {
            Schema::table('problems', function (Blueprint $table) {
                if (Schema::hasColumn('problems', 'upload_batch_id')) {
                    $table->dropConstrainedForeignId('upload_batch_id');
                }
                if (Schema::hasColumn('problems', 'source_origin')) {
                    $table->dropColumn('source_origin');
                }
            });
        }

        if (Schema::hasTable('soft_skill_questions')) {
            Schema::table('soft_skill_questions', function (Blueprint $table) {
                if (Schema::hasColumn('soft_skill_questions', 'created_by_college_id')) {
                    $table->dropConstrainedForeignId('created_by_college_id');
                }
                if (Schema::hasColumn('soft_skill_questions', 'upload_batch_id')) {
                    $table->dropConstrainedForeignId('upload_batch_id');
                }
                if (Schema::hasColumn('soft_skill_questions', 'source_origin')) {
                    $table->dropColumn('source_origin');
                }
            });
        }

        Schema::dropIfExists('question_upload_batches');
    }
};
