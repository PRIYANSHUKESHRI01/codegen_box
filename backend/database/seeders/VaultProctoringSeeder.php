<?php

namespace Database\Seeders;

use App\Models\FeatureFlag;
use Illuminate\Database\Seeder;

/**
 * Seeds platform feature flags required on AWS for Vault AI dual-camera proctoring.
 * Safe to run multiple times (idempotent updateOrCreate).
 */
class VaultProctoringSeeder extends Seeder
{
    public function run(): void
    {
        $flags = [
            [
                'key' => 'vault-back-camera-proctoring',
                'name' => 'Vault AI Dual-Camera Proctoring (QR Back Phone + 30d Photos)',
                'description' => 'Requires QR-paired back-side phone camera during Vault AI qualification interviews and captures compressed front/back photos with 30-day auto-expiry.',
                'category' => 'Anti-Cheat',
                'enabled' => true,
            ],
            [
                'key' => 'vault-two-stack-limit',
                'name' => 'Vault AI 2-Tech-Stack Limit',
                'description' => 'Restricts students to 2 attempted Vault AI tech stacks unless Superadmin grants +1 or +2 additional stack slots.',
                'category' => 'Anti-Cheat',
                'enabled' => true,
            ],
            [
                'key' => 'vault-proctoring-strict-disqualification',
                'name' => 'Vault AI Strict Photo Disqualification & Score Zeroing',
                'description' => 'Allows Superadmin to disqualify cheating candidates straight from dual-camera photo reviews, resetting their Vault AI scores to 0 and emailing them immediately.',
                'category' => 'Anti-Cheat',
                'enabled' => true,
            ],
        ];

        foreach ($flags as $flag) {
            FeatureFlag::updateOrCreate(['key' => $flag['key']], $flag);
        }
    }
}
