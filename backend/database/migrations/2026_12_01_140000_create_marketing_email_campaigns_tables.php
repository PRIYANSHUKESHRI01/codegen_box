<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('marketing_email_templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name', 120);
            $table->string('slug', 120)->unique();
            $table->string('category', 40)->default('custom');
            $table->string('subject', 200);
            $table->string('preview_text', 255)->nullable();
            $table->mediumText('body_html');
            $table->string('cta_label', 80)->nullable();
            $table->string('cta_url', 1024)->nullable();
            $table->boolean('is_system')->default(false);
            $table->timestamps();

            $table->index(['category', 'is_system']);
        });

        Schema::create('marketing_campaigns', function (Blueprint $table) {
            $table->id();
            $table->string('public_uid', 36)->unique();
            $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
            $table->foreignId('template_id')->nullable()->constrained('marketing_email_templates')->nullOnDelete();
            $table->string('name', 150);
            $table->string('subject', 200);
            $table->string('preview_text', 255)->nullable();
            $table->string('from_name', 100)->nullable();
            $table->string('reply_to', 150)->nullable();
            $table->mediumText('body_html');
            $table->string('cta_label', 80)->nullable();
            $table->string('cta_url', 1024)->nullable();
            $table->string('audience_type', 40)->default('direct_leads');
            $table->json('audience_filters')->nullable();
            $table->string('status', 32)->default('draft');
            $table->timestamp('scheduled_at')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->unsignedInteger('total_recipients')->default(0);
            $table->unsignedInteger('sent_count')->default(0);
            $table->unsignedInteger('failed_count')->default(0);
            $table->unsignedInteger('skipped_opt_out_count')->default(0);
            $table->unsignedInteger('unique_opens_count')->default(0);
            $table->unsignedInteger('total_opens_count')->default(0);
            $table->unsignedInteger('unique_clicks_count')->default(0);
            $table->unsignedInteger('total_clicks_count')->default(0);
            $table->unsignedInteger('unsubscribe_count')->default(0);
            $table->timestamp('last_event_at')->nullable();
            $table->timestamps();

            $table->index(['created_by', 'status']);
            $table->index(['status', 'scheduled_at']);
            $table->index('created_at');
        });

        Schema::create('marketing_campaign_recipients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_id')->constrained('marketing_campaigns')->cascadeOnDelete();
            $table->string('recipient_type', 40)->default('external');
            $table->unsignedBigInteger('recipient_id')->nullable();
            $table->string('email', 255);
            $table->string('name', 255)->nullable();
            $table->string('tracking_token', 64)->unique();
            $table->string('status', 32)->default('pending');
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('failed_at')->nullable();
            $table->string('error_message', 500)->nullable();
            $table->unsignedInteger('open_count')->default(0);
            $table->timestamp('first_opened_at')->nullable();
            $table->timestamp('last_opened_at')->nullable();
            $table->unsignedInteger('click_count')->default(0);
            $table->timestamp('first_clicked_at')->nullable();
            $table->timestamp('last_clicked_at')->nullable();
            $table->timestamp('unsubscribed_at')->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->string('last_ip', 45)->nullable();
            $table->timestamps();

            $table->unique(['campaign_id', 'email']);
            $table->index(['campaign_id', 'status']);
            $table->index(['campaign_id', 'first_opened_at']);
            $table->index(['campaign_id', 'first_clicked_at']);
        });

        Schema::create('marketing_campaign_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_id')->constrained('marketing_campaigns')->cascadeOnDelete();
            $table->string('link_token', 40)->unique();
            $table->string('original_url', 2048);
            $table->string('label', 120)->nullable();
            $table->unsignedInteger('total_clicks')->default(0);
            $table->unsignedInteger('unique_clicks')->default(0);
            $table->timestamps();

            $table->index('campaign_id');
        });

        Schema::create('marketing_campaign_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_id')->constrained('marketing_campaigns')->cascadeOnDelete();
            $table->foreignId('recipient_id')->nullable()->constrained('marketing_campaign_recipients')->cascadeOnDelete();
            $table->foreignId('link_id')->nullable()->constrained('marketing_campaign_links')->nullOnDelete();
            $table->string('event_type', 24);
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->json('meta')->nullable();
            $table->timestamp('occurred_at')->useCurrent();

            $table->index(['campaign_id', 'event_type', 'occurred_at'], 'mce_campaign_type_time_idx');
            $table->index(['recipient_id', 'event_type']);
        });

        Schema::create('marketing_suppressions', function (Blueprint $table) {
            $table->id();
            $table->string('email', 255)->unique();
            $table->string('reason', 80)->default('unsubscribed');
            $table->foreignId('campaign_id')->nullable()->constrained('marketing_campaigns')->nullOnDelete();
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('marketing_suppressions');
        Schema::dropIfExists('marketing_campaign_events');
        Schema::dropIfExists('marketing_campaign_links');
        Schema::dropIfExists('marketing_campaign_recipients');
        Schema::dropIfExists('marketing_campaigns');
        Schema::dropIfExists('marketing_email_templates');
    }
};
