<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('campus_partners')) {
            Schema::table('campus_partners', function (Blueprint $table) {
                if (! Schema::hasColumn('campus_partners', 'collaboration_summary')) {
                    $table->text('collaboration_summary')->nullable()->after('address');
                }
                if (! Schema::hasColumn('campus_partners', 'gallery_photos')) {
                    $table->json('gallery_photos')->nullable()->after('logo_wide');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('campus_partners')) {
            Schema::table('campus_partners', function (Blueprint $table) {
                $cols = array_values(array_filter(
                    ['collaboration_summary', 'gallery_photos'],
                    fn (string $col) => Schema::hasColumn('campus_partners', $col)
                ));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
