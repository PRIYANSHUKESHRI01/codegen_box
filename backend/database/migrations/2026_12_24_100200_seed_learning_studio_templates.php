<?php

use Database\Seeders\LearningStudioTemplateSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * Ensures AWS production environments running `php artisan migrate --force`
 * receive the curated AI Study Studio templates idempotently even if
 * `db:seed` is not re-run manually after deploy.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('learning_studio_templates')) {
            (new LearningStudioTemplateSeeder)->run();
        }
    }

    public function down(): void
    {
        // Templates are non-destructive reference data; leave intact on rollback of seed step.
    }
};
