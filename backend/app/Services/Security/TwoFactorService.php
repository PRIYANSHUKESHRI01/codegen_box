<?php

namespace App\Services\Security;

use App\Jobs\SendTwoFactorCodeEmail;
use App\Models\AuthEvent;
use App\Models\TwoFactorChallenge;
use App\Models\User;
use App\Services\Activity\AuthEventRecorder;
use App\Support\SingleMail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class TwoFactorService
{
    public const CODE_TTL_MINUTES = 10;

    public const MAX_ATTEMPTS = 5;

    public const RESEND_COOLDOWN_SECONDS = 30;

    public const INVALID_CODE_MESSAGE = 'The verification code is invalid or has expired. Please sign in again.';

    /**
     * Issue a single-use 2FA email OTP challenge for an eligible internal employee.
     *
     * @param  array<string, mixed>  $clientTelemetry
     * @return array{challenge_token: string, masked_email: string, expires_in_seconds: int}
     */
    public function issueChallenge(User $user, Request $request, ?string $portal = null, array $clientTelemetry = []): array
    {
        // Invalidate any prior pending challenges for this employee before issuing a fresh one.
        TwoFactorChallenge::where('user_id', $user->id)
            ->whereNull('consumed_at')
            ->update(['consumed_at' => now()]);

        $rawToken = Str::random(64);
        $code = (string) random_int(100000, 999999);

        TwoFactorChallenge::create([
            'user_id' => $user->id,
            'challenge_token_hash' => hash('sha256', $rawToken),
            'code_hash' => Hash::make($code),
            'attempts' => 0,
            'portal' => $portal,
            'client_telemetry' => $clientTelemetry !== [] ? $clientTelemetry : null,
            'ip_address' => $request->ip(),
            'last_sent_at' => now(),
            'expires_at' => now()->addMinutes(self::CODE_TTL_MINUTES),
        ]);

        SingleMail::afterResponse(new SendTwoFactorCodeEmail($user->id, $code, self::CODE_TTL_MINUTES));
        app(AuthEventRecorder::class)->record(AuthEvent::OTP_REQUESTED, $user, $request, null, 'two_factor', $portal);

        return [
            'challenge_token' => $rawToken,
            'masked_email' => $this->maskEmail($user->email),
            'expires_in_seconds' => self::CODE_TTL_MINUTES * 60,
        ];
    }

    public function verifyChallenge(string $rawToken, string $code): TwoFactorChallenge
    {
        $challenge = TwoFactorChallenge::with('user')
            ->where('challenge_token_hash', hash('sha256', $rawToken))
            ->active()
            ->first();

        if (! $challenge || ! $challenge->user || $challenge->attempts >= self::MAX_ATTEMPTS) {
            throw ValidationException::withMessages([
                'code' => [self::INVALID_CODE_MESSAGE],
            ]);
        }

        if (! Hash::check(trim($code), $challenge->code_hash)) {
            $challenge->increment('attempts');

            if ($challenge->attempts >= self::MAX_ATTEMPTS) {
                $challenge->forceFill(['consumed_at' => now()])->save();
                throw ValidationException::withMessages([
                    'code' => ['Too many incorrect attempts. Please sign in again to get a new code.'],
                ]);
            }

            throw ValidationException::withMessages([
                'code' => ['Incorrect 6-digit verification code. Please check your email and try again.'],
            ]);
        }

        $challenge->forceFill(['consumed_at' => now()])->save();

        return $challenge;
    }

    /**
     * Rotate and resend the 6-digit 2FA OTP for an active unconsumed challenge.
     *
     * @return array{masked_email: string, expires_in_seconds: int}
     */
    public function resendChallenge(string $rawToken, Request $request): array
    {
        $challenge = TwoFactorChallenge::with('user')
            ->where('challenge_token_hash', hash('sha256', $rawToken))
            ->active()
            ->first();

        if (! $challenge || ! $challenge->user || $challenge->attempts >= self::MAX_ATTEMPTS) {
            throw ValidationException::withMessages([
                'challenge_token' => ['Your sign-in challenge has expired. Please enter your email and password again.'],
            ]);
        }

        if ($challenge->last_sent_at && $challenge->last_sent_at->gt(now()->subSeconds(self::RESEND_COOLDOWN_SECONDS))) {
            $wait = self::RESEND_COOLDOWN_SECONDS - (int) $challenge->last_sent_at->diffInSeconds(now());
            throw ValidationException::withMessages([
                'challenge_token' => ["Please wait {$wait}s before requesting another verification code."],
            ]);
        }

        $code = (string) random_int(100000, 999999);
        $challenge->forceFill([
            'code_hash' => Hash::make($code),
            'attempts' => 0,
            'last_sent_at' => now(),
            'expires_at' => now()->addMinutes(self::CODE_TTL_MINUTES),
        ])->save();

        SingleMail::afterResponse(new SendTwoFactorCodeEmail($challenge->user->id, $code, self::CODE_TTL_MINUTES));
        app(AuthEventRecorder::class)->record(AuthEvent::OTP_REQUESTED, $challenge->user, $request, null, 'two_factor_resend', $challenge->portal);

        return [
            'masked_email' => $this->maskEmail($challenge->user->email),
            'expires_in_seconds' => self::CODE_TTL_MINUTES * 60,
        ];
    }

    public function maskEmail(string $email): string
    {
        $parts = explode('@', $email, 2);
        if (count($parts) !== 2) {
            return '***';
        }
        [$local, $domain] = $parts;
        $prefix = mb_substr($local, 0, min(2, mb_strlen($local)));

        return "{$prefix}***@{$domain}";
    }
}
