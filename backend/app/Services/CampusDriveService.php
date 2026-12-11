<?php

namespace App\Services;

use App\Enums\NotificationType;
use App\Jobs\SendCampusDriveMail;
use App\Models\ActivityLog;
use App\Models\CampusDrive;
use App\Models\CampusDriveRegistration;
use App\Models\CampusDriveRound;
use App\Models\CampusDriveRoundAssignment;
use App\Models\College;
use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\ContestProblem;
use App\Models\IntegritySession;
use App\Models\Interview;
use App\Models\InterviewProctoringSession;
use App\Models\InterviewQuestion;
use App\Models\InterviewQuestionBank;
use App\Models\InterviewSession;
use App\Models\Problem;
use App\Models\ProctoringSession;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillAssessmentQuestion;
use App\Models\SoftSkillProctoringSession;
use App\Models\SoftSkillQuestion;
use App\Models\SoftSkillSession;
use App\Models\User;
use App\Services\Mock\MockInterviewCatalog;
use App\Services\Vault\CuratedCatalog;
use App\Support\AcademicYear;
use App\Support\BranchCatalog;
use App\Support\SingleMail;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Orchestrates SuperAdmin-conducted Campus Placement Drives:
 *  - Targets a specific college by Department + Branch(es) + Study Year(s)
 *  - Configures round-wise execution (Round 1 Soft Skills, Coding, AI Interview)
 *  - Supports Roll-Number Rotating Question Sets (Roll 1->Set 1, Roll 2->Set 2, Roll 3->Set 3, Roll 4->Set 1...)
 *  - Syncs live marks/percentages and exports college/year/branch/min-marks filtered CSV results
 */
class CampusDriveService
{
    /** Cohorts up to this size mail via SingleMail::afterResponse so local/small drives arrive without a queue worker; larger cohorts batch cleanly. */
    private const INLINE_MAIL_LIMIT = 25;

    public function __construct(
        private readonly SoftSkillQuestionSetService $softSkillSets,
        private readonly CuratedCatalog $curatedCatalog,
        private readonly MockInterviewCatalog $mockCatalog,
    ) {}

    /** @return array<string, mixed> */
    public function builderOptions(): array
    {
        $colleges = College::query()
            ->with('collegeDepartments')
            ->withCount(['users as students_count' => fn ($q) => $q->where('role', User::ROLE_USER)])
            ->orderBy('name')
            ->get(['id', 'name', 'short_code', 'city', 'state', 'is_active'])
            ->map(fn (College $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'short_code' => $c->short_code,
                'city' => $c->city,
                'state' => $c->state,
                'is_active' => (bool) $c->is_active,
                'students_count' => (int) $c->students_count,
                'departments' => $c->departmentCodes(),
            ])
            ->values()
            ->all();

        $catalog = BranchCatalog::instance();
        $departments = array_values(array_map(fn (array $d) => [
            'code' => $d['code'],
            'name' => $d['name'],
            'short' => $d['short'],
        ], $catalog->departments()));

        $branches = array_values(array_map(fn (array $b) => [
            'code' => $b['code'],
            'name' => $b['name'],
            'short' => $b['short'] ?? $b['name'],
            'discipline_code' => $b['discipline_code'],
            'department_code' => $catalog->departmentOfDiscipline($b['discipline_code']) ?? 'engineering',
        ], $catalog->branches()));

        $studyYears = array_map(fn (int $year) => [
            'year' => $year,
            'label' => AcademicYear::label($year) ?? "{$year} Year",
            'graduation_year' => AcademicYear::graduationYearFor($year),
        ], AcademicYear::selectableYears());

        $setModels = SoftSkillAssessment::questionSets()
            ->where('status', SoftSkillAssessment::STATUS_PUBLISHED)
            ->orderByRaw('question_set_number is null')
            ->orderBy('question_set_number')
            ->orderBy('id')
            ->get(['id', 'title', 'slug', 'description', 'question_set_number', 'duration_minutes']);

        $composition = $this->softSkillSets->compositionFor($setModels->pluck('id')->all());

        $softSkillSets = $setModels->map(function (SoftSkillAssessment $s) use ($composition) {
            $byCat = $composition[$s->id] ?? [];

            return [
                'id' => $s->id,
                'title' => $s->title,
                'slug' => $s->slug,
                'set_number' => $s->question_set_number,
                'set_label' => $s->setLabel(),
                'description' => $s->description,
                'duration_minutes' => (int) $s->duration_minutes,
                'questions_count' => array_sum($byCat),
                'categories' => $byCat,
            ];
        })->values()->all();

        $problems = Problem::indexCatalog();

        $curatedSets = [];
        foreach ($this->curatedCatalog->summaryRoles() as $roleKey => $role) {
            foreach ($role['stacks'] ?? [] as $stackKey => $stack) {
                foreach ($stack['series'] ?? [] as $series) {
                    foreach ($series['sets'] ?? [] as $set) {
                        $count = (int) ($set['question_count'] ?? 0);
                        if ($count <= 0) {
                            continue;
                        }
                        $curatedSets[] = [
                            'id' => $set['id'],
                            'title' => "{$stack['name']} · Series {$series['series_number']} · {$set['title']}",
                            'role_title' => $role['title'],
                            'stack_key' => (string) $stackKey,
                            'stack_name' => $stack['name'],
                            'question_count' => $count,
                        ];
                    }
                }
            }
        }

        $mockRounds = [];
        foreach ($this->mockCatalog->summaryRoles() as $role) {
            foreach ($role['stacks'] ?? [] as $stack) {
                $parentSets = $stack['parent_sets'] ?? null;
                $rounds = $parentSets ? collect($parentSets)->flatMap(fn ($ps) => $ps['rounds'] ?? [])->all() : ($stack['rounds'] ?? []);
                foreach ($rounds as $round) {
                    $count = $this->mockCatalog->roundQuestionCount($round);
                    if ($count <= 0) {
                        continue;
                    }
                    $mockRounds[] = [
                        'id' => $round['id'],
                        'title' => "{$stack['name']} · {$round['title']}",
                        'role_title' => $role['title'],
                        'stack_name' => $stack['name'],
                        'question_count' => $count,
                    ];
                }
            }
        }

        return [
            'colleges' => $colleges,
            'departments' => $departments,
            'branches' => $branches,
            'study_years' => $studyYears,
            'soft_skill_sets' => $softSkillSets,
            'problems' => $problems,
            'curated_interview_sets' => $curatedSets,
            'mock_interview_rounds' => $mockRounds,
        ];
    }

    /**
     * Live cohort + roll-number set-rotation preview before saving/publishing a drive.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function cohortPreview(array $filters): array
    {
        $collegeId = (int) ($filters['college_id'] ?? 0);
        if ($collegeId <= 0) {
            return ['total' => 0, 'students' => [], 'rotation_summary' => []];
        }

        $students = $this->orderedMatchedStudents(
            $collegeId,
            (array) ($filters['department_codes'] ?? []),
            (array) ($filters['branch_codes'] ?? []),
            (array) ($filters['study_years'] ?? [])
        );

        $mode = (string) ($filters['set_distribution_mode'] ?? CampusDriveRound::MODE_ROLL_ROTATE);
        $roundType = (string) ($filters['round_type'] ?? CampusDriveRound::TYPE_SOFT_SKILLS);
        $orderedSets = $this->resolveSelectedSets((array) ($filters['question_set_ids'] ?? []));
        $setCount = $roundType === CampusDriveRound::TYPE_CODING
            ? max(1, min(10, (int) ($filters['set_count'] ?? ($mode === CampusDriveRound::MODE_SINGLE ? 1 : 3))))
            : $orderedSets->count();
        $rotationSummary = [];

        $previewRows = $students->take(200)->values()->map(function (User $u, int $index) use ($roundType, $orderedSets, $setCount, $mode, &$rotationSummary) {
            $assignedSet = null;
            $assignedSetNumber = null;
            $assignedSetLabel = null;

            if ($roundType === CampusDriveRound::TYPE_CODING && $setCount > 0) {
                $slotIdx = match ($mode) {
                    CampusDriveRound::MODE_SINGLE => 0,
                    CampusDriveRound::MODE_RANDOM => ($u->id + $index) % $setCount,
                    default => $index % $setCount,
                };
                $assignedSetNumber = $slotIdx + 1;
                $assignedSetLabel = $mode === CampusDriveRound::MODE_SINGLE ? 'Unified Set (3 Qs)' : 'Set '.$assignedSetNumber;
                $rotationSummary[$assignedSetLabel] = ($rotationSummary[$assignedSetLabel] ?? 0) + 1;
            } elseif ($setCount > 0) {
                $assignedSet = $mode === CampusDriveRound::MODE_SINGLE
                    ? $orderedSets->first()
                    : $orderedSets->values()->get($index % $setCount);
                $assignedSetNumber = $assignedSet?->question_set_number;
                $assignedSetLabel = $assignedSet->setLabel();
                $rotationSummary[$assignedSetLabel] = ($rotationSummary[$assignedSetLabel] ?? 0) + 1;
            }

            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'roll_number' => $u->roll_number,
                'department' => $u->department,
                'branch' => $u->branch,
                'branch_code' => $u->branch_code,
                'study_year' => $u->study_year,
                'graduation_year' => $u->graduation_year,
                'cgpa' => $u->cgpa !== null ? (float) $u->cgpa : null,
                'rotation_index' => $index,
                'assigned_set_id' => $assignedSet?->id,
                'assigned_set_number' => $assignedSetNumber,
                'assigned_set_label' => $assignedSetLabel,
            ];
        })->all();

        // Compute exact counts across ALL students if > 200
        if ($students->count() > 200 && $setCount > 0) {
            $rotationSummary = [];
            foreach ($students->values() as $idx => $u) {
                if ($roundType === CampusDriveRound::TYPE_CODING) {
                    $slotIdx = match ($mode) {
                        CampusDriveRound::MODE_SINGLE => 0,
                        CampusDriveRound::MODE_RANDOM => ($u->id + $idx) % $setCount,
                        default => $idx % $setCount,
                    };
                    $label = $mode === CampusDriveRound::MODE_SINGLE ? 'Unified Set (3 Qs)' : 'Set '.($slotIdx + 1);
                } else {
                    $assignedSet = $mode === CampusDriveRound::MODE_SINGLE
                        ? $orderedSets->first()
                        : $orderedSets->values()->get($idx % $setCount);
                    $label = $assignedSet->setLabel();
                }
                $rotationSummary[$label] = ($rotationSummary[$label] ?? 0) + 1;
            }
        }

        return [
            'total' => $students->count(),
            'students' => $previewRows,
            'rotation_summary' => $rotationSummary,
        ];
    }

    /**
     * Create a new Campus Placement Drive (optionally with its Round 1+ configured upfront).
     *
     * @param  array<string, mixed>  $data
     */
    public function createDrive(User $actor, array $data): CampusDrive
    {
        $college = College::findOrFail((int) $data['college_id']);
        $publishNow = (bool) ($data['publish_now'] ?? true);

        return DB::transaction(function () use ($actor, $college, $data, $publishNow) {
            $drive = CampusDrive::create([
                'slug' => CampusDrive::uniqueSlug((string) $data['title']),
                'title' => trim((string) $data['title']),
                'description' => $data['description'] ?? null,
                'college_id' => $college->id,
                'company_name' => isset($data['company_name']) && trim((string) $data['company_name']) !== ''
                    ? trim((string) $data['company_name'])
                    : null,
                'department_codes' => $this->normalizeStrings($data['department_codes'] ?? []),
                'branch_codes' => $this->normalizeStrings($data['branch_codes'] ?? []),
                'study_years' => $this->normalizeInts($data['study_years'] ?? []),
                'status' => $publishNow ? CampusDrive::STATUS_PUBLISHED : CampusDrive::STATUS_DRAFT,
                'starts_at' => $data['starts_at'] ?? null,
                'registration_starts_at' => $data['registration_starts_at'] ?? null,
                'registration_ends_at' => $data['registration_ends_at'] ?? null,
                'ends_at' => $data['ends_at'] ?? null,
                'published_at' => $publishNow ? now() : null,
                'passing_marks' => (float) ($data['passing_marks'] ?? 0),
                'enforce_round_sequence' => (bool) ($data['enforce_round_sequence'] ?? true),
                'created_by' => $actor->id,
            ]);

            $rounds = (array) ($data['rounds'] ?? []);
            foreach (array_values($rounds) as $idx => $roundData) {
                $roundData['round_number'] ??= ($idx + 1);
                $roundData['publish_now'] ??= $publishNow;
                $this->upsertRound($actor, $drive, $roundData, null, false);
            }

            if ($publishNow) {
                $this->notifyCohort($drive);
            }

            return $drive->fresh(['college:id,name,short_code,city', 'rounds']);
        });
    }

