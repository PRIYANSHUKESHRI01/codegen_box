<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds an optional rupee cap (`max_discount_amount`) and promotional headline (`promo_title`)
 * to `plans`, enabling capped percentage offers (e.g. "100% off up to ₹2,000").
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('plans', function (Blueprint $table) {
            if (! Schema::hasColumn('plans', 'max_discount_amount')) {
                $table->unsignedInteger('max_discount_amount')->nullable()->after('discount_percent');
            }
            if (! Schema::hasColumn('plans', 'promo_title')) {
                $table->string('promo_title', 80)->nullable()->after('max_discount_amount');
            }
        });
    }

    public function down(): void
    {
        Schema::table('plans', function (Blueprint $table) {
            foreach (['promo_title', 'max_discount_amount'] as $col) {
                if (Schema::hasColumn('plans', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
