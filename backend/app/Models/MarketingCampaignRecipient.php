<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class MarketingCampaignRecipient extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_QUEUED = 'queued';

    public const STATUS_SENT = 'sent';

    public const STATUS_FAILED = 'failed';

    public const STATUS_SKIPPED_UNSUBSCRIBED = 'skipped_unsubscribed';

    protected $fillable = [
        'campaign_id',
        'recipient_type',
        'recipient_id',
        'email',
        'name',
        'tracking_token',
        'status',
        'sent_at',
        'failed_at',
        'error_message',
        'open_count',
        'first_opened_at',
        'last_opened_at',
        'click_count',
        'first_clicked_at',
        'last_clicked_at',
        'unsubscribed_at',
        'user_agent',
        'last_ip',
    ];

    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
            'failed_at' => 'datetime',
            'first_opened_at' => 'datetime',
            'last_opened_at' => 'datetime',
            'first_clicked_at' => 'datetime',
            'last_clicked_at' => 'datetime',
            'unsubscribed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $recipient) {
            if (empty($recipient->tracking_token)) {
                $recipient->tracking_token = Str::random(40);
            }
        });
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(MarketingCampaign::class, 'campaign_id');
    }

    public function events(): HasMany
    {
        return $this->hasMany(MarketingCampaignEvent::class, 'recipient_id');
    }
}
