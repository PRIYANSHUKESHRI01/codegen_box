<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('office_networks', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('ip_or_cidr', 64)->unique();
            $table->string('location', 120)->nullable();
            $table->string('notes', 255)->nullable();
            $table->boolean('is_active')->default(true);
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index('is_active');
        });

        Schema::table('users', function (Blueprint $table) {
            // Default true when adding to existing deployments so superadmins & staff are never
            // locked out mid-deploy before HQ Office WiFi IPs are configured in Employee Management.
            $table->boolean('allow_work_from_home')->default(true);
            $table->timestamp('wfh_expires_at')->nullable();
            $table->json('custom_allowed_ips')->nullable();
            $table->string('last_login_ip', 45)->nullable();
            $table->timestamp('last_login_at')->nullable();
        });

        Schema::create('employee_access_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('email', 190)->nullable();
            $table->string('role', 32)->nullable();
            $table->string('event', 40);
            $table->string('ip_address', 45)->nullable();
            $table->string('matched_network', 120)->nullable();
            $table->string('reason', 255)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['event', 'created_at']);
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_access_logs');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'allow_work_from_home',
                'wfh_expires_at',
                'custom_allowed_ips',
                'last_login_ip',
                'last_login_at',
            ]);
        });

        Schema::dropIfExists('office_networks');
    }
};
