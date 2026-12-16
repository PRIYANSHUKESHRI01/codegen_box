<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Persisted state & configuration for a landing-page festival theme (config/festivals.php).
 * Managed through App\Services\FestivalService.
 */
class Festival extends Model
{
    protected $fillable = [
        'key',
        'name',
        'is_active',
        'config',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'config' => 'array',
        ];
    }

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
