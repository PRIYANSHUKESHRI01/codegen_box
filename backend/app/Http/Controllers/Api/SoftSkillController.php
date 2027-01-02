<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CampusDriveRoundAssignment;
use App\Models\CollegeAssessment;
use App\Models\CollegeAssessmentAssignment;
use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\DriveApplication;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillResponse;
use App\Models\SoftSkillSession;
use App\Models\User;
use App\Models\VaultPhonePairSession;
use App\Services\CampusDriveService;
use App\Services\CollegeAssessmentService;
use App\Services\Integrity\IntegrityService;
use App\Services\SoftSkillGradingService;
use App\Services\SoftSkillProctoringService;
use App\Services\SoftSkillQuestionSetService;
use App\Services\StudentReportService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;

/**
 * Student-facing Soft Skills: browse published+visible assessments, take
 * one, get graded instantly (exact index match against the bank's
 * correct_index — never AI judgement, see the assessments migration's
 * docblock). Unlike the strictly-linear voice interview flow, a student
 * can answer these in any order — answer() autosaves one response at a
 * time by its own id, and submit() is the one moment everything gets
 * graded and finalized.
 */
class SoftSkillController extends Controller
{
    /**
     * GET /soft-skills
     *
     * With no query string: everything visible to the student in one list — the original shape, unchanged.
     *
     * With ?scope= (or any of page / per_page / q / status): the library view the dashboard uses.
     *   scope=sets      the numbered AptRun question sets (paged in SQL — the library keeps growing)
     *   scope=assigned  the tests somebody scheduled for this student: their college's mocks, hiring partners'
     *                   screenings, anything Mellow wrote by hand. Few, and always the ones that matter most.
     *   q               search ("12", "set 12", a word from the title)
     *   status          all | not_attempted | in_progress | completed   — for THIS student
     *   page, per_page  a number (max 100) or "all" (capped)
     * The response always carries `counts`, so the header can say "45 sets · 12 completed" whichever view is open.
     */
    public function index(Request $request, SoftSkillQuestionSetService $sets)
    {
        $user = $request->user();

        if (! $request->hasAny(['scope', 'page', 'per_page', 'q', 'status', 'set_category'])) {
            $assessments = $this->assignedAndLibrary($user);

            return response()->json(['assessments' => $this->summaries($assessments, $user, $sets)]);
        }

        $filters = $request->validate([
            'scope' => ['nullable', Rule::in(['sets', 'assigned'])],
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['all', 'not_attempted', 'in_progress', 'completed'])],
            'set_category' => ['nullable', Rule::in(['all', ...SoftSkillAssessment::SET_CATEGORIES])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'regex:/^(all|\d{1,3})$/i'],
        ]);

        $scope = $filters['scope'] ?? 'sets';
        $status = $filters['status'] ?? 'all';
        $setCategory = $filters['set_category'] ?? 'all';
        $search = trim((string) ($filters['q'] ?? ''));
        [$page, $perPage, $showAll] = $sets->paging($filters['page'] ?? 1, $filters['per_page'] ?? SoftSkillQuestionSetService::DEFAULT_PER_PAGE);

        $library = SoftSkillAssessment::questionSets()->where('status', SoftSkillAssessment::STATUS_PUBLISHED);
        $assigned = $this->assigned($user);

        $counts = [
            'sets' => (clone $library)->count(),
            'sets_completed' => (clone $library)->whereHas('sessions', $this->sessionsOf($user, [SoftSkillSession::STATUS_COMPLETED]))->count(),
            'sets_in_progress' => (clone $library)->whereHas('sessions', $this->sessionsOf($user, [SoftSkillSession::STATUS_IN_PROGRESS]))->count(),
            'assigned' => $assigned->count(),
        ];

        $rawCatCounts = (clone $library)
            ->selectRaw("COALESCE(NULLIF(set_category, ''), 'combined') as cat, COUNT(*) as cnt")
            ->groupBy('cat')
            ->pluck('cnt', 'cat')
            ->all();

        $categoryCounts = ['all' => $counts['sets']];
        foreach (SoftSkillAssessment::SET_CATEGORIES as $cat) {
            $categoryCounts[$cat] = (int) ($rawCatCounts[$cat] ?? 0);
        }

        if ($scope === 'sets') {
            $query = (clone $library);

            if ($setCategory === SoftSkillAssessment::SET_CATEGORY_COMBINED) {
                $query->where(fn ($q) => $q->where('set_category', SoftSkillAssessment::SET_CATEGORY_COMBINED)->orWhereNull('set_category')->orWhere('set_category', ''));
            } elseif ($setCategory !== 'all') {
                $query->where('set_category', $setCategory);
            }

            if ($search !== '') {
                $sets->search($query, $search);
            }

            match ($status) {
                'completed' => $query->whereHas('sessions', $this->sessionsOf($user, [SoftSkillSession::STATUS_COMPLETED])),
                'in_progress' => $query->whereHas('sessions', $this->sessionsOf($user, [SoftSkillSession::STATUS_IN_PROGRESS])),
                'not_attempted' => $query->whereDoesntHave('sessions', $this->sessionsOf($user, [SoftSkillSession::STATUS_COMPLETED, SoftSkillSession::STATUS_IN_PROGRESS])),
                default => null,
            };

            $query
                ->orderByRaw("CASE WHEN COALESCE(NULLIF(set_category, ''), 'combined') = 'combined' THEN 0 ELSE 1 END")
                ->orderByRaw('question_set_number is null')
                ->orderBy('question_set_number')
                ->orderBy('id');

            $meta = $sets->meta((clone $query)->count(), $page, $perPage, $showAll);
            $rows = $query->forPage($meta['page'], $perPage)->get();
        } else {
            $rows = $assigned;

            if ($search !== '') {
                $rows = $rows->filter(fn (SoftSkillAssessment $a) => mb_stripos($a->title.' '.$a->description, $search) !== false);
            }

            if ($status !== 'all') {
                $touched = SoftSkillSession::where('user_id', $user->id)
                    ->whereIn('soft_skill_assessment_id', $rows->pluck('id'))
                    ->get()
                    ->groupBy('soft_skill_assessment_id');

                $rows = $rows->filter(function (SoftSkillAssessment $a) use ($touched, $status) {
                    $mine = $touched->get($a->id, collect());
                    $done = $mine->contains('status', SoftSkillSession::STATUS_COMPLETED);
                    $going = $mine->contains('status', SoftSkillSession::STATUS_IN_PROGRESS);

                    return match ($status) {
                        'completed' => $done,
                        'in_progress' => $going,
                        default => ! $done && ! $going,
                    };
                });
            }

            $rows = $rows->sortByDesc('created_at')->values();
            $meta = $sets->meta($rows->count(), $page, $perPage, $showAll);
            $rows = $rows->forPage($meta['page'], $perPage)->values();
        }

        return response()->json([
            'assessments' => $this->summaries($rows, $user, $sets),
            'meta' => $meta,
            'counts' => $counts,
            'category_counts' => $categoryCounts,
        ]);
    }

    /** The published tests somebody scheduled for this student (everything visible except the AptRun library sets). */
    private function assigned(User $user): Collection
    {
        return SoftSkillAssessment::notQuestionSets()
            ->where('assessment_type', '!=', SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT)
            ->where('status', SoftSkillAssessment::STATUS_PUBLISHED)
            ->with('owningCompany:id,name,logo')
            ->get()
            ->filter(fn (SoftSkillAssessment $a) => $a->isVisibleToUser($user))
            ->values();
    }

    /** Everything visible, library included — the original, unpaged list. */
    private function assignedAndLibrary(User $user): Collection
    {
        return SoftSkillAssessment::where('status', SoftSkillAssessment::STATUS_PUBLISHED)
            ->where('assessment_type', '!=', SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT)
            ->with('owningCompany:id,name,logo')
            ->orderByRaw('question_set_number is null')
            ->orderBy('question_set_number')
            ->orderBy('id')
            ->get()
            ->filter(fn (SoftSkillAssessment $a) => $a->isVisibleToUser($user))
            ->values();
    }

    /** @param  list<string>  $statuses  a whereHas('sessions') constraint: this student's sessions in these states */
    private function sessionsOf(User $user, array $statuses): \Closure
    {
        return fn ($q) => $q->where('user_id', $user->id)->whereIn('status', $statuses);
    }

    public function show(Request $request, SoftSkillAssessment $softSkillAssessment, SoftSkillQuestionSetService $sets)
    {
        abort_unless($softSkillAssessment->isPublished() && $softSkillAssessment->isVisibleToUser($request->user()), 404);

        if ($softSkillAssessment->assessment_type === SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT) {
            app(CollegeAssessmentService::class)->assertStageAccessible($request->user(), 'soft_skills', $softSkillAssessment->id);
        }

        $completedSessions = SoftSkillSession::where('soft_skill_assessment_id', $softSkillAssessment->id)
            ->where('user_id', $request->user()->id)
            ->where('status', SoftSkillSession::STATUS_COMPLETED)
            ->get();

        $inProgressSession = SoftSkillSession::where('soft_skill_assessment_id', $softSkillAssessment->id)
            ->where('user_id', $request->user()->id)
            ->where('status', SoftSkillSession::STATUS_IN_PROGRESS)
            ->first();

        $isPlacementDrive = $softSkillAssessment->isPlacementDriveAssessment($request->user());
        $isCollegeAssessment = $softSkillAssessment->assessment_type === SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT;
        $linkedContest = $softSkillAssessment->contest()->first();
        if ($linkedContest !== null) {
            abort_unless($linkedContest->status === Contest::STATUS_PUBLISHED, 404);
        }

        return response()->json([
            'assessment' => $this->summaries(collect([$softSkillAssessment]), $request->user(), $sets)[0],
            'in_progress_session_id' => $inProgressSession?->id,
            'completed_session_ids' => $completedSessions->pluck('id'),
            // Placement drives and Launchpad / College assessments always enforce full camera + fullscreen + dual-phone proctoring;
            // practice Soft Skills follow config('proctoring.soft_skills_enabled') without dual phone camera.
            'proctoring_required' => $isPlacementDrive || $isCollegeAssessment || (bool) config('proctoring.soft_skills_enabled', true),
            'dual_camera_required' => $softSkillAssessment->requiresDualCameraProctoring($request->user()),
            'linked_contest' => $linkedContest ? [
                'id' => $linkedContest->id,
                'slug' => $linkedContest->slug,
                'title' => $linkedContest->title,
                'start_at' => $linkedContest->start_at?->toIso8601String(),
                'end_at' => $linkedContest->end_at?->toIso8601String(),
                'has_started' => $linkedContest->hasStarted(),
                'has_ended' => $linkedContest->hasEnded(),
            ] : null,
        ]);
    }

    /**
     * Idempotent — resumes an existing in-progress session rather than
     * starting a fresh one, same "calling it again mid-flow just returns
     * wherever the candidate left off" posture as
     * InterviewController::start().
     */
    public function start(Request $request, SoftSkillAssessment $softSkillAssessment)
    {
        abort_unless($softSkillAssessment->isPublished() && $softSkillAssessment->isVisibleToUser($request->user()), 404);

        if ($softSkillAssessment->assessment_type === SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT) {
            app(CollegeAssessmentService::class)->assertStageAccessible($request->user(), 'soft_skills', $softSkillAssessment->id);
        }

        $existing = SoftSkillSession::where('soft_skill_assessment_id', $softSkillAssessment->id)
            ->where('user_id', $request->user()->id)
            ->where('status', SoftSkillSession::STATUS_IN_PROGRESS)
            ->first();

        if ($existing) {
            return response()->json($this->sessionPayload($existing));
        }

        $linkedContest = $softSkillAssessment->contest()->first();
        if ($linkedContest !== null) {
            abort_unless($linkedContest->status === Contest::STATUS_PUBLISHED, 404);
            if (! $linkedContest->hasStarted()) {
                return response()->json(['message' => 'This scheduled contest has not started yet.'], 422);
            }
            if ($linkedContest->hasEnded()) {
                return response()->json(['message' => 'This scheduled contest has already ended.'], 422);
            }
            if ($linkedContest->placement_drive_id !== null) {
                $isRegisteredDrive = DriveApplication::where('placement_drive_id', $linkedContest->placement_drive_id)
                    ->where('user_id', $request->user()->id)
                    ->whereNotIn('stage', [DriveApplication::STAGE_REJECTED, DriveApplication::STAGE_WITHDRAWN])
                    ->exists();
                abort_unless($isRegisteredDrive, 403, 'You must register for this placement drive before participating in this assessment.');
            }
            ContestParticipant::firstOrCreate(
                ['contest_id' => $linkedContest->id, 'user_id' => $request->user()->id],
                ['registered_at' => now()]
            );
        }

        $completedCount = SoftSkillSession::where('soft_skill_assessment_id', $softSkillAssessment->id)
            ->where('user_id', $request->user()->id)
            ->where('status', SoftSkillSession::STATUS_COMPLETED)
            ->count();

        abort_if(
            $softSkillAssessment->assessment_type === SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT && $completedCount > 0,
            403,
            'Campus and Launchpad assessments can only be attempted once.'
        );

        abort_if(
            $softSkillAssessment->max_attempts !== null && $completedCount >= $softSkillAssessment->max_attempts,
            403,
            "You've used all {$softSkillAssessment->max_attempts} attempt(s) for this assessment."
        );

        $assessmentQuestions = $softSkillAssessment->assessmentQuestions()->orderBy('display_order')->get();
        abort_if($assessmentQuestions->isEmpty(), 422, 'This assessment has no questions yet.');

        // Shuffle question order per student on Campus / Launchpad assessments so adjacent
        // students landing on the same set never receive identical question numbering.
        if ($softSkillAssessment->assessment_type === SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT && $assessmentQuestions->count() > 1) {
            $assessmentQuestions = $assessmentQuestions->shuffle()->values();
        }

        $session = SoftSkillSession::create([
            'soft_skill_assessment_id' => $softSkillAssessment->id,
            'user_id' => $request->user()->id,
            'status' => SoftSkillSession::STATUS_IN_PROGRESS,
            'attempt_number' => $completedCount + 1,
            'started_at' => now(),
        ]);

        // Pre-created (empty) so answer() can updateOrCreate by response id
        // in any order — the student isn't forced through questions linearly.
        foreach ($assessmentQuestions as $assessmentQuestion) {
            SoftSkillResponse::create([
                'soft_skill_session_id' => $session->id,
                'soft_skill_assessment_question_id' => $assessmentQuestion->id,
            ]);
        }

        return response()->json($this->sessionPayload($session));
    }

    /** Autosaves one answer at a time — fired on every option selection, not batched to a final submit. */
    public function answer(Request $request, SoftSkillSession $softSkillSession)
    {
        abort_unless($softSkillSession->user_id === $request->user()->id, 404);
        $this->assertNotLocked($softSkillSession);
        abort_if($softSkillSession->status === SoftSkillSession::STATUS_COMPLETED, 422, 'This assessment has already been submitted.');
        $this->assertIntegrity($request, $softSkillSession);

        $validated = $request->validate([
            'response_id' => ['required', 'integer'],
            'selected_index' => ['required', 'integer', 'min:0', 'max:3'],
        ]);

        $response = SoftSkillResponse::where('id', $validated['response_id'])
            ->where('soft_skill_session_id', $softSkillSession->id)
            ->firstOrFail();

        $response->update([
            'selected_index' => $validated['selected_index'],
            'answered_at' => now(),
        ]);

        return response()->json(['saved' => true]);
    }

    /** The one moment everything gets graded — exact selected_index === correct_index match, never trusted or precomputed from the client. */
    public function submit(Request $request, SoftSkillSession $softSkillSession, SoftSkillGradingService $grader)
    {
        abort_unless($softSkillSession->user_id === $request->user()->id, 404);
        $this->assertNotLocked($softSkillSession);
        abort_if($softSkillSession->status === SoftSkillSession::STATUS_COMPLETED, 422, 'This assessment has already been submitted.');
        $this->assertIntegrity($request, $softSkillSession);

        $validated = $request->validate([
            'assessment_slug' => ['nullable', 'string', 'max:120'],
            'campus_drive_slug' => ['nullable', 'string', 'max:160'],
            'minimal' => ['nullable', 'boolean'],
        ]);

        // Grading itself lives in SoftSkillGradingService so a proctoring
        // lock (SoftSkillProctoringService) scores an attempt identically.
        $graded = $grader->finalize($softSkillSession);

        $assessmentSlug = $validated['assessment_slug'] ?? null;
        $campusDriveSlug = $validated['campus_drive_slug'] ?? null;

        // Sync back immediately if this Soft Skill attempt belonged to a Campus Drive Studio round
        $driveAssignment = CampusDriveRoundAssignment::query()
            ->where('user_id', $request->user()->id)
            ->where(function ($q) use ($graded) {
                $q->where('soft_skill_session_id', $graded->id)
                    ->orWhere('soft_skill_assessment_id', $graded->soft_skill_assessment_id);
            })
            ->with('round')
            ->first();
        if ($driveAssignment && $driveAssignment->round) {
            app(CampusDriveService::class)->applySoftSkillSession($driveAssignment->round, $driveAssignment, $graded);
        }

        $isCampusDrive = $driveAssignment !== null || ! empty($campusDriveSlug);
        $collegeAssessmentScoresHidden = false;
        if ($assessmentSlug) {
            $ca = CollegeAssessment::where('slug', $assessmentSlug)->first(['id', 'scores_published_at']);
            $collegeAssessmentScoresHidden = $ca === null || ! $ca->areScoresPublished();
        } elseif ($graded->soft_skill_assessment_id) {
            $collegeAssessmentScoresHidden = CollegeAssessment::query()
                ->where('soft_skill_assessment_id', $graded->soft_skill_assessment_id)
                ->where('status', '!=', CollegeAssessment::STATUS_DRAFT)
                ->whereNull('scores_published_at')
                ->exists();
        }

        $minimal = (bool) ($validated['minimal'] ?? false) || $assessmentSlug !== null;

        $sessionPayload = ($isCampusDrive || $collegeAssessmentScoresHidden)
            ? [
                'id' => $graded->id,
                'status' => $graded->status,
                'attempt_number' => $graded->attempt_number,
                'completed_at' => $graded->completed_at,
                'hide_score' => true,
            ]
            : ($minimal
                ? [
                    'id' => $graded->id,
                    'status' => $graded->status,
                    'attempt_number' => $graded->attempt_number,
                    'score_percent' => (float) $graded->score_percent,
                    'passed' => (bool) $graded->passed,
                    'completed_at' => $graded->completed_at,
                ]
                : $this->resultPayload($graded));

        $next = null;
        if ($assessmentSlug) {
            $next = $this->resolveNextLaunchpadStage($request->user(), $graded, $assessmentSlug);
        }

        if ($next === null || ! in_array($next['next_stage'] ?? null, ['coding', 'interview'], true)) {
            VaultPhonePairSession::expireAllForSoftSkillSession($graded->id, $request->user()->id, $graded->soft_skill_assessment_id);
        }

        return response()->json([
            'session' => $sessionPayload,
            ...($next !== null ? ['next' => $next] : []),
        ]);
    }

    /**
     * Fast single-roundtrip handoff for Campus Assessment / Launchpad after Soft Skills submit:
     * persists the soft skill score on the assignment and returns the next stage target immediately
     * without forcing a separate `/advance` roundtrip or heavy 5-table re-sync.
     *
     * @return array<string, mixed>|null
     */
    private function resolveNextLaunchpadStage(User $user, SoftSkillSession $graded, string $assessmentSlug): ?array
    {
        $assessment = CollegeAssessment::query()
            ->where('slug', $assessmentSlug)
            ->with(['contest:id,slug', 'interview:id,slug'])
            ->first();

        if (! $assessment) {
            return null;
        }

        $assignment = CollegeAssessmentAssignment::query()
            ->where('college_assessment_id', $assessment->id)
            ->where('user_id', $user->id)
            ->first();

        if (! $assignment) {
            return null;
        }

        if ($graded->proctoringSession?->isLocked()) {
            app(CollegeAssessmentService::class)->syncAssignment($assignment);

            return [
                'next_stage' => 'complete',
                'blocked_by_proctoring' => true,
                'overall_score_percent' => 0.0,
            ];
        }

        $updates = [
            'soft_skill_session_id' => $graded->id,
            'soft_skill_score_percent' => (float) $graded->score_percent,
            'reaccess_granted_at' => null,
            'last_heartbeat_at' => now(),
        ];
        if ($assignment->started_at === null) {
            $updates['started_at'] = $graded->started_at ?? now();
        }
        if ($assignment->status === CollegeAssessmentAssignment::STATUS_ASSIGNED) {
            $updates['status'] = CollegeAssessmentAssignment::STATUS_IN_PROGRESS;
        }

        $assessmentService = app(CollegeAssessmentService::class);
        if ($assessment->include_coding || $assessment->include_interview) {
            $assessmentService->markHandoffActive($assignment);
        }

        if ($assessment->include_coding && $assessment->contest) {
            $contest = $assessment->contest;
            $participant = ContestParticipant::firstOrCreate(
                ['contest_id' => $contest->id, 'user_id' => $user->id],
                ['registered_at' => now()]
            );
            $updates['contest_participant_id'] = $participant->id;
            $assignment->update($updates);

            $handoffPair = VaultPhonePairSession::retargetForHandoff(
                userId: $user->id,
                fromSurface: VaultPhonePairSession::SURFACE_SOFT_SKILL,
                fromTargetId: $graded->soft_skill_assessment_id,
                toSurface: VaultPhonePairSession::SURFACE_CONTEST,
                toAttributes: [
                    'contest_id' => $contest->id,
                    'contest_participant_id' => $participant->id,
                ],
            );
            if ($handoffPair === null) {
                VaultPhonePairSession::expireAllForSoftSkillSession($graded->id, $user->id, $graded->soft_skill_assessment_id);
            }

            $firstProblemId = $contest->orderedProblemsFor($user)->first()?->id;

            return [
                'next_stage' => 'coding',
                'contest_slug' => $contest->slug,
                'first_problem_id' => $firstProblemId,
                'handoff_pair_token' => $handoffPair?->pair_token,
            ];
        }

        $assignment->update($updates);

        if ($assessment->include_interview && $assessment->interview) {
            $handoffPair = VaultPhonePairSession::retargetForHandoff(
                userId: $user->id,
                fromSurface: VaultPhonePairSession::SURFACE_SOFT_SKILL,
                fromTargetId: $graded->soft_skill_assessment_id,
                toSurface: VaultPhonePairSession::SURFACE_INTERVIEW,
                toAttributes: [
                    'interview_id' => $assessment->interview->id,
                    'interview_session_id' => null,
                ],
            );
            if ($handoffPair === null) {
                VaultPhonePairSession::expireAllForSoftSkillSession($graded->id, $user->id, $graded->soft_skill_assessment_id);
            }

            return [
                'next_stage' => 'interview',
                'interview_slug' => $assessment->interview->slug,
                'handoff_pair_token' => $handoffPair?->pair_token,
            ];
        }

        $synced = app(CollegeAssessmentService::class)->syncAssignment($assignment);

        return [
            'next_stage' => 'complete',
            'overall_score_percent' => $synced->overall_score_percent,
        ];
    }

    /** Reviewing a completed attempt — reached both right after submit() and from the Reports history card. */
    public function viewSession(Request $request, SoftSkillSession $softSkillSession)
    {
        abort_unless($softSkillSession->user_id === $request->user()->id, 404);
        abort_unless($softSkillSession->status === SoftSkillSession::STATUS_COMPLETED, 422, 'This attempt is not complete yet.');

        $isCampusDrive = CampusDriveRoundAssignment::query()
            ->where('user_id', $request->user()->id)
            ->where(function ($q) use ($softSkillSession) {
                $q->where('soft_skill_session_id', $softSkillSession->id)
                    ->orWhere('soft_skill_assessment_id', $softSkillSession->soft_skill_assessment_id);
            })
            ->exists();

        $isHiddenCollegeAssessment = CollegeAssessment::query()
            ->where('soft_skill_assessment_id', $softSkillSession->soft_skill_assessment_id)
            ->where('status', '!=', CollegeAssessment::STATUS_DRAFT)
            ->whereNull('scores_published_at')
            ->exists();

        if ($isCampusDrive || $isHiddenCollegeAssessment) {
            $softSkillSession->loadMissing('assessment', 'proctoringSession');

            return response()->json([
                'session' => [
                    'id' => $softSkillSession->id,
                    'assessment_title' => $softSkillSession->assessment->title,
                    'assessment_slug' => $softSkillSession->assessment->slug,
                    'attempt_number' => $softSkillSession->attempt_number,
                    'hide_score' => true,
                    'score_percent' => null,
                    'pass_percentage' => null,
                    'passed' => null,
                    'category_breakdown' => (object) [],
                    'completed_at' => $softSkillSession->completed_at,
                    'proctoring' => $softSkillSession->proctoringSession
                        ? ['violation_count' => $softSkillSession->proctoringSession->violation_count, 'terminated' => $softSkillSession->proctoringSession->isLocked()]
                        : null,
                    'results' => [],
                ],
            ]);
        }

        return response()->json(['session' => $this->resultPayload($softSkillSession)]);
    }

    public function history(Request $request, StudentReportService $service)
    {
        return response()->json(['soft_skills' => $service->softSkillHistory($request->user(), excludeCampusDrives: true)]);
    }

    /**
     * The server-side authority that makes a proctoring lock real rather than
     * cosmetic — even a tampered client that stops reporting violations still
     * hits this on its very next answer/submit call. Mirrors
     * InterviewController::assertNotLocked() and
     * ContestSubmissionController::assertRegistered().
     */
    private function assertNotLocked(SoftSkillSession $session): void
    {
        $session->loadMissing('assessment', 'user', 'proctoringSession');
        if ($session->proctoringSession?->isLocked()) {
            abort(403, 'This attempt was ended because of repeated proctoring violations. Your saved answers were submitted.');
        }

        if ($session->proctoringSession !== null && $session->assessment?->requiresDualCameraProctoring($session->user) === true) {
            $staleSeconds = (int) config('proctoring.vault_dual_camera.heartbeat_stale_seconds', 35);
            $livePair = VaultPhonePairSession::query()
                ->where('user_id', $session->user_id)
                ->where('surface', VaultPhonePairSession::SURFACE_SOFT_SKILL)
                ->where('soft_skill_session_id', $session->id)
                ->where('status', VaultPhonePairSession::STATUS_CONNECTED)
                ->latest('id')
                ->first();

            if ($livePair === null || ! $livePair->isLive($staleSeconds)) {
                app(SoftSkillProctoringService::class)->lockForBackCameraDisconnect(
                    $session,
                    'Back-side phone camera disconnected during the assessment.'
                );
                abort(403, 'Assessment blocked because your back-side phone camera disconnected.');
            }
        }
    }

    private function isCampusDriveAssessment(User $user, int $assessmentId): bool
    {
        return CampusDriveRoundAssignment::query()
            ->where('user_id', $user->id)
            ->where('soft_skill_assessment_id', $assessmentId)
            ->exists();
    }

    /**
     * No live proctoring signal, no answers: a script that never opened the page (no camera, no heartbeat) gets nothing saved.
     * See IntegrityService::gate().
     */
    private function assertIntegrity(Request $request, SoftSkillSession $session): void
    {
        app(IntegrityService::class)->gate('soft_skill', $session->proctoringSession, $request->user());
    }

    /**
     * The card payload for each assessment, for THIS student — built from three grouped queries however many
     * assessments are on the page (not two queries each).
     *
     * @param  Collection<int, SoftSkillAssessment>  $assessments
     * @return list<array<string, mixed>>
     */
    private function summaries(Collection $assessments, User $user, SoftSkillQuestionSetService $sets): array
    {
        $assessments->loadMissing([
            'owningCompany:id,name,logo',
            'uploadBatch.college:id,name,short_code',
            'uploadBatch.uploader:id,name,role',
        ]);
        $ids = $assessments->pluck('id')->all();
        $composition = $sets->compositionFor($ids);
        $mine = $ids === [] ? collect() : SoftSkillSession::where('user_id', $user->id)
            ->whereIn('soft_skill_assessment_id', $ids)
            ->whereIn('status', [SoftSkillSession::STATUS_COMPLETED, SoftSkillSession::STATUS_IN_PROGRESS])
            ->get()
            ->groupBy('soft_skill_assessment_id');
        $campusDriveIds = $ids === [] ? [] : CampusDriveRoundAssignment::query()
            ->where('user_id', $user->id)
            ->whereIn('soft_skill_assessment_id', $ids)
            ->pluck('soft_skill_assessment_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        return $assessments->map(function (SoftSkillAssessment $assessment) use ($composition, $mine, $campusDriveIds, $user) {
            $sessions = $mine->get($assessment->id, collect());
            $completed = $sessions->where('status', SoftSkillSession::STATUS_COMPLETED);
            $byCategory = $composition[$assessment->id] ?? [];
            $isCampusDrive = in_array((int) $assessment->id, $campusDriveIds, true);
            $isPlacementDrive = $isCampusDrive || $assessment->isPlacementDriveAssessment($user);

            return [
                'id' => $assessment->id,
                'slug' => $assessment->slug,
                'title' => $assessment->title,
                'description' => $assessment->description,
                'assessment_type' => $assessment->assessment_type,
                'is_question_set' => (bool) $assessment->is_question_set,
                'set_number' => $assessment->question_set_number,
                'set_category' => $assessment->set_category ?? SoftSkillAssessment::SET_CATEGORY_COMBINED,
                'duration_minutes' => $assessment->duration_minutes,
                'pass_percentage' => $isCampusDrive ? null : $assessment->pass_percentage,
                'max_attempts' => $assessment->max_attempts,
                'question_count' => array_sum($byCategory),
                'category_composition' => $byCategory === [] ? (object) [] : $byCategory,
                'company' => $assessment->relationLoaded('owningCompany') && $assessment->owningCompany
                    ? ['id' => $assessment->owningCompany->id, 'name' => $assessment->owningCompany->name, 'logo' => $assessment->owningCompany->logo]
                    : null,
                'uploaded_by' => $assessment->provenanceTag(),
                'attempts_taken' => $completed->count(),
                'best_score_percent' => $isCampusDrive ? null : $completed->max('score_percent'),
                'in_progress' => $sessions->contains('status', SoftSkillSession::STATUS_IN_PROGRESS),
                'can_attempt' => $assessment->max_attempts === null || $completed->count() < $assessment->max_attempts,
                'is_campus_drive' => $isCampusDrive,
                'is_placement_drive' => $isPlacementDrive,
                'dual_camera_required' => $assessment->requiresDualCameraProctoring($user),
            ];
        })->values()->all();
    }

    private function sessionPayload(SoftSkillSession $session): array
    {
        $session->loadMissing('assessment', 'user');
        $isCampusDrive = $session->user !== null
            ? $this->isCampusDriveAssessment($session->user, (int) $session->soft_skill_assessment_id)
            : false;
        $isPlacementDrive = $isCampusDrive || $session->assessment->isPlacementDriveAssessment($session->user);
        $isCollegeAssessment = $session->assessment->assessment_type === SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT;

        $perStudentOrder = $session->assessment->assessment_type === SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT;
        $responses = $session->responses()
            ->with('assessmentQuestion.question:id,category,question_text,options')
            ->get()
            ->sortBy(fn (SoftSkillResponse $r) => $perStudentOrder ? $r->id : $r->assessmentQuestion->display_order)
            ->values();

        return [
            'session' => [
                'id' => $session->id,
                'status' => $session->status,
                'attempt_number' => $session->attempt_number,
                'started_at' => $session->started_at,
                'deadline_at' => $session->started_at->copy()->addMinutes($session->assessment->duration_minutes),
            ],
            'assessment' => [
                'title' => $session->assessment->title,
                'pass_percentage' => $isCampusDrive ? null : $session->assessment->pass_percentage,
                'is_campus_drive' => $isCampusDrive,
                'is_placement_drive' => $isPlacementDrive,
            ],
            'proctoring_required' => $isPlacementDrive || $isCollegeAssessment || (bool) config('proctoring.soft_skills_enabled', true),
            'dual_camera_required' => $session->assessment->requiresDualCameraProctoring($session->user),
            'questions' => $responses->map(fn (SoftSkillResponse $r) => [
                'response_id' => $r->id,
                'category' => $r->assessmentQuestion->question->category,
                'question_text' => $r->assessmentQuestion->question->question_text,
                'options' => $r->assessmentQuestion->question->options,
                'selected_index' => $r->selected_index,
            ]),
        ];
    }

    private function resultPayload(SoftSkillSession $session): array
    {
        $session->loadMissing('assessment.contest:id,slug,soft_skill_assessment_id', 'proctoringSession');

        $perStudentOrder = $session->assessment->assessment_type === SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT;
        $responses = $session->responses()
            ->with('assessmentQuestion.question')
            ->get()
            ->sortBy(fn (SoftSkillResponse $r) => $perStudentOrder ? $r->id : $r->assessmentQuestion->display_order)
            ->values();

        return [
            'id' => $session->id,
            'assessment_title' => $session->assessment->title,
            'assessment_slug' => $session->assessment->slug,
            'linked_contest_slug' => $session->assessment->contest?->slug,
            'attempt_number' => $session->attempt_number,
            'score_percent' => (float) $session->score_percent,
            'pass_percentage' => $session->assessment->pass_percentage,
            'passed' => $session->passed,
            'category_breakdown' => $session->category_breakdown,
            'completed_at' => $session->completed_at,
            // null for attempts taken without proctoring (before it existed,
            // or with the kill switch off). `terminated` = the strike limit
            // ended the attempt, so the score reflects only what was saved.
            'proctoring' => $session->proctoringSession
                ? ['violation_count' => $session->proctoringSession->violation_count, 'terminated' => $session->proctoringSession->isLocked()]
                : null,
            'results' => $responses->map(fn (SoftSkillResponse $r) => [
                'category' => $r->assessmentQuestion->question->category,
                'question_text' => $r->assessmentQuestion->question->question_text,
                'options' => $r->assessmentQuestion->question->options,
                'selected_index' => $r->selected_index,
                'correct_index' => $r->assessmentQuestion->question->correct_index,
                'is_correct' => $r->is_correct,
                'explanation' => $r->assessmentQuestion->question->explanation,
            ]),
        ];
    }
}