    /**
     * Add or update a round within a Campus Drive, provisioning underlying assessments
     * and assigning the target cohort (with Roll-Number Rotating Sets when configured).
     *
     * @param  array<string, mixed>  $data
     */
    public function upsertRound(User $actor, CampusDrive $drive, array $data, ?CampusDriveRound $existing = null, bool $notifyOnSchedule = true): CampusDriveRound
    {
        return DB::transaction(function () use ($actor, $drive, $data, $existing) {
            $roundNumber = $existing?->round_number ?? (int) ($data['round_number'] ?? ($drive->rounds()->max('round_number') + 1));
            $roundType = (string) ($data['round_type'] ?? $existing?->round_type ?? CampusDriveRound::TYPE_SOFT_SKILLS);
            $mode = (string) ($data['set_distribution_mode'] ?? $existing?->set_distribution_mode ?? CampusDriveRound::MODE_ROLL_ROTATE);
            $maxMarks = max(1.0, (float) ($data['max_marks'] ?? $existing?->max_marks ?? 100));
            $passMarks = min($maxMarks, max(0.0, (float) ($data['pass_marks'] ?? $existing?->pass_marks ?? $drive->passing_marks ?? 0)));
            $duration = max(5, min(300, (int) ($data['duration_minutes'] ?? $existing?->duration_minutes ?? 45)));
            $publishRound = array_key_exists('publish_now', $data)
                ? (bool) $data['publish_now']
                : ($existing?->status === CampusDriveRound::STATUS_PUBLISHED || $drive->status === CampusDrive::STATUS_PUBLISHED);

            $round = $existing ?? new CampusDriveRound([
                'campus_drive_id' => $drive->id,
                'round_number' => $roundNumber,
            ]);

            $round->fill([
                'title' => trim((string) ($data['title'] ?? "Round {$roundNumber}")),
                'round_type' => $roundType,
                'status' => $publishRound ? CampusDriveRound::STATUS_PUBLISHED : CampusDriveRound::STATUS_DRAFT,
                'set_distribution_mode' => $mode,
                'max_marks' => $maxMarks,
                'pass_marks' => $passMarks,
                'duration_minutes' => $duration,
                'scheduled_at' => $data['scheduled_at'] ?? $existing?->scheduled_at,
                'ends_at' => $data['ends_at'] ?? $existing?->ends_at,
                'shortlist_from_previous_round' => (bool) ($data['shortlist_from_previous_round'] ?? $existing?->shortlist_from_previous_round ?? false),
                'min_previous_marks' => array_key_exists('min_previous_marks', $data)
                    ? ($data['min_previous_marks'] !== null && $data['min_previous_marks'] !== '' ? (float) $data['min_previous_marks'] : null)
                    : $existing?->min_previous_marks,
            ]);

            $config = (array) ($data['config'] ?? $existing?->config ?? []);

            if ($roundType === CampusDriveRound::TYPE_SOFT_SKILLS) {
                [$config, $defaultAssessmentId] = $this->provisionSoftSkillSetsForRound($actor, $drive, $round, $config, $publishRound);
                $round->soft_skill_assessment_id = $defaultAssessmentId;
            } elseif ($roundType === CampusDriveRound::TYPE_CODING) {
                [$config, $contest] = $this->provisionCodingContestForRound($actor, $drive, $round, $config, $publishRound);
                $round->contest_id = $contest->id;
            } elseif ($roundType === CampusDriveRound::TYPE_AI_INTERVIEW) {
                $interview = $this->provisionInterviewForRound($actor, $drive, $round, $config, $publishRound);
                $round->interview_id = $interview->id;
            }

            $round->config = $config;
            $round->save();

            $this->assignCohortToRound($drive, $round);

            if ($notifyOnSchedule && $existing === null && $publishRound && $drive->status === CampusDrive::STATUS_PUBLISHED) {
                $this->notifyRoundScheduled($drive, $round);
            }

            return $round->fresh();
        });
    }

    /** Notify assigned/shortlisted candidates when a follow-up round (Round 2, Round 3...) is scheduled on an existing drive. */
    public function notifyRoundScheduled(CampusDrive $drive, CampusDriveRound $round): int
    {
        $userIds = CampusDriveRoundAssignment::query()
            ->where('campus_drive_round_id', $round->id)
            ->pluck('user_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        if ($userIds === []) {
            return 0;
        }

        $when = $round->scheduled_at
            ? 'scheduled for '.$round->scheduled_at->copy()->timezone('Asia/Kolkata')->format('d M Y, h:i A').' IST'
            : 'now open';

        $notified = app(NotificationService::class)->notifyMany(
            $userIds,
            NotificationType::DriveLive,
            "{$round->title} Scheduled — {$drive->title}",
            "Your next round ({$round->title}) is {$when}. Check Upcoming Drives for schedule and entry.",
            [
                'url' => '/dashboard/drives?campusDrive='.urlencode($drive->slug),
                'group_key' => "campus-drive-round:{$drive->id}:r{$round->round_number}",
                'data' => [
                    'campus_drive_id' => $drive->id,
                    'campus_drive_slug' => $drive->slug,
                    'round_number' => $round->round_number,
                ],
            ]
        );

        $this->dispatchCohortEmails($drive, $userIds, SendCampusDriveMail::KIND_ROUND_SCHEDULED, $round);

        return $notified;
    }

    public function publishDrive(CampusDrive $drive): CampusDrive
    {
        return DB::transaction(function () use ($drive) {
            $drive->update([
                'status' => CampusDrive::STATUS_PUBLISHED,
                'published_at' => $drive->published_at ?? now(),
            ]);

            foreach ($drive->rounds()->get() as $round) {
                $this->setRoundPublishState($round, true);
            }

            $this->notifyCohort($drive);

            return $drive->fresh(['college', 'rounds']);
        });
    }

    /**
     * Send in-app notification and email to matched cohort students when a campus placement drive is published.
     *
     * @param  list<int>|null  $onlyUserIds
     */
    public function notifyCohort(CampusDrive $drive, ?array $onlyUserIds = null): int
    {
        $drive->loadMissing('college:id,name,short_code');
        $userIds = $onlyUserIds !== null
            ? array_values(array_unique(array_filter(array_map('intval', $onlyUserIds), fn ($id) => $id > 0)))
            : CampusDriveRoundAssignment::query()
                ->where('campus_drive_id', $drive->id)
                ->distinct()
                ->pluck('user_id')
                ->map(fn ($id) => (int) $id)
                ->all();

        if ($userIds === []) {
            return 0;
        }

        $collegeName = $drive->college?->name ?? 'your college';
        $regDeadlineCarbon = $drive->registration_ends_at ?? $drive->ends_at;
        $regDeadline = $regDeadlineCarbon?->copy()->timezone('Asia/Kolkata')->format('d M Y, h:i A').' IST';
        $body = $regDeadlineCarbon
            ? "{$collegeName} scheduled {$drive->title}. Register before {$regDeadline} in Upcoming Drives to participate."
            : "{$collegeName} scheduled {$drive->title}. Open Upcoming Drives to register and participate.";

        $notified = app(NotificationService::class)->notifyMany(
            $userIds,
            NotificationType::DriveLive,
            "New Placement Drive: {$drive->title}",
            $body,
            [
                'url' => '/dashboard/drives?campusDrive='.urlencode($drive->slug),
                'group_key' => "campus-drive-live:{$drive->id}",
                'data' => [
                    'campus_drive_id' => $drive->id,
                    'campus_drive_slug' => $drive->slug,
                ],
            ]
        );

        $this->dispatchCohortEmails($drive, $userIds, SendCampusDriveMail::KIND_DRIVE_SCHEDULED);

        return $notified;
    }

