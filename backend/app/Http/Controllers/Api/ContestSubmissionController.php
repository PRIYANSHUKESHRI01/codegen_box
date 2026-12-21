<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CampusDriveRound;
use App\Models\CampusDriveRoundAssignment;
use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\ContestProblem;
use App\Models\ProblemTestCase;
use App\Models\VaultPhonePairSession;
use App\Services\CampusDriveService;
use App\Services\Judge\JudgeQueue;
use App\Services\Judge\JudgeRequest;
use App\Services\Integrity\IntegrityService;
use App\Services\JudgeService;
use App\Services\ProblemCodeGenerator\StarterCodeGenerator;
use App\Services\ProctoringService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

/**
 * Fetch/run/submit for one contest problem. Judges through the same queued
 * pipeline (JudgeQueue -> JudgeSubmissionJob -> JudgeService) practice
 * submissions use, so contest verdicts can never diverge from practice
 * verdicts for the same code. Live-contest work goes on the highest-priority
 * queue, so a participant's submit is never stuck behind practice traffic.
 *
 * The verdict and its ContestSubmission row are written by the job once a
 * real verdict exists, stamped with the time the participant CLICKED (queue
 * delay never costs a penalty minute) and keyed by the job token so a retry
 * can't double-count an attempt. An infrastructure failure records nothing.
 *
 * While a contest is live, every action here requires registration. Once a
 * contest has ended, show()/run() stay open to ANY authenticated student —
 * a free "solve it after the fact" practice mode that costs nothing extra
 * to support — but submit() is permanently closed; a separate
 * virtual-contest mode (own timer, own scoring) is explicitly out of scope.
 */
class ContestSubmissionController extends Controller
{

    public function show(Request $request, Contest $contest, ContestProblem $contestProblem, StarterCodeGenerator $starterCodeGenerator)
    {
        $this->assertVisible($request, $contest, $contestProblem);
        if (! $contest->hasEnded()) {
            $this->assertRegistered($request, $contest);
        }

        // Same curated shape as ProblemController::show() — the hidden
        // suite backing a contest problem must never reach the client
        // either, and matters more here (a contest's real judging integrity
        // depends on it, not just a practice problem's).
        return response()->json([
            ...static::formatContestProblem($contestProblem, $starterCodeGenerator),
            'dual_camera_required' => $contest->requiresDualCameraProctoring(),
        ]);
    }

    /**
     * Shared problem serializer so both single-problem `show()` and bulk
     * `ContestController::show(?include_details=1)` return identical curated fields
     * (and never expose hidden test cases).
     *
     * @return array{problem: array<string, mixed>, points: int}
     */
    public static function formatContestProblem(ContestProblem $contestProblem, StarterCodeGenerator $starterCodeGenerator): array
    {
        $problem = $contestProblem->problem;
        $meta = $problem->relationLoaded('sampleTestCases')
            ? ['samples' => $problem->sampleTestCases->take(3), 'counts' => $problem->caseCounts()]
            : $problem->cachedMeta();
        $samples = $meta['samples'];

        $isSql = $problem->isSql();

        return [
            'problem' => [
                'id' => $problem->id,
                'slug' => $problem->slug,
                'title' => $problem->title,
                'difficulty' => $problem->difficulty,
                'problem_type' => $problem->problem_type ?: \App\Models\Problem::TYPE_CODING,
                'tags' => $problem->tags ?? [],
                'description' => $problem->description,
                'sql_schema' => $isSql ? $problem->sql_schema : null,
                'sql_dialect' => $isSql ? ($problem->sql_dialect ?? 'sqlite') : null,
                'sql_order_sensitive' => $isSql ? (bool) $problem->sql_order_sensitive : null,
                'constraints' => $problem->constraints ?? [],
                'hints' => $problem->hints ?? [],
                'examples' => $samples->map(function (ProblemTestCase $tc) use ($problem, $isSql) {
                    if ($isSql) {
                        $inputs = is_array($tc->inputs) ? $tc->inputs : [];
                        $expected = is_array($tc->expected_output) ? $tc->expected_output : [];

                        return [
                            'input' => $tc->prettyInput($problem->params),
                            'output' => json_encode($expected),
                            'explanation' => $tc->explanation,
                            'tables' => $inputs['tables'] ?? [],
                            'expected_table' => [
                                'columns' => $expected['columns'] ?? [],
                                'rows' => $expected['rows'] ?? [],
                            ],
                        ];
                    }

                    return [
                        'input' => $tc->prettyInput($problem->params),
                        'output' => json_encode($tc->expected_output),
                        'explanation' => $tc->explanation,
                    ];
                })->values()->all(),
                'starter_code' => $starterCodeGenerator->generateAll($problem),
                'case_counts' => $meta['counts'],
            ],
            'points' => (int) $contestProblem->points,
        ];
    }

    public function run(Request $request, Contest $contest, ContestProblem $contestProblem, JudgeQueue $queue): JsonResponse
    {
        $this->assertVisible($request, $contest, $contestProblem);
        if (! $contest->hasEnded()) {
            $this->assertRegistered($request, $contest, gate: true);
        }

        return $this->enqueue($request, $contest, $contestProblem, JudgeRequest::KIND_RUN, $queue);
    }

