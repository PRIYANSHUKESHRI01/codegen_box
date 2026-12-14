<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use App\Models\Concerns\HasBranchAudience;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * AI Interview — structural sibling of Contest (see that model's docblock
 * for the shared reasoning), sharing its 4-way ownership pattern
 * (general/company/tpo_mock/company_hiring) but async/self-paced rather
 * than a timed live event: no start_at/end_at, no rating, no finalize step.
 * A candidate answers each attached question by voice (or a text fallback
 * — see frontend VoiceEngine).
 *
 * For a STANDALONE interview (interview_track_id null), nothing here scores
 * an answer — a human reviews the transcript/recording and manually moves
 * the linked DriveApplication.stage, exactly like technical_interview/hr_round
 * already work today. For a TRACK ROUND (interview_track_id set — see
 * App\Models\InterviewTrack), that changes: a human still reviews it, but
 * now assigns each InterviewResponse a 0-100 score, and
 * InterviewTrackAdvancementService computes a category-weighted composite
 * (using this row's own snapshotted category_weights) against
 * qualifying_score_percent to decide whether the candidate's next round
 * auto-unlocks. See Interview::isVisibleToUser()'s track branch for how
 * round 2/3 stay invite-only regardless of interview_type.
 */
class Interview extends Model
{
    use HasBranchAudience;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUSES = [self::STATUS_DRAFT, self::STATUS_PUBLISHED, self::STATUS_CANCELLED];

    /** Mellow-staff-curated, platform-wide. */
    public const INTERVIEW_TYPE_GENERAL = 'general';

    /** Mellow-staff-curated, tied to one company/drive — visible only to colleges that drive is mapped+approved to. */
    public const INTERVIEW_TYPE_COMPANY = 'company';

    /** A college TPO's own private practice interview for their own students only. */
    public const INTERVIEW_TYPE_TPO_MOCK = 'tpo_mock';

    /** A company hiring tenant's own interview, tied to one of their job openings. Always invite-only — see isVisibleToUser(). */
    public const INTERVIEW_TYPE_COMPANY_HIRING = 'company_hiring';

    /** RETIRED — no new ones can be created (see Contest::CONTEST_TYPE_TALENT_POOL). Existing rows stay as ordinary Mellow interviews and still count toward readiness. Targeted by audience_scope. */
    public const INTERVIEW_TYPE_TALENT_POOL = 'talent_pool';

    /**
     * A student's OWN practice interview (see PracticeInterviewService): private to its creator, never listed to staff, never created
     * through the staff APIs — which is why it is deliberately not in INTERVIEW_TYPES below.
     */
    public const INTERVIEW_TYPE_PRACTICE = 'practice';

    /** Provisioned as the AI Interview stage of a SuperAdmin CollegeAssessment — visible only to assigned students. */
    public const INTERVIEW_TYPE_COLLEGE_ASSESSMENT = 'college_assessment';

    public const INTERVIEW_TYPES = [
        self::INTERVIEW_TYPE_GENERAL,
        self::INTERVIEW_TYPE_COMPANY,
        self::INTERVIEW_TYPE_TPO_MOCK,
        self::INTERVIEW_TYPE_COMPANY_HIRING,
        self::INTERVIEW_TYPE_TALENT_POOL,
        self::INTERVIEW_TYPE_COLLEGE_ASSESSMENT,
    ];

    public const AUDIENCE_SCOPE_ALL = 'all';

    public const AUDIENCE_SCOPE_COLLEGE = 'college';

    public const AUDIENCE_SCOPE_DIRECT = 'direct';

    public const AUDIENCE_SCOPES = [
        self::AUDIENCE_SCOPE_ALL,
        self::AUDIENCE_SCOPE_COLLEGE,
        self::AUDIENCE_SCOPE_DIRECT,
    ];

    protected $fillable = [
        'title',
        'slug',
        'description',
        'target_role',
        'tech_stack',
        'difficulty_level',
        'status',
        'interview_type',
        'is_mock',
        'company_id',
        'placement_drive_id',
        'owning_college_id',
        'owning_company_id',
        'created_by',
        'audience_scope',
        'interview_track_id',
        'round_number',
        'round_name',
        'category_weights',
        'qualifying_score_percent',
        'discipline',
        'practice_config',
        'opens_at',
        'closes_at',
        'audience_filter',
        'announced_at',
        'open_reminder_sent_at',
        'close_reminder_sent_at',
    ];

    protected function casts(): array
    {
        return [
            'practice_config' => 'array',
            'tech_stack' => 'array',
            'is_mock' => 'boolean',
            'round_number' => 'integer',
            'category_weights' => 'array',
            'qualifying_score_percent' => 'decimal:2',
            'opens_at' => 'datetime',
            'closes_at' => 'datetime',
            'audience_filter' => 'array',
            'announced_at' => 'datetime',
            'open_reminder_sent_at' => 'datetime',
            'close_reminder_sent_at' => 'datetime',
        ];
    }

    public const SCHEDULE_UNSCHEDULED = 'unscheduled';

    public const SCHEDULE_UPCOMING = 'upcoming';

    public const SCHEDULE_OPEN = 'open';

    public const SCHEDULE_CLOSED = 'closed';

    /**
     * Where a college mock interview is in its window: `unscheduled` (no window — open as long as it is published), `upcoming`
     * (opens later), `open`, or `closed`. A window only ever narrows WHEN a student may start; it never hides the interview.
     */
    public function scheduleState(?\Carbon\CarbonInterface $at = null): string
    {
        $at ??= now();

        if ($this->opens_at === null && $this->closes_at === null) {
            return self::SCHEDULE_UNSCHEDULED;
        }

        if ($this->opens_at !== null && $at->lt($this->opens_at)) {
            return self::SCHEDULE_UPCOMING;
        }

        if ($this->closes_at !== null && $at->gte($this->closes_at)) {
            return self::SCHEDULE_CLOSED;
        }

        return self::SCHEDULE_OPEN;
    }

    /** Whether a student who has not started yet may start it right now. */
    public function acceptsNewSittings(?\Carbon\CarbonInterface $at = null): bool
    {
        return in_array($this->scheduleState($at), [self::SCHEDULE_UNSCHEDULED, self::SCHEDULE_OPEN], true);
    }

    /**
     * The branch family this interview is for, when it is for one: set on it, inherited from its track, or implied by an
     * audience that names exactly one core family. Null for every general interview — and then the question generator and
     * scorer behave exactly as they always have.
     */
    public function effectiveDiscipline(): ?string
    {
        $discipline = $this->discipline ?? $this->track?->discipline ?? \App\Support\InterviewDiscipline::fromAudience($this->branch_audience ?? $this->track?->branch_audience);

        return \App\Support\InterviewDiscipline::isCore($discipline) ? $discipline : null;
    }

    /**
     * A STUDY interview (the Merchant Navy orals): the student's answers are not scored by AI but compared, by plain text matching, with
     * the model answer, which is shown to them straight after each answer. See App\Services\Interviews\StudyFeedbackService.
     */
    public function isStudyMode(): bool
    {
        return ($this->practice_config['study'] ?? false) === true;
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /**
     * The one definition of "this interview may raise a student's readiness
     * score": anything Mellow or a TPO set up, never a hiring partner's own
     * `company_hiring` interview (those are the partner's screening, not the
     * student's preparation). ReadinessScoreService reads interviews only
     * through this scope.
     */
    public function scopeCountsTowardReadiness(Builder $query): Builder
    {
        return $query
            ->where('interviews.interview_type', '!=', self::INTERVIEW_TYPE_COMPANY_HIRING)
            // Merchant Navy certificate-oral practice is exam preparation for a different profession: it must not move a student's
            // placement-readiness score, which decides their way into the Vault (an IT recruiter's pool).
            ->where(fn (Builder $q) => $q->whereNull('interviews.discipline')->orWhere('interviews.discipline', '!=', \App\Support\InterviewDiscipline::MARITIME_KEY));
    }

    /**
     * The sittings that use up a student's mock-interview allowance: the free plan's one try and the plan's daily limit. Practice (is_mock) and
     * TPO mock interviews only - never a Final Interview track round, a Vault qualification set, or a STUDY interview (the Merchant Navy sets).
     * A study interview is not scored by AI and costs nothing to run, so there is nothing to ration: a student may sit as many sets as they like,
     * and sitting them does not eat the allowance they have for ordinary mock interviews.
     *
     * The ONE definition: PlanGate (the check), PlanGate::used (the free try) and SubscriptionPresenter (the "used today" count) all read it.
     */
    public function scopeUsesMockAllowance(Builder $query): Builder
    {
        return $query->whereNull('interviews.interview_track_id')
            ->whereNull('interviews.practice_config->qualification_id')
            ->where(fn (Builder $q) => $q->whereNull('interviews.practice_config->study')->orWhere('interviews.practice_config->study', false))
            ->where(fn (Builder $q) => $q->where('interviews.is_mock', true)->orWhere('interviews.interview_type', self::INTERVIEW_TYPE_TPO_MOCK));
    }

    public function interviewQuestions(): HasMany
    {
        return $this->hasMany(InterviewQuestion::class);
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(InterviewSession::class);
    }

    /** Null for every standalone (non-track) interview — see InterviewTrack's docblock. */
    public function track(): BelongsTo
    {
        return $this->belongsTo(InterviewTrack::class, 'interview_track_id');
    }

    public function isTrackRound(): bool
    {
        return $this->interview_track_id !== null;
    }

    public function nextRound(): ?self
    {
        if (! $this->isTrackRound()) {
            return null;
        }

        return static::where('interview_track_id', $this->interview_track_id)
            ->where('round_number', $this->round_number + 1)
            ->first();
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function placementDrive(): BelongsTo
    {
        return $this->belongsTo(PlacementDrive::class);
    }

    public function owningCollege(): BelongsTo
    {
        return $this->belongsTo(College::class, 'owning_college_id');
    }

    public function owningCompany(): BelongsTo
    {
        return $this->belongsTo(Company::class, 'owning_company_id');
    }

    /** A `company` interview's own explicit college targeting — mirrors Contest::colleges(). */
    public function colleges(): BelongsToMany
    {
        return $this->belongsToMany(College::class, 'interview_colleges');
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }

    public function isCompanyInterview(): bool
    {
        return $this->interview_type === self::INTERVIEW_TYPE_COMPANY;
    }

    public function isPractice(): bool
    {
        return $this->interview_type === self::INTERVIEW_TYPE_PRACTICE;
    }

    /**
     * Whether this interview runs under Dual-Camera (front webcam + back-side QR phone)
     * proctoring: all Vault AI, Mock/proctored AI Interviews, and Placement Drive AI Interview rounds
     * (excluding study sets, student-built plain practice, and Launchpad college assessments).
     */
    public function requiresDualCameraProctoring(): bool
    {
        if ($this->isStudyMode()) {
            return false;
        }

        if (! (bool) config('proctoring.vault_dual_camera.enabled', true)
            || ! (bool) config('proctoring.vault_dual_camera.back_camera_required', true)) {
            return false;
        }

        if ($this->isPractice()) {
            $cfg = is_array($this->practice_config) ? $this->practice_config : [];

            // Vault AI Qualification sets and Mock AI catalog rounds use interview_type = 'practice'
            // to stay excluded from staff/admin lists, while still requiring dual-camera proctoring.
            return ! empty($cfg['qualification_id'])
                || in_array($cfg['source'] ?? null, ['mock_round', 'curated_set'], true);
        }

        if ($this->interview_type === self::INTERVIEW_TYPE_COLLEGE_ASSESSMENT) {
            return $this->placement_drive_id !== null
                || ($this->id !== null && CampusDriveRound::where('interview_id', $this->id)->exists());
        }

        return true;
    }

    /** Staff screens and counts must never list a student's private practice interviews. */
    public function scopeExcludingPractice(Builder $query): Builder
    {
        return $query->where('interviews.interview_type', '!=', self::INTERVIEW_TYPE_PRACTICE);
    }

    public function isTpoMock(): bool
    {
        return $this->interview_type === self::INTERVIEW_TYPE_TPO_MOCK;
    }

    public function isCompanyHiring(): bool
    {
        return $this->interview_type === self::INTERVIEW_TYPE_COMPANY_HIRING;
    }

    public function isTalentPool(): bool
    {
        return $this->interview_type === self::INTERVIEW_TYPE_TALENT_POOL;
    }

    /**
     * Byte-identical match arms to Contest::isVisibleToCollege() — see that
     * method's docblock. `general` (and any future platform-wide type) is
     * visible to everyone.
     */
    public function isVisibleToCollege(?int $collegeId): bool
    {
        return match ($this->interview_type) {
            self::INTERVIEW_TYPE_TPO_MOCK => $collegeId !== null && $this->owning_college_id === $collegeId,
            self::INTERVIEW_TYPE_COMPANY => $collegeId !== null && $this->placement_drive_id !== null
                && ($this->relationLoaded('colleges') ? $this->colleges->contains('id', $collegeId) : $this->colleges()->where('colleges.id', $collegeId)->exists())
                && DriveCollegeMapping::query()
                    ->where('placement_drive_id', $this->placement_drive_id)
                    ->where('college_id', $collegeId)
                    ->where('status', DriveCollegeMapping::STATUS_APPROVED)
                    ->where('is_active', true)
                    ->exists(),
            // Mirrors Contest::isVisibleToCollege()'s talent_pool arm — see
            // that method's docblock.
            self::INTERVIEW_TYPE_TALENT_POOL => match ($this->audience_scope) {
                self::AUDIENCE_SCOPE_COLLEGE => $collegeId !== null && ($this->relationLoaded('colleges') ? $this->colleges->contains('id', $collegeId) : $this->colleges()->where('colleges.id', $collegeId)->exists()),
                self::AUDIENCE_SCOPE_DIRECT => $collegeId === null,
                default => true,
            },
            default => true,
        };
    }

    /** Mirrors Contest::visibilityCollegeSummary() — see that method's docblock. */
    public function visibilityCollegeSummary(): ?array
    {
        if (! $this->isCompanyInterview() || $this->placement_drive_id === null) {
            return null;
        }

        $selectedCollegeIds = $this->colleges()->pluck('colleges.id');

        $mappings = DriveCollegeMapping::where('placement_drive_id', $this->placement_drive_id)->get();
        $liveDriveCollegeIds = $mappings
            ->filter(fn (DriveCollegeMapping $m) => $m->status === DriveCollegeMapping::STATUS_APPROVED && $m->is_active)
            ->pluck('college_id');

        return [
            'selected' => $selectedCollegeIds->count(),
            'live' => $selectedCollegeIds->intersect($liveDriveCollegeIds)->count(),
            'pending' => $mappings->where('status', DriveCollegeMapping::STATUS_PENDING)->count(),
        ];
    }

    /**
     * The one deliberate divergence from Contest::isVisibleToUser(): a
     * company_hiring interview is ALWAYS invite-only — no is_open_to_all
     * bypass, no drive-mapping self-start path. Shortlisting who gets
     * interviewed is a deliberate human decision (the recruiter picks who,
     * via CompanyInterviewController::inviteCandidates()), unlike a
     * company_hiring *contest* which may still be opened platform-wide or
     * to a whole approved college. Every other type delegates to
     * isVisibleToCollege() unchanged.
     */
    public function isVisibleToUser(User $user): bool
    {
        if ($this->interview_type === self::INTERVIEW_TYPE_COLLEGE_ASSESSMENT) {
            if (CollegeAssessmentAssignment::query()
                ->where('user_id', $user->id)
                ->whereHas('assessment', fn (Builder $q) => $q->where('interview_id', $this->id)->where('status', '!=', CollegeAssessment::STATUS_DRAFT))
                ->exists()) {
                return true;
            }

            return CampusDriveRoundAssignment::query()
                ->where('user_id', $user->id)
                ->whereHas('round', fn (Builder $q) => $q->where('interview_id', $this->id)->where('status', '!=', CampusDriveRound::STATUS_DRAFT))
                ->whereHas('drive', fn (Builder $q) => $q->where('status', '!=', CampusDrive::STATUS_DRAFT))
                ->exists();
        }

        // A student's own practice interview is theirs alone.
        if ($this->interview_type === self::INTERVIEW_TYPE_PRACTICE) {
            return $this->created_by === $user->id;
        }

        // A track round after the first is never self-discoverable — it
        // only gets an InterviewSession once InterviewTrackAdvancementService
        // invites the candidate in after they pass the previous round.
        // Placed before every other check so it applies regardless of
        // interview_type (a track's rounds keep their type's normal round-1
        // visibility rule below, general/company/tpo_mock/company_hiring).
        if ($this->isTrackRound() && $this->round_number > 1) {
            return $this->sessions()->where('user_id', $user->id)->exists();
        }

        if ($this->interview_type === self::INTERVIEW_TYPE_COMPANY_HIRING) {
            return $this->sessions()->where('user_id', $user->id)->exists();
        }

        // A TPO or Mellow can aim an interview at certain branches (null = everyone). A track's first round
        // takes its audience from the track, which is where it is set.
        $audienceOwner = $this->isTrackRound() ? $this->track : $this;

        // A college's own mock interview may also be aimed at years, sections or named students (InterviewAudience);
        // for everything else the branch rule is the whole audience, exactly as before.
        if ($this->isTpoMock() && ! $this->isTrackRound()) {
            if (! app(\App\Services\Interviews\InterviewAudience::class)->includes($this, $user)) {
                return false;
            }
        } elseif ($audienceOwner !== null && ! $audienceOwner->audienceIncludes($user)) {
            return false;
        }

        return $this->isVisibleToCollege($user->college_id);
    }

    /**
     * Its own slug namespace — separate from `contests.slug` — so this
     * can't reuse Contest::uniqueSlug().
     */
    public static function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'interview';
        $slug = $base;
        $suffix = 1;

        while (self::where('slug', $slug)->exists()) {
            $suffix++;
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