    /**
     * Dispatch scheduled drive or follow-up round emails after commit.
     * Small cohorts use SingleMail::afterResponse so mails go out without requiring a running worker;
     * larger cohorts fan out via a rate-limited queue batch.
     *
     * @param  list<int>  $userIds
     */
    private function dispatchCohortEmails(CampusDrive $drive, array $userIds, string $kind, ?CampusDriveRound $round = null): int
    {
        if ($drive->status !== CampusDrive::STATUS_PUBLISHED || $userIds === []) {
            return 0;
        }

        $eligibleIds = User::query()
            ->whereIn('id', $userIds)
            ->whereNotNull('email')
            ->where('email', '!=', '')
            ->where('is_blocked', false)
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        if ($eligibleIds === []) {
            return 0;
        }

        $driveId = $drive->id;
        $roundId = $round?->id;

        DB::afterCommit(function () use ($eligibleIds, $driveId, $kind, $roundId): void {
            try {
                if (count($eligibleIds) <= self::INLINE_MAIL_LIMIT) {
                    foreach ($eligibleIds as $uid) {
                        SingleMail::afterResponse(new SendCampusDriveMail($uid, $driveId, $kind, $roundId));
                    }

                    return;
                }

                Bus::batch(array_map(
                    fn (int $uid) => new SendCampusDriveMail($uid, $driveId, $kind, $roundId),
                    $eligibleIds
                ))
                    ->name("campus-drive-{$driveId}-{$kind}-".now()->timestamp)
                    ->dispatch();
            } catch (\Throwable $e) {
                report($e);
            }
        });

        return count($eligibleIds);
    }

    public function setRoundPublishState(CampusDriveRound $round, bool $published): CampusDriveRound
    {
        return DB::transaction(function () use ($round, $published) {
            $status = $published ? CampusDriveRound::STATUS_PUBLISHED : CampusDriveRound::STATUS_DRAFT;
            $softStatus = $published ? SoftSkillAssessment::STATUS_PUBLISHED : SoftSkillAssessment::STATUS_DRAFT;
            $round->update(['status' => $status]);

            if ($round->soft_skill_assessment_id) {
                SoftSkillAssessment::whereKey($round->soft_skill_assessment_id)->update(['status' => $softStatus]);
            }

            $setMap = (array) ($round->config['set_assessment_map'] ?? []);
            if ($setMap !== []) {
                SoftSkillAssessment::whereIn('id', array_values($setMap))->update(['status' => $softStatus]);
            }

            if ($round->contest_id) {
                Contest::whereKey($round->contest_id)->update([
                    'status' => $published ? Contest::STATUS_PUBLISHED : Contest::STATUS_DRAFT,
                ]);
            }

            if ($round->interview_id) {
                Interview::whereKey($round->interview_id)->update([
                    'status' => $published ? Interview::STATUS_PUBLISHED : Interview::STATUS_DRAFT,
                ]);
            }

            return $round->fresh();
        });
    }

    /**
     * Re-assigns matching cohort students to every round of the drive (preserving existing progress),
     * and notifies/emails any newly matched students when the drive is already published.
     */
    public function syncDriveAssignments(CampusDrive $drive): int
    {
        $isPublished = $drive->status === CampusDrive::STATUS_PUBLISHED;
        $beforeUserIds = $isPublished
            ? CampusDriveRoundAssignment::query()
                ->where('campus_drive_id', $drive->id)
                ->distinct()
                ->pluck('user_id')
                ->map(fn ($id) => (int) $id)
                ->all()
            : [];

        $total = 0;
        foreach ($drive->rounds()->orderBy('round_number')->get() as $round) {
            $total += $this->assignCohortToRound($drive, $round);
        }

        if ($isPublished) {
            $afterUserIds = CampusDriveRoundAssignment::query()
                ->where('campus_drive_id', $drive->id)
                ->distinct()
                ->pluck('user_id')
                ->map(fn ($id) => (int) $id)
                ->all();
            $newlyAdded = array_values(array_diff($afterUserIds, $beforeUserIds));
            if ($newlyAdded !== []) {
                $this->notifyCohort($drive, $newlyAdded);
            }
        }

        return $total;
    }

    /**
     * Deterministic roll-number rotation assignment of matched cohort students into a round.
     * Roll #1 -> Set[0], Roll #2 -> Set[1], Roll #3 -> Set[2], Roll #4 -> Set[0], ...
     */
    public function assignCohortToRound(CampusDrive $drive, CampusDriveRound $round): int
    {
        $students = $this->orderedMatchedStudents(
            $drive->college_id,
            $drive->department_codes ?? [],
            $drive->branch_codes ?? [],
            $drive->study_years ?? []
        );

        if ($round->shortlist_from_previous_round && $round->round_number > 1) {
            $prevRound = $drive->rounds()->where('round_number', $round->round_number - 1)->first();
            if ($prevRound) {
                $this->syncRoundAssignments($prevRound);
                $cutoff = $round->min_previous_marks ?? $prevRound->pass_marks;
                $shortlistedIds = CampusDriveRoundAssignment::query()
                    ->where('campus_drive_round_id', $prevRound->id)
                    ->whereNotNull('marks_obtained')
                    ->where('marks_obtained', '>=', $cutoff)
                    ->pluck('user_id')
                    ->flip()
                    ->all();
                $students = $students->filter(fn (User $u) => isset($shortlistedIds[$u->id]))->values();
            }
        }

        $cfg = (array) ($round->config ?? []);
        $orderedSetIds = array_values(array_map('intval', (array) ($cfg['ordered_set_ids'] ?? $cfg['question_set_ids'] ?? [])));
        $setMap = (array) ($cfg['set_assessment_map'] ?? []);
        $setsById = $orderedSetIds !== []
            ? SoftSkillAssessment::whereIn('id', $orderedSetIds)->get(['id', 'title', 'question_set_number'])->keyBy('id')
            : collect();
        $codingSets = array_values((array) ($cfg['coding_sets'] ?? []));
        $mode = $round->set_distribution_mode;

        $existingByUser = CampusDriveRoundAssignment::query()
            ->where('campus_drive_round_id', $round->id)
            ->get()
            ->keyBy('user_id');

        $countSets = count($orderedSetIds);
        $countCodingSets = count($codingSets);

        foreach ($students->values() as $index => $student) {
            /** @var CampusDriveRoundAssignment|null $existing */
            $existing = $existingByUser->get($student->id);

            // Never swap question set out from under a student who already started/completed their paper.
            if ($existing && ($existing->soft_skill_session_id !== null || $existing->contest_participant_id !== null || $existing->interview_session_id !== null)) {
                continue;
            }

            $assignedQuestionSetId = $existing?->assigned_question_set_id;
            $assignedSetNumber = $existing?->assigned_set_number;
            $assignedSetLabel = $existing?->assigned_set_label;
            $assignedTestId = $round->soft_skill_assessment_id;

            if ($round->round_type === CampusDriveRound::TYPE_SOFT_SKILLS && $countSets > 0) {
                $slotIndex = match ($mode) {
                    CampusDriveRound::MODE_SINGLE => 0,
                    CampusDriveRound::MODE_RANDOM => ($student->id + $round->id) % $countSets,
                    default => $index % $countSets, // roll_rotate: deterministic Set 1, Set 2, Set 3, Set 1...
                };
                $libSetId = $orderedSetIds[$slotIndex];
                $libSet = $setsById->get($libSetId);

                $assignedQuestionSetId = $libSetId;
                $assignedSetNumber = $libSet?->question_set_number;
                $assignedSetLabel = $libSet ? $libSet->setLabel() : ($mode === CampusDriveRound::MODE_SINGLE ? 'Unified Paper' : 'Set '.($slotIndex + 1));
                $assignedTestId = isset($setMap[$libSetId]) ? (int) $setMap[$libSetId] : $round->soft_skill_assessment_id;
            } elseif ($round->round_type === CampusDriveRound::TYPE_CODING && $countCodingSets > 0) {
                $slotIndex = match ($mode) {
                    CampusDriveRound::MODE_SINGLE => 0,
                    CampusDriveRound::MODE_RANDOM => ($student->id + $round->id) % $countCodingSets,
                    default => $index % $countCodingSets, // roll_rotate: Set 1 -> Set 2 -> Set 3 -> Set 1...
                };
                $setEntry = $codingSets[$slotIndex] ?? [];
                $assignedQuestionSetId = null;
                $assignedSetNumber = (int) ($setEntry['set_number'] ?? ($slotIndex + 1));
                $assignedSetLabel = (string) ($setEntry['label'] ?? ($mode === CampusDriveRound::MODE_SINGLE ? 'Unified Set' : 'Set '.$assignedSetNumber));
            }

            CampusDriveRoundAssignment::updateOrCreate(
                [
                    'campus_drive_round_id' => $round->id,
                    'user_id' => $student->id,
                ],
                [
                    'campus_drive_id' => $drive->id,
                    'college_id' => $drive->college_id,
                    'roll_number_snapshot' => $student->roll_number,
                    'study_year_snapshot' => $student->study_year ?? AcademicYear::studyYearOf($student->graduation_year),
                    'branch_code_snapshot' => $student->branch_code ?? ($student->branch ? strtolower($student->branch) : null),
                    'department_snapshot' => $student->department,
                    'rotation_index' => $index,
                    'assigned_question_set_id' => $assignedQuestionSetId,
                    'assigned_set_number' => $assignedSetNumber,
                    'assigned_set_label' => $assignedSetLabel,
                    'soft_skill_assessment_id' => $assignedTestId,
                ]
            );
        }

        return $students->count();
    }

