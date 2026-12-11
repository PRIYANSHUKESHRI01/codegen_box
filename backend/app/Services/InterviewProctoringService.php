<?php

namespace App\Services;

use App\Models\InterviewProctoringSession;
use App\Models\InterviewProctoringViolation;
use App\Models\InterviewQuestion;
use App\Models\InterviewSession;
use App\Models\User;
use App\Services\Integrity\StrikeMath;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * The server-side authority for AI interview proctoring — mirrors
 * ProctoringService (contest proctoring) exactly for consent/violation/
 * lock bookkeeping. The one deliberate difference: contest proctoring
 * auto-submits the student's current code as a real judged submission on
 * lock (there's a well-defined "current work" to save); an interview has no
 * equivalent — a spoken answer only becomes a real InterviewResponse once
 * the candidate has finished reviewing and explicitly submitted it (see
 * InterviewController::answer()), so there's nothing safe to fabricate a
 * submission from. Locking here only ever stops further interaction
 * (InterviewController::start()/answer() reject once locked) — it never
 * silently invents an answer on the candidate's behalf.
 */
class InterviewProctoringService
{
    /**
     * Idempotent — resuming after a refresh must reuse the existing session
     * and its real violation_count/status, never reset it.
     */
    public function startOrResume(InterviewSession $session, array $deviceInfo): InterviewProctoringSession
    {
        return DB::transaction(function () use ($session, $deviceInfo) {
            $proctoringSession = InterviewProctoringSession::firstOrCreate(
                ['interview_session_id' => $session->id],
                // Explicit violation_count=0 — Model::create() never
                // backfills DB-default columns onto the in-memory instance
                // (see InterviewController::start()'s identical note), so a
                // caller reading it right after creation would otherwise
                // see null.
                ['status' => InterviewProctoringSession::STATUS_ACTIVE, 'consented_at' => now(), 'device_info' => $deviceInfo, 'violation_count' => 0]
            );

            if (! $proctoringSession->wasRecentlyCreated && $proctoringSession->consented_at === null) {
                $proctoringSession->update(['consented_at' => now(), 'device_info' => $deviceInfo]);
            }

            return $proctoringSession;
        });
    }

    /**
     * Logs one event and, if it's a strike type that pushes the session's
     * count to the configured threshold, locks it. Row-locked so two
     * violations firing within milliseconds of each other can never both
     * slip past the threshold check.
     *
     * @return array{session: InterviewProctoringSession, locked: bool, already_locked: bool}
     */
    public function recordViolation(
        InterviewProctoringSession $session,
        string $type,
        ?InterviewQuestion $question,
        ?string $ip,
        array $meta,
        ?int $strikes = null,
    ): array {
        if ($session->isLocked()) {
            $this->logViolation($session, $type, $question, $ip, $meta, false);

            return ['session' => $session, 'locked' => true, 'already_locked' => true];
        }

        // `$strikes` is set only by the integrity layer; null = the original rule.
        if (
            $strikes === null
            && (
                ($type === InterviewProctoringViolation::TYPE_MULTIPLE_FACES && ! empty($meta['grace_period_exceeded']))
                || $type === InterviewProctoringViolation::TYPE_BACK_CAMERA_DISCONNECTED
            )
        ) {
            $strikes = \App\Services\Integrity\EventCatalog::STRIKE_LOCK;
        }
        $isStrike = $strikes === null ? InterviewProctoringViolation::isStrikeType($type) : $strikes > 0;

        return DB::transaction(function () use ($session, $type, $question, $ip, $meta, $isStrike, $strikes) {
            /** @var InterviewProctoringSession $locked */
            $locked = InterviewProctoringSession::whereKey($session->id)->lockForUpdate()->first();

            $this->logViolation($locked, $type, $question, $ip, $meta, $isStrike);

            if (! $isStrike || $locked->isLocked()) {
                return ['session' => $locked->fresh(), 'locked' => $locked->isLocked(), 'already_locked' => $locked->isLocked()];
            }

            $locked->increment('violation_count', StrikeMath::toAdd($strikes, (int) $locked->violation_count));
            $locked->refresh();

            $threshold = (int) config('proctoring.max_violations_before_lock', 3);
            $justLocked = false;

            if ($locked->violation_count >= $threshold) {
                $locked->update(['status' => InterviewProctoringSession::STATUS_LOCKED, 'locked_at' => now()]);
                $justLocked = true;
                \App\Models\VaultPhonePairSession::expireAllForInterview($locked->interview_session_id);
            }

            return ['session' => $locked->fresh(), 'locked' => $justLocked, 'already_locked' => false];
        });
    }

    private function logViolation(
        InterviewProctoringSession $session,
        string $type,
        ?InterviewQuestion $question,
        ?string $ip,
        array $meta,
        bool $countedTowardLock,
    ): void {
        InterviewProctoringViolation::create([
            'interview_proctoring_session_id' => $session->id,
            'interview_question_id' => $question?->id,
            'type' => $type,
            'counted_toward_lock' => $countedTowardLock,
            'ip_address' => $ip,
            'meta' => $meta ?: null,
            'occurred_at' => now(),
        ]);
    }

    /** A TPO/hiring-partner overriding a false positive — see TpoInterviewController/CompanyInterviewController::reinstateProctoring(). */
    public function reinstate(InterviewProctoringSession $session, User $actor): void
    {
        $session->update(['status' => InterviewProctoringSession::STATUS_ACTIVE, 'locked_at' => null]);
    }

    /**
     * Immediately blocks an in-progress AI interview session if the paired back-side phone camera disconnects mid-interview.
     */
    public function lockForBackCameraDisconnect(
        InterviewSession $session,
        string $reason = 'Back-side phone camera disconnected during the live interview.'
    ): ?InterviewProctoringSession {
        $session->loadMissing('proctoringSession');
        $proctoringSession = $session->proctoringSession;
        if ($proctoringSession === null) {
            return null;
        }

        if (! $proctoringSession->isLocked()) {
            $result = $this->recordViolation(
                $proctoringSession,
                InterviewProctoringViolation::TYPE_BACK_CAMERA_DISCONNECTED,
                null,
                null,
                ['reason' => $reason],
                \App\Services\Integrity\EventCatalog::STRIKE_LOCK,
            );
            $proctoringSession = $result['session'];
        } else {
            \App\Models\VaultPhonePairSession::expireAllForInterview($session->id);
        }

        $integrity = \App\Models\IntegritySession::where('surface', \App\Models\IntegritySession::SURFACE_INTERVIEW)
            ->where('surface_id', $proctoringSession->id)
            ->first();
        if ($integrity !== null && ! $integrity->isEnded()) {
            $integrity->update([
                'status' => \App\Models\IntegritySession::STATUS_LOCKED,
                'ended_at' => now(),
                'end_reason' => 'back_camera_disconnected',
            ]);
        }

        return $proctoringSession;
    }

    /**
     * Persists the candidate's lobby verification still on the private local disk,
     * resized to a compact ~4-8 KB JPEG thumbnail so PDF reports stay lightweight
     * and storage overhead remains negligible.
     */
    public function storeIdentityPhoto(InterviewProctoringSession $session, string $dataUrl): void
    {
        if (! preg_match('/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+\/=]+)$/i', trim($dataUrl), $matches)) {
            return;
        }

        $raw = base64_decode($matches[2], true);
        if ($raw === false || strlen($raw) < 100 || strlen($raw) > 512 * 1024) {
            return;
        }

        $compact = self::compactJpegFromBytes($raw, 220, 62);
        if ($compact === null) {
            return;
        }

        $path = sprintf('interview-photos/%d.jpg', $session->interview_session_id);
        Storage::disk('local')->put($path, $compact);

        $session->update([
            'identity_photo_path' => $path,
            'identity_photo_captured_at' => now(),
        ]);
    }

    /**
     * Re-encodes any supported image binary into a downscaled JPEG thumbnail.
     */
    public static function compactJpegFromBytes(string $rawBytes, int $maxWidth = 220, int $quality = 62): ?string
    {
        if (! function_exists('imagecreatefromstring')) {
            return str_starts_with($rawBytes, "\xFF\xD8\xFF") ? $rawBytes : null;
        }

        $src = @imagecreatefromstring($rawBytes);
        if ($src === false) {
            return null;
        }

        $width = imagesx($src);
        $height = imagesy($src);
        if ($width <= 0 || $height <= 0) {
            imagedestroy($src);
            return null;
        }

        $targetW = min($maxWidth, $width);
        $targetH = max(1, (int) round($targetW * ($height / $width)));

        $dst = imagecreatetruecolor($targetW, $targetH);
        if ($dst === false) {
            imagedestroy($src);
            return null;
        }

        imagecopyresampled($dst, $src, 0, 0, 0, 0, $targetW, $targetH, $width, $height);
        ob_start();
        imagejpeg($dst, null, $quality);
        $encoded = ob_get_clean();

        imagedestroy($dst);
        imagedestroy($src);

        return is_string($encoded) && $encoded !== '' ? $encoded : null;
    }
}
