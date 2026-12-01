<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use App\Models\EmployeeAccessLog;
use App\Models\User;
use Illuminate\Console\Command;

/**
 * Break-glass recovery CLI command in case a Superadmin accidentally locks
 * themselves out of Office WiFi on production AWS / EC2.
 */
class AllowEmployeeWfh extends Command
{
    protected $signature = 'employee:allow-wfh {email : Employee or Superadmin email} {--hours= : Optional temporary duration in hours (omit for permanent)}';

    protected $description = 'Grant Work From Home (any IP) login access to an employee or superadmin via CLI break-glass';

    public function handle(): int
    {
        $email = strtolower(trim((string) $this->argument('email')));
        $user = User::where('email', $email)->first();

        if (! $user) {
            $this->error("No account found for {$email}.");

            return self::FAILURE;
        }

        $hours = $this->option('hours');
        $expiresAt = is_numeric($hours) && (int) $hours > 0 ? now()->addHours((int) $hours) : null;

        $user->forceFill([
            'allow_work_from_home' => true,
            'wfh_expires_at' => $expiresAt,
        ])->save();

        EmployeeAccessLog::create([
            'user_id' => $user->id,
            'email' => $user->email,
            'role' => $user->role,
            'event' => EmployeeAccessLog::EVENT_POLICY_CHANGED,
            'matched_network' => 'CLI Break-Glass',
            'reason' => $expiresAt ? "WFH granted for {$hours}h via artisan" : 'Permanent WFH granted via artisan',
            'created_at' => now(),
        ]);

        ActivityLog::record($user, 'Granted WFH via CLI break-glass', 'User', $user->email);

        $this->info("Work From Home enabled for {$user->email}".($expiresAt ? " until {$expiresAt->toDateTimeString()}" : ' (permanent)').'.');

        return self::SUCCESS;
    }
}