    /**
     * Sync live test/contest/interview completions into `campus_drive_round_assignments`.
     */
    public function syncProgressForDrive(?CampusDrive $drive = null): void
    {
        $rounds = $drive
            ? $drive->rounds()->get()
            : CampusDriveRound::query()->whereHas('drive', fn ($q) => $q->whereIn('status', [CampusDrive::STATUS_PUBLISHED, CampusDrive::STATUS_COMPLETED]))->get();

        foreach ($rounds as $round) {
            $this->syncRoundAssignments($round);
        }
    }

    public function syncRoundAssignments(CampusDriveRound $round): void
    {
        $assignments = $round->assignments()->get();
        if ($assignments->isEmpty()) {
            return;
        }

        if ($round->round_type === CampusDriveRound::TYPE_SOFT_SKILLS) {
            $testIds = $assignments->pluck('soft_skill_assessment_id')->filter()->unique()->values()->all();
            if ($testIds === []) {
                return;
            }
            $userIds = $assignments->pluck('user_id')->all();

            $sessions = SoftSkillSession::with('proctoringSession')
                ->whereIn('soft_skill_assessment_id', $testIds)
                ->whereIn('user_id', $userIds)
                ->orderByDesc('id')
                ->get()
                ->groupBy(fn (SoftSkillSession $s) => $s->user_id.':'.$s->soft_skill_assessment_id);

            foreach ($assignments as $a) {
                $key = $a->user_id.':'.$a->soft_skill_assessment_id;
                /** @var SoftSkillSession|null $sess */
                $sess = $sessions->get($key)?->first();
                if (! $sess) {
                    continue;
                }

                $this->applySoftSkillSession($round, $a, $sess);
            }

            return;
        }

        if ($round->round_type === CampusDriveRound::TYPE_CODING && $round->contest_id) {
            $round->loadMissing('drive');
            $contestProblemPoints = ContestProblem::where('contest_id', $round->contest_id)
                ->pluck('points', 'problem_id');
            $totalContestPoints = (int) $contestProblemPoints->sum();
            $userIds = $assignments->pluck('user_id')->all();
            $participants = ContestParticipant::with('proctoringSession')
                ->where('contest_id', $round->contest_id)
                ->whereIn('user_id', $userIds)
                ->get()
                ->keyBy('user_id');

            $roundEnded = ($round->drive?->hasEnded() ?? false)
                || ($round->ends_at !== null && $round->ends_at->isPast())
                || in_array($round->status, [CampusDriveRound::STATUS_COMPLETED, CampusDriveRound::STATUS_CANCELLED], true);

            foreach ($assignments as $a) {
                $part = $participants->get($a->user_id);
                if (! $part) {
                    continue;
                }

                $assignedPids = $this->assignedCodingProblemIds($round, $a);
                $maxPoints = $assignedPids !== null
                    ? (int) collect($assignedPids)->sum(fn (int $pid) => (int) ($contestProblemPoints->get($pid) ?? 100))
                    : $totalContestPoints;

                $locked = $part->proctoringSession?->isLocked() ?? false;
                $rawScore = (float) ($part->score ?? 0);
                $scorePct = $locked
                    ? 0.0
                    : ($maxPoints > 0 ? round(min(100.0, ($rawScore / $maxPoints) * 100), 2) : null);

                // Never finalize / mark a coding round as completed/submitted while the candidate is still actively working,
                // unless proctoring locked them out, they clicked Finish Round (completed_at set), or the round window ended.
                $finished = $locked || $a->completed_at !== null || $roundEnded;

                if (! $finished) {
                    if ($a->started_at === null || $a->contest_participant_id !== $part->id || $a->marks_obtained !== null) {
                        $a->update([
                            'contest_participant_id' => $part->id,
                            'status' => CampusDriveRoundAssignment::STATUS_IN_PROGRESS,
                            'score_percent' => null,
                            'marks_obtained' => null,
                            'passed' => null,
                            'started_at' => $a->started_at ?? $part->registered_at ?? now(),
                            'completed_at' => null,
                        ]);
                    }

                    continue;
                }

                if ($scorePct !== null && ($locked || $a->completed_at !== null || $rawScore > 0 || $a->started_at !== null)) {
                    $marks = round(($scorePct / 100) * $round->max_marks, 2);
                    $hasCutoff = (float) $round->pass_marks > 0;
                    $passed = ! $locked && $hasCutoff ? ($marks >= $round->pass_marks) : null;
                    $a->update([
                        'contest_participant_id' => $part->id,
                        'status' => (! $locked && $hasCutoff && $marks >= $round->pass_marks)
                            ? CampusDriveRoundAssignment::STATUS_SHORTLISTED
                            : CampusDriveRoundAssignment::STATUS_COMPLETED,
                        'score_percent' => $scorePct,
                        'marks_obtained' => $marks,
                        'passed' => $passed,
                        'started_at' => $a->started_at ?? $part->registered_at,
                        'completed_at' => $a->completed_at ?? now(),
                    ]);
                }
            }

            return;
        }

        if ($round->round_type === CampusDriveRound::TYPE_AI_INTERVIEW && $round->interview_id) {
            $userIds = $assignments->pluck('user_id')->all();
            $sessions = InterviewSession::with('proctoringSession')
                ->where('interview_id', $round->interview_id)
                ->whereIn('user_id', $userIds)
                ->orderByDesc('id')
                ->get()
                ->keyBy('user_id');

            foreach ($assignments as $a) {
                $sess = $sessions->get($a->user_id);
                if (! $sess) {
                    continue;
                }
                $locked = $sess->proctoringSession?->isLocked() ?? false;
                $completed = $sess->status === InterviewSession::STATUS_COMPLETED || $locked;
                $scorePct = $completed ? ($locked ? 0.0 : (float) ($sess->overall_score ?? 0)) : null;
                $marks = $scorePct !== null ? round(($scorePct / 100) * $round->max_marks, 2) : null;

                $a->update([
                    'interview_session_id' => $sess->id,
                    'status' => $completed
                        ? (($marks !== null && $marks >= $round->pass_marks && ! $locked)
                            ? CampusDriveRoundAssignment::STATUS_SHORTLISTED
                            : CampusDriveRoundAssignment::STATUS_COMPLETED)
                        : CampusDriveRoundAssignment::STATUS_IN_PROGRESS,
                    'score_percent' => $scorePct,
                    'marks_obtained' => $marks,
                    'passed' => $completed ? (! $locked && $marks !== null && $marks >= $round->pass_marks) : null,
                    'started_at' => $a->started_at ?? $sess->started_at,
                    'completed_at' => $completed ? ($sess->completed_at ?? now()) : null,
                ]);
            }
        }
    }

    public function applySoftSkillSession(CampusDriveRound $round, CampusDriveRoundAssignment $assignment, SoftSkillSession $session): void
    {
        $session->loadMissing('proctoringSession');
        $locked = $session->proctoringSession?->isLocked() ?? false;
        $done = $session->status === SoftSkillSession::STATUS_COMPLETED || $locked;

        if (! $done) {
            $assignment->update([
                'soft_skill_session_id' => $session->id,
                'status' => CampusDriveRoundAssignment::STATUS_IN_PROGRESS,
                'started_at' => $assignment->started_at ?? $session->started_at ?? now(),
            ]);

            return;
        }

        $scorePct = $locked ? 0.0 : (float) ($session->score_percent ?? 0);
        $marks = round(($scorePct / 100) * $round->max_marks, 2);
        $passed = ! $locked && $marks >= $round->pass_marks;

        $assignment->update([
            'soft_skill_session_id' => $session->id,
            'status' => $passed ? CampusDriveRoundAssignment::STATUS_SHORTLISTED : CampusDriveRoundAssignment::STATUS_COMPLETED,
            'score_percent' => $scorePct,
            'marks_obtained' => $marks,
            'passed' => $passed,
            'started_at' => $assignment->started_at ?? $session->started_at,
            'completed_at' => $session->completed_at ?? now(),
        ]);
    }

    /** Finalize a student's coding round assignment when they click Finish & Return to Drive. */
    public function finishCodingRoundAssignment(CampusDriveRound $round, CampusDriveRoundAssignment $assignment): CampusDriveRoundAssignment
    {
        if ($assignment->completed_at === null) {
            $assignment->forceFill([
                'completed_at' => now(),
                'started_at' => $assignment->started_at ?? now(),
            ])->save();
        }

        \App\Models\VaultPhonePairSession::expireAllForContestParticipant(
            $assignment->contest_participant_id,
            $assignment->user_id,
            $round->contest_id,
        );

        $this->syncRoundAssignments($round);

        return $assignment->fresh();
    }

