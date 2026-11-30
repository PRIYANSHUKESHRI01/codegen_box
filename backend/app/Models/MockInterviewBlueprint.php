<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Reusable campus placement mock interview presets shown to TPOs inside the
 * Mock AI Interview creation studio so common rounds (Full-Stack, Backend,
 * CS Core, Data Analytics, HR, ECE, Mechanical) populate in one click.
 */
class MockInterviewBlueprint extends Model
{
    protected $fillable = [
        'slug',
        'title',
        'description',
        'role_title',
        'tech_stack',
        'difficulty',
        'categories',
        'question_count',
        'duration_seconds',
        'discipline',
        'prompt_hint',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'tech_stack' => 'array',
            'categories' => 'array',
            'question_count' => 'integer',
            'duration_seconds' => 'integer',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
