<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'is_read_only_staff')) {
                $table->boolean('is_read_only_staff')->default(false)->after('permissions');
            }
            if (! Schema::hasColumn('users', 'staff_access_preset')) {
                $table->string('staff_access_preset', 64)->nullable()->after('is_read_only_staff');
            }
        });

        if (! Schema::hasTable('staff_role_templates')) {
            Schema::create('staff_role_templates', function (Blueprint $table) {
                $table->id();
                $table->string('slug', 64)->unique();
                $table->string('name', 120);
                $table->string('description', 500)->nullable();
                $table->string('role', 32)->default('admin_internal');
                $table->boolean('is_read_only')->default(false);
                $table->json('permissions');
                $table->unsignedTinyInteger('sort_order')->default(0);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_role_templates');

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'staff_access_preset')) {
                $table->dropColumn('staff_access_preset');
            }
            if (Schema::hasColumn('users', 'is_read_only_staff')) {
                $table->dropColumn('is_read_only_staff');
            }
        });
    }
};
