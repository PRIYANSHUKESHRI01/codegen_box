<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CampusDriveRound;
use App\Models\CampusDriveRoundAssignment;
use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\ContestSubmission;
use App\Models\SoftSkillSession;
use App\Services\CampusDriveService;
use App\Services\DailyChallengeService;
use App\Services\ProblemCodeGenerator\StarterCodeGenerator;
use Illuminate\Http\Request;

/**
 * Student-facing contest browsing, registration, and the live leaderboard.
 * Only ever exposes `Contest::STATUS_PUBLISHED` contests — draft contests
 * (still being assembled by staff) are invisible here entirely, not just
 * hidden-but-fetchable.
 */
class ContestController extends Controller
{
    public function index(Request $request)
    {
        // Filtered on the fetched collection (via Contest::isVisibleToUser),
        // not in SQL — the total published-contest count is always small
        // enough that this is simpler than duplicating the visibility rule
        // as a query scope, and it keeps that rule defined in exactly one place.
        $contests = Contest::where('status', Contest::STATUS_PUBLISHED)
            ->where('contest_type', '!=', Contest::CONTEST_TYPE_COLLEGE_ASSESSMENT)
            ->with([
                'company:id,name,logo',
                'colleges:id',
                'softSkillAssessment' => fn ($q) => $q->select('id', 'slug', 'title', 'duration_minutes', 'pass_percentage', 'max_attempts')->withCount('assessmentQuestions'),
            ])
            ->withCount('contestProblems')
            ->withSum('contestProblems', 'points')
            ->orderByDesc('start_at')
            ->get()
            ->filter(fn (Contest $contest) => $contest->isVisibleToUser($request->user()))
            ->values();

        $registeredContestIds = ContestParticipant::where('user_id', $request->user()->id)
            ->whereIn('contest_id', $contests->pluck('id'))
            ->pluck('contest_id')
            ->all();

        return response()->json([
            'contests' => $contests->map(fn (Contest $contest) => $this->contestSummary($contest, $registeredContestIds)),
        ]);
    }

