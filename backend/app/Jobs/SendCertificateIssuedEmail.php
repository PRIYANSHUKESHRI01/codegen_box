<?php

namespace App\Jobs;

use App\Mail\CertificateIssuedMail;
use App\Models\Certificate;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\Middleware\RateLimited;
use Illuminate\Support\Facades\Mail;

/**
 * Delivers an official CertificateIssuedMail (with attached A4 PDF + verify link)
 * via SingleMail::afterResponse so the Superadmin "Issue Certificate" click returns
 * instantaneously while still guaranteeing email delivery without requiring a queue worker.
 */
class SendCertificateIssuedEmail implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 3;

    public function __construct(
        public int $certificateId,
    ) {}

    public function backoff(): array
    {
        return [10, 30, 60];
    }

    public function middleware(): array
    {
        return [new RateLimited('transactional-emails')];
    }

    public function handle(): void
    {
        $cert = Certificate::query()->find($this->certificateId);
        if (! $cert || $cert->status !== Certificate::STATUS_ACTIVE || $cert->emailed_at !== null) {
            return;
        }

        $recipient = $cert->user_id ? User::query()->find($cert->user_id) : null;
        if ($recipient && $recipient->is_blocked) {
            return;
        }

        $emailAddress = $recipient?->email ?? $cert->recipient_email;
        if (empty($emailAddress) || ! filter_var($emailAddress, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        Mail::to($emailAddress)->send(
            new CertificateIssuedMail($cert, $cert->recipient_name)
        );

        $cert->forceFill(['emailed_at' => now()])->saveQuietly();
    }
}