    /**
     * College-wise, Year-wise, Branch-wise, Round-wise & Min-Marks filtered results for Superadmin & CSV export.
     *
     * @param  array<string, mixed>  $filters
     * @return Collection<int, CampusDriveRoundAssignment>
     */
    public function filteredResults(array $filters = []): Collection
    {
        $driveModel = ! empty($filters['campus_drive_id']) ? CampusDrive::find((int) $filters['campus_drive_id']) : null;
        $this->syncProgressForDrive($driveModel);

        $query = CampusDriveRoundAssignment::query()
            ->with([
                'drive:id,slug,title,college_id,passing_marks,status,starts_at,ends_at',
                'round:id,campus_drive_id,round_number,title,round_type,status,max_marks,pass_marks,set_distribution_mode,scheduled_at,ends_at',
                'college:id,name,short_code',
                'user:id,name,email,roll_number,department,branch,branch_code,graduation_year,cgpa',
                'softSkillSession.proctoringSession:id,soft_skill_session_id,status,violation_count,locked_at',
                'contestParticipant.proctoringSession:id,contest_participant_id,status,violation_count,locked_at',
                'interviewSession.proctoringSession:id,interview_session_id,status,violation_count,locked_at',
            ])
            ->when(! empty($filters['campus_drive_id']), fn (Builder $q) => $q->where('campus_drive_id', (int) $filters['campus_drive_id']))
            ->when(! empty($filters['college_id']), fn (Builder $q) => $q->where('college_id', (int) $filters['college_id']))
            ->when(! empty($filters['round_number']), fn (Builder $q) => $q->whereHas('round', fn (Builder $r) => $r->where('round_number', (int) $filters['round_number'])))
            ->when(! empty($filters['study_year']), fn (Builder $q) => $q->where('study_year_snapshot', (int) $filters['study_year']))
            ->when(! empty($filters['department_code']), fn (Builder $q) => $q->where('department_snapshot', (string) $filters['department_code']))
            ->when(! empty($filters['branch_code']), fn (Builder $q) => $q->where('branch_code_snapshot', strtolower((string) $filters['branch_code'])))
            ->when(! empty($filters['set_number']), fn (Builder $q) => $q->where('assigned_set_number', (int) $filters['set_number']))
            ->when(isset($filters['min_marks']) && $filters['min_marks'] !== '' && $filters['min_marks'] !== null, fn (Builder $q) => $q
                ->whereNotNull('marks_obtained')
                ->where('marks_obtained', '>=', (float) $filters['min_marks']))
            ->when(isset($filters['max_marks']) && $filters['max_marks'] !== '' && $filters['max_marks'] !== null, fn (Builder $q) => $q
                ->whereNotNull('marks_obtained')
                ->where('marks_obtained', '<=', (float) $filters['max_marks']))
            ->when(! empty($filters['status']), function (Builder $q) use ($filters) {
                $st = (string) $filters['status'];
                if ($st === 'passed') {
                    $q->where('passed', true);
                } elseif ($st === 'below_cutoff') {
                    $q->whereNotNull('marks_obtained')->where('passed', false);
                } elseif ($st === 'proctoring_locked') {
                    $q->where(function (Builder $sub) {
                        $sub->whereHas('softSkillSession.proctoringSession', fn (Builder $p) => $p->where('status', 'locked'))
                            ->orWhereHas('contestParticipant.proctoringSession', fn (Builder $p) => $p->where('status', 'locked'))
                            ->orWhereHas('interviewSession.proctoringSession', fn (Builder $p) => $p->where('status', 'locked'));
                    });
                } else {
                    $q->where('status', $st);
                }
            })
            ->when(! empty($filters['q']), function (Builder $q) use ($filters) {
                $term = '%'.trim((string) $filters['q']).'%';
                $q->where(function (Builder $sub) use ($term) {
                    $sub->where('roll_number_snapshot', 'like', $term)
                        ->orWhereHas('user', fn (Builder $u) => $u
                            ->where('name', 'like', $term)
                            ->orWhere('email', 'like', $term)
                            ->orWhere('roll_number', 'like', $term));
                });
            });

        $sort = (string) ($filters['sort'] ?? 'marks_desc');
        match ($sort) {
            'marks_asc' => $query->orderByRaw('marks_obtained is null')->orderBy('marks_obtained'),
            'roll_asc' => $query->orderBy('rotation_index')->orderBy('roll_number_snapshot'),
            'recent' => $query->orderByDesc('completed_at')->orderByDesc('updated_at'),
            default => $query->orderByRaw('marks_obtained is null')->orderByDesc('marks_obtained'),
        };

        return $query->orderBy('rotation_index')->get();
    }

    public function isProctoringLocked(CampusDriveRoundAssignment $assignment): bool
    {
        $assignment->loadMissing([
            'softSkillSession.proctoringSession',
            'contestParticipant.proctoringSession',
            'interviewSession.proctoringSession',
        ]);

        if ($assignment->softSkillSession?->proctoringSession?->isLocked()) {
            return true;
        }
        if ($assignment->contestParticipant?->proctoringSession?->isLocked()) {
            return true;
        }
        if ($assignment->interviewSession?->proctoringSession?->isLocked()) {
            return true;
        }

        return false;
    }

    public function violationCountFor(CampusDriveRoundAssignment $assignment): int
    {
        $assignment->loadMissing([
            'softSkillSession.proctoringSession',
            'contestParticipant.proctoringSession',
            'interviewSession.proctoringSession',
        ]);

        return (int) ($assignment->softSkillSession?->proctoringSession?->violation_count
            ?? $assignment->contestParticipant?->proctoringSession?->violation_count
            ?? $assignment->interviewSession?->proctoringSession?->violation_count
            ?? 0);
    }

    /**
     * Ongoing placement drive analytics for a selected college (or platform-wide if college_id omitted).
     *
     * @return array<string, mixed>
     */
    public function collegeAnalytics(?int $collegeId = null): array
    {
        $drivesQuery = CampusDrive::query()
            ->when($collegeId, fn (Builder $q) => $q->where('college_id', $collegeId));

        $driveIds = (clone $drivesQuery)->pluck('id')->all();
        if ($driveIds === []) {
            return [
                'college_id' => $collegeId,
                'total_drives' => 0,
                'ongoing_drives' => 0,
                'total_candidates' => 0,
                'registered_candidates' => 0,
                'in_progress_count' => 0,
                'completed_count' => 0,
                'passed_count' => 0,
                'blocked_count' => 0,
                'avg_marks' => null,
                'blocked_students' => [],
                'branch_breakdown' => [],
                'year_breakdown' => [],
                'set_breakdown' => [],
            ];
        }

        $driveModels = CampusDrive::whereIn('id', $driveIds)->get();
        foreach ($driveModels as $d) {
            $this->syncProgressForDrive($d);
        }

        $assignments = CampusDriveRoundAssignment::query()
            ->whereIn('campus_drive_id', $driveIds)
            ->with([
                'drive:id,slug,title,status,starts_at,ends_at',
                'round:id,round_number,title,round_type,status,max_marks,pass_marks,scheduled_at,ends_at',
                'user:id,name,email,roll_number,branch,branch_code',
                'softSkillSession.proctoringSession:id,soft_skill_session_id,status,violation_count,locked_at',
                'contestParticipant.proctoringSession:id,contest_participant_id,status,violation_count,locked_at',
                'interviewSession.proctoringSession:id,interview_session_id,status,violation_count,locked_at',
            ])
            ->get();

        $uniqueCandidates = $assignments->pluck('user_id')->unique()->count();
        $registeredCandidates = CampusDriveRegistration::whereIn('campus_drive_id', $driveIds)
            ->distinct('user_id')
            ->count('user_id');

        $completed = $assignments->whereNotNull('marks_obtained');
        $passed = $assignments->where('passed', true);
        // Instant Resume banner is only surfaced while a student's drive & round remain inside their active time frame (newest first).
        $blocked = $assignments
            ->filter(fn (CampusDriveRoundAssignment $a) => $this->isProctoringLocked($a) && $this->canResumeAssignment($a)['can_resume'])
            ->sortByDesc(fn (CampusDriveRoundAssignment $a) => $a->updated_at?->getTimestamp() ?? 0)
            ->values();

        $branchBreakdown = $assignments
            ->groupBy(fn (CampusDriveRoundAssignment $a) => strtoupper((string) ($a->branch_code_snapshot ?: 'OTHER')))
            ->map(function (Collection $group, string $branch) {
                $done = $group->whereNotNull('marks_obtained');

                return [
                    'branch' => $branch,
                    'assigned' => $group->count(),
                    'completed' => $done->count(),
                    'passed' => $group->where('passed', true)->count(),
                    'avg_marks' => $done->isNotEmpty() ? round((float) $done->avg('marks_obtained'), 2) : null,
                ];
            })
            ->values()
            ->all();

        $yearBreakdown = $assignments
            ->groupBy(fn (CampusDriveRoundAssignment $a) => (int) ($a->study_year_snapshot ?? 0))
            ->map(function (Collection $group, int $year) {
                $done = $group->whereNotNull('marks_obtained');

                return [
                    'study_year' => $year ?: null,
                    'label' => $year ? (AcademicYear::label($year) ?? "Year {$year}") : 'Unspecified',
                    'assigned' => $group->count(),
                    'completed' => $done->count(),
                    'passed' => $group->where('passed', true)->count(),
                    'avg_marks' => $done->isNotEmpty() ? round((float) $done->avg('marks_obtained'), 2) : null,
                ];
            })
            ->values()
            ->all();

        $setBreakdown = $assignments
            ->filter(fn (CampusDriveRoundAssignment $a) => $a->assigned_set_label !== null)
            ->groupBy('assigned_set_label')
            ->map(function (Collection $group, string $label) {
                $done = $group->whereNotNull('marks_obtained');

                return [
                    'set_label' => $label,
                    'assigned' => $group->count(),
                    'completed' => $done->count(),
                    'passed' => $group->where('passed', true)->count(),
                    'avg_marks' => $done->isNotEmpty() ? round((float) $done->avg('marks_obtained'), 2) : null,
                ];
            })
            ->values()
            ->all();

        return [
            'college_id' => $collegeId,
            'total_drives' => count($driveIds),
            'ongoing_drives' => $driveModels->filter->isActiveWindow()->count(),
            'total_candidates' => $uniqueCandidates,
            'registered_candidates' => $registeredCandidates,
            'in_progress_count' => $assignments->where('status', CampusDriveRoundAssignment::STATUS_IN_PROGRESS)->count(),
            'completed_count' => $completed->count(),
            'passed_count' => $passed->count(),
            'blocked_count' => $blocked->count(),
            'avg_marks' => $completed->isNotEmpty() ? round((float) $completed->avg('marks_obtained'), 2) : null,
            'blocked_students' => $blocked->map(function (CampusDriveRoundAssignment $a) {
                $gate = $this->canResumeAssignment($a);

                return [
                    'assignment_id' => $a->id,
                    'user_id' => $a->user_id,
                    'name' => $a->user?->name,
                    'email' => $a->user?->email,
                    'roll_number' => $a->roll_number_snapshot ?? $a->user?->roll_number,
                    'drive_title' => $a->drive?->title,
                    'round_number' => $a->round?->round_number,
                    'round_title' => $a->round?->title,
                    'assigned_set_label' => $a->assigned_set_label,
                    'branch_code' => $a->branch_code_snapshot,
                    'study_year' => $a->study_year_snapshot,
                    'violation_count' => $this->violationCountFor($a),
                    'can_resume' => $gate['can_resume'],
                    'drive_ended' => $gate['drive_ended'],
                    'locked_at' => ($a->softSkillSession?->proctoringSession?->locked_at
                        ?? $a->contestParticipant?->proctoringSession?->locked_at
                        ?? $a->interviewSession?->proctoringSession?->locked_at)?->toIso8601String(),
                ];
            })->values()->all(),
            'branch_breakdown' => $branchBreakdown,
            'year_breakdown' => $yearBreakdown,
            'set_breakdown' => $setBreakdown,
        ];
    }

