<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('blog_categories')) {
            Schema::create('blog_categories', function (Blueprint $table) {
                $table->id();
                $table->string('name', 120);
                $table->string('slug', 140)->unique();
                $table->string('description', 500)->nullable();
                $table->string('color', 30)->default('indigo');
                $table->unsignedInteger('display_order')->default(0);
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->index(['is_active', 'display_order'], 'blog_categories_active_order_idx');
            });
        }

        if (! Schema::hasTable('blog_posts')) {
            Schema::create('blog_posts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('category_id')->constrained('blog_categories')->cascadeOnDelete();
                $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
                $table->string('title', 255);
                $table->string('slug', 255)->unique();
                $table->string('excerpt', 500);
                $table->longText('content');
                $table->string('cover_image_url', 500)->nullable();
                $table->string('cover_alt', 255)->nullable();
                $table->string('status', 30)->default('draft');
                $table->boolean('is_featured')->default(false);
                $table->json('tags')->nullable();
                $table->string('seo_title', 160)->nullable();
                $table->string('seo_description', 320)->nullable();
                $table->string('seo_keywords', 255)->nullable();
                $table->string('canonical_url', 500)->nullable();
                $table->string('cta_type', 40)->default('practice');
                $table->unsignedSmallInteger('reading_time_minutes')->default(3);
                $table->unsignedBigInteger('views_count')->default(0);
                $table->unsignedBigInteger('shares_count')->default(0);
                $table->text('review_notes')->nullable();
                $table->timestamp('published_at')->nullable();
                $table->timestamps();

                $table->index(['status', 'published_at'], 'blog_posts_status_published_idx');
                $table->index(['category_id', 'status', 'published_at'], 'blog_posts_cat_status_pub_idx');
                $table->index(['is_featured', 'status', 'published_at'], 'blog_posts_featured_status_pub_idx');
                $table->index(['author_id', 'status'], 'blog_posts_author_status_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('blog_posts');
        Schema::dropIfExists('blog_categories');
    }
};
