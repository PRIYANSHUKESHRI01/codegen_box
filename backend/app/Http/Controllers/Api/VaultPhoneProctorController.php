<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Interview;
use App\Models\InterviewSession;
use App\Models\VaultPhonePairSession;
use App\Models\VaultProctoringPhoto;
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
 * Dual-Camera QR Pairing & Compressed Photo Capture for Vault AI Interviews ONLY.
 *
 * Designed for 2,000+ concurrent interviews on AWS:
 *  - Transient WebRTC signaling, live lobby alignment previews, and instant capture commands live in Cache/Redis
 *    with short TTLs so MySQL never churns on signaling frames.
 *  - Persistent compressed photos (~15-25 KB JPEG) are stored in `vault_proctoring_photos` with `expires_at = +30 days`.
 *  - Mock AI Interviews are explicitly rejected — this controller only operates on Vault AI qualification sets.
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
            'interview_slug' => ['required', 'string', 'max:190'],
        ]);

        $interview = Interview::where('slug', $validated['interview_slug'])->firstOrFail();
        abort_unless($interview->isVisibleToUser($request->user()), 404);
        abort_unless($this->photos->isVaultQualificationInterview($interview), 422, 'Dual-camera proctoring applies only to Vault AI Interviews.');

        $user = $request->user();
        $session = InterviewSession::with('proctoringSession')
            ->where('interview_id', $interview->id)
            ->where('user_id', $user->id)
            ->first();

        if ($session !== null && ($session->status === InterviewSession::STATUS_COMPLETED || $session->proctoringSession?->isLocked())) {
            VaultPhonePairSession::expireAllForInterview($session->id, $user->id, $interview->id);

            return response()->json([
                'message' => 'This Vault AI Interview has already ended or been locked. QR pairing is no longer available.',
                'code' => 'interview_ended',
            ], 410);
        }

        $ttlMinutes = max(15, (int) config('proctoring.vault_dual_camera.pair_ttl_minutes', 90));
        $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);

        $pair = VaultPhonePairSession::where('user_id', $user->id)
            ->where('interview_id', $interview->id)
            ->whereIn('status', [VaultPhonePairSession::STATUS_PENDING, VaultPhonePairSession::STATUS_CONNECTED])
            ->where('expires_at', '>', now())
            ->latest('id')
            ->first();

        if ($pair === null) {
            VaultPhonePairSession::expireAllForInterview($session?->id, $user->id, $interview->id);
            $pair = VaultPhonePairSession::create([
                'user_id' => $user->id,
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

        $frontendBase = rtrim((string) (config('app.frontend_url') ?: config('brand.site_url', 'https://aptrun.com')), '/');
        $qrPath = '/proctor-cam?t='.$pair->pair_token;

        Cache::put("vault_cam_owner:{$pair->pair_token}", (int) $user->id, $ttlMinutes * 60);
        Cache::put("vault_cam_live_phase:{$pair->pair_token}", false, 7200);

        return response()->json([
            'pair_token' => $pair->pair_token,
            'pair_code' => $pair->pair_code,
            'status' => $pair->status,
            'is_live' => $pair->isLive($staleSeconds),
            'qr_path' => $qrPath,
            'qr_url' => $frontendBase !== '' ? $frontendBase.$qrPath : $qrPath,
            'stun_servers' => $this->iceServersList(),
            'expires_at' => $pair->expires_at->toIso8601String(),
            'scheduled_photos_target' => (int) config('proctoring.vault_dual_camera.scheduled_photos_per_camera', 5),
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

        // If the phone used to be connected and went quiet past stale_seconds, surface disconnected cleanly.
        $effectiveStatus = $pair->status;
        if ($pair->status === VaultPhonePairSession::STATUS_CONNECTED && ! $isLive) {
            $effectiveStatus = VaultPhonePairSession::STATUS_DISCONNECTED;
        }

        $includePreview = $request->boolean('preview', true);
        $previewDataUrl = $includePreview ? Cache::get("vault_cam_preview:{$pairToken}") : null;
        $rtcPhone = Cache::get("vault_cam_rtc:{$pairToken}:phone");

        return response()->json([
            'pair_token' => $pair->pair_token,
            'status' => $effectiveStatus,
            'is_live' => $isLive,
            'camera_label' => $pair->camera_label,
            'device_meta' => $pair->device_meta,
            'connected_at' => $pair->connected_at?->toIso8601String(),
            'last_heartbeat_at' => $pair->last_heartbeat_at?->toIso8601String(),
            'last_capture_at' => $pair->last_capture_at?->toIso8601String(),
            'scheduled_count' => $pair->scheduled_count,
            'suspicious_count' => $pair->suspicious_count,
            'preview_data_url' => is_string($previewDataUrl) ? $previewDataUrl : null,
            'webrtc_phone' => is_array($rtcPhone) ? $rtcPhone : null,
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
            'slot_index' => ['nullable', 'integer', 'min:1', 'max:10'],
            'preview_needed' => ['nullable', 'boolean'],
            'interview_live' => ['nullable', 'boolean'],
        ]);

        if (! empty($validated['offer']) || ! empty($validated['ice_candidates'])) {
            $existing = Cache::get("vault_cam_rtc:{$pairToken}:desktop", []);
            $existing = is_array($existing) ? $existing : [];
            if (! empty($validated['offer'])) {
                $existing['offer'] = $validated['offer'];
                $existing['updated_at'] = now()->timestamp;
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
            'interview_slug' => ['required', 'string', 'max:190'],
            'capture_trigger' => ['required', 'string', 'in:scheduled,suspicious'],
            'suspicious_reason' => ['nullable', 'string', 'max:64'],
            'slot_index' => ['nullable', 'integer', 'min:1', 'max:10'],
            'captured_at' => ['nullable', 'integer'],
            'pair_token' => ['nullable', 'string', 'max:64'],
            'meta' => ['nullable', 'string', 'max:2000'],
        ]);

        $interview = Interview::where('slug', $validated['interview_slug'])->firstOrFail();
        abort_unless($interview->isVisibleToUser($request->user()), 404);
        abort_unless($this->photos->isVaultQualificationInterview($interview), 422, 'Dual-camera photo storage applies only to Vault AI Interviews.');

        $user = $request->user();
        $session = InterviewSession::where('interview_id', $interview->id)
            ->where('user_id', $user->id)
            ->first();
        abort_unless($session !== null, 403, 'Interview session not started.');

        $pair = null;
        if (! empty($validated['pair_token'])) {
            $pair = VaultPhonePairSession::where('pair_token', $validated['pair_token'])
                ->where('user_id', $user->id)
                ->first();
        } else {
            $pair = VaultPhonePairSession::where('user_id', $user->id)
                ->where('interview_id', $interview->id)
                ->whereIn('status', [VaultPhonePairSession::STATUS_CONNECTED, VaultPhonePairSession::STATUS_DISCONNECTED])
                ->latest('id')
                ->first();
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
                interviewId: $interview->id,
                interviewSessionId: $session->id,
                phonePairSessionId: $pair?->id,
                cameraSource: VaultProctoringPhoto::SOURCE_FRONT_WEBCAM,
                captureTrigger: $validated['capture_trigger'],
                rawBytes: (string) file_get_contents($request->file('image')->getRealPath()),
                capturedAt: $capturedAt,
                suspiciousReason: $validated['suspicious_reason'] ?? null,
                slotIndex: isset($validated['slot_index']) ? (int) $validated['slot_index'] : null,
                meta: $meta,
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'code' => 'bad_image'], 422);
        }

        // If this is a suspicious event, automatically signal the back-side phone to take an instant photo too.
        if ($validated['capture_trigger'] === VaultProctoringPhoto::TRIGGER_SUSPICIOUS && $pair !== null) {
            Cache::put("vault_cam_cmd:{$pair->pair_token}", [
                'trigger' => 'suspicious',
                'reason' => $validated['suspicious_reason'] ?? 'suspicious_activity',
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

        $pair = null;
        if ($token !== '') {
            $pair = VaultPhonePairSession::with(['user:id,name', 'interview:id,title,practice_config'])
                ->where('pair_token', $token)
                ->first();
        } elseif ($code !== '') {
            $pair = VaultPhonePairSession::with(['user:id,name', 'interview:id,title,practice_config'])
                ->where('pair_code', $code)
                ->whereIn('status', [VaultPhonePairSession::STATUS_PENDING, VaultPhonePairSession::STATUS_CONNECTED, VaultPhonePairSession::STATUS_DISCONNECTED])
                ->latest('id')
                ->first();
        }

        if ($pair === null || ($pair->expires_at && $pair->expires_at->isPast()) || $pair->status === VaultPhonePairSession::STATUS_EXPIRED) {
            return response()->json(['message' => 'This QR pairing link has expired or is invalid. Generate a new QR code on your computer.', 'code' => 'pair_expired'], 404);
        }

        if ($pair->status === VaultPhonePairSession::STATUS_COMPLETED || $pair->linkedSessionHasEnded()) {
            VaultPhonePairSession::expireAllForInterview($pair->interview_session_id, $pair->user_id, $pair->interview_id);

            return response()->json(['message' => 'This Vault AI Interview has already ended. This QR code has expired.', 'code' => 'interview_completed'], 410);
        }

        $firstName = explode(' ', trim((string) ($pair->user?->name ?? 'Candidate')))[0] ?: 'Candidate';
        $durationMinutes = (int) ($pair->interview?->practice_config['duration_minutes'] ?? 15);

        return response()->json([
            'valid' => true,
            'pair_token' => $pair->pair_token,
            'pair_code' => $pair->pair_code,
            'status' => $pair->status,
            'candidate_first_name' => $firstName,
            'interview_title' => $pair->interview?->title ?? 'Vault AI Interview',
            'duration_seconds' => max(300, min(1800, $durationMinutes * 60)),
            'scheduled_photos_target' => (int) config('proctoring.vault_dual_camera.scheduled_photos_per_camera', 5),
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
        $interviewEnded = $pair->status === VaultPhonePairSession::STATUS_COMPLETED;
        if ($pair->interview_session_id !== null) {
            $sessionStatus = InterviewSession::whereKey($pair->interview_session_id)->value('status');
            if ($sessionStatus === InterviewSession::STATUS_COMPLETED) {
                $interviewEnded = true;
                $pair->update(['status' => VaultPhonePairSession::STATUS_COMPLETED]);
            }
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
            'slot_index' => ['nullable', 'integer', 'min:1', 'max:10'],
            'captured_at' => ['nullable', 'integer'],
            'meta' => ['nullable', 'string', 'max:2000'],
        ]);

        // Ensure interview_session_id is resolved if the interview started after pairing.
        $interviewSessionId = $pair->interview_session_id;
        if ($interviewSessionId === null) {
            $interviewSessionId = InterviewSession::where('interview_id', $pair->interview_id)
                ->where('user_id', $pair->user_id)
                ->latest('id')
                ->value('id');
            if ($interviewSessionId !== null) {
                $pair->update(['interview_session_id' => $interviewSessionId]);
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
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'code' => 'bad_image'], 422);
        }

        $pair->update(['last_heartbeat_at' => now()]);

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
        }
        Cache::forget("vault_cam_preview:{$pairToken}");

        return response()->json(['ok' => true]);
    }

    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
    // Helpers
    // ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

    /**
     * Use an ultra-fast ephemeral cache store for 15-20 FPS binary live-preview frames
     * (never hitting the MySQL `cache` table when `CACHE_STORE=database`).
     */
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
            VaultPhonePairSession::expireAllForInterview($pair->interview_session_id, $pair->user_id, $pair->interview_id);
            abort(410, 'Interview already ended. Pairing QR expired.');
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
