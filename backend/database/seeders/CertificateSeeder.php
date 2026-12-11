<?php

namespace Database\Seeders;

use App\Models\Certificate;
use App\Models\User;
use App\Services\CertificateService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Schema;

/**
 * Seeds a realistic, verifiable sample certificate for the demo student Alex Chen
 * so local/staging HR verification flows work out of the box.
 */
class CertificateSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(AptrunIdBackfillSeeder::class);

        if (! Schema::hasTable('certificates')) {
            return;
        }

        $alex = User::where('email', 'alex.chen@student.apex.edu')->first();
        if (! $alex) {
            return;
        }

        $code = 'APTCERT26DEMO01';
        if (Certificate::where('certificate_code', $code)->exists()) {
            return;
        }

        app(CertificateService::class)->issue([
            'certificate_code' => $code,
            'milestone_key' => 'seed:launchpad:demo01',
            'category' => Certificate::CATEGORY_LAUNCHPAD,
            'title' => 'Full Stack Placement Readiness Certification',
            'program_name' => 'AptRun Launchpad Cohort 2026',
            'description' => 'Awarded for completing proctored coding tracks, system design drills, and AI technical interview evaluations.',
            'grade_or_score' => 'Distinction (92%)',
            'issued_at' => now()->toDateString(),
            'notify' => false,
        ], null, $alex);
    }
}
