<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Interview;
use App\Models\InterviewProctoringViolation;
use App\Models\InterviewQuestion;
use App\Models\InterviewSession;
use App\Models\VaultPhonePairSession;
use App\Services\Integrity\IntegrityService;
use App\Services\InterviewProctoringService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Student-facing proctoring endpoints for taking an AI interview — mirrors
 * ContestProctoringController exactly. start() is called once the consent
 * gate completes (see frontend InterviewProctoringConsentGate);
 * reportViolation() is called by the client's tab-switch/fullscreen/
 * devtools detectors as they fire. The server — not the client — decides
 * when 3 strikes locks a candidate out (see InterviewProctoringService), so
 * InterviewController::start()/answer() independently re-check lock status
 * on every call regardless of what this controller reports back.
 */
class InterviewProctoringController extends Controller
{
    public function __construct(private readonly InterviewProctoringService $proctoring, private readonly IntegrityService $integrity) {}

    public function start(Request $request, Interview $interview)
    {
        abort_unless($interview->isVisibleToUser($request->user()), 404);

        $session = $this->session($request, $interview);

        if (InterviewController::isMobilePhoneUserAgent((string) $request->userAgent())) {
            return InterviewController::desktopRequiredResponse();
        }

        $validated = $request->validate([
            'device_info' => ['nullable', 'array'],
            'identity_photo' => ['nullable', 'string', 'max:300000'],
            'integrity' => ['nullable', 'array'],
            'pair_token' => ['nullable', 'string', 'max:64'],
        ]);

        // Vault AI Interviews require a live QR-paired back-side phone camera (when enabled).
        $isVaultQualification = ! empty($interview->practice_config['qualification_id']);
        if ($isVaultQualification
            && config('integrity.enabled', true)
            && config('proctoring.vault_dual_camera.enabled', true)
            && config('proctoring.vault_dual_camera.back_camera_required', true)) {
            $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);
            $pairQuery = VaultPhonePairSession::where('user_id', $request->user()->id)
                ->where('interview_id', $interview->id);
            if (! empty($validated['pair_token'])) {
                $pairQuery->where('pair_token', $validated['pair_token']);
            }
            $pair = $pairQuery->latest('id')->first();

            if ($pair === null || ! $pair->isLive($staleSeconds)) {
                return response()->json([
                    'message' => 'Please scan the QR code and connect your back-side phone camera before starting your Vault AI Interview.',
                    'code' => 'back_camera_required',
                ], 428);
            }

            if ($pair->interview_session_id === null || (int) $pair->interview_session_id !== (int) $session->id) {
                $pair->update(['interview_session_id' => $session->id]);
            }
        }

        // Before anything is created: may this attempt begin from here, on this machine?
        $this->integrity->preflight($request->user(), 'interview', $request);

        $proctoringSession = $this->proctoring->startOrResume($session, $validated['device_info'] ?? []);

        if (! empty($validated['identity_photo'])) {
            $this->proctoring->storeIdentityPhoto($proctoringSession, $validated['identity_photo']);
        }

        // The integrity layer (heartbeat, evidence, device/address binding). Null when it is switched off.
        $integrity = $this->integrity->attach(
            $request->user(),
            'interview',
            $proctoringSession,
            ($validated['integrity'] ?? []) + ['context' => ['interview_id' => $interview->id]],
            $request,
        );

        return response()->json(['session' => $this->sessionPayload($proctoringSession), 'integrity' => $integrity]);
    }

    public function reportViolation(Request $request, Interview $interview)
    {
        $session = $this->session($request, $interview);
        $proctoringSession = $session->proctoringSession;
        abort_unless($proctoringSession, 404, 'No active proctoring session for this interview — call start first.');

        $validated = $request->validate([
            'type' => ['required', Rule::in(InterviewProctoringViolation::TYPES)],
            'meta' => ['nullable', 'array'],
        ]);

        $currentQuestion = InterviewQuestion::where('interview_id', $interview->id)
            ->orderBy('display_order')
            ->get()
            ->get($session->current_question_order);

        $result = $this->proctoring->recordViolation(
            $proctoringSession,
            $validated['type'],
            $currentQuestion,
            $request->ip(),
            $validated['meta'] ?? [],
        );

        return response()->json([
            'session' => $this->sessionPayload($result['session']),
            'locked' => $result['locked'],
        ]);
    }

    private function session(Request $request, Interview $interview): InterviewSession
    {
        $session = InterviewSession::where('interview_id', $interview->id)
            ->where('user_id', $request->user()->id)
            ->first();

        abort_unless($session, 403, 'You must start this interview first.');

        return $session;
    }

    private function sessionPayload($proctoringSession): array
    {
        return [
            'status' => $proctoringSession->status,
            'violation_count' => $proctoringSession->violation_count,
            'max_violations' => (int) config('proctoring.max_violations_before_lock', 3),
            'locked_at' => $proctoringSession->locked_at,
        ];
    }
}
