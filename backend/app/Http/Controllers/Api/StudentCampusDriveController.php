<?php

namespace App\Http\Controllers\Api;

use App\Enums\NotificationType;
use App\Http\Controllers\Controller;
use App\Models\CampusDrive;
use App\Models\CampusDriveRegistration;
use App\Models\CampusDriveRound;
use App\Models\CampusDriveRoundAssignment;
use App\Models\ContestParticipant;
use App\Services\CampusDriveService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Student-facing view, registration, and launch endpoints for Campus Drive Studio rounds.
 * Shown under Student Upcoming Drives (`/dashboard/drives`):
 *  - Only assigned students see the drive
 *  - Only students who register within the registration window may participate
 *  - Only the student's assigned roll-rotated Question Set is launched
 */
class StudentCampusDriveController extends Controller
{
    public function __construct(private readonly CampusDriveService $service) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $assignments = CampusDriveRoundAssignment::query()
            ->where('user_id', $user->id)
            ->whereHas('drive', fn ($q) => $q->where('status', '!=', CampusDrive::STATUS_DRAFT))
            ->whereHas('round', fn ($q) => $q->where('status', '!=', CampusDriveRound::STATUS_DRAFT))
            ->with([
                'drive:id,slug,title,description,company_name,college_id,department_codes,branch_codes,study_years,status,starts_at,registration_starts_at,registration_ends_at,ends_at,passing_marks,enforce_round_sequence',
                'drive.college:id,name,short_code',
                'round:id,campus_drive_id,round_number,title,round_type,status,max_marks,pass_marks,duration_minutes,scheduled_at,ends_at,config,contest_id,interview_id',
                'round.contest:id,slug',
                'round.interview:id,slug',
                'softSkillAssessment:id,slug,title,duration_minutes,pass_percentage',
                'softSkillSession.proctoringSession:id,soft_skill_session_id,status,locked_at',
                'contestParticipant.proctoringSession:id,contest_participant_id,status,locked_at',
                'interviewSession.proctoringSession:id,interview_session_id,status,locked_at',
            ])
            ->orderBy('campus_drive_id')
            ->orderBy('campus_drive_round_id')
            ->get();

        $driveIds = $assignments->pluck('campus_drive_id')->unique()->values()->all();
        $registrations = $driveIds === []
            ? collect()
            : CampusDriveRegistration::query()
                ->where('user_id', $user->id)
                ->whereIn('campus_drive_id', $driveIds)
                ->get()
                ->keyBy('campus_drive_id');

