<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class EmployeeDirectorySeeder extends Seeder
{
    public function run(): void
    {
        $employees = User::query()
            ->whereIn('role', User::PLATFORM_STAFF_ROLES)
            ->orderBy('id')
            ->get();

        $nextNumber = 1;
        $takenCodes = $employees->pluck('employee_code')->filter()->map(fn ($c) => strtoupper((string) $c))->all();

        foreach ($employees as $employee) {
            $updates = [];

            if (empty($employee->employee_code)) {
                do {
                    $candidate = 'APT-'.str_pad((string) $nextNumber, 4, '0', STR_PAD_LEFT);
                    $nextNumber++;
                } while (in_array($candidate, $takenCodes, true));

                $takenCodes[] = $candidate;
                $updates['employee_code'] = $candidate;
            }

            if (empty($employee->staff_department)) {
                $updates['staff_department'] = match ($employee->role) {
                    User::ROLE_SUPERADMIN => 'Executive & Security',
                    User::ROLE_ADMIN_MARKETING => 'Growth & Marketing',
                    default => 'Operations & Partnerships',
                };
            }

            if (empty($employee->designation)) {
                $updates['designation'] = match ($employee->role) {
                    User::ROLE_SUPERADMIN => 'Platform Superadmin',
                    User::ROLE_ADMIN_MARKETING => 'Growth Specialist',
                    default => match ($employee->staff_access_preset) {
                        'data_analyst' => 'Data & Analytics Specialist',
                        'senior_staff' => 'Senior Operations Lead',
                        'content_curator' => 'Curriculum Curator',
                        'campus_ops' => 'Campus Operations Specialist',
                        'superadmin_observer' => 'Executive Observer',
                        default => 'Operations Staff',
                    },
                };
            }

            if (empty($employee->joined_at)) {
                $updates['joined_at'] = ($employee->created_at ?? now())->toDateString();
            }

            if (empty($employee->employment_type)) {
                $updates['employment_type'] = 'full_time';
            }

            if ($employee->is_blocked && $employee->employment_status === 'active') {
                $updates['employment_status'] = 'suspended';
            }

            if ($updates !== []) {
                $employee->forceFill($updates)->save();
            }
        }
    }
}
