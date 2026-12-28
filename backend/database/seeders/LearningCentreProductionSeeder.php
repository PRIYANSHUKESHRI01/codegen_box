<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * Convenience production seeder for AWS deployments: runs all Learning Centre
 * content-bank seeders idempotently in a single artisan command:
 *   php artisan db:seed --class=LearningCentreProductionSeeder --force
 */
class LearningCentreProductionSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            SpeakingPromptSeeder::class,
            ListeningLessonSeeder::class,
            VocabularyWordSeeder::class,
            LearningStudioTemplateSeeder::class,
        ]);
    }
}
