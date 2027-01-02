<?php

namespace Database\Seeders\Concerns;

use App\Models\Company;
use App\Models\CompanyPrepQuestion;
use App\Models\Problem;
use RuntimeException;

trait SeedsCompanyPrepQuestions
{
    /**
     * Load and idempotently upsert a company's prep questions JSON (including year-wise paper sets),
     * and ensure linked AptRun coding Problems carry this company's canonical name in `companies`.
     */
    protected function seedPrepQuestionsFromJson(Company $company, string $filename): void
    {
        $path = database_path('data/' . $filename);
        if (! file_exists($path)) {
            $path = __DIR__ . '/../../data/' . $filename;
        }

        if (! file_exists($path)) {
            throw new RuntimeException(static::class . ": missing data file at {$path}");
        }

        $questions = json_decode(file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
        $linkedSlugs = [];

        foreach ($questions as $q) {
            if (! empty($q['problem_slug'])) {
                $linkedSlugs[] = (string) $q['problem_slug'];
            }

            CompanyPrepQuestion::updateOrCreate(
                [
                    'company_id' => $company->id,
                    'asked_year' => $q['asked_year'],
                    'question' => $q['question'],
                ],
                [
                    'set_number' => $q['set_number'] ?? 1,
                    'set_label' => $q['set_label'] ?? null,
                    'category' => $q['category'],
                    'round_name' => $q['round_name'],
                    'problem_slug' => $q['problem_slug'] ?? null,
                    'answer_notes' => $q['answer_notes'] ?? null,
                    'display_order' => $q['display_order'] ?? 0,
                ]
            );
        }

        $this->syncCompanyTagToProblems($company, $linkedSlugs);
    }

    /**
     * Ensure every Problem linked by a company's Coding PYQs / Recommended DSA includes this company in `companies`.
     *
     * @param  list<string>  $slugs
     */
    protected function syncCompanyTagToProblems(Company $company, array $slugs): void
    {
        $uniqueSlugs = array_values(array_unique(array_filter($slugs)));
        if ($uniqueSlugs === []) {
            return;
        }

        $canonicalTag = $company->slug === 'tcs-digital' ? 'TCS' : $company->name;
        $updated = false;

        $problems = Problem::whereIn('slug', $uniqueSlugs)->get();
        foreach ($problems as $problem) {
            $existing = is_array($problem->companies) ? $problem->companies : [];
            $lowerSet = array_map(fn ($v) => strtolower(trim((string) $v)), $existing);
            if (! in_array(strtolower($canonicalTag), $lowerSet, true)) {
                $existing[] = $canonicalTag;
                $problem->companies = array_values($existing);
                $problem->save();
                $updated = true;
            }
        }

        if ($updated) {
            Problem::flushCatalogCache();
        }
    }
}
