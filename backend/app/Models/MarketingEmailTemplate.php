<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MarketingEmailTemplate extends Model
{
    public const CATEGORY_NURTURE = 'nurture';

    public const CATEGORY_PRODUCT_LAUNCH = 'product_launch';

    public const CATEGORY_CAMPUS_OUTREACH = 'campus_outreach';

    public const CATEGORY_RECRUITER_PITCH = 'recruiter_pitch';

    public const CATEGORY_NEWSLETTER = 'newsletter';

    public const CATEGORY_WINBACK = 'winback';

    public const CATEGORY_CUSTOM = 'custom';

    public const CATEGORIES = [
        self::CATEGORY_NURTURE,
        self::CATEGORY_PRODUCT_LAUNCH,
        self::CATEGORY_CAMPUS_OUTREACH,
        self::CATEGORY_RECRUITER_PITCH,
        self::CATEGORY_NEWSLETTER,
        self::CATEGORY_WINBACK,
        self::CATEGORY_CUSTOM,
    ];

    protected $fillable = [
        'created_by',
        'name',
        'slug',
        'category',
        'subject',
        'preview_text',
        'body_html',
        'cta_label',
        'cta_url',
        'is_system',
    ];

    protected function casts(): array
    {
        return [
            'is_system' => 'boolean',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
