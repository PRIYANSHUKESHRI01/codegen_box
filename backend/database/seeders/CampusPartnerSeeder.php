<?php

namespace Database\Seeders;

use App\Services\PublicCampusPartnersService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Idempotent production seeder for curated Partner Colleges shown on /partners and the landing marquee.
 * Safe to run repeatedly (`php artisan db:seed --class=CampusPartnerSeeder --force`) on staging/production.
 */
class CampusPartnerSeeder extends Seeder
{
    public function run(): void
    {
        if (! Schema::hasTable('campus_partners')) {
            return;
        }

        $now = now()->toDateTimeString();

        $partners = [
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
                'sort_order' => 1,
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
                'sort_order' => 2,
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
                'sort_order' => 3,
            ],
            [
                'slug' => 'mit-pune',
                'name' => 'Maharashtra Institute of Technology',
                'short_code' => 'MIT',
                'city' => 'Pune',
                'state' => 'Maharashtra',
                'address' => 'Paud Road, Kothrud, Pune - 411038 (Maharashtra), India',
                'website' => null,
                'logo_url' => '/images/partners/mit-pune.png',
                'logo_wide' => false,
                'sort_order' => 4,
            ],
            [
                'slug' => 'hitam-hyderabad',
                'name' => 'Hyderabad Institute of Technology and Management',
                'short_code' => 'HITAM',
                'city' => 'Hyderabad',
                'state' => 'Telangana',
                'address' => 'Gowdavelly, Medchal, Medchal-Malkajgiri (Dist.), Telangana - 501401, India',
                'website' => 'https://hitam.org/',
                'logo_url' => '/images/partners/hitam.png',
                'logo_wide' => false,
                'sort_order' => 5,
            ],
            [
                'slug' => 'megha-omega-hyderabad',
                'name' => 'Megha & Omega Group of Institutions',
                'short_code' => 'MOGI',
                'city' => 'Hyderabad',
                'state' => 'Telangana',
                'address' => 'Habsiguda, Ramanthapur, Boduppal & Ghatkesar, Hyderabad, Telangana, India',
                'website' => 'https://meghaomegagroup.org/',
                'logo_url' => '/images/partners/megha-omega.png',
                'logo_wide' => false,
                'sort_order' => 6,
            ],
            [
                'slug' => 'eternal-university-baru-sahib',
                'name' => 'Eternal University',
                'short_code' => 'EU',
                'city' => 'Baru Sahib',
                'state' => 'Himachal Pradesh',
                'address' => 'Baru Sahib, Distt. Sirmour, Himachal Pradesh - 173101, India',
                'website' => 'https://eternaluniversity.edu.in/',
                'logo_url' => '/images/partners/eternal-university.png',
                'logo_wide' => false,
                'sort_order' => 7,
            ],
            [
                'slug' => 'st-aloysius-jabalpur',
                'name' => 'St. Aloysius Institute of Technology',
                'short_code' => 'SAIT',
                'city' => 'Jabalpur',
                'state' => 'Madhya Pradesh',
                'address' => 'Gaur Bridge, Mandla Road, Jabalpur, Madhya Pradesh - 482020, India',
                'website' => 'https://saitjbp.in/',
                'logo_url' => '/images/partners/sait-jabalpur.png',
                'logo_wide' => true,
                'sort_order' => 8,
            ],
            [
                'slug' => 'malwa-group-indore',
                'name' => 'Malwa Group of Institutions',
                'short_code' => 'MGI',
                'city' => 'Indore',
                'state' => 'Madhya Pradesh',
                'address' => 'Sanwer Road, Indore, Madhya Pradesh - 452001, India',
                'website' => 'https://mgiindore.com/',
                'logo_url' => '/images/partners/mgi-indore.png',
                'logo_wide' => true,
                'sort_order' => 9,
            ],
            [
                'slug' => 'dr-subhash-university-junagadh',
                'name' => 'Dr. Subhash University',
                'short_code' => 'DSU',
                'city' => 'Junagadh',
                'state' => 'Gujarat',
                'address' => 'Dr. Subhash Road, Near Khamdhrol Railway Crossing, Junagadh, Gujarat - 362001, India',
                'website' => 'https://dsuni.ac.in/',
                'logo_url' => '/images/partners/dsu-junagadh.svg',
                'logo_wide' => true,
                'sort_order' => 10,
            ],
            [
                'slug' => 'jspm-bsiotr-pune',
                'name' => "JSPM's Bhivarabai Sawant Institute of Technology & Research",
                'short_code' => 'BSIOTR',
                'city' => 'Pune',
                'state' => 'Maharashtra',
                'address' => 'Gate No. 720/2, Nagar Road, Wagholi, Pune, Maharashtra - 412207, India',
                'website' => 'https://jspmbsiotr.edu.in/',
                'logo_url' => '/images/partners/jspm-bsiotr.png',
                'logo_wide' => false,
                'sort_order' => 11,
            ],
        ];

        foreach ($partners as $p) {
            DB::table('campus_partners')->updateOrInsert(
                ['slug' => $p['slug']],
                [
                    'name' => $p['name'],
                    'short_code' => $p['short_code'],
                    'city' => $p['city'],
                    'state' => $p['state'],
                    'address' => $p['address'],
                    'website' => $p['website'],
                    'logo_url' => $p['logo_url'],
                    'logo_wide' => $p['logo_wide'],
                    'is_mou' => true,
                    'is_visible' => true,
                    'show_on_landing' => true,
                    'sort_order' => $p['sort_order'],
                    'updated_at' => $now,
                    'created_at' => $now,
                ]
            );
        }

        PublicCampusPartnersService::invalidateCache();
    }
}
