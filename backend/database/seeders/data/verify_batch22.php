<?php

require __DIR__ . '/../../../vendor/autoload.php';
$app = require __DIR__ . '/../../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Problem;
use App\Services\ProblemCodeGenerator\HarnessGenerator;
use App\Services\ProblemCodeGenerator\StarterCodeGenerator;

$totalProblems = Problem::count();
$starterGen = app(StarterCodeGenerator::class);
$harnessGen = app(HarnessGenerator::class);
$langs = ['python', 'java', 'cpp', 'javascript'];

$batchProblems = Problem::with(['testCases' => fn ($q) => $q->orderBy('display_order')])
    ->whereBetween('display_order', [2106, 2205])
    ->orderBy('display_order')
    ->get();

echo "Total DB problems: {$totalProblems}\n";
echo "Batch 22 problems (2106-2205): {$batchProblems->count()}\n";

if ($batchProblems->count() !== 100) {
    fwrite(STDERR, "ERROR: Expected 100 batch 22 problems!\n");
    exit(1);
}

// Verify zero duplicate slugs/titles across the entire table
$slugCount = Problem::distinct('slug')->count('slug');
if ($slugCount !== $totalProblems) {
    fwrite(STDERR, "ERROR: Duplicate slugs detected ({$slugCount} distinct out of {$totalProblems})!\n");
    exit(1);
}

$minTc = PHP_INT_MAX;
$maxTc = 0;
$totalTc = 0;
$failures = [];

foreach ($batchProblems as $p) {
    $tcCount = $p->testCases->count();
    $sampleCount = $p->testCases->where('is_sample', true)->count();
    $minTc = min($minTc, $tcCount);
    $maxTc = max($maxTc, $tcCount);
    $totalTc += $tcCount;

    if ($tcCount < 10) {
        $failures[] = "{$p->slug}: only {$tcCount} test cases";
    }
    if ($sampleCount < 2) {
        $failures[] = "{$p->slug}: only {$sampleCount} sample cases";
    }

    foreach ($langs as $lang) {
        try {
            $starter = $starterGen->generate($p, $lang);
            $harness = $harnessGen->generate($p, $lang, $p->testCases);
            if (trim($starter) === '' || trim($harness) === '') {
                $failures[] = "{$p->slug} [{$lang}]: empty starter or harness";
            }
        } catch (Throwable $e) {
            $failures[] = "{$p->slug} [{$lang}]: {$e->getMessage()}";
        }
    }
}

echo "Batch 22 total test cases: {$totalTc} (min={$minTc}, max={$maxTc})\n";
if ($failures !== []) {
    echo "Failures (" . count($failures) . "):\n";
    foreach (array_slice($failures, 0, 20) as $f) {
        echo "  - {$f}\n";
    }
    exit(1);
}

echo "ALL 100 BATCH 22 PROBLEMS VERIFIED ACROSS ALL 4 LANGUAGES!\n";
