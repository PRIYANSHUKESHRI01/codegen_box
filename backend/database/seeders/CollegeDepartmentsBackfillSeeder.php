<?php

namespace Database\Seeders;

use App\Models\College;
use App\Models\CollegeDepartment;
use App\Models\Department;
use App\Support\BranchCatalog;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Idempotent production-safe seeder ensuring:
 * 1. Core departments from `database/data/department_taxonomy.php` exist.
 * 2. Every college has explicit `college_departments` rows (at minimum the fallback
 *    department) so Superadmin and TPO bulk-import pickers always render cleanly.
 * 3. BranchCatalog cache is flushed after seeding.
 */
class CollegeDepartmentsBackfillSeeder extends Seeder
{
    public function run(): void
    {
        $taxonomy = require database_path('data/department_taxonomy.php');
        $now = now();

        foreach ($taxonomy['departments'] ?? [] as $code => $d) {
            DB::table('departments')->insertOrIgnore([
                'code' => $code,
                'name' => $d['name'],
                'short' => $d['short'],
                'description' => $d['description'],
                'icon' => $d['icon'],
                'accent' => $d['accent'],
                'sort' => $d['sort'],
                'is_active' => true,
                'capabilities' => ($d['capabilities'] ?? []) === [] ? null : json_encode($d['capabilities']),
                'settings' => json_encode($d['settings'] ?? []),
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $fallback = (string) config('departments.fallback', Department::ENGINEERING);

        College::query()
            ->whereDoesntHave('collegeDepartments')
            ->select(['id'])
            ->chunkById(200, function ($colleges) use ($fallback) {
                foreach ($colleges as $college) {
                    CollegeDepartment::query()->firstOrCreate(
                        ['college_id' => $college->id, 'department_code' => $fallback],
                    );
                }
            });

        try {
            BranchCatalog::instance()->flush();
        } catch (\Throwable) {
            // Cache flush is best-effort during offline seeding.
        }
    }
}
