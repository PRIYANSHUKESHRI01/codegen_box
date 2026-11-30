<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Mirrors ProctoringSession — see the creating migration's docblock. */
class InterviewProctoringSession extends Model
{
    public const STATUS_ACTIVE = 'active';

    public const STATUS_LOCKED = 'locked';

    public const STATUS_COMPLETED = 'completed';

    public const STATUSES = [self::STATUS_ACTIVE, self::STATUS_LOCKED, self::STATUS_COMPLETED];

    protected $fillable = [
        'interview_session_id',
        'status',
        'consented_at',
        'violation_count',
        'locked_at',
        'completed_at',
        'device_info',
        'identity_photo_path',
        'identity_photo_captured_at',
    ];

    protected function casts(): array
    {
        return [
            'consented_at' => 'datetime',
            'violation_count' => 'integer',
            'locked_at' => 'datetime',
            'completed_at' => 'datetime',
            'device_info' => 'array',
            'identity_photo_captured_at' => 'datetime',
        ];
    }

    public function interviewSession(): BelongsTo
    {
        return $this->belongsTo(InterviewSession::class);
    }

    public function violations(): HasMany
    {
        return $this->hasMany(InterviewProctoringViolation::class);
    }

    public function isLocked(): bool
    {
        return $this->status === self::STATUS_LOCKED;
    }
}
