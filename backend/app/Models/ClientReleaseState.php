<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClientReleaseState extends Model
{
    protected $fillable = [
        'id',
        'cache_epoch',
        'force_logout_epoch',
        'notice',
        'workspace_live',
        'workspace_launch_date',
        'updated_by',
    ];

    protected $casts = [
        'cache_epoch' => 'integer',
        'force_logout_epoch' => 'integer',
        'workspace_live' => 'boolean',
        'workspace_launch_date' => 'date:Y-m-d',
    ];

    public function updatedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