        $byDrive = $assignments->groupBy('campus_drive_id')->map(function ($group) use ($registrations) {
            /** @var CampusDrive $drive */
            $drive = $group->first()->drive;
            $this->service->syncProgressForDrive($drive);

            $fresh = $group->map(fn (CampusDriveRoundAssignment $a) => $a->fresh([
                'round.contest:id,slug',
                'round.interview:id,slug',
                'softSkillAssessment:id,slug,title,duration_minutes,pass_percentage',
                'softSkillSession.proctoringSession:id,soft_skill_session_id,status,locked_at',
                'contestParticipant.proctoringSession:id,contest_participant_id,status,locked_at',
                'interviewSession.proctoringSession:id,interview_session_id,status,locked_at',
            ]))->sortBy(fn ($a) => $a->round?->round_number ?? 999)->values();

            $reg = $registrations->get($drive->id);
            $prevCompleted = true;

            return [
                'id' => $drive->id,
                'slug' => $drive->slug,
                'title' => $drive->title,
                'description' => $drive->description,
                'company_name' => $drive->company_name,
                'college_name' => $drive->college?->name,
                'department_codes' => $drive->department_codes ?? [],
                'branch_codes' => $drive->branch_codes ?? [],
                'study_years' => $drive->study_years ?? [],
                'status' => $drive->status,
                'passing_marks' => (float) $drive->passing_marks,
                'starts_at' => $drive->starts_at?->toIso8601String(),
                'registration_starts_at' => $drive->registration_starts_at?->toIso8601String(),
                'registration_ends_at' => ($drive->registration_ends_at ?? $drive->ends_at)?->toIso8601String(),
                'ends_at' => $drive->ends_at?->toIso8601String(),
                'drive_ended' => $drive->hasEnded(),
                'drive_active' => $drive->isActiveWindow(),
                'is_registered' => $reg !== null,
                'registered_at' => $reg?->registered_at?->toIso8601String(),
                'registration_open' => $drive->isRegistrationOpen(),
                'registration_status' => $drive->registrationStatus(),
                'can_participate' => $reg !== null && $drive->isActiveWindow(),
                'rounds' => $fresh->map(function (CampusDriveRoundAssignment $a) use ($drive, &$prevCompleted, $reg) {
                    $round = $a->round;
                    $proctoringLocked = $this->service->isProctoringLocked($a);
                    $done = $a->marks_obtained !== null && ! $proctoringLocked;
                    $locked = ($drive->enforce_round_sequence && ! $prevCompleted) || $reg === null;
                    $prevCompleted = $done;

                    $now = now();
                    $opensAt = $round->scheduled_at;
                    $closesAt = $round->ends_at;
                    $driveEnded = $drive->hasEnded();
                    $roundEnded = ($closesAt !== null && $now->gte($closesAt))
                        || in_array($round->status, [CampusDriveRound::STATUS_COMPLETED, CampusDriveRound::STATUS_CANCELLED], true);
                    $windowOpen = ! $driveEnded
                        && ($drive->starts_at === null || $now->gte($drive->starts_at))
                        && ($opensAt === null || $now->gte($opensAt))
                        && ! $roundEnded;
                    $canResume = ! $driveEnded && ! $roundEnded && $drive->isActiveWindow() && $windowOpen;

                    return [
                        'assignment_id' => $a->id,
                        'round_number' => $round->round_number,
                        'title' => $round->title,
                        'round_type' => $round->round_type,
                        'max_marks' => (float) $round->max_marks,
                        'pass_marks' => $round->round_type === CampusDriveRound::TYPE_SOFT_SKILLS ? null : (float) $round->pass_marks,
                        'duration_minutes' => (int) $round->duration_minutes,
                        'scheduled_at' => $opensAt?->toIso8601String(),
                        'ends_at' => $closesAt?->toIso8601String(),
                        'window_open' => $windowOpen,
                        'drive_ended' => $driveEnded || $roundEnded,
                        'can_resume' => $canResume,
                        'assigned_set_label' => $a->assigned_set_label,
                        'assigned_set_number' => $a->assigned_set_number,
                        'status' => $a->status,
                        'proctoring_locked' => $proctoringLocked,
                        'score_hidden' => $round->round_type === CampusDriveRound::TYPE_SOFT_SKILLS,
                        'marks_obtained' => $round->round_type === CampusDriveRound::TYPE_SOFT_SKILLS
                            ? null
                            : ($a->marks_obtained !== null ? (float) $a->marks_obtained : null),
                        'score_percent' => $round->round_type === CampusDriveRound::TYPE_SOFT_SKILLS
                            ? null
                            : ($a->score_percent !== null ? (float) $a->score_percent : null),
                        'passed' => $round->round_type === CampusDriveRound::TYPE_SOFT_SKILLS ? null : $a->passed,
                        'locked' => $locked,
                        'soft_skill_slug' => $a->softSkillAssessment?->slug,
                        'contest_slug' => $round->contest?->slug,
                        'interview_slug' => $round->interview?->slug,
                    ];
                })->all(),
            ];
        })->values();

