<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Queue\SerializesModels;

/**
 * Sent once when a Mellow Vault developer's `profile_complete` reaches >= 90%,
 * and every 12 hours (for up to 7 days) if they have not yet taken their Vault AI Interview.
 * Carries their resolved tech stack, benefits of achieving 100% employer-visible verified status,
 * full AptRun platform highlights, the AptRun Student User Guide PDF attachment, and a 1-click interview link.
 */
class VaultStackInterviewInviteMail extends Mailable
{
    use Queueable, SerializesModels;

    /** @param list<string> $roundTitles */
    public function __construct(
        public User $user,
        public int $profilePercent,
        public ?string $stackName,
        public ?string $rawHeading,
        public string $interviewUrl,
        public ?string $unsubscribeUrl = null,
        public ?string $roleTitle = null,
        public ?string $stackBlurb = null,
        public array $roundTitles = [],
        public int $reminderNumber = 0,
    ) {}

    public function build(): self
    {
        $track = $this->stackName ?: $this->rawHeading;

        if ($this->reminderNumber > 0) {
            $subject = $track
                ? "You're just 1 step away — your {$track} Vault AI Interview slot is waiting"
                : "You're just 1 step away — your Vault AI Interview slot is still waiting";
        } else {
            $subject = $track
                ? "Congratulations! You're shortlisted for the {$track} Vault AI Interview — 1 step away from 100%"
                : "Congratulations! You're shortlisted for your Vault AI Interview — 1 step away from 100%";
        }

        return $this->subject($subject)->view('emails.vault-stack-interview-invite');
    }

    /**
     * Attach the official AptRun Student User Guide PDF alongside every Vault AI Interview link email.
     *
     * @return list<Attachment>
     */
    public function attachments(): array
    {
        $candidates = [
            base_path('../AptRun-Student-User-Guide.pdf'),
            resource_path('guides/AptRun-Student-User-Guide.pdf'),
        ];

        foreach ($candidates as $path) {
            if (is_string($path) && is_file($path) && is_readable($path)) {
                return [
                    Attachment::fromPath($path)
                        ->as('AptRun-Student-User-Guide.pdf')
                        ->withMime('application/pdf'),
                ];
            }
        }

        return [];
    }
}
