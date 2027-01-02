<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use App\Models\Concerns\HasBranchAudience;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

/**
 * Soft Skills — structural sibling of Interview (see the creating
 * migration's docblock). isVisibleToUser() mirrors
 * Interview::isVisibleToCollege() but simpler — see that method's docblock
 * for why `company` type doesn't need Interview's drive/college-picker
 * machinery here.
 */
class SoftSkillAssessment extends Model
{
    use HasBranchAudience;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUSES = [self::STATUS_DRAFT, self::STATUS_PUBLISHED, self::STATUS_CANCELLED];

    public const TYPE_GENERAL = 'general';

    public const TYPE_TPO_MOCK = 'tpo_mock';

    public const TYPE_COMPANY = 'company';

    /** Provisioned as the Soft Skills stage of a SuperAdmin CollegeAssessment — visible only to assigned students. */
    public const TYPE_COLLEGE_ASSESSMENT = 'college_assessment';

    public const TYPES = [self::TYPE_GENERAL, self::TYPE_TPO_MOCK, self::TYPE_COMPANY, self::TYPE_COLLEGE_ASSESSMENT];

    public const SET_CATEGORY_COMBINED = 'combined';

    public const SET_CATEGORY_APTITUDE = 'aptitude';

    public const SET_CATEGORY_REASONING = 'reasoning';

    public const SET_CATEGORY_ENGLISH = 'english';

    public const SET_CATEGORY_SITUATIONAL = 'situational';

    public const SET_CATEGORIES = [
        self::SET_CATEGORY_COMBINED,
        self::SET_CATEGORY_APTITUDE,
        self::SET_CATEGORY_REASONING,
        self::SET_CATEGORY_ENGLISH,
        self::SET_CATEGORY_SITUATIONAL,
    ];

