<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MarketingCampaignEvent extends Model
{
    public $timestamps = false;

    public const TYPE_SENT = 'sent';

    public const TYPE_FAILED = 'failed';

    public const TYPE_OPEN = 'open';

    public const TYPE_CLICK = 'click';

    public const TYPE_UNSUBSCRIBE = 'unsubscribe';

    protected $fillable = [
        'campaign_id',
        'recipient_id',
        'link_id',
        'event_type',
        'ip_address',
        'user_agent',
        'meta',
        'occurred_at',
    ];

    protected function casts(): array
    {
        return [
            'meta' => 'array',
            'occurred_at' => 'datetime',
        ];
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(MarketingCampaign::class, 'campaign_id');
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(MarketingCampaignRecipient::class, 'recipient_id');
    }

    public function link(): BelongsTo
    {
        return $this->belongsTo(MarketingCampaignLink::class, 'link_id');
    }
}