    /**
     * Determine whether an assignment can be resumed right now (drive & round must still be within active time frame).
     *
     * @return array{can_resume: bool, drive_ended: bool, reason: ?string}
     */
    public function canResumeAssignment(CampusDriveRoundAssignment $assignment): array
    {
        $assignment->loadMissing([
            'drive:id,status,starts_at,ends_at',
            'round:id,round_number,status,scheduled_at,ends_at',
        ]);

        $drive = $assignment->drive;
        $round = $assignment->round;

        if (! $drive || $drive->hasEnded()) {
            return [
                'can_resume' => false,
                'drive_ended' => true,
                'reason' => 'This placement drive has ended — Resume Test is no longer available.',
            ];
        }

        if ($drive->status !== CampusDrive::STATUS_PUBLISHED) {
            return [
                'can_resume' => false,
                'drive_ended' => false,
                'reason' => 'Drive is not currently active.',
            ];
        }

        if ($drive->starts_at !== null && now()->lt($drive->starts_at)) {
            return [
                'can_resume' => false,
                'drive_ended' => false,
                'reason' => 'Drive time frame has not started yet.',
            ];
        }

        if ($round && in_array($round->status, [CampusDriveRound::STATUS_COMPLETED, CampusDriveRound::STATUS_CANCELLED], true)) {
            return [
                'can_resume' => false,
                'drive_ended' => true,
                'reason' => "Round {$round->round_number} has ended.",
            ];
        }

        if ($round && $round->ends_at !== null && now()->gt($round->ends_at)) {
            return [
                'can_resume' => false,
                'drive_ended' => true,
                'reason' => "Round {$round->round_number} window has ended.",
            ];
        }

        return ['can_resume' => true, 'drive_ended' => false, 'reason' => null];
    }

    /**
     * Instantly unlock & reinstate a student whose placement round test was blocked by proctoring,
     * preserving every previously saved answer/question state so "Resume Test" picks up from where they stopped.
     */
    public function resumeBlockedAssignment(CampusDriveRoundAssignment $assignment, User $actor): CampusDriveRoundAssignment
    {
        return DB::transaction(function () use ($assignment, $actor) {
            $assignment->loadMissing([
                'drive',
                'round',
                'user:id,name,email',
                'softSkillAssessment:id,duration_minutes',
                'softSkillSession.proctoringSession',
                'contestParticipant.proctoringSession',
                'interviewSession.proctoringSession',
            ]);

            $gate = $this->canResumeAssignment($assignment);
            abort_if(! $gate['can_resume'], 403, $gate['reason'] ?? 'Resume Test is only available within the active drive window.');

            $round = $assignment->round;

            // Ensure registration exists so a manually resumed student can participate even if a window lapsed
            CampusDriveRegistration::firstOrCreate(
                ['campus_drive_id' => $assignment->campus_drive_id, 'user_id' => $assignment->user_id],
                ['registered_at' => now()]
            );

            if ($round?->round_type === CampusDriveRound::TYPE_SOFT_SKILLS) {
                $sess = $assignment->softSkillSession;
                if (! $sess && $assignment->soft_skill_assessment_id) {
                    $sess = SoftSkillSession::with('proctoringSession')
                        ->where('soft_skill_assessment_id', $assignment->soft_skill_assessment_id)
                        ->where('user_id', $assignment->user_id)
                        ->orderByDesc('id')
                        ->first();
                }

                if ($sess) {
                    $ps = $sess->proctoringSession;
                    $duration = max(5, (int) ($assignment->softSkillAssessment?->duration_minutes ?? $round->duration_minutes ?? 45));
                    $lockedAt = $ps?->locked_at;
                    $newStartedAt = $sess->started_at;

                    if ($lockedAt && $newStartedAt) {
                        $lostSeconds = max(0, now()->diffInSeconds($lockedAt, absolute: true));
                        $newStartedAt = $newStartedAt->copy()->addSeconds($lostSeconds);
                    }
                    if ($newStartedAt === null || $newStartedAt->copy()->addMinutes($duration)->lte(now()->addMinutes(10))) {
                        // Ensure at least 15 minutes remaining to continue cleanly
                        $newStartedAt = now()->subMinutes(max(0, $duration - 15));
                    }

                    $sess->forceFill([
                        'status' => SoftSkillSession::STATUS_IN_PROGRESS,
                        'completed_at' => null,
                        'score_percent' => null,
                        'passed' => false,
                        'started_at' => $newStartedAt,
                    ])->save();

                    if ($ps) {
                        $ps->forceFill([
                            'status' => SoftSkillProctoringSession::STATUS_ACTIVE,
                            'violation_count' => 0,
                            'locked_at' => null,
                        ])->save();

                        IntegritySession::where('surface', IntegritySession::SURFACE_SOFT_SKILL)
                            ->where('surface_id', $ps->id)
                            ->update([
                                'status' => IntegritySession::STATUS_ACTIVE,
                                'ended_at' => null,
                                'last_incident_at' => null,
                                'last_beat_at' => now(),
                                'gap_seconds' => 0,
                                'gap_count' => 0,
                                'last_batch_id' => 0,
                            ]);
                    }
                }
            } elseif ($round?->round_type === CampusDriveRound::TYPE_CODING && $assignment->contestParticipant) {
                $ps = $assignment->contestParticipant->proctoringSession;
                if ($ps) {
                    $ps->forceFill([
                        'status' => ProctoringSession::STATUS_ACTIVE,
                        'violation_count' => 0,
                        'locked_at' => null,
                    ])->save();

                    IntegritySession::where('surface', IntegritySession::SURFACE_CONTEST)
                        ->where('surface_id', $ps->id)
                        ->update([
                            'status' => IntegritySession::STATUS_ACTIVE,
                            'ended_at' => null,
                            'last_incident_at' => null,
                            'last_beat_at' => now(),
                            'gap_seconds' => 0,
                            'gap_count' => 0,
                            'last_batch_id' => 0,
                        ]);
                }
            } elseif ($round?->round_type === CampusDriveRound::TYPE_AI_INTERVIEW && $assignment->interviewSession) {
                $iSess = $assignment->interviewSession;
                $iSess->forceFill([
                    'status' => InterviewSession::STATUS_IN_PROGRESS,
                    'completed_at' => null,
                ])->save();

                $ps = $iSess->proctoringSession;
                if ($ps) {
                    $ps->forceFill([
                        'status' => InterviewProctoringSession::STATUS_ACTIVE,
                        'violation_count' => 0,
                        'locked_at' => null,
                    ])->save();

                    IntegritySession::where('surface', IntegritySession::SURFACE_INTERVIEW)
                        ->where('surface_id', $ps->id)
                        ->update([
                            'status' => IntegritySession::STATUS_ACTIVE,
                            'ended_at' => null,
                            'last_incident_at' => null,
                            'last_beat_at' => now(),
                            'gap_seconds' => 0,
                            'gap_count' => 0,
                            'last_batch_id' => 0,
                        ]);
                }
            }

            $assignment->forceFill([
                'status' => CampusDriveRoundAssignment::STATUS_IN_PROGRESS,
                'marks_obtained' => null,
                'score_percent' => null,
                'passed' => null,
                'completed_at' => null,
            ])->save();

            ActivityLog::record(
                $actor,
                'Resumed blocked student placement test',
                'CampusDriveRoundAssignment',
                $assignment->user?->email ?? "User #{$assignment->user_id}",
                [
                    'campus_drive_id' => $assignment->campus_drive_id,
                    'round_number' => $round?->round_number,
                    'user_id' => $assignment->user_id,
                ]
            );

            return $assignment->fresh();
        });
    }

