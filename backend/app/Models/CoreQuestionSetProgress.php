<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CoreQuestionSetProgress extends Model
{
    protected $table = 'core_question_set_progress';

    protected $fillable = [
        'user_id',
        'core_question_set_id',
        'current_run',
        'completed_runs',
        'last_score_percent',
        'best_score_percent',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'current_run' => 'integer',
            'completed_runs' => 'integer',
            'last_score_percent' => 'float',
            'best_score_percent' => 'float',
            'completed_at' => 'datetime',
        ];
    }

    public function set(): BelongsTo
    {
        return $this->belongsTo(CoreQuestionSet::class, 'core_question_set_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