    public function submit(Request $request, Contest $contest, ContestProblem $contestProblem, JudgeQueue $queue): JsonResponse
    {
        $this->assertVisible($request, $contest, $contestProblem);

        if ($contest->hasEnded()) {
            return response()->json([
                'message' => 'This contest has ended — submissions are closed, but you can still run it for practice.',
            ], 422);
        }

        $this->assertRegistered($request, $contest, gate: true);

        return $this->enqueue($request, $contest, $contestProblem, JudgeRequest::KIND_SUBMIT, $queue);
    }

    private function enqueue(Request $request, Contest $contest, ContestProblem $contestProblem, string $kind, JudgeQueue $queue): JsonResponse
    {
        $problem = $contestProblem->problem;
        $validated = $this->validateInput($request, $problem);

        $result = $queue->enqueue(
            JudgeRequest::contest(
                $kind,
                ! $contest->hasEnded(),
                $request->user()->id,
                $problem->id,
                $contest->id,
                $contestProblem->id,
                $validated['language'],
                $validated['code'],
            ),
            $problem
        );

        return response()->json($result['body'], $result['status'], $result['headers']);
    }

    /**
     * Plain route-model-binding does not verify nested-param ownership —
     * must check explicitly on every method. The college-visibility check
     * matters most here: once a contest ends, show()/run() below stay open
     * to any authenticated student with no registration check at all, so
     * this is the only thing stopping a student at an unrelated college
     * from freely practicing a company/tpo_mock contest's problems.
     */
    private function assertVisible(Request $request, Contest $contest, ContestProblem $contestProblem): void
    {
        abort_unless($contestProblem->contest_id === $contest->id, 404);
        abort_unless($contest->hasStarted(), 404);
        abort_unless($contest->isVisibleToUser($request->user()), 404);

        if ($contest->contest_type === Contest::CONTEST_TYPE_COLLEGE_ASSESSMENT && $request->user()) {
            app(\App\Services\CollegeAssessmentService::class)->assertStageAccessible($request->user(), 'coding', $contest->id);
        }

        $driveRoundId = Cache::remember("contest:drive_round_id:{$contest->id}", 60, static function () use ($contest) {
            return CampusDriveRound::where('contest_id', $contest->id)->value('id') ?: 0;
        });
        $driveRound = $driveRoundId > 0 ? CampusDriveRound::find($driveRoundId) : null;
        if ($driveRound && $request->user()) {
            $driveAssignment = CampusDriveRoundAssignment::where('campus_drive_round_id', $driveRound->id)
                ->where('user_id', $request->user()->id)
                ->first();
            $assignedIds = app(CampusDriveService::class)->assignedCodingProblemIds($driveRound, $driveAssignment);
            if ($assignedIds !== null && ! in_array((int) $contestProblem->problem_id, $assignedIds, true)) {
                abort(403, 'This coding problem belongs to a different rotated question set.');
            }
        }
    }

    /**
     * Also the server-side proctoring lock check — every call site here
     * only invokes this while the contest hasn't ended, which is exactly
     * when a 3-strike lock (see ProctoringService) needs to keep biting.
     * This is what makes the lock real rather than cosmetic: even a
     * tampered/modified client that stops reporting violations still hits
     * this on its very next run/submit/show call.
     */
    private function assertRegistered(Request $request, Contest $contest, bool $gate = false): void
    {
        $participant = ContestParticipant::with('proctoringSession')
            ->where('contest_id', $contest->id)
            ->where('user_id', $request->user()->id)
            ->first();

        abort_unless($participant, 403, 'You must register for this contest first.');

        if ($participant->proctoringSession?->isLocked()) {
            abort(403, 'Session blocked due to suspicious activity. If this happened by mistake, please contact AptRun Support.');
        }

        // run / submit also need a live proctoring signal — without one they are refused, so a script that never opens the
        // page (no camera, no heartbeat) cannot submit. show() stays open: the page loads the problem BEFORE the consent gate.
        if ($gate) {
            app(IntegrityService::class)->gate('contest', $participant->proctoringSession, $request->user());

            if ($participant->proctoringSession !== null && $contest->requiresDualCameraProctoring()) {
                $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);
                $livePair = VaultPhonePairSession::query()
                    ->where('user_id', $participant->user_id)
                    ->where('surface', VaultPhonePairSession::SURFACE_CONTEST)
                    ->where('contest_participant_id', $participant->id)
                    ->where('status', VaultPhonePairSession::STATUS_CONNECTED)
                    ->latest('id')
                    ->first();

                if ($livePair === null || ! $livePair->isLive($staleSeconds)) {
                    app(ProctoringService::class)->lockForBackCameraDisconnect(
                        $participant,
                        'Back-side phone camera disconnected during the coding round.'
                    );
                    abort(403, 'Session blocked because your back-side phone camera disconnected.');
                }
            }
        }
    }

    private function validateInput(Request $request, \App\Models\Problem $problem): array
    {
        return $request->validate([
            'language' => ['required', 'string', Rule::in(JudgeService::allowedLanguagesFor($problem))],
            'code' => ['required', 'string', 'max:'.(int) config('judge.limits.max_code_length', 65536)],
        ]);
    }
}
