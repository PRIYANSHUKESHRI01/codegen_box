<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

class Certificate extends Model
{
    public const STATUS_ACTIVE = 'active';

    public const STATUS_REVOKED = 'revoked';

    public const CATEGORY_HACKATHON = 'hackathon';

    public const CATEGORY_LAUNCHPAD = 'launchpad';

    public const CATEGORY_VAULT = 'vault';

    public const CATEGORY_COURSE = 'course';

    public const CATEGORY_PROJECT = 'project';

    public const CATEGORY_CONTEST = 'contest';

    public const CATEGORY_ACHIEVEMENT = 'achievement';

    public const CATEGORIES = [
        self::CATEGORY_HACKATHON => 'Hackathon',
        self::CATEGORY_LAUNCHPAD => 'Launchpad Program',
        self::CATEGORY_VAULT => 'Mellow Vault Readiness',
        self::CATEGORY_COURSE => 'Course & Skill Track',
        self::CATEGORY_PROJECT => 'Project Lab',
        self::CATEGORY_CONTEST => 'Coding Contest',
        self::CATEGORY_ACHIEVEMENT => 'Special Recognition',
    ];

    /** Unambiguous uppercase characters (excludes 0/O, 1/I/L) so HR/employers never misread an ID. */
    private const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    protected $fillable = [
        'certificate_code',
        'milestone_key',
        'template_id',
        'user_id',
        'college_id',
        'recipient_name',
        'recipient_email',
        'recipient_aptrun_id',
        'college_name',
        'category',
        'title',
        'description',
        'program_name',
        'tech_stack',
        'grade_or_score',
        'issued_at',
        'expires_at',
        'status',
        'revoked_at',
        'revoked_reason',
        'issued_by',
        'notified_at',
        'emailed_at',
        'meta',
    ];

    protected function casts(): array
    {
        return [
            'issued_at' => 'date',
            'expires_at' => 'date',
            'revoked_at' => 'datetime',
            'notified_at' => 'datetime',
            'emailed_at' => 'datetime',
            'meta' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function college(): BelongsTo
    {
        return $this->belongsTo(College::class);
    }

    public function issuer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'issued_by');
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(CertificateTemplate::class, 'template_id');
    }

    /** Generates a unique, non-enumerable Certificate ID such as APTCERT26K7M4P9. */
    public static function generateCode(mixed $issuedAt = null): string
    {
        $year = $issuedAt ? Carbon::parse($issuedAt)->format('y') : now()->format('y');
        $alphabet = self::CODE_ALPHABET;
        $maxIdx = strlen($alphabet) - 1;

        for ($attempt = 0; $attempt < 10; $attempt++) {
            $suffix = '';
            for ($i = 0; $i < 6; $i++) {
                $suffix .= $alphabet[random_int(0, $maxIdx)];
            }
            $candidate = 'APTCERT'.$year.$suffix;

            if (! self::query()->where('certificate_code', $candidate)->exists()) {
                return $candidate;
            }
        }

        return 'APTCERT'.$year.strtoupper(bin2hex(random_bytes(4)));
    }

    public function categoryLabel(): string
    {
        return self::CATEGORIES[$this->category] ?? ucfirst((string) $this->category);
    }

    /** 'verified' | 'revoked' | 'expired' */
    public function effectiveStatus(): string
    {
        if ($this->status === self::STATUS_REVOKED) {
            return 'revoked';
        }

        if ($this->expires_at !== null && $this->expires_at->isPast()) {
            return 'expired';
        }

        return 'verified';
    }

    /**
     * Public verification payload for employers / HR. Deliberately omits private contact PII
     * (email, phone, roll number) so sharing a verify link never leaks personal contact details.
     *
     * @return array<string, mixed>
     */
    public function publicPayload(): array
    {
        return [
            'certificate_code' => $this->certificate_code,
            'status' => $this->effectiveStatus(),
            'category' => $this->category,
            'category_label' => $this->categoryLabel(),
            'title' => $this->title,
            'description' => $this->description,
            'program_name' => $this->program_name,
            'tech_stack' => $this->tech_stack,
            'grade_or_score' => $this->grade_or_score,
            'recipient_name' => $this->recipient_name,
            'recipient_aptrun_id' => $this->recipient_aptrun_id,
            'college_name' => $this->college_name,
            'issued_at' => $this->issued_at?->toDateString(),
            'expires_at' => $this->expires_at?->toDateString(),
            'revoked_at' => $this->revoked_at?->toIso8601String(),
            'revoked_reason' => $this->status === self::STATUS_REVOKED ? $this->revoked_reason : null,
            'issuer' => 'AptRun · Mellow Vault',
        ];
    }

    /** @return array<string, mixed> */
    public function adminPayload(): array
    {
        return $this->publicPayload() + [
            'id' => $this->id,
            'milestone_key' => $this->milestone_key ?? null,
            'template_id' => $this->template_id ?? null,
            'user_id' => $this->user_id,
            'college_id' => $this->college_id,
            'recipient_email' => $this->recipient_email,
            'issued_by_name' => $this->relationLoaded('issuer') ? $this->issuer?->name : null,
            'notified_at' => $this->notified_at?->toIso8601String(),
            'emailed_at' => $this->emailed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
