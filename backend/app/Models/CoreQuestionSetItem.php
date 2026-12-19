<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CoreQuestionSetItem extends Model
{
    protected $fillable = [
        'core_question_set_id',
        'core_question_id',
        'position',
    ];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
        ];
    }

    public function set(): BelongsTo
    {
        return $this->belongsTo(CoreQuestionSet::class, 'core_question_set_id');
    }

    public function question(): BelongsTo
    {
        return $this->belongsTo(CoreQuestion::class, 'core_question_id');
    }
}