    /** @return Collection<int, User> */
    private function orderedMatchedStudents(
        int $collegeId,
        array $departmentCodes,
        array $branchCodes,
        array $studyYears
    ): Collection {
        $depts = $this->normalizeStrings($departmentCodes);
        $branches = $this->normalizeStrings($branchCodes);
        $years = $this->normalizeInts($studyYears);
        $gradYears = array_map(fn (int $y) => AcademicYear::graduationYearFor($y), $years);

        $lowerBranches = array_map('strtolower', $branches);

        $students = User::query()
            ->where('role', User::ROLE_USER)
            ->where('college_id', $collegeId)
            ->where('is_blocked', false)
            ->when($depts !== [], fn (Builder $q) => $q->whereIn('department', $depts))
            ->when($branches !== [], function (Builder $q) use ($branches, $lowerBranches) {
                $q->where(fn (Builder $sub) => $sub
                    ->whereIn('branch_code', $branches)
                    ->orWhereIn(DB::raw('LOWER(branch)'), $lowerBranches));
            })
            ->when($gradYears !== [], fn (Builder $q) => $q->whereIn('graduation_year', $gradYears))
            ->get(['id', 'role', 'college_id', 'name', 'email', 'roll_number', 'department', 'branch', 'branch_code', 'graduation_year', 'cgpa']);

        return $students->sort(function (User $a, User $b) {
            $ra = trim((string) ($a->roll_number ?? ''));
            $rb = trim((string) ($b->roll_number ?? ''));
            if ($ra === '' && $rb !== '') {
                return 1;
            }
            if ($rb === '' && $ra !== '') {
                return -1;
            }
            $cmp = strnatcasecmp($ra, $rb);

            return $cmp !== 0 ? $cmp : ($a->id <=> $b->id);
        })->values();
    }

    /** @return Collection<int, SoftSkillAssessment> */
    private function resolveSelectedSets(array $setIds): Collection
    {
        $ids = $this->normalizeInts($setIds);
        if ($ids === []) {
            return collect();
        }

        return SoftSkillAssessment::query()
            ->whereIn('id', $ids)
            ->orderByRaw('question_set_number is null')
            ->orderBy('question_set_number')
            ->orderBy('id')
            ->get();
    }

    /** @return array{0: array<string, mixed>, 1: int|null} */
    private function provisionSoftSkillSetsForRound(
        User $actor,
        CampusDrive $drive,
        CampusDriveRound $round,
        array $config,
        bool $published
    ): array {
        $sets = $this->resolveSelectedSets((array) ($config['question_set_ids'] ?? []));
        $extraQuestionIds = $this->normalizeInts($config['question_ids'] ?? []);
        $passPercent = (int) round($round->max_marks > 0 ? ($round->pass_marks / $round->max_marks) * 100 : 70);
        $passPercent = max(1, min(100, $passPercent));
        $status = $published ? SoftSkillAssessment::STATUS_PUBLISHED : SoftSkillAssessment::STATUS_DRAFT;

        if ($round->set_distribution_mode === CampusDriveRound::MODE_SINGLE) {
            $questionIds = [];
            if ($sets->isNotEmpty()) {
                $questionIds = SoftSkillAssessmentQuestion::whereIn('soft_skill_assessment_id', $sets->pluck('id')->all())
                    ->orderBy('soft_skill_assessment_id')
                    ->orderBy('display_order')
                    ->pluck('soft_skill_question_id')
                    ->all();
            }
            $questionIds = array_values(array_unique(array_merge($questionIds, $extraQuestionIds)));
            if ($questionIds === []) {
                throw ValidationException::withMessages(['rounds' => ["Select at least one Soft Skill question set or question for {$round->title}."]]);
            }

            $test = $round->softSkillAssessment;
            if (! $test) {
                $test = SoftSkillAssessment::create([
                    'title' => "{$drive->title} · {$round->title}",
                    'slug' => SoftSkillAssessment::uniqueSlug("{$drive->slug}-r{$round->round_number}"),
                    'description' => $drive->description,
                    'status' => $status,
                    'assessment_type' => SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT,
                    'is_question_set' => false,
                    'owning_college_id' => $drive->college_id,
                    'duration_minutes' => $round->duration_minutes,
                    'pass_percentage' => $passPercent,
                    'max_attempts' => 1,
                    'created_by' => $actor->id,
                ]);
            } else {
                $test->update([
                    'title' => "{$drive->title} · {$round->title}",
                    'status' => $status,
                    'duration_minutes' => $round->duration_minutes,
                    'pass_percentage' => $passPercent,
                ]);
            }

            if (! $test->sessions()->exists()) {
                $this->syncAssessmentQuestions($test, $questionIds);
            }

            $config['ordered_set_ids'] = $sets->pluck('id')->values()->all();
            $config['set_assessment_map'] = [];

            return [$config, $test->id];
        }

        // Roll-rotate or random: provision one isolated SoftSkillAssessment per selected library Set!
        if ($sets->isEmpty()) {
            throw ValidationException::withMessages(['rounds' => ["Select at least one Soft Skill Question Set (e.g., Set 1, Set 2, Set 3) for {$round->title}."]]);
        }

        $existingMap = (array) ($config['set_assessment_map'] ?? []);
        $newMap = [];

        foreach ($sets as $set) {
            $existingTestId = isset($existingMap[$set->id]) ? (int) $existingMap[$set->id] : null;
            $test = $existingTestId ? SoftSkillAssessment::find($existingTestId) : null;

            if (! $test) {
                $test = SoftSkillAssessment::create([
                    'title' => "{$drive->title} · {$round->title} ({$set->setLabel()})",
                    'slug' => SoftSkillAssessment::uniqueSlug("{$drive->slug}-r{$round->round_number}-set-".($set->question_set_number ?? $set->id)),
                    'description' => $set->description ?: $drive->description,
                    'status' => $status,
                    'assessment_type' => SoftSkillAssessment::TYPE_COLLEGE_ASSESSMENT,
                    'is_question_set' => false,
                    'owning_college_id' => $drive->college_id,
                    'duration_minutes' => $round->duration_minutes,
                    'pass_percentage' => $passPercent,
                    'max_attempts' => 1,
                    'created_by' => $actor->id,
                ]);
            } else {
                $test->update([
                    'title' => "{$drive->title} · {$round->title} ({$set->setLabel()})",
                    'status' => $status,
                    'duration_minutes' => $round->duration_minutes,
                    'pass_percentage' => $passPercent,
                ]);
            }

            if (! $test->sessions()->exists()) {
                $setQIds = $set->assessmentQuestions()->orderBy('display_order')->pluck('soft_skill_question_id')->all();
                $merged = array_values(array_unique(array_merge($setQIds, $extraQuestionIds)));
                $this->syncAssessmentQuestions($test, $merged);
            }

            $newMap[(string) $set->id] = $test->id;
        }

        $orderedIds = $sets->pluck('id')->values()->all();
        $config['ordered_set_ids'] = $orderedIds;
        $config['question_set_ids'] = $orderedIds;
        $config['set_assessment_map'] = $newMap;

        $firstTestId = $newMap[(string) $orderedIds[0]] ?? null;

        return [$config, $firstTestId];
    }

    private function syncAssessmentQuestions(SoftSkillAssessment $test, array $questionIds): void
    {
        $validIds = SoftSkillQuestion::whereIn('id', $questionIds)->pluck('id')->flip()->all();
        SoftSkillAssessmentQuestion::where('soft_skill_assessment_id', $test->id)->delete();

        $order = 0;
        foreach ($questionIds as $qid) {
            if (! isset($validIds[$qid])) {
                continue;
            }
            SoftSkillAssessmentQuestion::create([
                'soft_skill_assessment_id' => $test->id,
                'soft_skill_question_id' => $qid,
                'display_order' => $order++,
            ]);
        }
    }

    /**
     * Return the assigned 3 coding problem IDs (`[easy_id, medium_id, hard_id]`) for a student's coding round assignment,
     * or null when the round does not use set-based coding rotation.
     *
     * @return list<int>|null
     */
    public function assignedCodingProblemIds(CampusDriveRound $round, ?CampusDriveRoundAssignment $assignment): ?array
    {
        $codingSets = array_values((array) ($round->config['coding_sets'] ?? []));
        if ($codingSets === [] || ! $assignment) {
            return null;
        }

        $targetNum = $assignment->assigned_set_number;
        foreach ($codingSets as $idx => $set) {
            $setNum = (int) ($set['set_number'] ?? ($idx + 1));
            if ($targetNum === $setNum || ($targetNum === null && $idx === 0)) {
                $pids = $this->normalizeInts($set['problem_ids'] ?? array_filter([
                    $set['easy_id'] ?? null,
                    $set['medium_id'] ?? null,
                    $set['hard_id'] ?? null,
                ]));

                return $pids !== [] ? $pids : null;
            }
        }

        return null;
    }

    /**
     * Generate `$setCount` distinct coding question sets, each containing 1 Easy, 1 Medium, and 1 Hard problem
     * (`3 sets * 3 = 9` unique problems by default).
     *
     * @return array{sets: list<array<string, mixed>>, problem_ids: list<int>}
     */
    public function generateRandomCodingSets(int $setCount = 3): array
    {
        $setCount = max(1, min(5, $setCount));
        $easies = Problem::where('difficulty', 'easy')->inRandomOrder()->limit($setCount)->pluck('id')->all();
        $mediums = Problem::where('difficulty', 'medium')->inRandomOrder()->limit($setCount)->pluck('id')->all();
        $hards = Problem::where('difficulty', 'hard')->inRandomOrder()->limit($setCount)->pluck('id')->all();

        if (count($easies) < $setCount || count($mediums) < $setCount || count($hards) < $setCount) {
            throw ValidationException::withMessages([
                'rounds' => ["At least {$setCount} Easy, {$setCount} Medium, and {$setCount} Hard coding problems are required in the question bank."],
            ]);
        }

        $sets = [];
        $allIds = [];
        for ($i = 0; $i < $setCount; $i++) {
            $e = (int) $easies[$i];
            $m = (int) $mediums[$i];
            $h = (int) $hards[$i];
            $pids = [$e, $m, $h];
            $sets[] = [
                'set_number' => $i + 1,
                'label' => $setCount === 1 ? 'Unified Set' : 'Set '.($i + 1),
                'easy_id' => $e,
                'medium_id' => $m,
                'hard_id' => $h,
                'problem_ids' => $pids,
            ];
            array_push($allIds, $e, $m, $h);
        }

        return ['sets' => $sets, 'problem_ids' => array_values(array_unique($allIds))];
    }

