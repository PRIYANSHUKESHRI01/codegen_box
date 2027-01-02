<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * Dedicated idempotent entry point for seeding Accenture's 5 year-wise PYQ Paper Sets
 * (Set 1 · 2025 through Set 5 · 2021) across Cognitive & Technical, Coding, Communication,
 * and Technical & Soft Skills Interview rounds.
 */
class AccenturePaperSetsSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(AccenturePlacementSeeder::class);
    }
}
