<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LearningStudioMessage extends Model
{
    protected $fillable = [
        'thread_id',
        'role',
        'content',
        'structured_payload',
        'model_used',
        'thinking_summary',
        'input_tokens',
        'output_tokens',
        'latency_ms',
    ];

    protected function casts(): array
    {
        return [
            'structured_payload' => 'array',
            'input_tokens' => 'integer',
            'output_tokens' => 'integer',
            'latency_ms' => 'integer',
        ];
    }

    public function thread(): BelongsTo
    {
        return $this->belongsTo(LearningStudioThread::class, 'thread_id');
    }
}
