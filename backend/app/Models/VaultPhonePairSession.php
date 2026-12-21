<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class VaultPhonePairSession extends Model
{
    public const SURFACE_INTERVIEW = 'interview';

    public const SURFACE_SOFT_SKILL = 'soft_skill';

    public const SURFACE_CONTEST = 'contest';

    public const SURFACES = [
        self::SURFACE_INTERVIEW,
        self::SURFACE_SOFT_SKILL,
        self::SURFACE_CONTEST,
    ];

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
        'surface',
        'interview_id',
        'interview_session_id',
        'soft_skill_assessment_id',
        'soft_skill_session_id',
        'contest_id',
        'contest_participant_id',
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

    public function softSkillAssessment(): BelongsTo
    {
        return $this->belongsTo(SoftSkillAssessment::class);
    }

    public function softSkillSession(): BelongsTo
    {
        return $this->belongsTo(SoftSkillSession::class);
    }

    public function contest(): BelongsTo
    {
        return $this->belongsTo(Contest::class);
    }

    public function contestParticipant(): BelongsTo
    {
        return $this->belongsTo(ContestParticipant::class);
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
     * Whether the linked exam/interview session has completed or been proctoring-locked.
     */
    public function linkedSessionHasEnded(): bool
    {
        if ($this->surface === self::SURFACE_SOFT_SKILL) {
            $session = $this->softSkillSession()->with('proctoringSession')->first();
            if ($session === null && $this->soft_skill_assessment_id) {
                $session = SoftSkillSession::with('proctoringSession')
                    ->where('soft_skill_assessment_id', $this->soft_skill_assessment_id)
                    ->where('user_id', $this->user_id)
                    ->latest('id')
                    ->first();
            }

            if ($session === null) {
                return false;
            }

            return $session->isCompleted()
                || ($session->proctoringSession !== null && $session->proctoringSession->isLocked());
        }

        if ($this->surface === self::SURFACE_CONTEST) {
            $participant = $this->contestParticipant()->with('proctoringSession')->first();
            if ($participant === null && $this->contest_id) {
                $participant = ContestParticipant::with('proctoringSession')
                    ->where('contest_id', $this->contest_id)
                    ->where('user_id', $this->user_id)
                    ->latest('id')
                    ->first();
            }

            if ($participant === null) {
                return false;
            }

            $contestEnded = $participant->contest?->hasEnded() ?? false;

            return $contestEnded
                || ($participant->proctoringSession !== null
                    && ($participant->proctoringSession->isLocked()
                        || $participant->proctoringSession->status === ProctoringSession::STATUS_COMPLETED));
        }

        $session = $this->interviewSession()->with('proctoringSession')->first();
        if ($session === null && $this->interview_id) {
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
     * Immediately expire all active/pending QR pairing sessions matching an interview session or user+interview pair.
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
            });

        return self::expireMatchingPairs($query);
    }

    public static function expireAllForSoftSkillSession(
        ?int $softSkillSessionId = null,
        ?int $userId = null,
        ?int $assessmentId = null,
    ): int {
        if ($softSkillSessionId === null && ($userId === null || $assessmentId === null)) {
            return 0;
        }

        $query = self::query()
            ->where(function ($q) use ($softSkillSessionId, $userId, $assessmentId): void {
                if ($softSkillSessionId !== null) {
                    $q->where('soft_skill_session_id', $softSkillSessionId);
                }
                if ($userId !== null && $assessmentId !== null) {
                    $method = $softSkillSessionId !== null ? 'orWhere' : 'where';
                    $q->{$method}(function ($inner) use ($userId, $assessmentId): void {
                        $inner->where('user_id', $userId)->where('soft_skill_assessment_id', $assessmentId);
                    });
                }
            });

        return self::expireMatchingPairs($query);
    }

    public static function expireAllForContestParticipant(
        ?int $contestParticipantId = null,
        ?int $userId = null,
        ?int $contestId = null,
    ): int {
        if ($contestParticipantId === null && ($userId === null || $contestId === null)) {
            return 0;
        }

        $query = self::query()
            ->where(function ($q) use ($contestParticipantId, $userId, $contestId): void {
                if ($contestParticipantId !== null) {
                    $q->where('contest_participant_id', $contestParticipantId);
                }
                if ($userId !== null && $contestId !== null) {
                    $method = $contestParticipantId !== null ? 'orWhere' : 'where';
                    $q->{$method}(function ($inner) use ($userId, $contestId): void {
                        $inner->where('user_id', $userId)->where('contest_id', $contestId);
                    });
                }
            });

        return self::expireMatchingPairs($query);
    }

    /**
     * Seamlessly carry a live back-side phone camera session from one Launchpad/Campus
     * stage to the next (Soft Skills -> Coding -> AI Interview) so the student does not
     * have to rescan the QR code mid-assessment.
     *
     * @param  array<string, mixed>  $toAttributes
     */
    public static function retargetForHandoff(
        int $userId,
        string $fromSurface,
        ?int $fromTargetId,
        string $toSurface,
        array $toAttributes,
        ?string $preferredPairToken = null,
    ): ?self {
        $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);
        $ttlMinutes = max(15, (int) config('proctoring.vault_dual_camera.pair_ttl_minutes', 90));

        $query = self::query()
            ->where('user_id', $userId)
            ->where('status', self::STATUS_CONNECTED)
            ->where('expires_at', '>', now());

        if ($preferredPairToken) {
            $query->where('pair_token', $preferredPairToken);
        } else {
            $query->where('surface', $fromSurface);
            if ($fromTargetId !== null) {
                if ($fromSurface === self::SURFACE_SOFT_SKILL) {
                    $query->where('soft_skill_assessment_id', $fromTargetId);
                } elseif ($fromSurface === self::SURFACE_CONTEST) {
                    $query->where('contest_id', $fromTargetId);
                } else {
                    $query->where('interview_id', $fromTargetId);
                }
            }
        }

        $pair = $query->latest('id')->first();
        if ($pair === null || ! $pair->isLive($staleSeconds)) {
            return null;
        }

        $pair->update([
            'surface' => $toSurface,
            'soft_skill_assessment_id' => $toAttributes['soft_skill_assessment_id'] ?? null,
            'soft_skill_session_id' => $toAttributes['soft_skill_session_id'] ?? null,
            'contest_id' => $toAttributes['contest_id'] ?? null,
            'contest_participant_id' => $toAttributes['contest_participant_id'] ?? null,
            'interview_id' => $toAttributes['interview_id'] ?? null,
            'interview_session_id' => $toAttributes['interview_session_id'] ?? null,
            'expires_at' => now()->addMinutes($ttlMinutes),
        ]);

        Cache::put("vault_cam_owner:{$pair->pair_token}", $userId, $ttlMinutes * 60);
        Cache::forget("vault_cam_rtc:{$pair->pair_token}:desktop");
        Cache::forget("vault_cam_rtc:{$pair->pair_token}:phone");
        Cache::put("vault_cam_live_phase:{$pair->pair_token}", false, 7200);

        return $pair->fresh();
    }

    private static function expireMatchingPairs($query): int
    {
        $query->whereIn('status', [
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
