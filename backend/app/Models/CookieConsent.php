<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CookieConsent extends Model
{
    public const ACTIONS = ['accept_all', 'reject_all', 'custom', 'gpc_auto', 'withdraw'];

    public const SOURCES = ['banner', 'preferences_modal', 'footer_link', 'settings', 'gpc_signal'];

    protected $fillable = [
        'receipt_id',
        'visitor_id',
        'user_id',
        'policy_version',
        'action',
        'necessary',
        'functional',
        'analytics',
        'marketing',
        'gpc_detected',
        'dnt_detected',
        'source',
        'page_path',
        'ip_hash',
        'user_agent',
        'consented_at',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'necessary' => 'boolean',
            'functional' => 'boolean',
            'analytics' => 'boolean',
            'marketing' => 'boolean',
            'gpc_detected' => 'boolean',
            'dnt_detected' => 'boolean',
            'consented_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return array<string, mixed> */
    public function receiptPayload(): array
    {
        return [
            'receipt_id' => $this->receipt_id,
            'visitor_id' => $this->visitor_id,
            'policy_version' => $this->policy_version,
            'action' => $this->action,
            'categories' => [
                'necessary' => true,
                'functional' => (bool) $this->functional,
                'analytics' => (bool) $this->analytics,
                'marketing' => (bool) $this->marketing,
            ],
            'gpc_detected' => (bool) $this->gpc_detected,
            'dnt_detected' => (bool) $this->dnt_detected,
            'source' => $this->source,
            'consented_at' => $this->consented_at?->toIso8601String(),
            'expires_at' => $this->expires_at?->toIso8601String(),
        ];
    }
}
