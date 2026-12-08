<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CampusDriveRegistration extends Model
{
    protected $fillable = [
        'campus_drive_id',
        'user_id',
        'registered_at',
    ];

    protected function casts(): array
    {
        return [
            'registered_at' => 'datetime',
        ];
    }

    public function drive(): BelongsTo
    {
        return $this->belongsTo(CampusDrive::class, 'campus_drive_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
