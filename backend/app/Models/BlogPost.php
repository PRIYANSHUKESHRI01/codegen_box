<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class BlogPost extends Model
{
    public const STATUS_DRAFT = 'draft';

    public const STATUS_PENDING_REVIEW = 'pending_review';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_ARCHIVED = 'archived';

    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_PENDING_REVIEW,
        self::STATUS_PUBLISHED,
        self::STATUS_ARCHIVED,
    ];

    public const CTA_TYPES = ['practice', 'colleges', 'vault', 'pricing'];

    protected $fillable = [
        'category_id',
        'author_id',
        'approved_by',
        'title',
        'slug',
        'excerpt',
        'content',
        'cover_image_url',
        'cover_alt',
        'status',
        'is_featured',
        'tags',
        'seo_title',
        'seo_description',
        'seo_keywords',
        'canonical_url',
        'cta_type',
        'reading_time_minutes',
        'views_count',
        'shares_count',
        'review_notes',
        'published_at',
    ];

    protected function casts(): array
    {
        return [
            'is_featured' => 'boolean',
            'tags' => 'array',
            'reading_time_minutes' => 'integer',
            'views_count' => 'integer',
            'shares_count' => 'integer',
            'published_at' => 'datetime',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(BlogCategory::class, 'category_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PUBLISHED)
            ->whereNotNull('published_at');
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }

    public static function estimateReadingTimeMinutes(string $content): int
    {
        $words = str_word_count(strip_tags($content));

        return max(1, (int) ceil($words / 200));
    }

    public static function uniqueSlug(string $titleOrSlug, ?int $ignoreId = null): string
    {
        $base = Str::slug($titleOrSlug) ?: 'post';
        $slug = $base;
        $suffix = 2;

        while (self::query()
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->where('slug', $slug)
            ->exists()) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }

    protected static function booted(): void
    {
        $flush = static function (self $post): void {
            Cache::forget('public:blog:categories:v1');
            Cache::forget('public:blog:sitemap:v1');
            Cache::forget('public:blog:rss:v1');
            Cache::forget("public:blog:post:{$post->slug}");
        };

        static::saved($flush);
        static::deleted($flush);
    }
}
