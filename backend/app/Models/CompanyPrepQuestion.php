<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CompanyPrepQuestion extends Model
{
    use HasFactory;

    public const CATEGORIES = [
        'Aptitude',
        'Coding',
        'Technical',
        'System Design',
        'HR',
        'Behavioral',
    ];

    protected $fillable = [
        'company_id',
        'asked_year',
        'set_number',
        'set_label',
        'category',
        'round_name',
        'problem_slug',
        'question',
        'answer_notes',
        'display_order',
    ];

    protected $casts = [
        'asked_year' => 'integer',
        'set_number' => 'integer',
        'display_order' => 'integer',
    ];

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function practiceAttempts(): HasMany
    {
        return $this->hasMany(CompanyPrepPracticeAttempt::class);
    }
}
