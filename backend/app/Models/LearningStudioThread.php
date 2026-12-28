<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LearningStudioThread extends Model
{
    public const MODES = ['socratic', 'deep_dive', 'roleplay', 'flashcards', 'reviewer'];

    public const THINKING_LEVELS = ['low', 'medium', 'high'];

    public const RESPONSE_STYLES = ['guided', 'concise', 'eli5', 'exam_ready'];

    protected $fillable = [
        'user_id',
        'template_slug',
        'title',
        'mode',
        'model',
        'thinking_level',
        'temperature',
        'response_style',
        'system_instruction',
        'context_type',
        'context_ref_id',
        'context_title',
        'context_excerpt',
        'pinned',
        'last_message_at',
    ];

    protected function casts(): array
    {
        return [
            'temperature' => 'float',
            'pinned' => 'boolean',
            'last_message_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function messages(): HasMany
    {
        return $this->hasMany(LearningStudioMessage::class, 'thread_id')->orderBy('id');
    }
}
