<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class CampusDriveRound extends Model
{
    public const TYPE_SOFT_SKILLS = 'soft_skills';

    public const TYPE_CODING = 'coding';

    public const TYPE_AI_INTERVIEW = 'ai_interview';

    public const TYPES = [
        self::TYPE_SOFT_SKILLS,
        self::TYPE_CODING,
        self::TYPE_AI_INTERVIEW,
    ];

    public const MODE_ROLL_ROTATE = 'roll_rotate';

    public const MODE_SINGLE = 'single';

    public const MODE_RANDOM = 'random';

    public const DISTRIBUTION_MODES = [
        self::MODE_ROLL_ROTATE,
        self::MODE_SINGLE,
        self::MODE_RANDOM,
    ];

    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_PUBLISHED,
        self::STATUS_COMPLETED,
        self::STATUS_CANCELLED,
    ];

    protected $fillable = [
        'campus_drive_id',
        'round_number',
        'title',
        'round_type',
        'status',
        'set_distribution_mode',
        'max_marks',
        'pass_marks',
        'duration_minutes',
        'scheduled_at',
        'ends_at',
        'shortlist_from_previous_round',
        'min_previous_marks',
        'config',
        'soft_skill_assessment_id',
        'contest_id',
        'interview_id',
    ];

    protected function casts(): array
    {
        return [
            'round_number' => 'integer',
            'max_marks' => 'float',
            'pass_marks' => 'float',
            'duration_minutes' => 'integer',
            'scheduled_at' => 'datetime',
            'ends_at' => 'datetime',
            'shortlist_from_previous_round' => 'boolean',
            'min_previous_marks' => 'float',
            'config' => 'array',
        ];
    }

    protected static function booted(): void
    {
        $flush = static function (self $round): void {
            if ($round->contest_id !== null) {
                Cache::forget("contest:drive_round_id:{$round->contest_id}");
            }
        };

        static::saved($flush);
        static::deleted($flush);
    }

    public function drive(): BelongsTo
    {
        return $this->belongsTo(CampusDrive::class, 'campus_drive_id');
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(CampusDriveRoundAssignment::class, 'campus_drive_round_id');
    }

    public function softSkillAssessment(): BelongsTo
    {
        return $this->belongsTo(SoftSkillAssessment::class, 'soft_skill_assessment_id');
    }

    public function contest(): BelongsTo
    {
        return $this->belongsTo(Contest::class, 'contest_id');
    }

    public function interview(): BelongsTo
    {
        return $this->belongsTo(Interview::class, 'interview_id');
    }
}
