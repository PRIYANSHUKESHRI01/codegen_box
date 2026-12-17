<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GeminiUsageLog extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'gemini_api_key_id',
        'model',
        'feature',
        'status_code',
        'success',
        'input_tokens',
        'audio_input_tokens',
        'output_tokens',
        'audio_output_tokens',
        'thinking_tokens',
        'cost_usd',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'gemini_api_key_id' => 'integer',
            'status_code' => 'integer',
            'success' => 'boolean',
            'input_tokens' => 'integer',
            'audio_input_tokens' => 'integer',
            'output_tokens' => 'integer',
            'audio_output_tokens' => 'integer',
            'thinking_tokens' => 'integer',
            'cost_usd' => 'float',
            'created_at' => 'datetime',
        ];
    }

    public function apiKey(): BelongsTo
    {
        return $this->belongsTo(GeminiApiKey::class, 'gemini_api_key_id');
    }
}
