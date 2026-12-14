<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Verifiable GDPR / DPDP-ready Cookie Consent audit log.
 * Records immutable timestamped consent receipts for both anonymous visitors
 * (via `visitor_id`) and authenticated users (via `user_id`), hashing IP
 * addresses rather than storing raw PII.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('cookie_consents')) {
            return;
        }

        Schema::create('cookie_consents', function (Blueprint $table) {
            $table->id();
            $table->char('receipt_id', 36)->unique();
            $table->string('visitor_id', 64)->index();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('policy_version', 24)->index();
            $table->string('action', 24); // accept_all | reject_all | custom | gpc_auto | withdraw
            $table->boolean('necessary')->default(true);
            $table->boolean('functional')->default(false);
            $table->boolean('analytics')->default(false);
            $table->boolean('marketing')->default(false);
            $table->boolean('gpc_detected')->default(false);
            $table->boolean('dnt_detected')->default(false);
            $table->string('source', 32)->default('banner'); // banner | preferences_modal | footer_link | settings | gpc_signal
            $table->string('page_path', 255)->nullable();
            $table->char('ip_hash', 64)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->dateTime('consented_at')->index();
            $table->dateTime('expires_at')->index();
            $table->timestamps();

            $table->index(['user_id', 'consented_at'], 'cc_user_consented_idx');
            $table->index(['visitor_id', 'consented_at'], 'cc_visitor_consented_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cookie_consents');
    }
};
