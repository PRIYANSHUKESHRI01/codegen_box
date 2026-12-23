<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CampusPartner extends Model
{
    protected $fillable = [
        'college_id',
        'slug',
        'name',
        'short_code',
        'city',
        'state',
        'address',
        'collaboration_summary',
        'website',
        'logo_url',
        'logo_wide',
        'gallery_photos',
        'is_mou',
        'is_visible',
        'show_on_landing',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'logo_wide' => 'boolean',
            'gallery_photos' => 'array',
            'is_mou' => 'boolean',
            'is_visible' => 'boolean',
            'show_on_landing' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function college(): BelongsTo
    {
        return $this->belongsTo(College::class);
    }
}
