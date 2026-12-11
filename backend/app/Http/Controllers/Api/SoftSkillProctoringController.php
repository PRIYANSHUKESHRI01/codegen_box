<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SoftSkillProctoringSession;
use App\Models\SoftSkillProctoringViolation;
use App\Models\SoftSkillSession;
use App\Models\VaultPhonePairSession;
use App\Services\Integrity\IntegrityService;
use App\Services\SoftSkillProctoringService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Student-facing proctoring endpoints for taking a Soft Skills test — mirrors
 * InterviewProctoringController / ContestProctoringController. start() is
 * called once the consent gate completes (frontend ProctoringConsentGate);
 * reportViolation() is called by the client's tab-switch/fullscreen/devtools
 * detectors as they fire. The server — not the client — decides when the
 * strike limit ends an attempt (SoftSkillProctoringService), and
 * SoftSkillController::answer()/submit() independently re-check the lock on
 * every call regardless of what this controller reports back.
 */
class SoftSkillProctoringController extends Controller
{
    public function __construct(private readonly SoftSkillProctoringService $proctoring, private readonly IntegrityService $integrity) {}

    public function start(Request $request, SoftSkillSession $softSkillSession)
    {
        $this->authorizeOwner($request, $softSkillSession);

        // A finished attempt has nothing left to protect, and must not grow a
        // fresh proctoring session after the fact.
        abort_if($softSkillSession->isCompleted(), 422, 'This assessment has already been submitted.');

        $validated = $request->validate([
            'device_info' => ['nullable', 'array'],
            'integrity' => ['nullable', 'array'],
            'pair_token' => ['nullable', 'string', 'max:64'],
        ]);

        $softSkillSession->loadMissing('assessment');

        if ($softSkillSession->assessment?->requiresDualCameraProctoring($request->user()) === true) {
            $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);
            $pairQuery = VaultPhonePairSession::where('user_id', $request->user()->id)
                ->where('surface', VaultPhonePairSession::SURFACE_SOFT_SKILL)
                ->where('soft_skill_assessment_id', $softSkillSession->soft_skill_assessment_id);
            if (! empty($validated['pair_token'])) {
                $pairQuery->where('pair_token', $validated['pair_token']);
            }
            $pair = $pairQuery->latest('id')->first();

            if ($pair === null || ! $pair->isLive($staleSeconds)) {
                return response()->json([
                    'message' => 'Please scan the QR code and connect your back-side phone camera before starting the assessment.',
                    'code' => 'back_camera_required',
                ], 428);
            }

            if ($pair->soft_skill_session_id === null || (int) $pair->soft_skill_session_id !== (int) $softSkillSession->id) {
                $pair->update(['soft_skill_session_id' => $softSkillSession->id]);
            }
        }

        // Before anything is created (this call restarts the attempt's clock): may it begin from here, on this machine?
        $this->integrity->preflight($request->user(), 'soft_skill', $request);

        $proctoringSession = $this->proctoring->startOrResume($softSkillSession, $validated['device_info'] ?? []);
        $softSkillSession->refresh()->loadMissing('assessment');

        // The integrity layer (heartbeat, evidence, device/address binding). Null when it is switched off.
        $integrity = $this->integrity->attach($request->user(), 'soft_skill', $proctoringSession, $validated['integrity'] ?? [], $request);

        return response()->json([
            'session' => $this->sessionPayload($proctoringSession),
            'deadline_at' => $softSkillSession->started_at?->copy()->addMinutes($softSkillSession->assessment->duration_minutes ?? 45)->toIso8601String(),
            'integrity' => $integrity,
        ]);
    }

    public function reportViolation(Request $request, SoftSkillSession $softSkillSession)
    {
        $this->authorizeOwner($request, $softSkillSession);

        $proctoringSession = $softSkillSession->proctoringSession;
        abort_unless($proctoringSession, 404, 'No active proctoring session for this test — call start first.');

        $validated = $request->validate([
            'type' => ['required', Rule::in(SoftSkillProctoringViolation::TYPES)],
            'meta' => ['nullable', 'array'],
        ]);

        $result = $this->proctoring->recordViolation(
            $proctoringSession,
            $validated['type'],
            $request->ip(),
            $validated['meta'] ?? [],
        );

        return response()->json([
            'session' => $this->sessionPayload($result['session']),
            'locked' => $result['locked'],
        ]);
    }

    private function authorizeOwner(Request $request, SoftSkillSession $softSkillSession): void
    {
        abort_unless($softSkillSession->user_id === $request->user()->id, 404);
    }

    /** Same JSON keys as the contest/interview payload (frontend ProctoringSessionState). */
    private function sessionPayload(SoftSkillProctoringSession $proctoringSession): array
    {
        return [
            'status' => $proctoringSession->status,
            'violation_count' => $proctoringSession->violation_count,
            'max_violations' => (int) config('proctoring.max_violations_before_lock', 3),
            'locked_at' => $proctoringSession->locked_at,
        ];
    }
}