    protected $fillable = [
        'title',
        'slug',
        'description',
        'status',
        'assessment_type',
        'is_question_set',
        'question_set_number',
        'set_category',
        'upload_batch_id',
        'owning_college_id',
        'owning_company_id',
        'placement_drive_id',
        'duration_minutes',
        'pass_percentage',
        'max_attempts',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'duration_minutes' => 'integer',
            'pass_percentage' => 'integer',
            'max_attempts' => 'integer',
            'is_question_set' => 'boolean',
            'question_set_number' => 'integer',
            'upload_batch_id' => 'integer',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /**
     * The one definition of "this soft-skills test may raise a student's
     * readiness score": Mellow's general tests and a TPO's own, never a hiring
     * partner's (`company`) test. ReadinessScoreService reads soft-skills tests
     * only through this scope.
     */
    public function scopeCountsTowardReadiness(Builder $query): Builder
    {
        return $query->where('soft_skill_assessments.assessment_type', '!=', self::TYPE_COMPANY);
    }

    /**
     * The AptRun question-set library: Mellow-owned general assessments flagged as sets
     * (see the add_question_sets_to_soft_skills migration). `published` is deliberately not part
     * of the definition — a set being withdrawn from students must not erase the history of
     * which tests were built from it.
     */
    public function scopeQuestionSets(Builder $query): Builder
    {
        return $query->where('soft_skill_assessments.is_question_set', true)
            ->where('soft_skill_assessments.assessment_type', self::TYPE_GENERAL)
            ->whereNull('soft_skill_assessments.owning_college_id')
            ->whereNull('soft_skill_assessments.owning_company_id');
    }

    /** Everything that is not a library set — the tests somebody scheduled (or Mellow wrote by hand). */
    public function scopeNotQuestionSets(Builder $query): Builder
    {
        return $query->where('soft_skill_assessments.is_question_set', false);
    }

    /** Every time this (library set) was used to build a test — see SoftSkillAssessmentSet. */
    public function usages(): HasMany
    {
        return $this->hasMany(SoftSkillAssessmentSet::class, 'question_set_id');
    }

    /** Which library sets this test was built from. */
    public function appliedSets(): HasMany
    {
        return $this->hasMany(SoftSkillAssessmentSet::class)->orderBy('created_at');
    }

    public function assessmentQuestions(): HasMany
    {
        return $this->hasMany(SoftSkillAssessmentQuestion::class);
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(SoftSkillSession::class);
    }

    public function owningCollege(): BelongsTo
    {
        return $this->belongsTo(College::class, 'owning_college_id');
    }

    public function owningCompany(): BelongsTo
    {
        return $this->belongsTo(Company::class, 'owning_company_id');
    }

    public function placementDrive(): BelongsTo
    {
        return $this->belongsTo(PlacementDrive::class, 'placement_drive_id');
    }

    public function contest(): HasOne
    {
        return $this->hasOne(Contest::class, 'soft_skill_assessment_id');
    }

    /**
     * Whether this Soft Skills assessment belongs to a real Placement Drive
     * (CampusDrive Studio round, Staff/Employer PlacementDrive, or TPO drive-linked test)
     * rather than standalone student practice.
     */
    public function isPlacementDriveAssessment(?User $user = null): bool
    {
        if ($this->is_question_set) {
            return false;
        }

        if ($this->placement_drive_id !== null || $this->assessment_type === self::TYPE_COMPANY) {
            return true;
        }

        if ($this->id === null) {
            return false;
        }

        if (CampusDriveRound::where('soft_skill_assessment_id', $this->id)->exists()) {
            return true;
        }

        $assignmentQuery = CampusDriveRoundAssignment::query()
            ->where('soft_skill_assessment_id', $this->id);

        if ($user !== null) {
            $assignmentQuery->where('user_id', $user->id);
        }

        return $assignmentQuery->exists();
    }

    /**
     * Dual-camera proctoring (front webcam + back-side QR phone) is enforced on
     * scheduled placement-drive assessments and unified Campus/Launchpad assessments,
     * never when students practice from the standalone Soft Skills library.
     */
    public function requiresDualCameraProctoring(?User $user = null): bool
    {
        $needsDual = $this->isPlacementDriveAssessment($user)
            || ($this->assessment_type === self::TYPE_COLLEGE_ASSESSMENT && ! $this->is_question_set);

        return $needsDual
            && (bool) config('proctoring.vault_dual_camera.enabled', true)
            && (bool) config('proctoring.vault_dual_camera.back_camera_required', true);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function uploadBatch(): BelongsTo
    {
        return $this->belongsTo(QuestionUploadBatch::class, 'upload_batch_id');
    }

    /** @return array<string, mixed>|null */
    public function provenanceTag(): ?array
    {
        $batch = $this->relationLoaded('uploadBatch')
            ? $this->uploadBatch
            : ($this->upload_batch_id ? $this->uploadBatch()->with(['college:id,name,short_code', 'uploader:id,name,role'])->first() : null);

        if ($batch) {
            return $batch->attributionTag();
        }

        return null;
    }

    /** "Set 12" for combined numbered library sets; full title for topic-only sets or standalone tests. */
    public function setLabel(): string
    {
        $category = $this->set_category ?? self::SET_CATEGORY_COMBINED;
        if ($category === self::SET_CATEGORY_COMBINED && $this->question_set_number !== null) {
            return "Set {$this->question_set_number}";
        }

        return $this->title;
    }

    /** Infers `set_category` from attached questions (single category => that track; mixed/empty => combined). */
    public function resolveSetCategoryFromQuestions(): string
    {
        $categories = $this->assessmentQuestions()
            ->join('soft_skill_questions', 'soft_skill_questions.id', '=', 'soft_skill_assessment_questions.soft_skill_question_id')
            ->distinct()
            ->pluck('soft_skill_questions.category')
            ->all();

        if (count($categories) === 1 && in_array($categories[0], SoftSkillQuestion::CATEGORIES, true)) {
            return $categories[0];
        }

        return self::SET_CATEGORY_COMBINED;
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }

    public function isTpoMock(): bool
    {
        return $this->assessment_type === self::TYPE_TPO_MOCK;
    }

    public function isCompanyType(): bool
    {
        return $this->assessment_type === self::TYPE_COMPANY;
    }

    /**
     * general -> every student; tpo_mock -> only students at the owning
     * college; company -> students at any college with an approved, active
     * DriveCollegeMapping to ANY of this company's drives (a deliberately
     * looser check than Interview's per-drive college picker — see this
     * model's docblock).
     */
    public function isVisibleToUser(User $user): bool
    {
        if ($this->assessment_type === self::TYPE_COLLEGE_ASSESSMENT) {
            $inCollegeAssessment = CollegeAssessmentAssignment::query()
                ->where('user_id', $user->id)
                ->whereHas('assessment', fn (Builder $q) => $q->where('soft_skill_assessment_id', $this->id)->where('status', '!=', CollegeAssessment::STATUS_DRAFT))
                ->exists();

            if ($inCollegeAssessment) {
                return true;
            }

            return CampusDriveRoundAssignment::query()
                ->where('user_id', $user->id)
                ->where('soft_skill_assessment_id', $this->id)
                ->whereHas('drive', fn (Builder $q) => $q->where('status', '!=', CampusDrive::STATUS_DRAFT))
                ->whereHas('round', fn (Builder $q) => $q->where('status', '!=', CampusDriveRound::STATUS_DRAFT))
                ->exists();
        }

        // A TPO or Mellow can aim a test at certain branches (null = everyone).
        if (! $this->audienceIncludes($user)) {
            return false;
        }

        // If this Soft Skills assessment backs a scheduled Contest, follow the Contest's audience & college rules too.
        if ($this->id !== null) {
            $linkedContest = $this->relationLoaded('contest') ? $this->contest : $this->contest()->first();
            if ($linkedContest !== null) {
                return $linkedContest->isVisibleToUser($user);
            }
        }

        return match ($this->assessment_type) {
            self::TYPE_TPO_MOCK => $user->college_id !== null && $this->owning_college_id === $user->college_id,
            self::TYPE_COMPANY => $user->college_id !== null && DriveCollegeMapping::where('college_id', $user->college_id)
                ->where('status', DriveCollegeMapping::STATUS_APPROVED)
                ->where('is_active', true)
                ->when(
                    $this->placement_drive_id !== null,
                    fn ($q) => $q->where('placement_drive_id', $this->placement_drive_id),
                    fn ($q) => $q->whereHas('placementDrive', fn ($dq) => $dq->where('company_id', $this->owning_company_id))
                )
                ->exists(),
            default => $this->placement_drive_id === null
                ? true
                : ($this->placementDrive?->is_open_to_all
                    || ($user->college_id !== null && DriveCollegeMapping::where('placement_drive_id', $this->placement_drive_id)
                        ->where('college_id', $user->college_id)
                        ->where('status', DriveCollegeMapping::STATUS_APPROVED)
                        ->where('is_active', true)
                        ->exists())),
        };
    }

    public static function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'soft-skills-test';
        $slug = $base;
        $suffix = 1;

        while (self::where('slug', $slug)->exists()) {
            $suffix++;
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
