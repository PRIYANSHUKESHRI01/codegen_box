<?php

namespace App\Services\Vault;

use App\Models\ContestParticipant;
use App\Models\IntegritySession;
use App\Models\Interview;
use App\Models\InterviewSession;
use App\Models\SoftSkillSession;
use App\Models\VaultPhonePairSession;
use App\Models\VaultProctoringPhoto;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Compresses, validates, and stores dual-camera Vault AI Interview proctoring photos
 * directly inside MySQL (MEDIUMBLOB) with a strict 30-day automatic expiry (`expires_at`).
 *
 * Designed for 2,000+ concurrent interview sessions:
 *  - Client sends already-scaled JPEG; server re-encodes with GD to guarantee <= ~30 KB/photo.
 *  - Scheduled periodic (every 30s) captures are bounded per camera source per session (default 240).
 *  - Suspicious-activity captures are always accepted (up to an abuse ceiling) and never blocked by scheduled caps.
 */
class VaultProctoringPhotoService
{
    public function isVaultQualificationInterview(?Interview $interview): bool
    {
        return $interview !== null && ! empty($interview->practice_config['qualification_id']);
    }

    public function supportsDualCameraProctoring(?Interview $interview): bool
    {
        return $interview !== null && $interview->requiresDualCameraProctoring();
    }

    /**
     * Validate, downscale/compress, and store one JPEG photo in `vault_proctoring_photos`.
     */
    public function store(
        int $userId,
        ?int $interviewId,
        ?int $interviewSessionId,
        ?int $phonePairSessionId,
        string $cameraSource,
        string $captureTrigger,
        string $rawBytes,
        CarbonInterface $capturedAt,
        ?string $suspiciousReason = null,
        ?int $slotIndex = null,
        array $meta = [],
        string $surface = VaultPhonePairSession::SURFACE_INTERVIEW,
        ?int $softSkillSessionId = null,
        ?int $contestParticipantId = null,
    ): ?VaultProctoringPhoto {
        if (! in_array($cameraSource, VaultProctoringPhoto::SOURCES, true)) {
            throw new RuntimeException('Invalid camera source.');
        }
        if (! in_array($captureTrigger, VaultProctoringPhoto::TRIGGERS, true)) {
            throw new RuntimeException('Invalid capture trigger.');
        }

        $maxUpload = (int) config('proctoring.vault_dual_camera.max_upload_bytes', 512 * 1024);
        if ($rawBytes === '' || strlen($rawBytes) < 100 || strlen($rawBytes) > $maxUpload) {
            throw new RuntimeException('Photo is empty or exceeds maximum allowed size.');
        }

        // Enforce per-session quotas so a broken/malicious client cannot flood the database.
        $limit = $captureTrigger === VaultProctoringPhoto::TRIGGER_SCHEDULED
            ? (int) config('proctoring.vault_dual_camera.scheduled_photos_per_camera', 240)
            : (int) config('proctoring.vault_dual_camera.max_suspicious_per_camera', 40);

        if ($interviewSessionId !== null) {
            $existingCount = VaultProctoringPhoto::where('interview_session_id', $interviewSessionId)
                ->where('camera_source', $cameraSource)
                ->where('capture_trigger', $captureTrigger)
                ->count();

            if ($existingCount >= $limit) {
                return null;
            }
        } elseif ($softSkillSessionId !== null) {
            $existingCount = VaultProctoringPhoto::where('soft_skill_session_id', $softSkillSessionId)
                ->where('camera_source', $cameraSource)
                ->where('capture_trigger', $captureTrigger)
                ->count();

            if ($existingCount >= $limit) {
                return null;
            }
        } elseif ($contestParticipantId !== null) {
            $existingCount = VaultProctoringPhoto::where('contest_participant_id', $contestParticipantId)
                ->where('camera_source', $cameraSource)
                ->where('capture_trigger', $captureTrigger)
                ->count();

            if ($existingCount >= $limit) {
                return null;
            }
        } elseif ($phonePairSessionId !== null) {
            $existingCount = VaultProctoringPhoto::where('phone_pair_session_id', $phonePairSessionId)
                ->where('camera_source', $cameraSource)
                ->where('capture_trigger', $captureTrigger)
                ->count();

            if ($existingCount >= $limit) {
                return null;
            }
        }

        $isBack = $cameraSource === VaultProctoringPhoto::SOURCE_BACK_PHONE;
        $maxWidth = (int) config(
            $isBack ? 'proctoring.vault_dual_camera.back_max_width' : 'proctoring.vault_dual_camera.front_max_width',
            $isBack ? 640 : 480
        );
        $quality = (int) config(
            $isBack ? 'proctoring.vault_dual_camera.back_quality' : 'proctoring.vault_dual_camera.front_quality',
            $isBack ? 55 : 52
        );

        [$compressed, $width, $height] = $this->compressToJpeg($rawBytes, $maxWidth, $quality);

        $integritySessionId = null;
        if ($interviewSessionId !== null) {
            $session = InterviewSession::with('proctoringSession:id,interview_session_id')->find($interviewSessionId);
            if ($session?->proctoringSession) {
                $integritySessionId = IntegritySession::where('surface', IntegritySession::SURFACE_INTERVIEW)
                    ->where('surface_id', $session->proctoringSession->id)
                    ->value('id');
            }
        } elseif ($softSkillSessionId !== null) {
            $session = SoftSkillSession::with('proctoringSession:id,soft_skill_session_id')->find($softSkillSessionId);
            if ($session?->proctoringSession) {
                $integritySessionId = IntegritySession::where('surface', IntegritySession::SURFACE_SOFT_SKILL)
                    ->where('surface_id', $session->proctoringSession->id)
                    ->value('id');
            }
        } elseif ($contestParticipantId !== null) {
            $participant = ContestParticipant::with('proctoringSession:id,contest_participant_id')->find($contestParticipantId);
            if ($participant?->proctoringSession) {
                $integritySessionId = IntegritySession::where('surface', IntegritySession::SURFACE_CONTEST)
                    ->where('surface_id', $participant->proctoringSession->id)
                    ->value('id');
            }
        }

        $retentionDays = max(1, (int) config('proctoring.vault_dual_camera.retention_days', 30));

        $photo = VaultProctoringPhoto::create([
            'user_id' => $userId,
            'surface' => $surface,
            'interview_id' => $interviewId,
            'interview_session_id' => $interviewSessionId,
            'soft_skill_session_id' => $softSkillSessionId,
            'contest_participant_id' => $contestParticipantId,
            'integrity_session_id' => $integritySessionId,
            'phone_pair_session_id' => $phonePairSessionId,
            'camera_source' => $cameraSource,
            'capture_trigger' => $captureTrigger,
            'suspicious_reason' => $suspiciousReason ? substr($suspiciousReason, 0, 64) : null,
            'slot_index' => $slotIndex,
            'mime_type' => 'image/jpeg',
            'width' => $width,
            'height' => $height,
            'size_bytes' => strlen($compressed),
            'sha256' => hash('sha256', $compressed),
            'image_data' => $compressed,
            'meta' => $meta ?: null,
            'captured_at' => $capturedAt,
            'expires_at' => $capturedAt->copy()->addDays($retentionDays),
        ]);

        if ($phonePairSessionId !== null && $cameraSource === VaultProctoringPhoto::SOURCE_BACK_PHONE) {
            $column = $captureTrigger === VaultProctoringPhoto::TRIGGER_SCHEDULED ? 'scheduled_count' : 'suspicious_count';
            VaultPhonePairSession::whereKey($phonePairSessionId)->update([
                $column => DB::raw("{$column} + 1"),
                'last_capture_at' => now(),
            ]);
        }

        return $photo;
    }

