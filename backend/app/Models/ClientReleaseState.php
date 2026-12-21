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
        'updated_by',
    ];

    protected $casts = [
        'cache_epoch' => 'integer',
        'force_logout_epoch' => 'integer',
    ];

    public function updatedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
