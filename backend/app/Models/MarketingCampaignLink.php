<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class MarketingCampaignLink extends Model
{
    protected $fillable = [
        'campaign_id',
        'link_token',
        'original_url',
        'label',
        'total_clicks',
        'unique_clicks',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $link) {
            if (empty($link->link_token)) {
                $link->link_token = Str::random(24);
            }
        });
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(MarketingCampaign::class, 'campaign_id');
    }
}