        return response()->json([
            'server_now' => now()->toIso8601String(),
            'campus_drives' => $byDrive,
        ]);
    }

    public function register(Request $request, CampusDrive $campusDrive): JsonResponse
    {
        $user = $request->user();

        abort_if($campusDrive->status !== CampusDrive::STATUS_PUBLISHED, 403, 'This placement drive is not currently open.');

        $eligible = CampusDriveRoundAssignment::query()
            ->where('campus_drive_id', $campusDrive->id)
            ->where('user_id', $user->id)
            ->exists();

        abort_unless($eligible, 403, 'You are not in the eligible cohort for this placement drive.');

        $regStatus = $campusDrive->registrationStatus();
        if ($regStatus === CampusDrive::REGISTRATION_UPCOMING) {
            $opensLabel = $campusDrive->registration_starts_at
                ? $campusDrive->registration_starts_at->copy()->timezone('Asia/Kolkata')->format('d M Y, h:i A').' IST'
                : 'shortly';
            abort(403, "Registration for this placement drive opens on {$opensLabel}.");
        }
        abort_unless($regStatus === CampusDrive::REGISTRATION_OPEN, 403, 'The registration window for this placement drive has closed.');

        $reg = CampusDriveRegistration::firstOrCreate(
            [
                'campus_drive_id' => $campusDrive->id,
                'user_id' => $user->id,
            ],
            [
                'registered_at' => now(),
            ]
        );

        app(NotificationService::class)->notify(
            $user,
            NotificationType::DriveRegistered,
            "Registered: {$campusDrive->title}",
            'You are registered. Open Upcoming Drives to participate in scheduled rounds during the drive window.',
            [
                'url' => '/dashboard/drives?campusDrive='.urlencode($campusDrive->slug),
                'group_key' => "campus-drive-reg:{$campusDrive->id}:{$user->id}",
                'data' => [
                    'campus_drive_id' => $campusDrive->id,
                    'campus_drive_slug' => $campusDrive->slug,
                ],
            ]
        );

        return response()->json([
            'message' => 'Registered for the placement drive successfully.',
            'registered_at' => $reg->registered_at?->toIso8601String(),
        ]);
    }

    public function startRound(Request $request, CampusDrive $campusDrive, int $roundNumber): JsonResponse
    {
        abort_if($campusDrive->status !== CampusDrive::STATUS_PUBLISHED, 403, 'This placement drive is not currently open.');

        $registered = CampusDriveRegistration::query()
            ->where('campus_drive_id', $campusDrive->id)
            ->where('user_id', $request->user()->id)
            ->exists();

        abort_unless($registered, 403, 'Please register for this placement drive before attempting any round.');

        $now = now();
        abort_if($campusDrive->hasEnded(), 403, 'This placement drive has ended.');
        abort_if($campusDrive->starts_at && $now->lt($campusDrive->starts_at), 403, 'This placement drive has not started yet.');

        $round = $campusDrive->rounds()
            ->where('round_number', $roundNumber)
            ->where('status', CampusDriveRound::STATUS_PUBLISHED)
            ->firstOrFail();

        if ($round->scheduled_at && $now->lt($round->scheduled_at)) {
            abort(403, "Round {$roundNumber} opens on ".$round->scheduled_at->copy()->timezone('Asia/Kolkata')->format('d M Y, h:i A').' IST.');
        }
        if ($round->ends_at && $now->gte($round->ends_at)) {
            abort(403, "Round {$roundNumber} window has ended.");
        }

        $assignment = CampusDriveRoundAssignment::query()
            ->where('campus_drive_round_id', $round->id)
            ->where('user_id', $request->user()->id)
            ->with([
                'softSkillAssessment:id,slug',
                'round.contest:id,slug',
                'round.interview:id,slug',
                'softSkillSession.proctoringSession:id,soft_skill_session_id,status',
                'contestParticipant.proctoringSession:id,contest_participant_id,status',
                'interviewSession.proctoringSession:id,interview_session_id,status',
            ])
            ->firstOrFail();

        abort_if(
            $this->service->isProctoringLocked($assignment),
            403,
            'Session blocked due to suspicious activity. If this happened by mistake, please contact AptRun Support.'
        );

        if ($campusDrive->enforce_round_sequence && $roundNumber > 1) {
            $prevIncomplete = CampusDriveRoundAssignment::query()
                ->where('campus_drive_id', $campusDrive->id)
                ->where('user_id', $request->user()->id)
                ->whereHas('round', fn ($q) => $q->where('round_number', '<', $roundNumber))
                ->whereNull('marks_obtained')
                ->exists();
            abort_if($prevIncomplete, 423, 'Complete the previous round first to unlock this round.');
        }

        if ($assignment->started_at === null || $assignment->status === CampusDriveRoundAssignment::STATUS_ASSIGNED) {
            $assignment->update([
                'started_at' => $assignment->started_at ?? now(),
                'status' => CampusDriveRoundAssignment::STATUS_IN_PROGRESS,
            ]);
        }

        if ($round->round_type === CampusDriveRound::TYPE_SOFT_SKILLS) {
            abort_unless($assignment->softSkillAssessment, 404, 'Assigned question set not provisioned.');

            return response()->json([
                'round_type' => 'soft_skills',
                'soft_skill_slug' => $assignment->softSkillAssessment->slug,
                'assigned_set_label' => $assignment->assigned_set_label,
            ]);
        }

        if ($round->round_type === CampusDriveRound::TYPE_CODING && $round->contest) {
            $contest = $round->contest;
            // Keep underlying Contest start/end window aligned with the published CampusDriveRound window
            // so students never hit a false 404 "Contest has not started" after round scheduling/rescheduling.
            if ($contest->start_at === null || $contest->start_at->gt($now) || ($round->scheduled_at && $contest->start_at->ne($round->scheduled_at))) {
                $targetStart = ($round->scheduled_at && $round->scheduled_at->lte($now))
                    ? $round->scheduled_at
                    : $now->copy()->subSecond();
                $contest->update(['start_at' => $targetStart]);
            }

            $participant = ContestParticipant::firstOrCreate(
                ['contest_id' => $contest->id, 'user_id' => $request->user()->id],
                ['registered_at' => now()]
            );
            if ($assignment->contest_participant_id !== $participant->id) {
                $assignment->update(['contest_participant_id' => $participant->id]);
            }
            $assignedProblemIds = $this->service->assignedCodingProblemIds($round, $assignment);
            $firstProblemId = $assignedProblemIds !== null && $assignedProblemIds !== []
                ? ($contest->contestProblems()
                    ->whereIn('problem_id', $assignedProblemIds)
                    ->get(['id', 'problem_id'])
                    ->sortBy(fn ($cp) => array_search((int) $cp->problem_id, $assignedProblemIds, true))
                    ->value('id'))
                : $contest->contestProblems()->orderBy('display_order')->value('id');

            return response()->json([
                'round_type' => 'coding',
                'contest_slug' => $contest->slug,
                'first_problem_id' => $firstProblemId,
                'assigned_set_label' => $assignment->assigned_set_label,
            ]);
        }

        if ($round->round_type === CampusDriveRound::TYPE_AI_INTERVIEW && $round->interview) {
            return response()->json([
                'round_type' => 'ai_interview',
                'interview_slug' => $round->interview->slug,
            ]);
        }

        abort(404, 'Round target not configured.');
    }

    public function finishRound(Request $request, CampusDrive $campusDrive, int $roundNumber): JsonResponse
    {
        $round = $campusDrive->rounds()
            ->where('round_number', $roundNumber)
            ->where('status', '!=', CampusDriveRound::STATUS_DRAFT)
            ->firstOrFail();

        $assignment = CampusDriveRoundAssignment::query()
            ->where('campus_drive_round_id', $round->id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $updated = $this->service->finishCodingRoundAssignment($round, $assignment);

        return response()->json([
            'message' => 'Round finalized and score synced.',
            'status' => $updated->status,
            'marks_obtained' => $updated->marks_obtained !== null ? (float) $updated->marks_obtained : null,
            'score_percent' => $updated->score_percent !== null ? (float) $updated->score_percent : null,
        ]);
    }
}
