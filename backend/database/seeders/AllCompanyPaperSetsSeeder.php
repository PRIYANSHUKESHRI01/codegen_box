<?php

namespace Database\Seeders;

use App\Models\Company;
use App\Models\Problem;
use Illuminate\Database\Seeder;

/**
 * Idempotent master seeder populating 5 year-wise PYQ Paper Sets (Set 1 · 2025 .. Set 5 · 2021)
 * across all 9 flagship campus recruitment companies (Accenture + remaining 8) and syncing their
 * company tags onto linked coding `Problem` rows for searchability.
 */
class AllCompanyPaperSetsSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            AccenturePlacementSeeder::class,
            CapgeminiPlacementSeeder::class,
            CognizantPlacementSeeder::class,
            HclTechPlacementSeeder::class,
            InfosysPlacementSeeder::class,
            LtiMindtreePlacementSeeder::class,
            TcsPlacementSeeder::class,
            TechMahindraPlacementSeeder::class,
            WiproPlacementSeeder::class,
        ]);

        // Also ensure every recommended DSA problem carries its company's canonical search tag.
        $companies = Company::where('is_active', true)->with('recommendedProblems')->get();
        $dirty = false;
        foreach ($companies as $company) {
            $slugs = $company->recommendedProblems->pluck('problem_slug')->filter()->unique()->all();
            if ($slugs === []) {
                continue;
            }
            $canonical = $company->slug === 'tcs-digital' ? 'TCS' : $company->name;
            foreach (Problem::whereIn('slug', $slugs)->get() as $problem) {
                $existing = is_array($problem->companies) ? $problem->companies : [];
                $lower = array_map(fn ($v) => strtolower(trim((string) $v)), $existing);
                if (! in_array(strtolower($canonical), $lower, true)) {
                    $existing[] = $canonical;
                    $problem->companies = array_values($existing);
                    $problem->save();
                    $dirty = true;
                }
            }
        }
        if ($dirty) {
            Problem::flushCatalogCache();
        }
    }
}
