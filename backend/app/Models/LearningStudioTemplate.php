<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LearningStudioTemplate extends Model
{
    protected $fillable = [
        'slug',
        'title',
        'tagline',
        'category',
        'mode',
        'icon',
        'color_tone',
        'system_instruction',
        'starter_prompt',
        'suggested_prompts',
        'default_model',
        'default_temperature',
        'default_thinking_level',
        'is_featured',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'suggested_prompts' => 'array',
            'default_temperature' => 'float',
            'is_featured' => 'boolean',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }
}
