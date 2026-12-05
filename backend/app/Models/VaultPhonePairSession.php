<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class VaultPhonePairSession extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_CONNECTED = 'connected';

    public const STATUS_DISCONNECTED = 'disconnected';

    public const STATUS_EXPIRED = 'expired';

    public const STATUS_COMPLETED = 'completed';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_CONNECTED,
        self::STATUS_DISCONNECTED,
        self::STATUS_EXPIRED,
        self::STATUS_COMPLETED,
    ];

    protected $fillable = [
        'user_id',
        'interview_id',
        'interview_session_id',
        'pair_token',
        'pair_code',
        'status',
        'camera_label',
        'device_meta',
        'connected_at',
        'last_heartbeat_at',
        'last_capture_at',
        'scheduled_count',
        'suspicious_count',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'device_meta' => 'array',
            'connected_at' => 'datetime',
            'last_heartbeat_at' => 'datetime',
            'last_capture_at' => 'datetime',
            'expires_at' => 'datetime',
            'scheduled_count' => 'integer',
            'suspicious_count' => 'integer',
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

    public function photos(): HasMany
    {
        return $this->hasMany(VaultProctoringPhoto::class, 'phone_pair_session_id');
    }

    public function isLive(int $staleSeconds = 35): bool
    {
        if ($this->status !== self::STATUS_CONNECTED) {
            return false;
        }
        if ($this->expires_at && $this->expires_at->isPast()) {
            return false;
        }

        return $this->last_heartbeat_at !== null && $this->last_heartbeat_at->gte(now()->subSeconds($staleSeconds));
    }

    /**
     * Whether the linked Vault interview session has completed, been forfeited, or been proctoring-locked.
     */
    public function linkedSessionHasEnded(): bool
    {
        $session = $this->interviewSession()->with('proctoringSession')->first();
        if ($session === null) {
            $session = InterviewSession::with('proctoringSession')
                ->where('interview_id', $this->interview_id)
                ->where('user_id', $this->user_id)
                ->latest('id')
                ->first();
        }

        if ($session === null) {
            return false;
        }

        return $session->status === InterviewSession::STATUS_COMPLETED
            || ($session->proctoringSession !== null && $session->proctoringSession->isLocked());
    }

    /**
     * Immediately expire all active/pending QR pairing sessions for an interview session and clear transient cache keys.
     */
    public static function expireAllForInterview(
        ?int $interviewSessionId = null,
        ?int $userId = null,
        ?int $interviewId = null,
    ): int {
        if ($interviewSessionId === null && ($userId === null || $interviewId === null)) {
            return 0;
        }

        $query = self::query()
            ->where(function ($q) use ($interviewSessionId, $userId, $interviewId): void {
                if ($interviewSessionId !== null) {
                    $q->where('interview_session_id', $interviewSessionId);
                }
                if ($userId !== null && $interviewId !== null) {
                    $method = $interviewSessionId !== null ? 'orWhere' : 'where';
                    $q->{$method}(function ($inner) use ($userId, $interviewId): void {
                        $inner->where('user_id', $userId)->where('interview_id', $interviewId);
                    });
                }
            })
            ->whereIn('status', [
                self::STATUS_PENDING,
                self::STATUS_CONNECTED,
                self::STATUS_DISCONNECTED,
            ]);

        $pairs = (clone $query)->get(['id', 'pair_token']);
        if ($pairs->isEmpty()) {
            return 0;
        }

        $updated = $query->update([
            'status' => self::STATUS_EXPIRED,
            'expires_at' => now(),
        ]);

        foreach ($pairs as $pair) {
            self::forgetCachedSignaling($pair->pair_token);
        }

        return $updated;
    }

    public static function forgetCachedSignaling(string $pairToken): void
    {
        Cache::forget("vault_cam_preview:{$pairToken}");
        Cache::forget("vault_cam_live_bin:{$pairToken}");
        Cache::forget("vault_cam_live_seq:{$pairToken}");
        Cache::forget("vault_cam_meta:{$pairToken}");
        Cache::forget("vault_cam_owner:{$pairToken}");
        Cache::forget("vault_cam_live_phase:{$pairToken}");
        Cache::forget("vault_cam_preview_req:{$pairToken}");
        Cache::forget("vault_cam_cmd:{$pairToken}");
        Cache::forget("vault_cam_rtc:{$pairToken}:desktop");
        Cache::forget("vault_cam_rtc:{$pairToken}:phone");
        Cache::forget("vault_cam_rtc:{$pairToken}:offer");
        Cache::forget("vault_cam_rtc:{$pairToken}:answer");
        Cache::forget("vault_cam_rtc:{$pairToken}:ice_desktop");
        Cache::forget("vault_cam_rtc:{$pairToken}:ice_phone");
    }
}
