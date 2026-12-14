<?php

namespace Database\Seeders;

use App\Services\UserOnboardingTrackerService;
use Illuminate\Database\Seeder;

/**
 * AWS / production-safe idempotent seeder for AptRun ID & Welcome Email tracking on `users`:
 * assigns any missing `aptrun_id` values and sends welcome emails to un-welcomed new users.
 */
class UserOnboardingTrackerSeeder extends Seeder
{
    public function run(): void
    {
        app(UserOnboardingTrackerService::class)->trackNewUsers(maxEmails: 150);
    }
}