    public function show(Request $request, Contest $contest, StarterCodeGenerator $starterCodeGenerator)
    {
        abort_unless($contest->status === Contest::STATUS_PUBLISHED, 404);
        abort_unless($contest->isVisibleToUser($request->user()), 404);

        $participant = ContestParticipant::where('contest_id', $contest->id)
            ->where('user_id', $request->user()->id)
            ->with('proctoringSession')
            ->first();
        $isRegistered = $participant !== null;

        $payload = $this->contestSummary($contest, $isRegistered ? [$contest->id] : []);

        if ($contest->isSoftSkillsFormat() && $contest->soft_skill_assessment_id !== null) {
            $assessment = $contest->softSkillAssessment()->withCount('assessmentQuestions')->first();
            if ($assessment) {
                $mySessions = SoftSkillSession::where('soft_skill_assessment_id', $assessment->id)
                    ->where('user_id', $request->user()->id)
                    ->get();
                $completed = $mySessions->where('status', SoftSkillSession::STATUS_COMPLETED);
                $inProgress = $mySessions->firstWhere('status', SoftSkillSession::STATUS_IN_PROGRESS);
                $bestScore = $completed->max('score_percent');

                $payload['soft_skill_assessment'] = [
                    'id' => $assessment->id,
                    'slug' => $assessment->slug,
                    'duration_minutes' => $assessment->duration_minutes,
                    'pass_percentage' => $assessment->pass_percentage,
                    'max_attempts' => $assessment->max_attempts,
                    'question_count' => (int) ($assessment->assessment_questions_count ?? 0),
                    'in_progress_session_id' => $inProgress?->id,
                    'completed_session_ids' => $completed->pluck('id')->values(),
                    'attempts_taken' => $completed->count(),
                    'best_score_percent' => $bestScore !== null ? (float) $bestScore : null,
                    'passed' => $completed->contains('passed', true),
                    'can_attempt' => $assessment->max_attempts === null || $completed->count() < $assessment->max_attempts,
                ];
            }

            return response()->json($payload);
        }

        // Problem IDENTITIES (not just full statements) are hidden before
        // start — otherwise a student could go solve the exact attached
        // problems in ordinary practice mode ahead of time and just retype
        // the solution live, defeating the point of a timed round.
        if ($contest->hasStarted()) {
            $solvedProblemIds = ContestSubmission::where('contest_id', $contest->id)
                ->where('user_id', $request->user()->id)
                ->where('status', ContestSubmission::STATUS_ACCEPTED)
                ->distinct()
                ->pluck('contest_problem_id')
                ->map(fn ($id) => (int) $id)
                ->all();

            $includeDetails = $request->boolean('include_details')
                && ($contest->hasEnded() || ($isRegistered && ! $participant->proctoringSession?->isLocked()));

            $with = $includeDetails ? ['problem.sampleTestCases'] : [\App\Models\Problem::contestSummaryRelation(includeOwnership: false)];
            $contestProblems = $contest->orderedProblemsFor($request->user(), $with);

            // When this contest powers a rotated Campus Drive Coding round (Set 1/2/3), restrict visibility to the candidate's 3 assigned problems.
            $driveRound = CampusDriveRound::where('contest_id', $contest->id)->first();
            if ($driveRound && $request->user()) {
                $driveAssignment = CampusDriveRoundAssignment::where('campus_drive_round_id', $driveRound->id)
                    ->where('user_id', $request->user()->id)
                    ->first();
                $assignedIds = app(CampusDriveService::class)->assignedCodingProblemIds($driveRound, $driveAssignment);
                if ($assignedIds !== null) {
                    $contestProblems = $contestProblems
                        ->filter(fn ($cp) => in_array((int) $cp->problem_id, $assignedIds, true))
                        ->sortBy(fn ($cp) => array_search((int) $cp->problem_id, $assignedIds, true))
                        ->values();
                    $payload['problem_count'] = $contestProblems->count();
                    $payload['total_points'] = (int) $contestProblems->sum('points');
                }
            }

            $payload['problems'] = $contestProblems
                ->map(fn ($cp) => [
                    'id' => $cp->id,
                    'points' => $cp->points,
                    'solved' => in_array((int) $cp->id, $solvedProblemIds, true),
                    'problem' => [
                        'id' => $cp->problem->id,
                        'slug' => $cp->problem->slug,
                        'title' => $cp->problem->title,
                        'difficulty' => $cp->problem->difficulty,
                        'problem_type' => $cp->problem->problem_type ?: \App\Models\Problem::TYPE_CODING,
                    ],
                ]);

            if ($includeDetails) {
                $payload['problem_details'] = $contestProblems
                    ->map(fn ($cp) => [
                        'id' => (int) $cp->id,
                        'solved' => in_array((int) $cp->id, $solvedProblemIds, true),
                        ...ContestSubmissionController::formatContestProblem($cp, $starterCodeGenerator),
                    ])
                    ->values()
                    ->all();
            }
        }

        return response()->json($payload);
    }

    public function register(Request $request, Contest $contest)
    {
        abort_unless($contest->status === Contest::STATUS_PUBLISHED, 404);
        abort_unless($contest->isVisibleToUser($request->user()), 404);

        if ($contest->hasEnded()) {
            return response()->json(['message' => 'This contest has already ended.'], 422);
        }

        // Placement Drive Gating: If this contest belongs to a placement drive,
        // the student must be registered for that drive to participate in this assessment.
        if ($contest->placement_drive_id !== null) {
            $isRegistered = \App\Models\DriveApplication::where('placement_drive_id', $contest->placement_drive_id)
                ->where('user_id', $request->user()->id)
                ->whereNotIn('stage', [\App\Models\DriveApplication::STAGE_REJECTED, \App\Models\DriveApplication::STAGE_WITHDRAWN])
                ->exists();

            if (! $isRegistered) {
                return response()->json([
                    'message' => 'You must register for this placement drive before participating in this contest assessment.',
                    'code' => 'drive_registration_required',
                    'drive_id' => $contest->placement_drive_id,
                ], 403);
            }
        }

        // The Daily Challenge is a scheduled event: you sign up in its window (opens 15 h before, closes 1 min before the start).
        if ($refusal = app(DailyChallengeService::class)->registrationRefusal($contest)) {
            return response()->json(['message' => $refusal], 422);
        }

        $participant = ContestParticipant::firstOrCreate(
            ['contest_id' => $contest->id, 'user_id' => $request->user()->id],
            ['registered_at' => now()]
        );

        return response()->json(['participant' => $participant], 201);
    }

