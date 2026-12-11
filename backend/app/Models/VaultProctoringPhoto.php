<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VaultProctoringPhoto extends Model
{
    public const SOURCE_FRONT_WEBCAM = 'front_webcam';

    public const SOURCE_BACK_PHONE = 'back_phone';

    public const SOURCES = [
        self::SOURCE_FRONT_WEBCAM,
        self::SOURCE_BACK_PHONE,
    ];

    public const TRIGGER_SCHEDULED = 'scheduled';

    public const TRIGGER_SUSPICIOUS = 'suspicious';

    public const TRIGGERS = [
        self::TRIGGER_SCHEDULED,
        self::TRIGGER_SUSPICIOUS,
    ];

    protected $fillable = [
        'user_id',
        'surface',
        'interview_id',
        'interview_session_id',
        'soft_skill_session_id',
        'contest_participant_id',
        'integrity_session_id',
        'phone_pair_session_id',
        'camera_source',
        'capture_trigger',
        'suspicious_reason',
        'slot_index',
        'mime_type',
        'width',
        'height',
        'size_bytes',
        'sha256',
        'image_data',
        'meta',
        'captured_at',
        'expires_at',
    ];

    /** Never include raw binary image_data in JSON serializations by accident. */
    protected $hidden = ['image_data'];

    protected function casts(): array
    {
        return [
            'slot_index' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
            'size_bytes' => 'integer',
            'meta' => 'array',
            'captured_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function interview(): BelongsTo
    {
        return $this->belongsTo(Interview::class);
    }

    public function interviewSession(): BelongsTo
    {
        return $this->belongsTo(InterviewSession::class);
    }

    public function softSkillSession(): BelongsTo
    {
        return $this->belongsTo(SoftSkillSession::class);
    }

    public function contestParticipant(): BelongsTo
    {
        return $this->belongsTo(ContestParticipant::class);
    }

    public function integritySession(): BelongsTo
    {
        return $this->belongsTo(IntegritySession::class);
    }

    public function phonePairSession(): BelongsTo
    {
        return $this->belongsTo(VaultPhonePairSession::class, 'phone_pair_session_id');
    }
}
