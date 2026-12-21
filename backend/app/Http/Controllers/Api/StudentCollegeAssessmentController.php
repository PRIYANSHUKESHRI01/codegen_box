<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CollegeAssessment;
use App\Models\CollegeAssessmentAssignment;
use App\Models\ContestParticipant;
use App\Models\VaultPhonePairSession;
use App\Services\CollegeAssessmentService;
use App\Services\LaunchpadProgramService;
use App\Services\Voice\VoiceVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Student-facing College Assessments mapped by SuperAdmin.
 */
class StudentCollegeAssessmentController extends Controller
{
    public function __construct(private readonly CollegeAssessmentService $service) {}

    public function index(Request $request): JsonResponse
    {
        $baseQuery = CollegeAssessmentAssignment::query()
            ->where('user_id', $request->user()->id)
            ->whereHas('assessment', fn ($q) => $q->where('status', '!=', CollegeAssessment::STATUS_DRAFT));

        if ($request->boolean('summary')) {
            return response()->json(['count' => (clone $baseQuery)->count()]);
        }

        $assignments = $baseQuery
            ->with([
                'assessment.softSkillAssessment:id,slug,title,duration_minutes,pass_percentage',
                'assessment.contest:id,slug,title,start_at,end_at',
                'assessment.interview:id,slug,title',
                'softSkillSession.proctoringSession',
                'contestParticipant.proctoringSession',
                'interviewSession.proctoringSession',
            ])
            ->latest('id')
            ->get();

        $payload = $assignments->map(function (CollegeAssessmentAssignment $assignment) {
            $synced = $this->service->lockIfStaleOrAbandonedOnView($assignment, fromViewPage: false);

            return $this->presentAssignment($synced);
        })->values();

        return response()->json(['assessments' => $payload]);
    }

