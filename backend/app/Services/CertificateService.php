<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Certificate;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

/**
 * Single authority for issuing, revoking, reinstating, and publicly verifying AptRun
 * certificates and APTUSR credentials.
 */
class CertificateService
{
    public static function normalizeCode(?string $raw): string
    {
        $clean = strtoupper(trim((string) $raw));

        return (string) preg_replace('/[\s\-]+/', '', $clean);
    }

    /**
     * Issue a new certificate to a platform user (linked by User model) or an external recipient.
     *
     * @param  array<string, mixed>  $data
     */
    public function issue(array $data, ?User $actor = null, ?User $recipient = null): Certificate
    {
        $issuedAt = isset($data['issued_at']) && $data['issued_at'] ? Carbon::parse((string) $data['issued_at']) : now();
        $expiresAt = isset($data['expires_at']) && $data['expires_at'] ? Carbon::parse((string) $data['expires_at']) : null;

        if ($expiresAt !== null && $expiresAt->lt($issuedAt)) {
            throw ValidationException::withMessages(['expires_at' => ['Expiry date cannot be earlier than the issue date.']]);
        }

        $customCode = isset($data['certificate_code']) ? self::normalizeCode((string) $data['certificate_code']) : '';
        if ($customCode !== '' && Certificate::query()->where('certificate_code', $customCode)->exists()) {
            throw ValidationException::withMessages(['certificate_code' => ["Certificate ID {$customCode} is already in use."]]);
        }

        $code = $customCode !== '' ? $customCode : Certificate::generateCode($issuedAt);

        if ($recipient !== null) {
            $recipient->loadMissing('college:id,name');
        }

        $recipientName = trim((string) ($data['recipient_name'] ?? $recipient?->name ?? ''));
        if ($recipientName === '') {
            throw ValidationException::withMessages(['recipient_name' => ['Recipient name is required.']]);
        }

        $hasMilestoneCol = Schema::hasColumn('certificates', 'milestone_key');
        $hasTemplateCol = Schema::hasColumn('certificates', 'template_id');
        $hasTechStackCol = Schema::hasColumn('certificates', 'tech_stack');

        $payload = [
            'certificate_code' => $code,
            'user_id' => $recipient?->id,
            'college_id' => $recipient?->college_id ?? ($data['college_id'] ?? null),
            'recipient_name' => $recipientName,
            'recipient_email' => $data['recipient_email'] ?? $recipient?->email,
            'recipient_aptrun_id' => $recipient?->aptrun_id ?: ($data['recipient_aptrun_id'] ?? null),
            'college_name' => $data['college_name'] ?? $recipient?->college?->name,
            'category' => (string) $data['category'],
            'title' => trim((string) $data['title']),
            'description' => isset($data['description']) && trim((string) $data['description']) !== '' ? trim((string) $data['description']) : null,
            'program_name' => isset($data['program_name']) && trim((string) $data['program_name']) !== '' ? trim((string) $data['program_name']) : null,
            'grade_or_score' => isset($data['grade_or_score']) && trim((string) $data['grade_or_score']) !== '' ? trim((string) $data['grade_or_score']) : null,
            'issued_at' => $issuedAt->toDateString(),
            'expires_at' => $expiresAt?->toDateString(),
            'status' => Certificate::STATUS_ACTIVE,
            'issued_by' => $actor?->id,
            'meta' => $data['meta'] ?? null,
        ];

        if ($hasMilestoneCol && ! empty($data['milestone_key'])) {
            $payload['milestone_key'] = (string) $data['milestone_key'];
        }

        if ($hasTemplateCol && ! empty($data['template_id'])) {
            $payload['template_id'] = (int) $data['template_id'];
        }

        if ($hasTechStackCol && isset($data['tech_stack']) && trim((string) $data['tech_stack']) !== '') {
            $payload['tech_stack'] = trim((string) $data['tech_stack']);
        }

        $cert = Certificate::create($payload);

        if ($actor !== null) {
            ActivityLog::record($actor, 'Issued a certificate', 'Certificate', $cert->certificate_code, [
                'certificate_id' => $cert->id,
                'certificate_code' => $cert->certificate_code,
                'user_id' => $cert->user_id,
                'recipient_name' => $cert->recipient_name,
                'category' => $cert->category,
                'title' => $cert->title,
            ]);
        }

        if (($data['notify'] ?? true) !== false) {
            app(CertificateMilestoneService::class)->deliverNotificationAndEmail($cert, $recipient);
        }

        return $cert;
    }

    public function revoke(Certificate $certificate, string $reason, User $actor): Certificate
    {
        $certificate->forceFill([
            'status' => Certificate::STATUS_REVOKED,
            'revoked_at' => now(),
            'revoked_reason' => trim($reason),
        ])->save();

        ActivityLog::record($actor, 'Revoked a certificate', 'Certificate', $certificate->certificate_code, [
            'certificate_id' => $certificate->id,
            'reason' => trim($reason),
        ]);

        return $certificate->fresh();
    }

    public function reinstate(Certificate $certificate, User $actor): Certificate
    {
        $certificate->forceFill([
            'status' => Certificate::STATUS_ACTIVE,
            'revoked_at' => null,
            'revoked_reason' => null,
        ])->save();

        ActivityLog::record($actor, 'Reinstated a certificate', 'Certificate', $certificate->certificate_code, [
            'certificate_id' => $certificate->id,
        ]);

        return $certificate->fresh();
    }

    /**
     * Public verification lookup by Certificate ID (`APTCERT...`) or AptRun User ID (`APTUSR...`).
     * Never exposes private contact details.
     *
     * @return array<string, mixed>
     */
    public function verify(string $rawQuery): array
    {
        $code = self::normalizeCode($rawQuery);

        if ($code === '') {
            return [
                'found' => false,
                'kind' => 'empty',
                'message' => 'Enter a Certificate ID (e.g. APTCERT26...) or AptRun User ID (e.g. APTUSR260001).',
            ];
        }

        if (Schema::hasTable('certificates')) {
            $cert = Certificate::query()->where('certificate_code', $code)->first();
            if ($cert !== null) {
                return [
                    'found' => true,
                    'kind' => 'certificate',
                    'verified' => $cert->effectiveStatus() === 'verified',
                    'certificate' => $cert->publicPayload(),
                ];
            }
        }

        if (User::hasAptrunIdColumn()) {
            $holder = User::query()
                ->with('college:id,name')
                ->where('aptrun_id', $code)
                ->first();

            if ($holder !== null) {
                $certs = Schema::hasTable('certificates')
                    ? Certificate::query()
                        ->where(function ($q) use ($holder) {
                            $q->where('user_id', $holder->id)
                                ->orWhere('recipient_aptrun_id', $holder->aptrun_id);
                        })
                        ->orderByDesc('issued_at')
                        ->orderByDesc('id')
                        ->get()
                        ->map->publicPayload()
                        ->values()
                        ->all()
                    : [];

                return [
                    'found' => true,
                    'kind' => 'user',
                    'holder' => [
                        'name' => $holder->name,
                        'aptrun_id' => $holder->aptrun_id,
                        'college_name' => $holder->college?->name,
                        'member_since_year' => $holder->created_at?->format('Y'),
                    ],
                    'certificates' => $certs,
                ];
            }
        }

        return [
            'found' => false,
            'kind' => 'not_found',
            'query' => $code,
            'message' => "No certificate or AptRun ID matched “{$rawQuery}”. Please double-check the ID and try again.",
        ];
    }
}
