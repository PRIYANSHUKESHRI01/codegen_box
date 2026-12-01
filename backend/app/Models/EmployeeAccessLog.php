<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeAccessLog extends Model
{
    public $timestamps = false;

    public const EVENT_LOGIN_ALLOWED_OFFICE = 'login_allowed_office';

    public const EVENT_LOGIN_ALLOWED_WFH = 'login_allowed_wfh';

    public const EVENT_LOGIN_ALLOWED_CUSTOM_IP = 'login_allowed_custom_ip';

    public const EVENT_LOGIN_DENIED_IP = 'login_denied_ip';

    public const EVENT_SESSION_REVOKED_IP = 'session_revoked_ip';

    public const EVENT_POLICY_CHANGED = 'policy_changed';

    public const EVENT_SESSIONS_REVOKED = 'sessions_revoked';

    protected $fillable = [
        'user_id',
        'email',
        'role',
        'event',
        'ip_address',
        'matched_network',
        'reason',
        'user_agent',
        'actor_id',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