    /**
     * @param  array<string, mixed>  $config
     * @return array{0: array<string, mixed>, 1: list<int>}
     */
    private function resolveCodingSetsForRound(CampusDriveRound $round, array $config): array
    {
        $setCount = $round->set_distribution_mode === CampusDriveRound::MODE_SINGLE ? 1 : 3;
        $selectionMode = (string) ($config['selection_mode'] ?? 'manual');
        $rawSets = array_values((array) ($config['coding_sets'] ?? []));

        if ($rawSets !== []) {
            $normalizedSets = [];
            $seenProblemIds = [];
            $needed = count($rawSets);
            if ($needed < $setCount) {
                throw ValidationException::withMessages([
                    'rounds' => ["{$round->title} requires {$setCount} coding sets (each with 1 Easy, 1 Medium, and 1 Hard problem)."],
                ]);
            }

            $allCandidateIds = [];
            foreach (array_slice($rawSets, 0, $setCount) as $idx => $set) {
                $e = (int) ($set['easy_id'] ?? 0);
                $m = (int) ($set['medium_id'] ?? 0);
                $h = (int) ($set['hard_id'] ?? 0);
                if ($e <= 0 || $m <= 0 || $h <= 0) {
                    throw ValidationException::withMessages([
                        'rounds' => ["Set ".($idx + 1)." in {$round->title} must include 1 Easy, 1 Medium, and 1 Hard problem."],
                    ]);
                }
                foreach ([$e, $m, $h] as $pid) {
                    if (isset($seenProblemIds[$pid])) {
                        throw ValidationException::withMessages([
                            'rounds' => ["Each coding question across Sets 1–{$setCount} must be unique (duplicate problem #{$pid} found)."],
                        ]);
                    }
                    $seenProblemIds[$pid] = true;
                    $allCandidateIds[] = $pid;
                }
            }

            $problems = Problem::whereIn('id', $allCandidateIds)->get(['id', 'difficulty'])->keyBy('id');
            foreach (array_slice($rawSets, 0, $setCount) as $idx => $set) {
                $e = (int) $set['easy_id'];
                $m = (int) $set['medium_id'];
                $h = (int) $set['hard_id'];
                $pe = $problems->get($e);
                $pm = $problems->get($m);
                $ph = $problems->get($h);
                if (! $pe || ! $pm || ! $ph) {
                    throw ValidationException::withMessages([
                        'rounds' => ["One or more selected coding problems in Set ".($idx + 1)." were not found."],
                    ]);
                }
                if (strtolower((string) $pe->difficulty) !== 'easy'
                    || strtolower((string) $pm->difficulty) !== 'medium'
                    || strtolower((string) $ph->difficulty) !== 'hard') {
                    throw ValidationException::withMessages([
                        'rounds' => ["Set ".($idx + 1)." must contain exactly 1 Easy, 1 Medium, and 1 Hard problem."],
                    ]);
                }

                $normalizedSets[] = [
                    'set_number' => $idx + 1,
                    'label' => $setCount === 1 ? 'Unified Set' : 'Set '.($idx + 1),
                    'easy_id' => $e,
                    'medium_id' => $m,
                    'hard_id' => $h,
                    'problem_ids' => [$e, $m, $h],
                ];
            }

            $allIds = array_values(array_keys($seenProblemIds));
            $config['selection_mode'] = in_array($selectionMode, ['manual', 'random'], true) ? $selectionMode : 'manual';
            $config['coding_sets'] = $normalizedSets;
            $config['problem_ids'] = $allIds;

            return [$config, $allIds];
        }

        if ($selectionMode === 'random') {
            $generated = $this->generateRandomCodingSets($setCount);
            $config['selection_mode'] = 'random';
            $config['coding_sets'] = $generated['sets'];
            $config['problem_ids'] = $generated['problem_ids'];

            return [$config, $generated['problem_ids']];
        }

        // Legacy fallback when flat `problem_ids` is passed without `coding_sets`
        $problemIds = $this->normalizeInts($config['problem_ids'] ?? []);
        if ($problemIds === []) {
            throw ValidationException::withMessages(['rounds' => ["Pick coding problems for {$round->title}."]]);
        }
        $config['selection_mode'] = 'manual';
        $config['problem_ids'] = $problemIds;

        return [$config, $problemIds];
    }

    /**
     * @param  array<string, mixed>  $config
     * @return array{0: array<string, mixed>, 1: Contest}
     */
    private function provisionCodingContestForRound(User $actor, CampusDrive $drive, CampusDriveRound $round, array $config, bool $published): array
    {
        $contest = $round->contest;
        $startAt = $round->scheduled_at ?? $drive->starts_at ?? now()->subMinute();
        $endAt = $round->ends_at ?? $drive->ends_at ?? now()->addMonths(6);
        $status = $published ? Contest::STATUS_PUBLISHED : Contest::STATUS_DRAFT;

        if (! $contest) {
            $contest = Contest::create([
                'title' => "{$drive->title} · {$round->title}",
                'slug' => Contest::uniqueSlug("{$drive->slug}-r{$round->round_number}-coding"),
                'description' => $drive->description,
                'start_at' => $startAt,
                'end_at' => $endAt,
                'is_rated' => false,
                'status' => $status,
                'contest_type' => Contest::CONTEST_TYPE_COLLEGE_ASSESSMENT,
                'created_by' => $actor->id,
            ]);
        } else {
            $contest->update(['title' => "{$drive->title} · {$round->title}", 'status' => $status, 'start_at' => $startAt, 'end_at' => $endAt]);
        }

        if (! $contest->contestSubmissions()->exists()) {
            [$config, $problemIds] = $this->resolveCodingSetsForRound($round, $config);
            $valid = Problem::whereIn('id', $problemIds)->pluck('id')->flip()->all();
            ContestProblem::where('contest_id', $contest->id)->delete();
            $order = 0;
            foreach ($problemIds as $pid) {
                if (! isset($valid[$pid])) {
                    continue;
                }
                ContestProblem::create([
                    'contest_id' => $contest->id,
                    'problem_id' => $pid,
                    'points' => 100,
                    'display_order' => $order++,
                ]);
            }
        }

        return [$config, $contest];
    }

    private function provisionInterviewForRound(User $actor, CampusDrive $drive, CampusDriveRound $round, array $config, bool $published): Interview
    {
        $interview = $round->interview;
        $status = $published ? Interview::STATUS_PUBLISHED : Interview::STATUS_DRAFT;

        if (! $interview) {
            $interview = Interview::create([
                'title' => "{$drive->title} · {$round->title}",
                'slug' => Interview::uniqueSlug("{$drive->slug}-r{$round->round_number}-ai"),
                'description' => $drive->description,
                'status' => $status,
                'interview_type' => Interview::INTERVIEW_TYPE_COLLEGE_ASSESSMENT,
                'is_mock' => false,
                'created_by' => $actor->id,
            ]);
        } else {
            $interview->update(['title' => "{$drive->title} · {$round->title}", 'status' => $status]);
        }

        if (! $interview->sessions()->exists()) {
            $bankIds = [];
            $curatedIds = array_values(array_filter(array_map('strval', (array) ($config['curated_set_ids'] ?? []))));
            if ($curatedIds !== []) {
                $wanted = array_flip($curatedIds);
                foreach ($this->curatedCatalog->roles() as $roleKey => $role) {
                    foreach ($role['stacks'] ?? [] as $stackKey => $stack) {
                        foreach ($this->curatedCatalog->allSets($stack) as $setData) {
                            if (! isset($wanted[$setData['id']])) {
                                continue;
                            }
                            foreach ($setData['questions'] ?? [] as $q) {
                                $text = trim((string) ($q['text'] ?? $q['question_text'] ?? ''));
                                if ($text === '') {
                                    continue;
                                }
                                $bank = InterviewQuestionBank::firstOrCreate(
                                    ['question_text' => $text, 'discipline' => 'software'],
                                    [
                                        'category' => InterviewQuestionBank::CATEGORY_TECHNICAL,
                                        'difficulty' => InterviewQuestionBank::DIFFICULTY_MEDIUM,
                                        'expected_duration_seconds' => 150,
                                        'tags' => [$stackKey, $roleKey],
                                        'is_active' => true,
                                        'created_by' => $actor->id,
                                    ]
                                );
                                $bankIds[] = $bank->id;
                            }
                        }
                    }
                }
            }

            $bankIds = array_values(array_unique($bankIds));
            if ($bankIds === []) {
                $bankIds = InterviewQuestionBank::where('is_active', true)->limit(5)->pluck('id')->all();
            }
            if ($bankIds === []) {
                throw ValidationException::withMessages(['rounds' => ["No interview questions found for {$round->title}."]]);
            }

            InterviewQuestion::where('interview_id', $interview->id)->delete();
            foreach ($bankIds as $order => $bid) {
                InterviewQuestion::create([
                    'interview_id' => $interview->id,
                    'interview_question_bank_id' => $bid,
                    'display_order' => $order,
                ]);
            }
        }

        return $interview;
    }

    /** @return list<string> */
    private function normalizeStrings(array $values): array
    {
        return array_values(array_unique(array_filter(array_map(fn ($v) => trim((string) $v), $values), fn ($v) => $v !== '')));
    }

    /** @return list<int> */
    private function normalizeInts(array $values): array
    {
        return array_values(array_unique(array_filter(array_map('intval', $values), fn ($v) => $v > 0)));
    }
}
