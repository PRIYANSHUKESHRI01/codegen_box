<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class Problem extends Model
{
    use HasFactory;

    private const CACHE_DIFFICULTY_TOTALS = 'problems:difficulty-totals:v1';

    private const CACHE_TAGS_CATALOG = 'problems:tags-catalog:v1';

    private const CACHE_READINESS_CATALOG = 'problems:readiness-catalog:v1';

    private const CACHE_INDEX_CATALOG = 'problems:index-catalog:v2';

    private const CATALOG_TTL_SECONDS = 3600;

    protected static function booted(): void
    {
        $flush = static fn (Problem $p) => self::flushCatalogCache($p->id);
        static::saved($flush);
        static::deleted($flush);
    }

    /** Whether SQL-problem columns exist on `problems` (safe when code deploys ahead of `migrate`); only positive answers are memoized. */
    public static function hasSqlColumns(): bool
    {
        static $present = false;

        return $present || ($present = Schema::hasColumn('problems', 'problem_type'));
    }

    /** Whether ownership/visibility columns exist on `problems` (safe when code deploys ahead of `migrate`); only positive answers are memoized. */
    public static function hasOwnershipColumns(): bool
    {
        static $present = false;

        return $present || ($present = Schema::hasColumn('problems', 'is_public') && Schema::hasColumn('problems', 'created_by_college_id'));
    }

    /**
     * Column list safe to eager-load on `ContestProblem::problem` regardless of whether
     * SQL/ownership migrations have already run on the target database.
     *
     * @return list<string>
     */
    public static function contestSummaryColumns(bool $includeOwnership = true): array
    {
        $columns = ['id', 'slug', 'title', 'difficulty'];
        if (self::hasSqlColumns()) {
            $columns[] = 'problem_type';
        }
        if ($includeOwnership && self::hasOwnershipColumns()) {
            $columns[] = 'is_public';
            $columns[] = 'created_by_college_id';
        }

        return $columns;
    }

    public static function contestSummaryRelation(bool $includeOwnership = true): string
    {
        return 'problem:'.implode(',', self::contestSummaryColumns($includeOwnership));
    }

    private static function applyPublicPracticeScope(QueryBuilder $query): QueryBuilder
    {
        if (! self::hasOwnershipColumns()) {
            return $query;
        }

        return $query
            ->where(function (QueryBuilder $pub): void {
                $pub->where('is_public', true)->orWhereNull('is_public');
            })
            ->whereNull('created_by_college_id');
    }

    public static function flushCatalogCache(?int $problemId = null): void
    {
        Cache::forget(self::CACHE_DIFFICULTY_TOTALS);
        Cache::forget(self::CACHE_TAGS_CATALOG);
        Cache::forget(self::CACHE_READINESS_CATALOG);
        Cache::forget(self::CACHE_INDEX_CATALOG);
        foreach (['00', '01', '10', '11'] as $suffix) {
            Cache::forget(self::CACHE_INDEX_CATALOG.':'.$suffix);
        }
        if ($problemId !== null) {
            Cache::forget("problems:meta:v1:{$problemId}");
            Cache::forget("problems:cases:run:{$problemId}");
            Cache::forget("problems:cases:submit:{$problemId}");
            Cache::forget("judge:testset:{$problemId}");
            Cache::forget("judge:testset:run:{$problemId}");
            Cache::forget("judge:testset:submit:{$problemId}");
            Cache::forget("judge:casecounts:{$problemId}");
        }
    }

    /** @return array<string, int> difficulty => count */
    public static function difficultyTotals(): array
    {
        return Cache::remember(self::CACHE_DIFFICULTY_TOTALS, self::CATALOG_TTL_SECONDS, function () {
            return self::applyPublicPracticeScope(DB::table('problems'))
                ->select('difficulty')
                ->selectRaw('COUNT(*) as total')
                ->groupBy('difficulty')
                ->pluck('total', 'difficulty')
                ->map(fn ($v) => (int) $v)
                ->all();
        });
    }

    /** @return array{tags_by_id: array<int, list<string>>, tag_totals: array<string, int>} */
    public static function tagsCatalog(): array
    {
        return Cache::remember(self::CACHE_TAGS_CATALOG, self::CATALOG_TTL_SECONDS, function () {
            $tagsById = [];
            $tagTotals = [];

            foreach (self::applyPublicPracticeScope(DB::table('problems'))->select(['id', 'tags'])->cursor() as $row) {
                $tags = is_string($row->tags) ? (json_decode($row->tags, true) ?? []) : [];
                $tagsById[(int) $row->id] = $tags;
                foreach ($tags as $tag) {
                    $tagTotals[$tag] = ($tagTotals[$tag] ?? 0) + 1;
                }
            }

            return ['tags_by_id' => $tagsById, 'tag_totals' => $tagTotals];
        });
    }

    /** @return array{totals: array<string, int>, difficulty: array<int, string>, tags: array<int, list<string>>, tag_count: int} */
    public static function readinessCatalog(): array
    {
        return Cache::remember(self::CACHE_READINESS_CATALOG, self::CATALOG_TTL_SECONDS, function () {
            $totals = [];
            $difficulty = [];
            $tags = [];
            $allTags = [];

            foreach (self::applyPublicPracticeScope(DB::table('problems'))->select(['id', 'difficulty', 'tags'])->cursor() as $row) {
                $id = (int) $row->id;
                $diff = (string) $row->difficulty;
                $rowTags = is_string($row->tags) ? (json_decode($row->tags, true) ?? []) : [];

                $totals[$diff] = ($totals[$diff] ?? 0) + 1;
                $difficulty[$id] = $diff;
                $tags[$id] = $rowTags;
                foreach ($rowTags as $tag) {
                    $allTags[$tag] = true;
                }
            }

            return [
                'totals' => $totals,
                'difficulty' => $difficulty,
                'tags' => $tags,
                'tag_count' => count($allTags),
            ];
        });
    }

    /** @return list<array<string, mixed>> */
    public static function indexCatalog(): array
    {
        $hasSql = self::hasSqlColumns();
        $hasOwnership = self::hasOwnershipColumns();
        $cacheKey = self::CACHE_INDEX_CATALOG.':'.($hasSql ? '1' : '0').($hasOwnership ? '1' : '0');

        return Cache::remember($cacheKey, self::CATALOG_TTL_SECONDS, function () use ($hasSql) {
            $out = [];
            $hasProvenance = Schema::hasColumn('problems', 'upload_batch_id');
            $columns = ['id', 'slug', 'title', 'difficulty', 'tags', 'companies', 'acceptance_rate', 'total_submissions', 'display_order'];
            if ($hasSql) {
                $columns[] = 'problem_type';
            }
            if ($hasProvenance) {
                $columns[] = 'source_origin';
                $columns[] = 'upload_batch_id';
            }

            $rows = self::applyPublicPracticeScope(DB::table('problems'))
                ->orderBy('display_order')
                ->orderBy('id')
                ->get($columns);

            $batchTags = $hasProvenance ? self::batchTagsForProblemRows($rows) : [];

            foreach ($rows as $row) {
                $item = self::formatCatalogRow($row);
                if ($hasProvenance && ($row->upload_batch_id ?? null) !== null && isset($batchTags[(int) $row->upload_batch_id])) {
                    $item['uploaded_by'] = $batchTags[(int) $row->upload_batch_id];
                    $item['source_origin'] = $row->source_origin ?? self::SOURCE_TEMPLATE_UPLOAD;
                }
                $out[] = $item;
            }

            return $out;
        });
    }

    /**
     * Catalog visible to a College TPO: all public platform problems PLUS custom
     * problems authored by that college (marked with `is_custom = true`).
     *
     * @return list<array<string, mixed>>
     */
    public static function catalogForCollege(int $collegeId): array
    {
        $hasSql = self::hasSqlColumns();
        $hasOwnership = self::hasOwnershipColumns();
        $hasProvenance = Schema::hasColumn('problems', 'upload_batch_id');

        $columns = [
            'id',
            'slug',
            'title',
            'difficulty',
            'tags',
            'companies',
            'acceptance_rate',
            'total_submissions',
            'display_order',
        ];
        if ($hasSql) {
            $columns[] = 'problem_type';
        }
        if ($hasOwnership) {
            $columns[] = 'is_public';
            $columns[] = 'created_by_college_id';
        }
        if ($hasProvenance) {
            $columns[] = 'source_origin';
            $columns[] = 'upload_batch_id';
        }

        $query = DB::table('problems');
        if ($hasOwnership) {
            $query->where(function ($q) use ($collegeId) {
                $q->where(function ($pub) {
                    $pub->where(function ($w) {
                        $w->where('is_public', true)->orWhereNull('is_public');
                    })->whereNull('created_by_college_id');
                })->orWhere('created_by_college_id', $collegeId);
            })->orderByRaw('CASE WHEN created_by_college_id = ? THEN 0 ELSE 1 END', [$collegeId]);
        }

        $rows = $query->orderByDesc('id')->get($columns);
        $batchTags = $hasProvenance ? self::batchTagsForProblemRows($rows) : [];

        $out = [];
        foreach ($rows as $row) {
            $item = self::formatCatalogRow($row);
            $item['is_public'] = $hasOwnership ? (bool) ($row->is_public ?? true) : true;
            $item['is_custom'] = $hasOwnership && $row->created_by_college_id !== null && (int) $row->created_by_college_id === $collegeId;
            if ($hasProvenance && ($row->upload_batch_id ?? null) !== null && isset($batchTags[(int) $row->upload_batch_id])) {
                $item['uploaded_by'] = $batchTags[(int) $row->upload_batch_id];
                $item['source_origin'] = $row->source_origin ?? self::SOURCE_TEMPLATE_UPLOAD;
            }
            $out[] = $item;
        }

        return $out;
    }

    /**
     * @param  iterable<int, object>  $rows
     * @return array<int, array<string, mixed>>
     */
    private static function batchTagsForProblemRows(iterable $rows): array
    {
        if (! Schema::hasTable('question_upload_batches')) {
            return [];
        }

        $batchIds = [];
        foreach ($rows as $row) {
            if (($row->upload_batch_id ?? null) !== null) {
                $batchIds[] = (int) $row->upload_batch_id;
            }
        }
        $batchIds = array_values(array_unique(array_filter($batchIds)));
        if ($batchIds === []) {
            return [];
        }

        return QuestionUploadBatch::query()
            ->with(['college:id,name,short_code', 'uploader:id,name,role'])
            ->whereIn('id', $batchIds)
            ->get()
            ->mapWithKeys(fn (QuestionUploadBatch $b) => [$b->id => $b->attributionTag()])
            ->filter()
            ->all();
    }

    /** @return array<string, mixed> */
    private static function formatCatalogRow(object $row): array
    {
        return [
            'id' => (int) $row->id,
            'slug' => $row->slug,
            'title' => $row->title,
            'difficulty' => $row->difficulty,
            'problem_type' => ($row->problem_type ?? null) ?: self::TYPE_CODING,
            'tags' => is_string($row->tags) ? (json_decode($row->tags, true) ?? []) : [],
            'companies' => is_string($row->companies) ? json_decode($row->companies, true) : null,
            'acceptance_rate' => $row->acceptance_rate !== null ? number_format((float) $row->acceptance_rate, 2, '.', '') : null,
            'total_submissions' => $row->total_submissions !== null ? (int) $row->total_submissions : 0,
            'serial_number' => ((int) $row->display_order) + 100,
        ];
    }

    public const TYPE_CODING = 'coding';

    public const TYPE_SQL = 'sql';

    public const PROBLEM_TYPES = [
        self::TYPE_CODING,
        self::TYPE_SQL,
    ];

    public const DIFFICULTY_EASY = 'easy';

    public const DIFFICULTY_MEDIUM = 'medium';

    public const DIFFICULTY_HARD = 'hard';

    public const DIFFICULTIES = [
        self::DIFFICULTY_EASY,
        self::DIFFICULTY_MEDIUM,
        self::DIFFICULTY_HARD,
    ];

    public const COMPARISON_EXACT = 'exact';

    public const COMPARISON_UNORDERED = 'unordered';

    public const COMPARISON_FLOAT_TOLERANCE = 'float_tolerance';

    public const COMPARISON_MODES = [
        self::COMPARISON_EXACT,
        self::COMPARISON_UNORDERED,
        self::COMPARISON_FLOAT_TOLERANCE,
    ];

    public const SOURCE_BANK = 'bank';

    public const SOURCE_TEMPLATE_UPLOAD = 'template_upload';

    public const SOURCE_MANUAL = 'manual';

    protected $fillable = [
        'slug',
        'title',
        'difficulty',
        'problem_type',
        'is_public',
        'source_origin',
        'upload_batch_id',
        'created_by_user_id',
        'created_by_college_id',
        'tags',
        'companies',
        'description',
        'sql_schema',
        'sql_dialect',
        'sql_starter_query',
        'sql_order_sensitive',
        'function_name',
        'params',
        'return_type',
        'comparison_mode',
        'comparison_epsilon',
        'constraints',
        'hints',
        'acceptance_rate',
        'total_submissions',
        'display_order',
    ];

    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'companies' => 'array',
            'params' => 'array',
            'is_public' => 'boolean',
            'sql_order_sensitive' => 'boolean',
            'comparison_epsilon' => 'decimal:8',
            'constraints' => 'array',
            'hints' => 'array',
            'acceptance_rate' => 'decimal:2',
            'total_submissions' => 'integer',
            'display_order' => 'integer',
        ];
    }

    public function isSql(): bool
    {
        return ($this->problem_type ?? self::TYPE_CODING) === self::TYPE_SQL;
    }

    public function isPublicPractice(): bool
    {
        return ($this->is_public ?? true) && $this->created_by_college_id === null;
    }

    /** Problems are looked up by slug in routes (e.g. GET /problems/two-sum), not by numeric id. */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function uploadBatch(): BelongsTo
    {
        return $this->belongsTo(QuestionUploadBatch::class, 'upload_batch_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function createdByCollege(): BelongsTo
    {
        return $this->belongsTo(College::class, 'created_by_college_id');
    }

    public function testCases(): HasMany
    {
        return $this->hasMany(ProblemTestCase::class)->orderBy('display_order');
    }

    /**
     * Cached sample test cases (up to 3) + case counts so 2,000 students opening a problem
     * simultaneously don't hammer MySQL with redundant per-request reads.
     *
     * @return array{samples: \Illuminate\Database\Eloquent\Collection<int, ProblemTestCase>, counts: array{samples: int, total: int}}
     */
    public function cachedMeta(): array
    {
        return Cache::remember("problems:meta:v1:{$this->id}", 300, fn () => [
            'samples' => $this->sampleTestCases()->take(3)->get(),
            'counts' => $this->caseCounts(),
        ]);
    }

    /**
     * How many test cases a Run (the public samples) and a Submit (all of them) will judge — what the
     * solve screen draws while the judge works, so it is the right number from the first moment even
     * when the queue is synchronous and there is no polling to learn it from. Display only.
     *
     * @return array{samples: int, total: int}
     */
    public function caseCounts(): array
    {
        $counts = $this->testCases()->reorder()->selectRaw('count(*) as total, sum(case when is_sample then 1 else 0 end) as samples')->first();

        return ['samples' => (int) ($counts->samples ?? 0), 'total' => (int) ($counts->total ?? 0)];
    }

    public function sampleTestCases(): HasMany
    {
        return $this->testCases()->where('is_sample', true);
    }

    /**
     * Real submission history — deliberately NOT the same thing as
     * `total_submissions`/`acceptance_rate` above, which are static seed
     * flavor-text values nothing in this codebase ever recalculates. Use
     * this relation (via withCount, see AdminProblemController::index())
     * whenever a real, live count is actually needed.
     */
    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }
}
