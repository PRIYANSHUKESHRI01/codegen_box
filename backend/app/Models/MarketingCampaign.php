<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class MarketingCampaign extends Model
{
    public const STATUS_DRAFT = 'draft';

    public const STATUS_SCHEDULED = 'scheduled';

    public const STATUS_SENDING = 'sending';

    public const STATUS_SENT = 'sent';

    public const STATUS_PAUSED = 'paused';

    public const STATUS_FAILED = 'failed';

    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_SCHEDULED,
        self::STATUS_SENDING,
        self::STATUS_SENT,
        self::STATUS_PAUSED,
        self::STATUS_FAILED,
    ];

    public const AUDIENCE_DIRECT_LEADS = 'direct_leads';

    public const AUDIENCE_ENQUIRIES = 'enquiries';

    public const AUDIENCE_NEWSLETTER = 'newsletter';

    public const AUDIENCE_MANUAL_LIST = 'manual_list';

    public const AUDIENCE_TYPES = [
        self::AUDIENCE_DIRECT_LEADS,
        self::AUDIENCE_ENQUIRIES,
        self::AUDIENCE_NEWSLETTER,
        self::AUDIENCE_MANUAL_LIST,
    ];

    protected $fillable = [
        'public_uid',
        'created_by',
        'template_id',
        'name',
        'subject',
        'preview_text',
        'from_name',
        'reply_to',
        'body_html',
        'cta_label',
        'cta_url',
        'audience_type',
        'audience_filters',
        'status',
        'scheduled_at',
        'started_at',
        'completed_at',
        'total_recipients',
        'sent_count',
        'failed_count',
        'skipped_opt_out_count',
        'unique_opens_count',
        'total_opens_count',
        'unique_clicks_count',
        'total_clicks_count',
        'unsubscribe_count',
        'last_event_at',
    ];

    protected function casts(): array
    {
        return [
            'audience_filters' => 'array',
            'scheduled_at' => 'datetime',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'last_event_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $campaign) {
            if (empty($campaign->public_uid)) {
                $campaign->public_uid = (string) Str::uuid();
            }
        });
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(MarketingEmailTemplate::class, 'template_id');
    }

    public function recipients(): HasMany
    {
        return $this->hasMany(MarketingCampaignRecipient::class, 'campaign_id');
    }

    public function links(): HasMany
    {
        return $this->hasMany(MarketingCampaignLink::class, 'campaign_id');
    }

    public function events(): HasMany
    {
        return $this->hasMany(MarketingCampaignEvent::class, 'campaign_id');
    }

    public function openRate(): float
    {
        return $this->sent_count > 0 ? round(($this->unique_opens_count / $this->sent_count) * 100, 1) : 0.0;
    }

    public function clickRate(): float
    {
        return $this->sent_count > 0 ? round(($this->unique_clicks_count / $this->sent_count) * 100, 1) : 0.0;
    }

    public function clickToOpenRate(): float
    {
        return $this->unique_opens_count > 0 ? round(($this->unique_clicks_count / $this->unique_opens_count) * 100, 1) : 0.0;
    }
}
