<?php

use Database\Seeders\BlogSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('blog_categories') || ! Schema::hasTable('blog_posts')) {
            return;
        }

        (new BlogSeeder())->run();
    }

    public function down(): void
    {
        // Intentionally non-destructive: editorial blog content synced on deploy is retained.
    }
};
