<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\Interview;
use App\Models\InterviewSession;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillSession;
use App\Models\VaultPhonePairSession;
use App\Models\VaultProctoringPhoto;
use App\Services\InterviewProctoringService;
use App\Services\ProctoringService;
use App\Services\SoftSkillProctoringService;
use App\Services\Vault\VaultProctoringPhotoService;
use Carbon\Carbon;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Dual-Camera QR Pairing & Compressed Photo Capture for Vault AI and proctored Mock AI Interviews.
 *
 * Designed for 2,000+ concurrent interviews on AWS:
 *  - Transient WebRTC signaling, live lobby alignment previews, and instant capture commands live in Cache/Redis
 *    with short TTLs so MySQL never churns on signaling frames.
 *  - Persistent compressed photos (~15-25 KB JPEG) are stored in `vault_proctoring_photos` with `expires_at = +30 days`.
 *  - Study sets (Merchant Navy orals) and Launchpad college assessments are excluded via Interview::requiresDualCameraProctoring().
 */
class VaultPhoneProctorController extends Controller
{
    public function __construct(private readonly VaultProctoringPhotoService $photos) {}

    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
    // Desktop (Authenticated Student on Vault AI Interview)
    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Create or resume a QR pairing session for this student's Vault AI Interview.
     */
    public function createPairSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'surface' => ['nullable', 'string', 'in:interview,soft_skill,contest'],
            'interview_slug' => ['nullable', 'string', 'max:190'],
            'soft_skill_slug' => ['nullable', 'string', 'max:190'],
            'contest_slug' => ['nullable', 'string', 'max:190'],
            'preferred_pair_token' => ['nullable', 'string', 'max:64'],
        ]);

        $surface = $validated['surface'] ?? VaultPhonePairSession::SURFACE_INTERVIEW;
        $user = $request->user();

        $ttlMinutes = max(15, (int) config('proctoring.vault_dual_camera.pair_ttl_minutes', 90));
        $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);

        $pair = null;
        if ($surface === VaultPhonePairSession::SURFACE_SOFT_SKILL) {
            abort_if(empty($validated['soft_skill_slug']), 422, 'soft_skill_slug is required.');
            $assessment = SoftSkillAssessment::where('slug', $validated['soft_skill_slug'])->firstOrFail();
            abort_unless($assessment->isPublished() && $assessment->isVisibleToUser($user), 404);
            abort_unless($assessment->requiresDualCameraProctoring($user), 422, 'Dual-camera proctoring applies only to scheduled placement drive assessments.');

            $session = SoftSkillSession::with('proctoringSession')
                ->where('soft_skill_assessment_id', $assessment->id)
                ->where('user_id', $user->id)
                ->where('status', SoftSkillSession::STATUS_IN_PROGRESS)
                ->latest('id')
                ->first();

            if ($session !== null && $session->proctoringSession?->isLocked()) {
                VaultPhonePairSession::expireAllForSoftSkillSession($session->id, $user->id, $assessment->id);

                return response()->json([
                    'message' => 'This assessment has already ended or been locked. QR pairing is no longer available.',
                    'code' => 'session_ended',
                ], 410);
            }

            $pair = VaultPhonePairSession::where('user_id', $user->id)
                ->where('surface', VaultPhonePairSession::SURFACE_SOFT_SKILL)
                ->where('soft_skill_assessment_id', $assessment->id)
                ->whereIn('status', [VaultPhonePairSession::STATUS_PENDING, VaultPhonePairSession::STATUS_CONNECTED])
                ->where('expires_at', '>', now())
                ->latest('id')
                ->first();

            if ($pair === null) {
                VaultPhonePairSession::expireAllForSoftSkillSession($session?->id, $user->id, $assessment->id);
                $pair = VaultPhonePairSession::create([
                    'user_id' => $user->id,
                    'surface' => VaultPhonePairSession::SURFACE_SOFT_SKILL,
                    'soft_skill_assessment_id' => $assessment->id,
                    'soft_skill_session_id' => $session?->id,
                    'pair_token' => Str::random(48),
                    'pair_code' => $this->generateUniqueCode(),
                    'status' => VaultPhonePairSession::STATUS_PENDING,
                    'expires_at' => now()->addMinutes($ttlMinutes),
                ]);
            } elseif ($session !== null && $pair->soft_skill_session_id === null) {
                $pair->update(['soft_skill_session_id' => $session->id]);
            }
        } elseif ($surface === VaultPhonePairSession::SURFACE_CONTEST) {
            abort_if(empty($validated['contest_slug']), 422, 'contest_slug is required.');
            $contest = Contest::where('slug', $validated['contest_slug'])->firstOrFail();
            abort_unless($contest->status === Contest::STATUS_PUBLISHED && $contest->isVisibleToUser($user), 404);
            abort_unless($contest->requiresDualCameraProctoring(), 422, 'Dual-camera proctoring applies only to scheduled placement drive coding rounds.');

            $participant = ContestParticipant::with('proctoringSession')
                ->where('contest_id', $contest->id)
                ->where('user_id', $user->id)
                ->first();

            if ($contest->hasEnded() || $participant?->proctoringSession?->isLocked()) {
                VaultPhonePairSession::expireAllForContestParticipant($participant?->id, $user->id, $contest->id);

                return response()->json([
                    'message' => 'This coding round has already ended or been locked. QR pairing is no longer available.',
                    'code' => 'contest_ended',
                ], 410);
            }

            $pair = VaultPhonePairSession::where('user_id', $user->id)
                ->where('surface', VaultPhonePairSession::SURFACE_CONTEST)
                ->where('contest_id', $contest->id)
                ->whereIn('status', [VaultPhonePairSession::STATUS_PENDING, VaultPhonePairSession::STATUS_CONNECTED])
                ->where('expires_at', '>', now())
                ->latest('id')
                ->first();

            if ($pair === null && ! empty($validated['preferred_pair_token'])) {
                $pair = VaultPhonePairSession::retargetForHandoff(
                    userId: $user->id,
                    fromSurface: VaultPhonePairSession::SURFACE_SOFT_SKILL,
                    fromTargetId: null,
                    toSurface: VaultPhonePairSession::SURFACE_CONTEST,
                    toAttributes: [
                        'contest_id' => $contest->id,
                        'contest_participant_id' => $participant?->id,
                    ],
                    preferredPairToken: $validated['preferred_pair_token'],
                );
            }

            if ($pair === null) {
                VaultPhonePairSession::expireAllForContestParticipant($participant?->id, $user->id, $contest->id);
                $pair = VaultPhonePairSession::create([
                    'user_id' => $user->id,
                    'surface' => VaultPhonePairSession::SURFACE_CONTEST,
                    'contest_id' => $contest->id,
                    'contest_participant_id' => $participant?->id,
                    'pair_token' => Str::random(48),
                    'pair_code' => $this->generateUniqueCode(),
                    'status' => VaultPhonePairSession::STATUS_PENDING,
                    'expires_at' => now()->addMinutes($ttlMinutes),
                ]);
            } elseif ($participant !== null && $pair->contest_participant_id === null) {
                $pair->update(['contest_participant_id' => $participant->id]);
            }
        } else {
            abort_if(empty($validated['interview_slug']), 422, 'interview_slug is required.');
            $interview = Interview::where('slug', $validated['interview_slug'])->firstOrFail();
            abort_unless($interview->isVisibleToUser($user), 404);
            abort_unless($this->photos->supportsDualCameraProctoring($interview), 422, 'Dual-camera proctoring applies only to Vault AI and Mock AI Interviews.');

            $session = InterviewSession::with('proctoringSession')
                ->where('interview_id', $interview->id)
                ->where('user_id', $user->id)
                ->first();

            if ($session !== null && ($session->status === InterviewSession::STATUS_COMPLETED || $session->proctoringSession?->isLocked())) {
                VaultPhonePairSession::expireAllForInterview($session->id, $user->id, $interview->id);

                return response()->json([
                    'message' => 'This AI Interview has already ended or been locked. QR pairing is no longer available.',
                    'code' => 'interview_ended',
                ], 410);
            }

            $pair = VaultPhonePairSession::where('user_id', $user->id)
                ->where('interview_id', $interview->id)
                ->whereIn('status', [VaultPhonePairSession::STATUS_PENDING, VaultPhonePairSession::STATUS_CONNECTED])
                ->where('expires_at', '>', now())
                ->latest('id')
                ->first();

            if ($pair === null && ! empty($validated['preferred_pair_token'])) {
                $pair = VaultPhonePairSession::retargetForHandoff(
                    userId: $user->id,
                    fromSurface: VaultPhonePairSession::SURFACE_CONTEST,
                    fromTargetId: null,
                    toSurface: VaultPhonePairSession::SURFACE_INTERVIEW,
                    toAttributes: [
                        'interview_id' => $interview->id,
                        'interview_session_id' => $session?->id,
                    ],
                    preferredPairToken: $validated['preferred_pair_token'],
                );
            }

            if ($pair === null) {
                VaultPhonePairSession::expireAllForInterview($session?->id, $user->id, $interview->id);
                $pair = VaultPhonePairSession::create([
                    'user_id' => $user->id,
                    'surface' => VaultPhonePairSession::SURFACE_INTERVIEW,
                    'interview_id' => $interview->id,
                    'interview_session_id' => $session?->id,
                    'pair_token' => Str::random(48),
                    'pair_code' => $this->generateUniqueCode(),
                    'status' => VaultPhonePairSession::STATUS_PENDING,
                    'expires_at' => now()->addMinutes($ttlMinutes),
                ]);
            } elseif ($session !== null && $pair->interview_session_id === null) {
                $pair->update(['interview_session_id' => $session->id]);
            }
        }

        $frontendBase = rtrim((string) (config('app.frontend_url') ?: config('brand.site_url', 'https://aptrun.com')), '/');
        $qrPath = '/proctor-cam?t='.$pair->pair_token;

        Cache::put("vault_cam_owner:{$pair->pair_token}", (int) $user->id, $ttlMinutes * 60);
        if ($pair->wasRecentlyCreated || ! $pair->isLive($staleSeconds)) {
            Cache::put("vault_cam_live_phase:{$pair->pair_token}", false, 7200);
        }

        $intervalSeconds = max(10, (int) config('proctoring.vault_dual_camera.capture_interval_seconds', 30));
        $durationSeconds = $this->resolveSessionDurationSeconds($pair);

        return response()->json([
            'pair_token' => $pair->pair_token,
            'pair_code' => $pair->pair_code,
            'status' => $pair->status,
            'is_live' => $pair->isLive($staleSeconds),
            'qr_path' => $qrPath,
            'qr_url' => $frontendBase !== '' ? $frontendBase.$qrPath : $qrPath,
            'stun_servers' => $this->iceServersList(),
            'expires_at' => $pair->expires_at->toIso8601String(),
            'scheduled_interval_seconds' => $intervalSeconds,
            'scheduled_photos_target' => $this->scheduledTargetCount($durationSeconds, $intervalSeconds),
            'retention_days' => (int) config('proctoring.vault_dual_camera.retention_days', 30),
        ]);
    }

    /**
     * Poll pairing status, transient alignment preview (fallback if WebRTC NAT blocks), and WebRTC answer/ICE from phone.
     */
    public function pairStatus(Request $request, string $pairToken): JsonResponse
    {
        $pair = $this->ownPair($request, $pairToken);
        $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);
        $isLive = $pair->isLive($staleSeconds);
        $livePhase = (bool) Cache::get("vault_cam_live_phase:{$pairToken}", false);

        // If the phone used to be connected and went quiet past stale_seconds, surface disconnected cleanly
        // and block the active interview session if live proctoring had already begun.
        $effectiveStatus = $pair->status;
        if ($pair->status === VaultPhonePairSession::STATUS_CONNECTED && ! $isLive) {
            $effectiveStatus = VaultPhonePairSession::STATUS_DISCONNECTED;
            $pair->update(['status' => VaultPhonePairSession::STATUS_DISCONNECTED]);
        }

        $lockReason = null;
        $isLocked = false;
        if ($livePhase && ($effectiveStatus === VaultPhonePairSession::STATUS_DISCONNECTED || ! $isLive)) {
            $surfaceWord = match ($pair->surface) {
                VaultPhonePairSession::SURFACE_SOFT_SKILL => 'assessment',
                VaultPhonePairSession::SURFACE_CONTEST => 'coding round',
                default => 'interview',
            };
            $lockReason = "Your {$surfaceWord} has been blocked because your back-side phone camera disconnected during the {$surfaceWord}.";
            $isLocked = $this->lockSessionIfLiveDisconnect($pair, $lockReason);
        } elseif ($pair->surface === VaultPhonePairSession::SURFACE_SOFT_SKILL && $pair->soft_skill_session_id !== null) {
            $linkedPs = \App\Models\SoftSkillProctoringSession::where('soft_skill_session_id', $pair->soft_skill_session_id)->first();
            if ($linkedPs?->isLocked()) {
                $isLocked = true;
                $lockReason = 'This assessment session was locked due to a proctoring policy violation.';
            }
        } elseif ($pair->surface === VaultPhonePairSession::SURFACE_CONTEST && $pair->contest_participant_id !== null) {
            $linkedPs = \App\Models\ProctoringSession::where('contest_participant_id', $pair->contest_participant_id)->first();
            if ($linkedPs?->isLocked()) {
                $isLocked = true;
                $lockReason = 'This coding round session was locked due to a proctoring policy violation.';
            }
        } elseif ($pair->interview_session_id !== null) {
            $linkedPs = \App\Models\InterviewProctoringSession::where('interview_session_id', $pair->interview_session_id)->first();
            if ($linkedPs?->isLocked()) {
                $isLocked = true;
                $lockReason = 'This interview session was locked due to a proctoring policy violation.';
            }
        }

        $includePreview = $request->boolean('preview', true);
        $previewDataUrl = $includePreview ? Cache::get("vault_cam_preview:{$pairToken}") : null;
        $rtcPhone = Cache::get("vault_cam_rtc:{$pairToken}:phone");
        $pendingDesktopCapture = Cache::pull("vault_cam_desktop_cmd:{$pairToken}");

        return response()->json([
            'pair_token' => $pair->pair_token,
            'status' => $effectiveStatus,
            'is_live' => $isLive,
            'locked' => $isLocked,
            'lock_reason' => $lockReason,
            'camera_label' => $pair->camera_label,
            'device_meta' => $pair->device_meta,
            'connected_at' => $pair->connected_at?->toIso8601String(),
            'last_heartbeat_at' => $pair->last_heartbeat_at?->toIso8601String(),
            'last_capture_at' => $pair->last_capture_at?->toIso8601String(),
            'scheduled_count' => $pair->scheduled_count,
            'suspicious_count' => $pair->suspicious_count,
            'preview_data_url' => is_string($previewDataUrl) ? $previewDataUrl : null,
            'webrtc_phone' => is_array($rtcPhone) ? $rtcPhone : null,
            'pending_desktop_capture' => is_array($pendingDesktopCapture) ? $pendingDesktopCapture : null,
        ]);
    }

    /**
     * Desktop sends WebRTC offer/ICE OR queues an instant back-camera capture command on suspicious activity.
     */
    public function signalDesktop(Request $request, string $pairToken): JsonResponse
    {
        $pair = $this->ownPair($request, $pairToken);

        $validated = $request->validate([
            'offer' => ['nullable', 'array'],
            'ice_candidates' => ['nullable', 'array', 'max:30'],
            'capture_reason' => ['nullable', 'string', 'max:64'],
            'capture_trigger' => ['nullable', 'string', 'in:scheduled,suspicious'],
            'slot_index' => ['nullable', 'integer', 'min:1', 'max:255'],
            'preview_needed' => ['nullable', 'boolean'],
            'interview_live' => ['nullable', 'boolean'],
        ]);

        if (! empty($validated['offer']) || ! empty($validated['ice_candidates'])) {
            $existing = Cache::get("vault_cam_rtc:{$pairToken}:desktop", []);
            $existing = is_array($existing) ? $existing : [];
            if (! empty($validated['offer'])) {
                $existing['offer'] = $validated['offer'];
                $existing['ice'] = [];
                $existing['updated_at'] = now()->timestamp;
                Cache::forget("vault_cam_rtc:{$pairToken}:phone");
            }
            if (! empty($validated['ice_candidates'])) {
                $prevIce = is_array($existing['ice'] ?? null) ? $existing['ice'] : [];
                $existing['ice'] = array_slice(array_merge($prevIce, $validated['ice_candidates']), -30);
            }
            Cache::put("vault_cam_rtc:{$pairToken}:desktop", $existing, 120);
        }

        if (! empty($validated['capture_reason']) || ! empty($validated['capture_trigger'])) {
            Cache::put("vault_cam_cmd:{$pairToken}", [
                'trigger' => $validated['capture_trigger'] ?? 'suspicious',
                'reason' => $validated['capture_reason'] ?? null,
                'slot_index' => $validated['slot_index'] ?? null,
                'requested_at' => now()->getTimestampMs(),
            ], 60);
        }

        if (array_key_exists('interview_live', $validated)) {
            $live = (bool) $validated['interview_live'];
            Cache::put("vault_cam_live_phase:{$pairToken}", $live, 7200);
            $meta = Cache::get("vault_cam_meta:{$pairToken}");
            if (is_array($meta)) {
                $meta['interview_active'] = $live;
                Cache::put("vault_cam_meta:{$pairToken}", $meta, 60);
            }
            if ($live) {
                $liveStore = $this->liveFrameStore();
                $liveStore->forget("vault_cam_live_bin:{$pairToken}");
                $liveStore->forget("vault_cam_live_seq:{$pairToken}");
                Cache::forget("vault_cam_live_bin:{$pairToken}");
                Cache::forget("vault_cam_live_seq:{$pairToken}");
            }
        }

        if (array_key_exists('preview_needed', $validated)) {
            Cache::put("vault_cam_preview_req:{$pairToken}", (bool) $validated['preview_needed'], 20);
        }

        return response()->json(['ok' => true]);
    }

    /**
     * Desktop uploads a compressed front-webcam photo (5 scheduled random + instant suspicious).
     * When `capture_trigger === 'suspicious'`, automatically queues an instant capture on the paired back phone too.
     */
    public function uploadFrontPhoto(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'file', 'max:'.max(1, intdiv((int) config('proctoring.vault_dual_camera.max_upload_bytes', 512 * 1024), 1024))],
            'surface' => ['nullable', 'string', 'in:interview,soft_skill,contest'],
            'interview_slug' => ['nullable', 'string', 'max:190'],
            'soft_skill_slug' => ['nullable', 'string', 'max:190'],
            'contest_slug' => ['nullable', 'string', 'max:190'],
            'capture_trigger' => ['required', 'string', 'in:scheduled,suspicious'],
            'suspicious_reason' => ['nullable', 'string', 'max:64'],
            'slot_index' => ['nullable', 'integer', 'min:1', 'max:255'],
            'captured_at' => ['nullable', 'integer'],
            'pair_token' => ['nullable', 'string', 'max:64'],
            'meta' => ['nullable', 'string', 'max:2000'],
        ]);

        $surface = $validated['surface'] ?? VaultPhonePairSession::SURFACE_INTERVIEW;
        $user = $request->user();
        $interviewId = null;
        $interviewSessionId = null;
        $softSkillSessionId = null;
        $contestParticipantId = null;
        $pair = null;

        if (! empty($validated['pair_token'])) {
            $pair = VaultPhonePairSession::where('pair_token', $validated['pair_token'])
                ->where('user_id', $user->id)
                ->first();
        }

        if ($surface === VaultPhonePairSession::SURFACE_SOFT_SKILL) {
            abort_if(empty($validated['soft_skill_slug']), 422, 'soft_skill_slug is required.');
            $assessment = SoftSkillAssessment::where('slug', $validated['soft_skill_slug'])->firstOrFail();
            abort_unless($assessment->isPublished() && $assessment->isVisibleToUser($user), 404);
            abort_unless($assessment->requiresDualCameraProctoring($user), 422, 'Dual-camera proctoring applies only to scheduled placement drive assessments.');
            $session = SoftSkillSession::where('soft_skill_assessment_id', $assessment->id)
                ->where('user_id', $user->id)
                ->latest('id')
                ->first();
            abort_unless($session !== null, 403, 'Soft skills session not started.');
            $softSkillSessionId = $session->id;
            if ($pair === null) {
                $pair = VaultPhonePairSession::where('user_id', $user->id)
                    ->where('surface', VaultPhonePairSession::SURFACE_SOFT_SKILL)
                    ->where('soft_skill_assessment_id', $assessment->id)
                    ->whereIn('status', [VaultPhonePairSession::STATUS_CONNECTED, VaultPhonePairSession::STATUS_DISCONNECTED])
                    ->latest('id')
                    ->first();
            }
        } elseif ($surface === VaultPhonePairSession::SURFACE_CONTEST) {
            abort_if(empty($validated['contest_slug']), 422, 'contest_slug is required.');
            $contest = Contest::where('slug', $validated['contest_slug'])->firstOrFail();
            abort_unless($contest->status === Contest::STATUS_PUBLISHED && $contest->isVisibleToUser($user), 404);
            abort_unless($contest->requiresDualCameraProctoring(), 422, 'Dual-camera proctoring applies only to scheduled placement drive coding rounds.');
            $participant = ContestParticipant::where('contest_id', $contest->id)
                ->where('user_id', $user->id)
                ->first();
            abort_unless($participant !== null, 403, 'Contest participant not registered.');
            $contestParticipantId = $participant->id;
            if ($pair === null) {
                $pair = VaultPhonePairSession::where('user_id', $user->id)
                    ->where('surface', VaultPhonePairSession::SURFACE_CONTEST)
                    ->where('contest_id', $contest->id)
                    ->whereIn('status', [VaultPhonePairSession::STATUS_CONNECTED, VaultPhonePairSession::STATUS_DISCONNECTED])
                    ->latest('id')
                    ->first();
            }
        } else {
            abort_if(empty($validated['interview_slug']), 422, 'interview_slug is required.');
            $interview = Interview::where('slug', $validated['interview_slug'])->firstOrFail();
            abort_unless($interview->isVisibleToUser($user), 404);
            abort_unless($this->photos->supportsDualCameraProctoring($interview), 422, 'Dual-camera photo storage applies only to Vault AI and Mock AI Interviews.');

            $session = InterviewSession::where('interview_id', $interview->id)
                ->where('user_id', $user->id)
                ->first();
            abort_unless($session !== null, 403, 'Interview session not started.');
            $interviewId = $interview->id;
            $interviewSessionId = $session->id;
            if ($pair === null) {
                $pair = VaultPhonePairSession::where('user_id', $user->id)
                    ->where('interview_id', $interview->id)
                    ->whereIn('status', [VaultPhonePairSession::STATUS_CONNECTED, VaultPhonePairSession::STATUS_DISCONNECTED])
                    ->latest('id')
                    ->first();
            }
        }

        $meta = [];
        if (! empty($validated['meta'])) {
            $decoded = json_decode($validated['meta'], true);
            $meta = is_array($decoded) ? array_slice($decoded, 0, 20, true) : [];
        }

        $capturedAt = isset($validated['captured_at']) ? Carbon::createFromTimestampMs((int) $validated['captured_at']) : now();
        if ($capturedAt->gt(now()) || $capturedAt->lt(now()->subMinutes(10))) {
            $capturedAt = now();
        }

        try {
            $photo = $this->photos->store(
                userId: $user->id,
                interviewId: $interviewId,
                interviewSessionId: $interviewSessionId,
                phonePairSessionId: $pair?->id,
                cameraSource: VaultProctoringPhoto::SOURCE_FRONT_WEBCAM,
                captureTrigger: $validated['capture_trigger'],
                rawBytes: (string) file_get_contents($request->file('image')->getRealPath()),
                capturedAt: $capturedAt,
                suspiciousReason: $validated['suspicious_reason'] ?? null,
                slotIndex: isset($validated['slot_index']) ? (int) $validated['slot_index'] : null,
                meta: $meta,
                surface: $surface,
                softSkillSessionId: $softSkillSessionId,
                contestParticipantId: $contestParticipantId,
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'code' => 'bad_image'], 422);
        }

        // Signal the back-side phone to take a matching photo too (instant on suspicious; synced via Cache fallback on scheduled).
        if ($pair !== null) {
            if ($validated['capture_trigger'] === VaultProctoringPhoto::TRIGGER_SUSPICIOUS) {
                Cache::put("vault_cam_cmd:{$pair->pair_token}", [
                    'trigger' => 'suspicious',
                    'reason' => $validated['suspicious_reason'] ?? 'suspicious_activity',
                    'requested_at' => now()->getTimestampMs(),
                ], 60);
            } elseif ($validated['capture_trigger'] === VaultProctoringPhoto::TRIGGER_SCHEDULED) {
                $existingCmd = Cache::get("vault_cam_cmd:{$pair->pair_token}");
                if (! is_array($existingCmd) || ($existingCmd['trigger'] ?? null) !== 'suspicious') {
                    Cache::put("vault_cam_cmd:{$pair->pair_token}", [
                        'trigger' => 'scheduled',
                        'slot_index' => isset($validated['slot_index']) ? (int) $validated['slot_index'] : null,
                        'requested_at' => now()->getTimestampMs(),
                    ], 60);
                }
            }
        }

        return response()->json([
            'stored' => $photo !== null,
            'photo_id' => $photo?->id,
            'size_bytes' => $photo?->size_bytes,
            'expires_at' => $photo?->expires_at?->toIso8601String(),
        ]);
    }

    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
    // Phone Camera Browser Endpoints (Scoped by cryptographic pair_token — no student password needed on phone)
    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Validate a QR token or 6-digit pair code when the phone opens `/proctor-cam`.
     */
    public function resolvePhone(Request $request): JsonResponse
    {
        $token = trim((string) $request->query('t', ''));
        $code = preg_replace('/\D+/', '', (string) $request->query('code', ''));

        $with = ['user:id,name', 'interview:id,title,practice_config', 'softSkillAssessment:id,title,duration_minutes', 'contest:id,title,start_at,end_at'];
        $pair = null;
        if ($token !== '') {
            $pair = VaultPhonePairSession::with($with)
                ->where('pair_token', $token)
                ->first();
        } elseif ($code !== '') {
            $pair = VaultPhonePairSession::with($with)
                ->where('pair_code', $code)
                ->whereIn('status', [VaultPhonePairSession::STATUS_PENDING, VaultPhonePairSession::STATUS_CONNECTED, VaultPhonePairSession::STATUS_DISCONNECTED])
                ->latest('id')
                ->first();
        }

        if ($pair === null || ($pair->expires_at && $pair->expires_at->isPast()) || $pair->status === VaultPhonePairSession::STATUS_EXPIRED) {
            return response()->json(['message' => 'This QR pairing link has expired or is invalid. Generate a new QR code on your computer.', 'code' => 'pair_expired'], 404);
        }

        if ($pair->status === VaultPhonePairSession::STATUS_COMPLETED || $pair->linkedSessionHasEnded()) {
            if ($pair->surface === VaultPhonePairSession::SURFACE_SOFT_SKILL) {
                VaultPhonePairSession::expireAllForSoftSkillSession($pair->soft_skill_session_id, $pair->user_id, $pair->soft_skill_assessment_id);
            } elseif ($pair->surface === VaultPhonePairSession::SURFACE_CONTEST) {
                VaultPhonePairSession::expireAllForContestParticipant($pair->contest_participant_id, $pair->user_id, $pair->contest_id);
            } else {
                VaultPhonePairSession::expireAllForInterview($pair->interview_session_id, $pair->user_id, $pair->interview_id);
            }

            return response()->json(['message' => 'This session has already ended. This QR code has expired.', 'code' => 'interview_completed'], 410);
        }

        $firstName = explode(' ', trim((string) ($pair->user?->name ?? 'Candidate')))[0] ?: 'Candidate';
        $targetTitle = match ($pair->surface) {
            VaultPhonePairSession::SURFACE_SOFT_SKILL => $pair->softSkillAssessment?->title ?? 'Soft Skills Assessment',
            VaultPhonePairSession::SURFACE_CONTEST => $pair->contest?->title ?? 'Coding Round',
            default => $pair->interview?->title ?? 'AI Interview',
        };
        $durationSeconds = $this->resolveSessionDurationSeconds($pair);
        $intervalSeconds = max(10, (int) config('proctoring.vault_dual_camera.capture_interval_seconds', 30));

        return response()->json([
            'valid' => true,
            'surface' => $pair->surface ?? VaultPhonePairSession::SURFACE_INTERVIEW,
            'pair_token' => $pair->pair_token,
            'pair_code' => $pair->pair_code,
            'status' => $pair->status,
            'candidate_first_name' => $firstName,
            'interview_title' => $targetTitle,
            'duration_seconds' => $durationSeconds,
            'scheduled_interval_seconds' => $intervalSeconds,
            'scheduled_photos_target' => $this->scheduledTargetCount($durationSeconds, $intervalSeconds),
            'retention_days' => (int) config('proctoring.vault_dual_camera.retention_days', 30),
            'stun_servers' => $this->iceServersList(),
            'expires_at' => $pair->expires_at->toIso8601String(),
        ]);
    }

    /**
     * Phone grants camera permission and locks in connection.
     */
    public function connectPhone(Request $request, string $pairToken): JsonResponse
    {
        $pair = $this->validPhonePair($pairToken);

        $validated = $request->validate([
            'camera_label' => ['nullable', 'string', 'max:180'],
            'device_meta' => ['nullable', 'array'],
        ]);

        $now = now();
        $pair->update([
            'status' => VaultPhonePairSession::STATUS_CONNECTED,
            'camera_label' => $validated['camera_label'] ?? $pair->camera_label,
            'device_meta' => $validated['device_meta'] ?? $pair->device_meta,
            'connected_at' => $pair->connected_at ?? $now,
            'last_heartbeat_at' => $now,
        ]);

        $interviewActive = (bool) Cache::get("vault_cam_live_phase:{$pairToken}", false);
        Cache::put("vault_cam_owner:{$pairToken}", (int) $pair->user_id, 5400);
        Cache::put("vault_cam_meta:{$pairToken}", [
            'valid' => true,
            'interview_active' => $interviewActive,
        ], 60);

        return response()->json([
            'ok' => true,
            'status' => $pair->status,
            'connected_at' => $pair->connected_at?->toIso8601String(),
        ]);
    }

    /**
     * Phone periodic heartbeat (every ~3-4s): keeps liveness, exchanges WebRTC signaling, sends optional lobby preview,
     * and receives any pending instant capture command from the server/desktop.
     */
    public function heartbeatPhone(Request $request, string $pairToken): JsonResponse
    {
        $pair = $this->validPhonePair($pairToken);

        $validated = $request->validate([
            'preview_data_url' => ['nullable', 'string', 'max:90000'],
            'webrtc_answer' => ['nullable', 'array'],
            'ice_candidates' => ['nullable', 'array', 'max:30'],
            'camera_label' => ['nullable', 'string', 'max:180'],
        ]);

        $now = now();
        $updates = [
            'last_heartbeat_at' => $now,
        ];
        if ($pair->status !== VaultPhonePairSession::STATUS_CONNECTED) {
            $updates['status'] = VaultPhonePairSession::STATUS_CONNECTED;
            $updates['connected_at'] = $pair->connected_at ?? $now;
        }
        if (! empty($validated['camera_label'])) {
            $updates['camera_label'] = $validated['camera_label'];
        }
        $pair->update($updates);

        if (! empty($validated['preview_data_url']) && str_starts_with($validated['preview_data_url'], 'data:image/jpeg;base64,')) {
            Cache::put("vault_cam_preview:{$pairToken}", $validated['preview_data_url'], 12);
        }

        if (! empty($validated['webrtc_answer']) || ! empty($validated['ice_candidates'])) {
            $existing = Cache::get("vault_cam_rtc:{$pairToken}:phone", []);
            $existing = is_array($existing) ? $existing : [];
            if (! empty($validated['webrtc_answer'])) {
                $existing['answer'] = $validated['webrtc_answer'];
                $existing['updated_at'] = $now->timestamp;
            }
            if (! empty($validated['ice_candidates'])) {
                $prevIce = is_array($existing['ice'] ?? null) ? $existing['ice'] : [];
                $existing['ice'] = array_slice(array_merge($prevIce, $validated['ice_candidates']), -30);
            }
            Cache::put("vault_cam_rtc:{$pairToken}:phone", $existing, 120);
        }

        $interviewActive = (bool) Cache::get("vault_cam_live_phase:{$pairToken}", false);
        $interviewEnded = $pair->status === VaultPhonePairSession::STATUS_COMPLETED || $pair->linkedSessionHasEnded();
        if ($interviewEnded && $pair->status !== VaultPhonePairSession::STATUS_COMPLETED) {
            $pair->update(['status' => VaultPhonePairSession::STATUS_COMPLETED]);
        }

        Cache::put("vault_cam_owner:{$pairToken}", (int) $pair->user_id, 5400);
        Cache::put("vault_cam_meta:{$pairToken}", [
            'valid' => ! $interviewEnded,
            'interview_active' => $interviewActive,
        ], 60);

        $pendingCapture = Cache::pull("vault_cam_cmd:{$pairToken}");
        $rtcDesktop = Cache::get("vault_cam_rtc:{$pairToken}:desktop");
        $previewRequested = (bool) Cache::get("vault_cam_preview_req:{$pairToken}", false);

        return response()->json([
            'ok' => true,
            'interview_active' => $interviewActive,
            'interview_ended' => $interviewEnded,
            'pending_capture' => is_array($pendingCapture) ? $pendingCapture : null,
            'preview_requested' => $previewRequested || ! $interviewActive,
            'webrtc_desktop' => is_array($rtcDesktop) ? $rtcDesktop : null,
            'scheduled_count' => $pair->scheduled_count,
            'suspicious_count' => $pair->suspicious_count,
        ]);
    }

    /**
     * Cache-only ultra-fast live preview upload from the phone (~5 FPS) used ONLY while positioning on the Lobby screen.
     * Auto-stops the moment the candidate enters the live interview room (`interview_active = true`). Zero DB queries on steady frames.
     */
    public function uploadLivePreviewFrame(Request $request, string $pairToken): JsonResponse
    {
        $request->validate([
            'frame' => ['required', 'file', 'max:140'],
        ]);

        $meta = Cache::get("vault_cam_meta:{$pairToken}");
        if (! is_array($meta)) {
            $pair = $this->validPhonePair($pairToken);
            $meta = [
                'valid' => true,
                'interview_active' => (bool) Cache::get("vault_cam_live_phase:{$pairToken}", false),
            ];
            Cache::put("vault_cam_owner:{$pairToken}", (int) $pair->user_id, 5400);
            Cache::put("vault_cam_meta:{$pairToken}", $meta, 60);
        }

        if (empty($meta['valid'])) {
            return response()->json(['ok' => false, 'preview_stop' => true], 410);
        }

        if (! empty($meta['interview_active'])) {
            return response()->json(['ok' => true, 'preview_stop' => true]);
        }

        $bytes = (string) file_get_contents($request->file('frame')->getRealPath());
        if ($bytes !== '') {
            $seq = (string) now()->getTimestampMs();
            $liveStore = $this->liveFrameStore();
            $liveStore->put("vault_cam_live_bin:{$pairToken}", base64_encode($bytes), 10);
            $liveStore->put("vault_cam_live_seq:{$pairToken}", $seq, 10);
        }

        return response()->json(['ok' => true, 'preview_stop' => false]);
    }

    /**
     * Cache-only binary JPEG stream endpoint polled by the Desktop Lobby so the student sees smooth real-time phone video
     * even behind strict carrier NATs where direct WebRTC UDP fails.
     */
    public function streamLivePreviewFrame(Request $request, string $pairToken): Response
    {
        $ownerId = Cache::get("vault_cam_owner:{$pairToken}");
        if ($ownerId === null) {
            $pair = $this->ownPair($request, $pairToken);
            $ownerId = (int) $pair->user_id;
            Cache::put("vault_cam_owner:{$pairToken}", $ownerId, 5400);
        }
        abort_unless((int) $ownerId === (int) $request->user()->id, 404);

        $liveStore = $this->liveFrameStore();
        $seq = (string) $liveStore->get("vault_cam_live_seq:{$pairToken}", '');
        $since = (string) $request->query('since', '');
        if ($seq === '' || ($since !== '' && $seq === $since)) {
            return response('', 204, ['Cache-Control' => 'no-store, no-cache']);
        }

        $encoded = $liveStore->get("vault_cam_live_bin:{$pairToken}");
        $bytes = is_string($encoded) ? base64_decode($encoded, true) : false;
        if (! is_string($bytes) || $bytes === '') {
            return response('', 204, ['Cache-Control' => 'no-store, no-cache']);
        }

        return response($bytes, 200, [
            'Content-Type' => 'image/jpeg',
            'X-Frame-Seq' => $seq,
            'Cache-Control' => 'no-store, no-cache',
            'Access-Control-Expose-Headers' => 'X-Frame-Seq',
        ]);
    }

    /**
     * Phone uploads a compressed back-side photo (scheduled 1-5 or suspicious instant capture).
     */
    public function uploadPhonePhoto(Request $request, string $pairToken): JsonResponse
    {
        $pair = $this->validPhonePair($pairToken);

        $validated = $request->validate([
            'image' => ['required', 'file', 'max:'.max(1, intdiv((int) config('proctoring.vault_dual_camera.max_upload_bytes', 512 * 1024), 1024))],
            'capture_trigger' => ['required', 'string', 'in:scheduled,suspicious'],
            'suspicious_reason' => ['nullable', 'string', 'max:64'],
            'slot_index' => ['nullable', 'integer', 'min:1', 'max:255'],
            'captured_at' => ['nullable', 'integer'],
            'meta' => ['nullable', 'string', 'max:2000'],
        ]);

        // Ensure the linked exam/interview session id is resolved if the round started after pairing.
        $surface = $pair->surface ?? VaultPhonePairSession::SURFACE_INTERVIEW;
        $interviewSessionId = $pair->interview_session_id;
        $softSkillSessionId = $pair->soft_skill_session_id;
        $contestParticipantId = $pair->contest_participant_id;

        if ($surface === VaultPhonePairSession::SURFACE_SOFT_SKILL) {
            if ($softSkillSessionId === null && $pair->soft_skill_assessment_id !== null) {
                $softSkillSessionId = SoftSkillSession::where('soft_skill_assessment_id', $pair->soft_skill_assessment_id)
                    ->where('user_id', $pair->user_id)
                    ->latest('id')
                    ->value('id');
                if ($softSkillSessionId !== null) {
                    $pair->update(['soft_skill_session_id' => $softSkillSessionId]);
                }
            }
        } elseif ($surface === VaultPhonePairSession::SURFACE_CONTEST) {
            if ($contestParticipantId === null && $pair->contest_id !== null) {
                $contestParticipantId = ContestParticipant::where('contest_id', $pair->contest_id)
                    ->where('user_id', $pair->user_id)
                    ->latest('id')
                    ->value('id');
                if ($contestParticipantId !== null) {
                    $pair->update(['contest_participant_id' => $contestParticipantId]);
                }
            }
        } else {
            if ($interviewSessionId === null && $pair->interview_id !== null) {
                $interviewSessionId = InterviewSession::where('interview_id', $pair->interview_id)
                    ->where('user_id', $pair->user_id)
                    ->latest('id')
                    ->value('id');
                if ($interviewSessionId !== null) {
                    $pair->update(['interview_session_id' => $interviewSessionId]);
                }
            }
        }

        $meta = [];
        if (! empty($validated['meta'])) {
            $decoded = json_decode($validated['meta'], true);
            $meta = is_array($decoded) ? array_slice($decoded, 0, 20, true) : [];
        }

        $capturedAt = isset($validated['captured_at']) ? Carbon::createFromTimestampMs((int) $validated['captured_at']) : now();
        if ($capturedAt->gt(now()) || $capturedAt->lt(now()->subMinutes(10))) {
            $capturedAt = now();
        }

        try {
            $photo = $this->photos->store(
                userId: $pair->user_id,
                interviewId: $pair->interview_id,
                interviewSessionId: $interviewSessionId,
                phonePairSessionId: $pair->id,
                cameraSource: VaultProctoringPhoto::SOURCE_BACK_PHONE,
                captureTrigger: $validated['capture_trigger'],
                rawBytes: (string) file_get_contents($request->file('image')->getRealPath()),
                capturedAt: $capturedAt,
                suspiciousReason: $validated['suspicious_reason'] ?? null,
                slotIndex: isset($validated['slot_index']) ? (int) $validated['slot_index'] : null,
                meta: $meta,
                surface: $surface,
                softSkillSessionId: $softSkillSessionId,
                contestParticipantId: $contestParticipantId,
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'code' => 'bad_image'], 422);
        }

        $pair->update(['last_heartbeat_at' => now()]);

        // When the phone itself detects occlusion/tampering, tell the desktop to snap a matching front photo too.
        if ($validated['capture_trigger'] === VaultProctoringPhoto::TRIGGER_SUSPICIOUS
            && ($validated['suspicious_reason'] ?? null) === 'back_camera_blocked') {
            Cache::put("vault_cam_desktop_cmd:{$pair->pair_token}", [
                'trigger' => 'suspicious',
                'reason' => 'back_camera_blocked',
                'requested_at' => now()->getTimestampMs(),
            ], 60);
        }

        return response()->json([
            'stored' => $photo !== null,
            'photo_id' => $photo?->id,
            'size_bytes' => $photo?->size_bytes,
            'expires_at' => $photo?->expires_at?->toIso8601String(),
        ]);
    }

    /**
     * Phone notifies server when tab closes or camera stops.
     */
    public function disconnectPhone(Request $request, string $pairToken): JsonResponse
    {
        $pair = VaultPhonePairSession::where('pair_token', $pairToken)->first();
        if ($pair && ! in_array($pair->status, [VaultPhonePairSession::STATUS_COMPLETED, VaultPhonePairSession::STATUS_EXPIRED], true)) {
            $pair->update(['status' => VaultPhonePairSession::STATUS_DISCONNECTED]);

            if ((bool) Cache::get("vault_cam_live_phase:{$pairToken}", false)) {
                $surfaceWord = match ($pair->surface) {
                    VaultPhonePairSession::SURFACE_SOFT_SKILL => 'assessment',
                    VaultPhonePairSession::SURFACE_CONTEST => 'coding round',
                    default => 'interview',
                };
                $this->lockSessionIfLiveDisconnect(
                    $pair,
                    "Your {$surfaceWord} has been blocked because your back-side phone camera was disconnected during the {$surfaceWord}."
                );
            }
        }
        Cache::forget("vault_cam_preview:{$pairToken}");

        return response()->json(['ok' => true]);
    }

    private function lockSessionIfLiveDisconnect(VaultPhonePairSession $pair, string $reason): bool
    {
        if ($pair->surface === VaultPhonePairSession::SURFACE_SOFT_SKILL) {
            $session = $pair->softSkillSession()->with('proctoringSession')->first();
            if ($session === null && $pair->soft_skill_assessment_id !== null) {
                $session = SoftSkillSession::with('proctoringSession')
                    ->where('soft_skill_assessment_id', $pair->soft_skill_assessment_id)
                    ->where('user_id', $pair->user_id)
                    ->latest('id')
                    ->first();
            }

            if ($session === null || $session->isCompleted() || $session->proctoringSession === null) {
                return false;
            }

            $ps = app(SoftSkillProctoringService::class)->lockForBackCameraDisconnect($session, $reason);

            return $ps?->isLocked() ?? false;
        }

        if ($pair->surface === VaultPhonePairSession::SURFACE_CONTEST) {
            $participant = $pair->contestParticipant()->with(['contest', 'proctoringSession'])->first();
            if ($participant === null && $pair->contest_id !== null) {
                $participant = ContestParticipant::with(['contest', 'proctoringSession'])
                    ->where('contest_id', $pair->contest_id)
                    ->where('user_id', $pair->user_id)
                    ->latest('id')
                    ->first();
            }

            if ($participant === null || ($participant->contest?->hasEnded() ?? false) || $participant->proctoringSession === null) {
                return false;
            }

            $ps = app(ProctoringService::class)->lockForBackCameraDisconnect($participant, $reason);

            return $ps?->isLocked() ?? false;
        }

        $session = $pair->interviewSession()->with(['interview', 'proctoringSession'])->first();
        if ($session === null) {
            $session = InterviewSession::with(['interview', 'proctoringSession'])
                ->where('interview_id', $pair->interview_id)
                ->where('user_id', $pair->user_id)
                ->latest('id')
                ->first();
        }

        if ($session === null || $session->status === InterviewSession::STATUS_COMPLETED) {
            return false;
        }
        if ($session->interview && ! $session->interview->requiresDualCameraProctoring()) {
            return false;
        }
        if ($session->proctoringSession === null) {
            return false;
        }

        $ps = app(InterviewProctoringService::class)->lockForBackCameraDisconnect($session, $reason);

        return $ps?->isLocked() ?? false;
    }

    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
    // Helpers
    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Use an ultra-fast ephemeral cache store for 15-20 FPS binary live-preview frames
     * (never hitting the MySQL `cache` table when `CACHE_STORE=database`).
     */
    private function resolveSessionDurationSeconds(VaultPhonePairSession $pair): int
    {
        $pair->loadMissing(['interview:id,practice_config', 'softSkillAssessment:id,duration_minutes', 'contest:id,start_at,end_at']);

        $durationMinutes = match ($pair->surface) {
            VaultPhonePairSession::SURFACE_SOFT_SKILL => (int) ($pair->softSkillAssessment?->duration_minutes ?? 30),
            VaultPhonePairSession::SURFACE_CONTEST => ($pair->contest && $pair->contest->start_at && $pair->contest->end_at)
                ? max(15, (int) $pair->contest->start_at->diffInMinutes($pair->contest->end_at))
                : 60,
            default => (int) ($pair->interview?->practice_config['duration_minutes'] ?? 15),
        };

        return max(300, min(7200, $durationMinutes * 60));
    }

    private function scheduledTargetCount(int $durationSeconds, int $intervalSeconds): int
    {
        $maxScheduled = max(1, (int) config('proctoring.vault_dual_camera.scheduled_photos_per_camera', 240));

        return min($maxScheduled, max(1, (int) floor($durationSeconds / max(10, $intervalSeconds))));
    }

    private function liveFrameStore(): CacheRepository
    {
        $default = (string) config('cache.default', 'file');

        return Cache::store($default === 'database' ? 'file' : $default);
    }

    /**
     * Multi-provider STUN (+ optional TURN) list for fast WebRTC P2P NAT traversal across Wi-Fi & 4G/5G.
     *
     * @return array<int, string>
     */
    private function iceServersList(): array
    {
        $configured = array_values((array) config('integrity.network.stun_servers', []));
        $defaults = [
            'stun:stun.l.google.com:19302',
            'stun:stun1.l.google.com:19302',
            'stun:stun2.l.google.com:19302',
            'stun:stun.cloudflare.com:3478',
        ];

        return array_values(array_unique(array_merge($configured, $defaults)));
    }

    private function ownPair(Request $request, string $pairToken): VaultPhonePairSession
    {
        $pair = VaultPhonePairSession::where('pair_token', $pairToken)->first();
        abort_unless($pair !== null && (int) $pair->user_id === (int) $request->user()->id, 404);

        return $pair;
    }

    private function validPhonePair(string $pairToken): VaultPhonePairSession
    {
        $pair = VaultPhonePairSession::where('pair_token', $pairToken)->first();
        abort_unless($pair !== null, 404, 'Unknown pairing session.');

        if ($pair->status === VaultPhonePairSession::STATUS_EXPIRED || ($pair->expires_at && $pair->expires_at->isPast())) {
            if ($pair->status !== VaultPhonePairSession::STATUS_EXPIRED) {
                $pair->update(['status' => VaultPhonePairSession::STATUS_EXPIRED, 'expires_at' => now()]);
                VaultPhonePairSession::forgetCachedSignaling($pair->pair_token);
            }
            abort(410, 'Pairing session expired.');
        }

        if ($pair->status === VaultPhonePairSession::STATUS_COMPLETED || $pair->linkedSessionHasEnded()) {
            if ($pair->surface === VaultPhonePairSession::SURFACE_SOFT_SKILL) {
                VaultPhonePairSession::expireAllForSoftSkillSession($pair->soft_skill_session_id, $pair->user_id, $pair->soft_skill_assessment_id);
            } elseif ($pair->surface === VaultPhonePairSession::SURFACE_CONTEST) {
                VaultPhonePairSession::expireAllForContestParticipant($pair->contest_participant_id, $pair->user_id, $pair->contest_id);
            } else {
                VaultPhonePairSession::expireAllForInterview($pair->interview_session_id, $pair->user_id, $pair->interview_id);
            }
            abort(410, 'Session already ended. Pairing QR expired.');
        }

        return $pair;
    }

    private function generateUniqueCode(): string
    {
        for ($i = 0; $i < 8; $i++) {
            $code = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
            $exists = VaultPhonePairSession::where('pair_code', $code)
                ->whereIn('status', [VaultPhonePairSession::STATUS_PENDING, VaultPhonePairSession::STATUS_CONNECTED])
                ->where('expires_at', '>', now())
                ->exists();
            if (! $exists) {
                return $code;
            }
        }

        return str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
    }
}