    /**
     * Re-encode any valid JPEG/PNG/WebP image into a compact, bounded JPEG.
     *
     * @return array{0: string, 1: int, 2: int} [bytes, width, height]
     */
    public function compressToJpeg(string $rawBytes, int $maxWidth, int $quality): array
    {
        $info = @getimagesizefromstring($rawBytes);
        if ($info === false || empty($info[0]) || empty($info[1])) {
            throw new RuntimeException('Uploaded file is not a valid image.');
        }

        $origW = (int) $info[0];
        $origH = (int) $info[1];
        if ($origW > 4096 || $origH > 4096) {
            throw new RuntimeException('Image dimensions are too large.');
        }

        if (! function_exists('imagecreatefromstring')) {
            return [$rawBytes, $origW, $origH];
        }

        $src = @imagecreatefromstring($rawBytes);
        if ($src === false) {
            throw new RuntimeException('Could not decode image.');
        }

        $targetW = min($maxWidth, $origW);
        $targetH = max(1, (int) round($targetW * ($origH / $origW)));

        $dst = imagecreatetruecolor($targetW, $targetH);
        if ($dst === false) {
            imagedestroy($src);
            throw new RuntimeException('Could not allocate image buffer.');
        }

        imagecopyresampled($dst, $src, 0, 0, 0, 0, $targetW, $targetH, $origW, $origH);
        ob_start();
        imagejpeg($dst, null, max(25, min(85, $quality)));
        $encoded = ob_get_clean();

        imagedestroy($dst);
        imagedestroy($src);

        if (! is_string($encoded) || $encoded === '') {
            throw new RuntimeException('Image compression failed.');
        }

        return [$encoded, $targetW, $targetH];
    }

    /**
     * Delete all proctoring photos whose 30-day retention window (`expires_at`) has elapsed,
     * plus stale pairing rows older than 30 days. Chunked to avoid long table locks at scale.
     *
     * @return array{photos_deleted: int, pair_sessions_deleted: int}
     */
    public function pruneExpired(bool $dryRun = false): array
    {
        $now = now();

        if ($dryRun) {
            return [
                'photos_deleted' => VaultProctoringPhoto::where('expires_at', '<=', $now)->count(),
                'pair_sessions_deleted' => VaultPhonePairSession::where('expires_at', '<', $now->copy()->subDays(30))->count(),
            ];
        }

        $photosDeleted = 0;
        do {
            $ids = VaultProctoringPhoto::where('expires_at', '<=', $now)
                ->orderBy('id')
                ->limit(500)
                ->pluck('id');
            if ($ids->isEmpty()) {
                break;
            }
            $photosDeleted += VaultProctoringPhoto::whereIn('id', $ids)->delete();
        } while (true);

        $pairDeleted = 0;
        do {
            $ids = VaultPhonePairSession::where('expires_at', '<', $now->copy()->subDays(30))
                ->orderBy('id')
                ->limit(500)
                ->pluck('id');
            if ($ids->isEmpty()) {
                break;
            }
            $pairDeleted += VaultPhonePairSession::whereIn('id', $ids)->delete();
        } while (true);

        return [
            'photos_deleted' => $photosDeleted,
            'pair_sessions_deleted' => $pairDeleted,
        ];
    }
}
