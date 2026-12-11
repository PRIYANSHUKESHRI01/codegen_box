<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class CampusDrive extends Model
{
    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_PUBLISHED,
        self::STATUS_COMPLETED,
        self::STATUS_CANCELLED,
    ];

    protected $fillable = [
        'slug',
        'title',
        'description',
        'college_id',
        'company_name',
        'department_codes',
        'branch_codes',
        'study_years',
        'status',
        'starts_at',
        'registration_starts_at',
        'registration_ends_at',
        'ends_at',
        'published_at',
        'passing_marks',
        'enforce_round_sequence',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'department_codes' => 'array',
            'branch_codes' => 'array',
            'study_years' => 'array',
            'starts_at' => 'datetime',
            'registration_starts_at' => 'datetime',
            'registration_ends_at' => 'datetime',
            'ends_at' => 'datetime',
            'published_at' => 'datetime',
            'passing_marks' => 'float',
            'enforce_round_sequence' => 'boolean',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function college(): BelongsTo
    {
        return $this->belongsTo(College::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function rounds(): HasMany
    {
        return $this->hasMany(CampusDriveRound::class)->orderBy('round_number');
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(CampusDriveRoundAssignment::class);
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(CampusDriveRegistration::class);
    }

    public const REGISTRATION_OPEN = 'open';

    public const REGISTRATION_UPCOMING = 'upcoming';

    public const REGISTRATION_CLOSED = 'closed';

    public function registrationStatus(): string
    {
        if ($this->status !== self::STATUS_PUBLISHED || $this->hasEnded()) {
            return self::REGISTRATION_CLOSED;
        }

        $now = now();
        $deadline = $this->registration_ends_at ?? $this->ends_at;
        if ($deadline !== null && $now->gte($deadline)) {
            return self::REGISTRATION_CLOSED;
        }

        if ($this->registration_starts_at !== null && $now->lt($this->registration_starts_at)) {
            return self::REGISTRATION_UPCOMING;
        }

        return self::REGISTRATION_OPEN;
    }

    public function isRegistrationOpen(): bool
    {
        return $this->registrationStatus() === self::REGISTRATION_OPEN;
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }

    public function hasEnded(): bool
    {
        if (in_array($this->status, [self::STATUS_COMPLETED, self::STATUS_CANCELLED], true)) {
            return true;
        }

        return $this->ends_at !== null && now()->gte($this->ends_at);
    }

    public function isActiveWindow(): bool
    {
        if ($this->status !== self::STATUS_PUBLISHED || $this->hasEnded()) {
            return false;
        }

        if ($this->starts_at !== null && now()->lt($this->starts_at)) {
            return false;
        }

        return true;
    }

    public static function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'campus-drive';
        $slug = $base;
        $suffix = 1;

        while (self::where('slug', $slug)->exists()) {
            $suffix++;
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
