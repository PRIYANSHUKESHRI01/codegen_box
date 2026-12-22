<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('campus_partners')) {
            Schema::create('campus_partners', function (Blueprint $table) {
                $table->id();
                $table->foreignId('college_id')->nullable()->constrained('colleges')->nullOnDelete();
                $table->string('slug', 120)->unique();
                $table->string('name', 255);
                $table->string('short_code', 32)->nullable();
                $table->string('city', 120)->nullable();
                $table->string('state', 120)->nullable();
                $table->string('address', 500)->nullable();
                $table->string('website', 500)->nullable();
                $table->string('logo_url', 500)->nullable();
                $table->boolean('logo_wide')->default(false);
                $table->boolean('is_mou')->default(true);
                $table->boolean('is_visible')->default(true);
                $table->boolean('show_on_landing')->default(true);
                $table->integer('sort_order')->default(0);
                $table->timestamps();
            });
        }

        if (Schema::hasTable('colleges') && ! Schema::hasColumn('colleges', 'show_as_public_partner')) {
            Schema::table('colleges', function (Blueprint $table) {
                $table->boolean('show_as_public_partner')->default(true)->after('is_active');
            });
        }

        $now = now()->toDateTimeString();
        $defaults = [
            [
                'slug' => 'pdea-coem-pune',
                'name' => "PDEA's College of Engineering",
                'short_code' => 'PDEA',
                'city' => 'Pune',
                'state' => 'Maharashtra',
                'address' => 'Manjari (BK), Pune - 412307 (Maharashtra), India',
                'website' => 'https://www.pdeacoem.org/',
                'logo_url' => '/images/partners/pdea.png',
                'logo_wide' => false,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'slug' => 'mait-delhi',
                'name' => 'Maharaja Agrasen Institute of Technology',
                'short_code' => 'MAIT',
                'city' => 'New Delhi',
                'state' => 'Delhi',
                'address' => 'PSP Area, Plot No-1, Sector-22, Rohini, Delhi - 110086, India',
                'website' => 'https://mait.ac.in/',
                'logo_url' => '/images/partners/mait.svg',
                'logo_wide' => false,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 2,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'slug' => 'mangalmay-greater-noida',
                'name' => 'Mangalmay Group of Institutions',
                'short_code' => 'MGI',
                'city' => 'Greater Noida',
                'state' => 'Uttar Pradesh',
                'address' => '8 and 9, Knowledge Park II, Greater Noida, Uttar Pradesh - 201310',
                'website' => 'https://www.mangalmay.org/',
                'logo_url' => '/images/partners/mangalmay.webp',
                'logo_wide' => true,
                'is_mou' => true,
                'is_visible' => true,
                'show_on_landing' => true,
                'sort_order' => 3,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ];

        foreach ($defaults as $row) {
            DB::table('campus_partners')->updateOrInsert(
                ['slug' => $row['slug']],
                $row
            );
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('colleges') && Schema::hasColumn('colleges', 'show_as_public_partner')) {
            Schema::table('colleges', function (Blueprint $table) {
                $table->dropColumn('show_as_public_partner');
            });
        }
        Schema::dropIfExists('campus_partners');
    }
};
