<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Tracks a student's interactive practice attempt on a Company PYQ question (inline or proctored sitting). */
class CompanyPrepPracticeAttempt extends Model
{
    public const MODE_INLINE = 'inline';

    public const MODE_PROCTORED = 'proctored';

    protected $fillable = [
        'user_id',
        'company_prep_question_id',
        'study_sitting_id',
        'mode',
        'selected_option',
        'response_text',
        'is_correct',
        'meta',
        'practiced_at',
    ];

    protected function casts(): array
    {
        return [
            'is_correct' => 'boolean',
            'meta' => 'array',
            'practiced_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function question(): BelongsTo
    {
        return $this->belongsTo(CompanyPrepQuestion::class, 'company_prep_question_id');
    }
}
