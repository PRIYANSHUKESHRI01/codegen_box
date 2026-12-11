<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('soft_skill_assessments', 'placement_drive_id')) {
            Schema::table('soft_skill_assessments', function (Blueprint $table) {
                $table->foreignId('placement_drive_id')
                    ->nullable()
                    ->after('owning_company_id')
                    ->constrained('placement_drives')
                    ->nullOnDelete();
                $table->index('placement_drive_id');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('soft_skill_assessments', 'placement_drive_id')) {
            Schema::table('soft_skill_assessments', function (Blueprint $table) {
                $table->dropForeign(['placement_drive_id']);
                $table->dropIndex(['placement_drive_id']);
                $table->dropColumn('placement_drive_id');
            });
        }
    }
};
