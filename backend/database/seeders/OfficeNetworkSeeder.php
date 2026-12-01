<?php

namespace Database\Seeders;

use App\Models\OfficeNetwork;
use Illuminate\Database\Seeder;

class OfficeNetworkSeeder extends Seeder
{
    public function run(): void
    {
        // Inactive placeholder row so a newly provisioned database documents how Office WiFi IPs are formatted
        // without opening external access or locking anyone out before Superadmin clicks "+ Add Current IP".
        OfficeNetwork::updateOrCreate(
            ['ip_or_cidr' => '203.0.113.0/24'],
            [
                'name' => 'Head Office WiFi (Sample — Replace with HQ Public IP)',
                'location' => 'Main Office',
                'notes' => 'Replace or disable once you add your real Office WiFi IP in Superadmin -> Employee Management.',
                'is_active' => false,
            ]
        );
    }
}
