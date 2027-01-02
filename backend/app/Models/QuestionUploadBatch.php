<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * Audit & attachment record for every template upload (Soft Skills MCQs or SQL
 * problems) submitted by a College TPO or SuperAdmin/Platform Ops.
 *
 * The uploaded questions themselves live permanently in `soft_skill_questions`
 * or `problems` so the shared AptRun question bank grows on every upload; this
 * batch record lets schedulers attach an entire upload to a contest in one
 * click and inspect provenance.
 */
class QuestionUploadBatch extends Model
{
    public const FORMAT_SOFT_SKILLS = 'soft_skills';

    public const FORMAT_SQL = 'sql';

    public const FORMATS = [
        self::FORMAT_SOFT_SKILLS,
        self::FORMAT_SQL,
    ];

    public const TRACK_COMBINED = 'combined';

    public const TRACK_APTITUDE = 'aptitude';

    public const TRACK_REASONING = 'reasoning';

    public const TRACK_ENGLISH = 'english';

    public const TRACK_SITUATIONAL = 'situational';

    public const TRACK_SQL = 'sql';

    public const TRACKS = [
        self::TRACK_COMBINED,
        self::TRACK_APTITUDE,
        self::TRACK_REASONING,
        self::TRACK_ENGLISH,
        self::TRACK_SITUATIONAL,
        self::TRACK_SQL,
    ];

    protected $fillable = [
        'uuid',
        'title',
        'contest_format',
        'track',
        'original_filename',
        'file_format',
        'total_rows',
        'saved_count',
        'duplicate_count',
        'error_count',
        'question_ids',
        'uploaded_by',
        'college_id',
        'uploader_role',
    ];

    protected function casts(): array
    {
        return [
            'total_rows' => 'integer',
            'saved_count' => 'integer',
            'duplicate_count' => 'integer',
            'error_count' => 'integer',
            'question_ids' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $batch): void {
            if (empty($batch->uuid)) {
                $batch->uuid = (string) Str::uuid();
            }
        });
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function college(): BelongsTo
    {
        return $this->belongsTo(College::class, 'college_id');
    }

    /**
     * Standardized college + TPO provenance tag attached to uploaded questions
     * and auto-published Question Sets in the shared AptRun library.
     *
     * @return array<string, mixed>|null
     */
    public static function formatAttribution(
        ?College $college,
        ?User $uploader,
        ?string $role = null,
        ?int $batchId = null,
        ?string $batchTitle = null
    ): ?array {
        if ($college === null && $uploader === null) {
            return null;
        }

        $userName = trim((string) ($uploader?->name ?? '')) ?: 'Staff';
        $resolvedRole = $role ?? $uploader?->role;
        $collegeLabel = $college ? (trim((string) $college->name) ?: trim((string) $college->short_code)) : '';

        $label = $collegeLabel !== ''
            ? "Uploaded by {$collegeLabel} · TPO: {$userName}"
            : "Uploaded by AptRun Team · {$userName}";

        return [
            'batch_id' => $batchId,
            'batch_title' => $batchTitle,
            'user_name' => $userName,
            'uploader_role' => $resolvedRole,
            'college_id' => $college?->id,
            'college_name' => $college?->name,
            'college_short_code' => $college?->short_code,
            'label' => $label,
        ];
    }

    /** @return array<string, mixed>|null */
    public function attributionTag(): ?array
    {
        return self::formatAttribution(
            $this->college,
            $this->uploader,
            $this->uploader_role,
            $this->id,
            $this->title
        );
    }
}