    public function show(Request $request, CollegeAssessment $collegeAssessment): JsonResponse
    {
        abort_if($collegeAssessment->status === CollegeAssessment::STATUS_DRAFT, 404);

        $assignment = CollegeAssessmentAssignment::query()
            ->where('college_assessment_id', $collegeAssessment->id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $collegeAssessment->load([
            'softSkillAssessment:id,slug,title,duration_minutes,pass_percentage',
            'contest:id,slug,title,start_at,end_at',
            'interview:id,slug,title',
        ]);

        $synced = $this->service->lockIfStaleOrAbandonedOnView($assignment, fromViewPage: true);

        return response()->json(['assessment' => $this->presentAssignment($synced)]);
    }

    /**
     * Unified single-sitting entry/resume point for an assessment.
     * Enforces zero per-round pause/resume unless SuperAdmin granted explicit re-access.
     */
    public function enter(Request $request, CollegeAssessment $collegeAssessment): JsonResponse
    {
        $assignment = $this->requireOpenAssignment($request, $collegeAssessment);
        abort_if($this->service->isBlockedByProctoring($assignment), 403, 'This assessment was locked with a 0% score due to proctoring violations. Please continue to your next unlocked assessment.');
        abort_if($assignment->status === CollegeAssessmentAssignment::STATUS_COMPLETED, 403, 'This assessment has already been completed.');

        if ($assignment->isAbandonedLocked()) {
            abort(423, 'Assessment locked because you left mid-assessment. Contact Admin / SuperAdmin for re-access.');
        }

        if ($collegeAssessment->include_interview) {
            app(VoiceVerificationService::class)->assertEligible($request->user());
        }

        $targetStage = null;
        if ($collegeAssessment->include_soft_skills && $collegeAssessment->softSkillAssessment && $assignment->soft_skill_score_percent === null) {
            $targetStage = 'soft_skills';
        } elseif ($collegeAssessment->include_coding && $collegeAssessment->contest && $assignment->coding_score_percent === null) {
            $targetStage = 'coding';
        } elseif ($collegeAssessment->include_interview && $collegeAssessment->interview) {
            $targetStage = 'interview';
        }

        abort_if($targetStage === null, 404, 'No unfinished assessment rounds found.');

        $isResume = $assignment->status === CollegeAssessmentAssignment::STATUS_IN_PROGRESS || $assignment->started_at !== null;
        $assignment->update([
            'reaccess_granted_at' => null,
            'last_heartbeat_at' => now(),
        ]);
        $this->service->markHandoffActive($assignment, 180);

        $firstProblemId = null;
        $contestSlug = null;
        if ($collegeAssessment->include_coding && $collegeAssessment->contest) {
            $contest = $collegeAssessment->contest;
            $contestSlug = $contest->slug;
            $participant = ContestParticipant::firstOrCreate(
                ['contest_id' => $contest->id, 'user_id' => $request->user()->id],
                ['registered_at' => now()]
            );
            if ($assignment->contest_participant_id !== $participant->id) {
                $assignment->update(['contest_participant_id' => $participant->id]);
            }
            $firstProblemId = $contest->orderedProblemsFor($request->user())->first()?->id;
        }

        return response()->json([
            'target_stage' => $targetStage,
            'is_resume' => $isResume,
            'soft_skill_slug' => $collegeAssessment->include_soft_skills ? $collegeAssessment->softSkillAssessment?->slug : null,
            'contest_slug' => $contestSlug,
            'first_problem_id' => $firstProblemId,
            'interview_slug' => $collegeAssessment->include_interview ? $collegeAssessment->interview?->slug : null,
        ]);
    }

    /**
     * Triggered when leaving/closing an in-progress assessment round before finishing all rounds.
     * Immediately locks the assignment until SuperAdmin grants re-access.
     */
    public function abandon(Request $request, CollegeAssessment $collegeAssessment): JsonResponse
    {
        abort_if($collegeAssessment->status === CollegeAssessment::STATUS_DRAFT, 404);

        $assignment = CollegeAssessmentAssignment::query()
            ->where('college_assessment_id', $collegeAssessment->id)
            ->where('user_id', $request->user()->id)
            ->first();

        if (! $assignment) {
            return response()->json(['abandoned_locked' => false]);
        }

        $reason = is_string($request->input('reason')) && trim($request->input('reason')) !== ''
            ? substr(trim($request->input('reason')), 0, 240)
            : 'Exited assessment mid-sitting before completing all rounds.';

        $updated = $this->service->markAbandonedIfIncomplete($assignment, $reason);

        return response()->json([
            'abandoned_locked' => $updated->isAbandonedLocked(),
            'status' => $updated->status,
            'abandoned_lock_reason' => $updated->abandoned_lock_reason,
        ]);
    }

    public function startSoftSkill(Request $request, CollegeAssessment $collegeAssessment): JsonResponse
    {
        $assignment = $this->requireOpenAssignment($request, $collegeAssessment);
        abort_unless($collegeAssessment->include_soft_skills && $collegeAssessment->softSkillAssessment, 404);
        abort_if($this->service->isBlockedByProctoring($assignment), 403, 'This assessment was locked with a 0% score due to proctoring violations. Please continue to your next unlocked assessment.');
        abort_if($assignment->soft_skill_score_percent !== null, 403, 'Soft Skills round has already been submitted and cannot be re-attempted.');
        if ($collegeAssessment->include_interview) {
            app(VoiceVerificationService::class)->assertEligible($request->user());
        }

        $firstProblemId = null;
        $contestSlug = null;
        if ($collegeAssessment->include_coding && $collegeAssessment->contest) {
            $contest = $collegeAssessment->contest;
            $contestSlug = $contest->slug;
            $participant = ContestParticipant::firstOrCreate(
                ['contest_id' => $contest->id, 'user_id' => $request->user()->id],
                ['registered_at' => now()]
            );
            if ($assignment->contest_participant_id !== $participant->id) {
                $assignment->update(['contest_participant_id' => $participant->id]);
            }
            $firstProblemId = $contest->orderedProblemsFor($request->user())->first()?->id;
        }

        $assignment->update([
            'reaccess_granted_at' => null,
            'last_heartbeat_at' => now(),
        ]);
        $this->service->markHandoffActive($assignment, 180);

        return response()->json([
            'soft_skill_slug' => $collegeAssessment->softSkillAssessment->slug,
            'contest_slug' => $contestSlug,
            'first_problem_id' => $firstProblemId,
            'interview_slug' => $collegeAssessment->include_interview ? $collegeAssessment->interview?->slug : null,
        ]);
    }

    public function startCoding(Request $request, CollegeAssessment $collegeAssessment): JsonResponse
    {
        $assignment = $this->requireOpenAssignment($request, $collegeAssessment);
        abort_unless($collegeAssessment->include_coding && $collegeAssessment->contest, 404);
        abort_if($this->service->isBlockedByProctoring($assignment), 403, 'This assessment was locked with a 0% score due to proctoring violations. Please continue to your next unlocked assessment.');
        abort_if($assignment->coding_score_percent !== null, 403, 'Coding round has already been submitted and cannot be re-attempted.');
        if ($collegeAssessment->include_soft_skills && ! $this->service->hasActiveHandoff($assignment) && $assignment->reaccess_granted_at === null) {
            return response()->json(['message' => 'This assessment must be completed in one continuous sitting from Round 1.'], 423);
        }
        if ($collegeAssessment->include_interview) {
            app(VoiceVerificationService::class)->assertEligible($request->user());
        }

        $locks = $this->service->moduleLocks($collegeAssessment, $assignment);
        if ($locks['coding']) {
            return response()->json(['message' => 'Complete the Soft Skills round first to unlock Coding Test.'], 423);
        }

        $contest = $collegeAssessment->contest;
        $participant = ContestParticipant::firstOrCreate(
            ['contest_id' => $contest->id, 'user_id' => $request->user()->id],
            ['registered_at' => now()]
        );

        if ($assignment->contest_participant_id !== $participant->id) {
            $assignment->update(['contest_participant_id' => $participant->id]);
        }

        $firstProblemId = $contest->orderedProblemsFor($request->user())->first()?->id;

        return response()->json([
            'contest_slug' => $contest->slug,
            'first_problem_id' => $firstProblemId,
        ]);
    }

    public function startInterview(Request $request, CollegeAssessment $collegeAssessment): JsonResponse
    {
        $assignment = $this->requireOpenAssignment($request, $collegeAssessment);
        abort_unless($collegeAssessment->include_interview && $collegeAssessment->interview, 404);
        abort_if($this->service->isBlockedByProctoring($assignment), 403, 'This assessment was locked with a 0% score due to proctoring violations. Please continue to your next unlocked assessment.');
        abort_if(
            $assignment->interview_session_id !== null && $assignment->interviewSession?->status === 'completed',
            403,
            'AI Interview round has already been submitted and cannot be re-attempted.'
        );
        app(VoiceVerificationService::class)->assertEligible($request->user());

        $locks = $this->service->moduleLocks($collegeAssessment, $assignment);
        if ($locks['interview']) {
            return response()->json(['message' => 'Complete the previous assessment stage(s) first to unlock the AI Interview.'], 423);
        }
        if (($collegeAssessment->include_soft_skills || $collegeAssessment->include_coding) && ! $this->service->hasActiveHandoff($assignment) && $assignment->reaccess_granted_at === null) {
            return response()->json(['message' => 'This assessment must be completed in one continuous sitting.'], 423);
        }

        return response()->json([
            'interview_slug' => $collegeAssessment->interview->slug,
        ]);
    }

    /**
     * Resolves and prepares the next stage immediately after submitting Soft Skills or Coding,
     * so Launchpad / Campus Assessment students transition straight into Coding or AI Interview.
     */
    public function advance(Request $request, CollegeAssessment $collegeAssessment): JsonResponse
    {
        $validated = $request->validate([
            'completed_stage' => ['required', 'in:soft_skills,coding'],
        ]);

        $assignment = $this->requireOpenAssignment($request, $collegeAssessment);
        abort_if($this->service->isBlockedByProctoring($assignment), 403, 'This assessment was locked with a 0% score due to proctoring violations. All remaining rounds in this assessment are closed.');
        $assignment->update([
            'reaccess_granted_at' => null,
            'last_heartbeat_at' => now(),
        ]);
        $this->service->markHandoffActive($assignment, 180);
        $stage = $validated['completed_stage'];

        if ($stage === 'soft_skills' && $collegeAssessment->include_coding && $collegeAssessment->contest) {
            $contest = $collegeAssessment->contest;
            $participant = ContestParticipant::firstOrCreate(
                ['contest_id' => $contest->id, 'user_id' => $request->user()->id],
                ['registered_at' => now()]
            );

            if ($assignment->contest_participant_id !== $participant->id) {
                $assignment->update(['contest_participant_id' => $participant->id]);
            }

            $handoffPair = VaultPhonePairSession::retargetForHandoff(
                userId: $request->user()->id,
                fromSurface: VaultPhonePairSession::SURFACE_SOFT_SKILL,
                fromTargetId: $collegeAssessment->soft_skill_assessment_id,
                toSurface: VaultPhonePairSession::SURFACE_CONTEST,
                toAttributes: [
                    'contest_id' => $contest->id,
                    'contest_participant_id' => $participant->id,
                ],
            );

            $firstProblemId = $contest->orderedProblemsFor($request->user())->first()?->id;

            return response()->json([
                'next_stage' => 'coding',
                'contest_slug' => $contest->slug,
                'first_problem_id' => $firstProblemId,
                'handoff_pair_token' => $handoffPair?->pair_token,
            ]);
        }

        if ($stage === 'coding') {
            if ($collegeAssessment->include_coding && $collegeAssessment->contest) {
                $contest = $collegeAssessment->contest;
                $participant = ContestParticipant::firstOrCreate(
                    ['contest_id' => $contest->id, 'user_id' => $request->user()->id],
                    ['registered_at' => now()]
                );

                if ($assignment->contest_participant_id !== $participant->id) {
                    $assignment->update(['contest_participant_id' => $participant->id]);
                }

                $assignment = $this->service->syncAssignment($assignment);
                if ($assignment->coding_score_percent === null) {
                    $maxPoints = (int) \App\Models\ContestProblem::where('contest_id', $contest->id)->sum('points');
                    $codingPoints = (int) $participant->score;
                    $codingScore = $maxPoints > 0 ? round(min(100, ($codingPoints / $maxPoints) * 100), 2) : 0.0;
                    $assignment->update([
                        'coding_points' => $codingPoints,
                        'coding_max_points' => $maxPoints,
                        'coding_score_percent' => $codingScore,
                    ]);
                    $assignment = $this->service->syncAssignment($assignment);
                }

                $proc = $participant->proctoringSession;
                if ($proc !== null && ! $proc->isLocked() && $proc->status !== \App\Models\ProctoringSession::STATUS_COMPLETED) {
                    $proc->update([
                        'status' => \App\Models\ProctoringSession::STATUS_COMPLETED,
                        'ended_at' => now(),
                    ]);
                }
            }
        }

        if ($collegeAssessment->include_interview && $collegeAssessment->interview) {
            $handoffPair = null;
            if ($stage === 'coding' && $collegeAssessment->contest_id !== null) {
                $handoffPair = VaultPhonePairSession::retargetForHandoff(
                    userId: $request->user()->id,
                    fromSurface: VaultPhonePairSession::SURFACE_CONTEST,
                    fromTargetId: $collegeAssessment->contest_id,
                    toSurface: VaultPhonePairSession::SURFACE_INTERVIEW,
                    toAttributes: [
                        'interview_id' => $collegeAssessment->interview->id,
                        'interview_session_id' => null,
                    ],
                );
            } elseif ($stage === 'soft_skills' && $collegeAssessment->soft_skill_assessment_id !== null) {
                $handoffPair = VaultPhonePairSession::retargetForHandoff(
                    userId: $request->user()->id,
                    fromSurface: VaultPhonePairSession::SURFACE_SOFT_SKILL,
                    fromTargetId: $collegeAssessment->soft_skill_assessment_id,
                    toSurface: VaultPhonePairSession::SURFACE_INTERVIEW,
                    toAttributes: [
                        'interview_id' => $collegeAssessment->interview->id,
                        'interview_session_id' => null,
                    ],
                );
            }

            return response()->json([
                'next_stage' => 'interview',
                'interview_slug' => $collegeAssessment->interview->slug,
                'handoff_pair_token' => $handoffPair?->pair_token,
            ]);
        }

        if ($stage === 'coding' && $collegeAssessment->contest_id !== null) {
            VaultPhonePairSession::expireAllForContestParticipant(
                $assignment->contest_participant_id,
                $request->user()->id,
                $collegeAssessment->contest_id
            );
        }

        return response()->json([
            'next_stage' => 'complete',
            'overall_score_percent' => $assignment->overall_score_percent,
        ]);
    }

    private function requireOpenAssignment(Request $request, CollegeAssessment $assessment): CollegeAssessmentAssignment
    {
        abort_if($assessment->status === CollegeAssessment::STATUS_DRAFT, 404);

        $assignment = CollegeAssessmentAssignment::query()
            ->where('college_assessment_id', $assessment->id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $synced = $this->service->syncAssignment($assignment);

        if ($assessment->isClosed()) {
            abort(410, 'This assessment window has closed.');
        }

        if ($assessment->starts_at !== null && now()->lt($assessment->starts_at)) {
            abort(423, 'This assessment has not started yet.');
        }

        $campaignLock = app(LaunchpadProgramService::class)->campaignLockReasonForAssessment($assessment, $request->user());
        if ($campaignLock !== null) {
            abort(423, $campaignLock);
        }

        if ($synced->isAbandonedLocked()) {
            abort(423, 'Assessment locked because you left mid-assessment. Contact Admin / SuperAdmin for re-access.');
        }

        return $synced;
    }

    /** @return array<string, mixed> */
    private function presentAssignment(CollegeAssessmentAssignment $a): array
    {
        $assessment = $a->assessment;
        $locks = $this->service->moduleLocks($assessment, $a);
        $blockedByProctoring = $this->service->isBlockedByProctoring($a);
        $abandonedLocked = $a->isAbandonedLocked();
        $campaignLockReason = app(LaunchpadProgramService::class)->campaignLockReasonForAssessment($assessment, $a->user);

        $modulesTotal = (int) $assessment->include_soft_skills + (int) $assessment->include_coding + (int) $assessment->include_interview;
        $modulesCompleted = (int) ($assessment->include_soft_skills && $a->soft_skill_score_percent !== null)
            + (int) ($assessment->include_coding && $a->coding_score_percent !== null)
            + (int) ($assessment->include_interview && $a->interview_session_id !== null && $a->interviewSession?->status === 'completed');

        $scoresPublished = $assessment->areScoresPublished();

        return [
            'id' => $assessment->id,
            'slug' => $assessment->slug,
            'title' => $assessment->title,
            'description' => $assessment->description,
            'status' => $assessment->status,
            'scores_published' => $scoresPublished,
            'scores_published_at' => $assessment->scores_published_at?->toIso8601String(),
            'is_open' => $assessment->isOpenForTaking(),
            'starts_at' => $assessment->starts_at?->toIso8601String(),
            'ends_at' => $assessment->ends_at?->toIso8601String(),
            'enforce_sequence' => $assessment->enforce_sequence,
            'blocked_by_proctoring' => $blockedByProctoring,
            'abandoned_locked' => $abandonedLocked,
            'abandoned_lock_reason' => $a->abandoned_lock_reason,
            'reaccess_granted' => $a->reaccess_granted_at !== null,
            'reaccess_count' => (int) $a->reaccess_count,
            'campaign_locked' => $campaignLockReason !== null,
            'campaign_lock_reason' => $campaignLockReason,
            'passing_score_percent' => $assessment->passing_score_percent,
            'assignment_status' => $a->status,
            'raw_overall_score_percent' => $scoresPublished ? $a->raw_overall_score_percent : null,
            'score_deduction_percent' => $scoresPublished ? (float) ($a->score_deduction_percent ?? 0) : 0,
            'score_adjustment_reason' => $scoresPublished ? $a->score_adjustment_reason : null,
            'score_adjusted_at' => $scoresPublished ? $a->score_adjusted_at?->toIso8601String() : null,
            'overall_score_percent' => $scoresPublished ? $a->overall_score_percent : null,
            'modules_total' => $modulesTotal,
            'modules_completed' => $modulesCompleted,
            'started_at' => $a->started_at?->toIso8601String(),
            'completed_at' => $a->completed_at?->toIso8601String(),
            'modules' => [
                'soft_skills' => $assessment->include_soft_skills && $assessment->softSkillAssessment ? [
                    'enabled' => true,
                    'weight' => $assessment->soft_skill_weight,
                    'slug' => $assessment->softSkillAssessment->slug,
                    'title' => $assessment->softSkillAssessment->title,
                    'duration_minutes' => $assessment->softSkillAssessment->duration_minutes,
                    'pass_percentage' => $assessment->softSkillAssessment->pass_percentage,
                    'locked' => $locks['soft_skills'],
                    'score_percent' => $scoresPublished ? $a->soft_skill_score_percent : null,
                    'completed' => $a->soft_skill_score_percent !== null,
                    'in_progress' => $a->soft_skill_session_id !== null && $a->soft_skill_score_percent === null,
                ] : ['enabled' => false],
                'coding' => $assessment->include_coding && $assessment->contest ? [
                    'enabled' => true,
                    'weight' => $assessment->coding_weight,
                    'slug' => $assessment->contest->slug,
                    'title' => $assessment->contest->title,
                    'locked' => $locks['coding'],
                    'points' => $scoresPublished ? $a->coding_points : null,
                    'max_points' => $scoresPublished ? $a->coding_max_points : null,
                    'score_percent' => $scoresPublished ? $a->coding_score_percent : null,
                    'completed' => $a->coding_score_percent !== null,
                    'in_progress' => $a->contest_participant_id !== null && $a->coding_score_percent === null,
                ] : ['enabled' => false],
                'interview' => $assessment->include_interview && $assessment->interview ? [
                    'enabled' => true,
                    'weight' => $assessment->interview_weight,
                    'slug' => $assessment->interview->slug,
                    'title' => $assessment->interview->title,
                    'locked' => $locks['interview'],
                    'score_percent' => $scoresPublished ? $a->interview_score_percent : null,
                    'completed' => $a->interview_session_id !== null && $a->interviewSession?->status === 'completed',
                    'scoring_pending' => $scoresPublished && $a->interview_session_id !== null && $a->interviewSession?->status === 'completed' && $a->interview_score_percent === null,
                    'in_progress' => $a->interview_session_id !== null && $a->interviewSession?->status === 'in_progress',
                ] : ['enabled' => false],
            ],
        ];
    }
}
