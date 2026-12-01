<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Reusable RBAC access templates displayed in Superadmin → AptRun Staff
 * so non-superadmin employees can be granted targeted permissions (e.g.
 * Data Visualizer read-only analytics, Senior Staff 90% ops + Superadmin
 * Read-Only views) in one click.
 */
class StaffRoleTemplate extends Model
{
    protected $fillable = [
        'slug',
        'name',
        'description',
        'role',
        'is_read_only',
        'permissions',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'permissions' => 'array',
            'is_read_only' => 'boolean',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
