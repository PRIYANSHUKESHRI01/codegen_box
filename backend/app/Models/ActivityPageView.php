<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One screen opened inside a visit: how long it was looked at and how far it was scrolled. */
class ActivityPageView extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'visit_id', 'user_id', 'college_id', 'seq', 'path', 'section', 'prev_path',
        'entered_at', 'active_seconds', 'max_scroll', 'is_exit', 'quick_back', 'rage_clicks', 'leaving_reported',
    ];

    protected function casts(): array
    {
        return [
            'entered_at' => 'datetime',
            'is_exit' => 'boolean',
            'quick_back' => 'boolean',
            'leaving_reported' => 'boolean',
        ];
    }

    public function visit(): BelongsTo
    {
        return $this->belongsTo(ActivityVisit::class, 'visit_id');
    }
}
