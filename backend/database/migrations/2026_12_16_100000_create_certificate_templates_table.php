<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('certificate_templates')) {
            Schema::create('certificate_templates', function (Blueprint $table) {
                $table->id();
                $table->string('slug', 80)->unique();
                $table->string('name', 120);
                $table->string('category', 40)->index();
                $table->string('icon', 40)->default('Award');
                $table->string('badge_color', 24)->default('indigo');
                $table->boolean('requires_tech_stack')->default(false);
                $table->string('tech_stack_label', 80)->nullable();
                $table->string('tech_stack_source', 32)->nullable();
                $table->json('tech_stack_options')->nullable();
                $table->string('title_template', 200);
                $table->string('program_template', 160)->nullable();
                $table->text('description_template')->nullable();
                $table->string('default_grade_or_score', 60)->nullable();
                $table->string('milestone_key_prefix', 80)->nullable();
                $table->boolean('is_active')->default(true)->index();
                $table->unsignedInteger('sort_order')->default(0);
                $table->timestamps();
            });
        }

        if (Schema::hasTable('certificates')) {
            Schema::table('certificates', function (Blueprint $table) {
                if (! Schema::hasColumn('certificates', 'template_id')) {
                    $table->foreignId('template_id')
                        ->nullable()
                        ->after('milestone_key')
                        ->constrained('certificate_templates')
                        ->nullOnDelete();
                }

                if (! Schema::hasColumn('certificates', 'tech_stack')) {
                    $table->string('tech_stack', 120)
                        ->nullable()
                        ->after('program_name');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('certificates')) {
            Schema::table('certificates', function (Blueprint $table) {
                if (Schema::hasColumn('certificates', 'template_id')) {
                    $table->dropConstrainedForeignId('template_id');
                }

                if (Schema::hasColumn('certificates', 'tech_stack')) {
                    $table->dropColumn('tech_stack');
                }
            });
        }

        Schema::dropIfExists('certificate_templates');
    }
};
