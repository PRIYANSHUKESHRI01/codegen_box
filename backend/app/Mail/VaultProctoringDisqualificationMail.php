<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

/**
 * Sent immediately when a Superadmin disqualifies a student from the Vault AI Interview
 * after reviewing dual-camera proctoring photographs and identifying suspicious activity.
 */
class VaultProctoringDisqualificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public string $reason,
        public ?string $stackName = null,
        public ?string $interviewTitle = null,
        public ?string $reviewedAtLabel = null,
        public ?string $customMessage = null,
    ) {}

    public function build(): self
    {
        $track = $this->stackName ?: 'Vault AI';
        $subject = "Disqualification Notice: Unfair Means Detected in Your {$track} Interview";

        return $this->subject($subject)->view('emails.vault-proctoring-disqualification');
    }
}
