<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CoreQuestionSet extends Model
{
    protected $fillable = [
        'subject_id',
        'set_number',
        'title',
        'focus_topic',
        'difficulty',
        'estimated_minutes',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'set_number' => 'integer',
            'estimated_minutes' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(CoreSubject::class, 'subject_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(CoreQuestionSetItem::class, 'core_question_set_id')->orderBy('position');
    }

    public function questions(): BelongsToMany
    {
        return $this->belongsToMany(CoreQuestion::class, 'core_question_set_items', 'core_question_set_id', 'core_question_id')
            ->withPivot('position')
            ->orderBy('core_question_set_items.position');
    }

    public function progressRows(): HasMany
    {
        return $this->hasMany(CoreQuestionSetProgress::class, 'core_question_set_id');
    }
}