    public function unregister(Request $request, Contest $contest)
    {
        if ($contest->hasStarted()) {
            return response()->json(['message' => 'Cannot unregister after a contest has started.'], 422);
        }

        ContestParticipant::where('contest_id', $contest->id)
            ->where('user_id', $request->user()->id)
            ->delete();

        return response()->json(['message' => 'Unregistered.']);
    }

    /**
     * Live rank is always computed on read (never from the nullable `rank`
     * column, which stays null until ContestFinalizeService runs) — that's
     * what lets the leaderboard update in real time as submissions land
     * without every submission needing to touch every other participant's row.
     */
    public function leaderboard(Request $request, Contest $contest)
    {
        abort_if($contest->contest_type === Contest::CONTEST_TYPE_COLLEGE_ASSESSMENT, 404);
        abort_unless($contest->isVisibleToUser($request->user()), 404);

        $participants = $contest->participants()
            ->with('user:id,name,handle,college_id')
            ->orderByDesc('score')
            ->orderBy('penalty_minutes')
            ->get();

        return response()->json([
            'is_finalized' => $contest->finalized_at !== null,
            'leaderboard' => $participants->values()->map(fn (ContestParticipant $p, int $i) => [
                'rank' => $i + 1,
                'user' => ['id' => $p->user->id, 'name' => $p->user->name, 'handle' => $p->user->handle],
                'score' => $p->score,
                'penalty_minutes' => $p->penalty_minutes,
                'rating_before' => $p->rating_before,
                'rating_after' => $p->rating_after,
            ]),
        ]);
    }

    private function contestSummary(Contest $contest, array $registeredContestIds): array
    {
        return [
            'id' => $contest->id,
            // The daily contest always reads "AptRun Daily Challenge — date", including editions made before the rename.
            'title' => app(DailyChallengeService::class)->displayTitle($contest),
            'slug' => $contest->slug,
            'description' => $contest->description,
            'start_at' => $contest->start_at,
            'end_at' => $contest->end_at,
            'is_rated' => $contest->is_rated,
            'has_started' => $contest->hasStarted(),
            'has_ended' => $contest->hasEnded(),
            'is_finalized' => $contest->finalized_at !== null,
            'is_registered' => in_array($contest->id, $registeredContestIds, true),
            'problem_count' => $contest->getAttribute('contest_problems_count') !== null
                ? (int) $contest->getAttribute('contest_problems_count')
                : $contest->contestProblems()->count(),
            'total_points' => $contest->getAttribute('contest_problems_sum_points') !== null
                ? (int) $contest->getAttribute('contest_problems_sum_points')
                : (int) $contest->contestProblems()->sum('points'),
            'contest_type' => $contest->contest_type,
            'contest_format' => $contest->contest_format ?? Contest::FORMAT_CODING,
            'soft_skill_assessment' => $contest->isSoftSkillsFormat() && $contest->soft_skill_assessment_id !== null
                ? (function () use ($contest) {
                    $assessment = $contest->relationLoaded('softSkillAssessment')
                        ? $contest->softSkillAssessment
                        : $contest->softSkillAssessment()->withCount('assessmentQuestions')->first();

                    return $assessment ? [
                        'id' => $assessment->id,
                        'slug' => $assessment->slug,
                        'duration_minutes' => $assessment->duration_minutes,
                        'pass_percentage' => $assessment->pass_percentage,
                        'max_attempts' => $assessment->max_attempts,
                        'question_count' => (int) ($assessment->assessment_questions_count ?? $assessment->assessmentQuestions()->count()),
                    ] : null;
                })()
                : null,
            'is_placement_drive' => $contest->isPlacementDriveContest(),
            'dual_camera_required' => $contest->requiresDualCameraProctoring(),
            // Daily editions only: when registration opens/closes and whether it is open right now (null for every other contest).
            'registration' => app(DailyChallengeService::class)->registrationPayload($contest),
            'company' => $contest->company ? ['id' => $contest->company->id, 'name' => $contest->company->name, 'logo' => $contest->company->logo] : null,
        ];
    }
}
