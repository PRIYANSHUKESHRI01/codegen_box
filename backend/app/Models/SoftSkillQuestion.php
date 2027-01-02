<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SoftSkillQuestion extends Model
{
    public const CATEGORY_APTITUDE = 'aptitude';

    public const CATEGORY_REASONING = 'reasoning';

    public const CATEGORY_ENGLISH = 'english';

    public const CATEGORY_SITUATIONAL = 'situational';

    public const CATEGORIES = [
        self::CATEGORY_APTITUDE,
        self::CATEGORY_REASONING,
        self::CATEGORY_ENGLISH,
        self::CATEGORY_SITUATIONAL,
    ];

    public const DIFFICULTY_EASY = 'easy';

    public const DIFFICULTY_MEDIUM = 'medium';

    public const DIFFICULTY_HARD = 'hard';

    public const DIFFICULTIES = [self::DIFFICULTY_EASY, self::DIFFICULTY_MEDIUM, self::DIFFICULTY_HARD];

    public const SOURCE_BANK = 'bank';

    public const SOURCE_TEMPLATE_UPLOAD = 'template_upload';

    public const SOURCE_AI_GENERATED = 'ai_generated';

    public const SOURCE_MANUAL = 'manual';

    protected $fillable = [
        'category',
        'difficulty',
        'question_text',
        'options',
        'correct_index',
        'explanation',
        'is_active',
        'source_origin',
        'upload_batch_id',
        'created_by',
        'created_by_college_id',
    ];

    protected function casts(): array
    {
        return [
            'options' => 'array',
            'correct_index' => 'integer',
            'is_active' => 'boolean',
            'upload_batch_id' => 'integer',
            'created_by_college_id' => 'integer',
        ];
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function uploadBatch(): BelongsTo
    {
        return $this->belongsTo(QuestionUploadBatch::class, 'upload_batch_id');
    }

    public function createdByCollege(): BelongsTo
    {
        return $this->belongsTo(College::class, 'created_by_college_id');
    }

    public function assessmentQuestions(): HasMany
    {
        return $this->hasMany(SoftSkillAssessmentQuestion::class);
    }

    /** @return array<string, mixed>|null */
    public function provenanceTag(): ?array
    {
        $batch = $this->relationLoaded('uploadBatch') ? $this->uploadBatch : null;
        if ($batch) {
            return $batch->attributionTag();
        }

        $college = $this->relationLoaded('createdByCollege') ? $this->createdByCollege : null;
        $creator = $this->relationLoaded('createdBy') ? $this->createdBy : null;

        if ($this->source_origin === self::SOURCE_TEMPLATE_UPLOAD || $college !== null) {
            return QuestionUploadBatch::formatAttribution(
                $college,
                $creator,
                $creator?->role,
                $this->upload_batch_id
            );
        }

        return null;
    }

    /** Never expose correct_index/explanation before the student has answered — see SoftSkillController's answer-stripped payloads. */
    public function toUnansweredPayload(): array
    {
        return [
            'id' => $this->id,
            'category' => $this->category,
            'question_text' => $this->question_text,
            'options' => $this->options,
        ];
    }
}
