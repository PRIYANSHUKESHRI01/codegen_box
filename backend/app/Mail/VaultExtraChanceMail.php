<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

/**
 * Sent when a Superadmin reinstates a disqualified/locked candidate and grants
 * them +1 extra Vault AI Interview access chance.
 */
class VaultExtraChanceMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public int $totalExtraStacks,
        public ?string $stackName = null,
        public ?string $customNote = null,
    ) {}

    public function build(): self
    {
        $siteUrl = rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/');

        return $this->subject('Good News! Your Vault AI Interview Re-Access & +1 Extra Chance Are Unlocked')
            ->view('emails.vault-extra-chance', [
                'user' => $this->user,
                'totalExtraStacks' => $this->totalExtraStacks,
                'stackName' => $this->stackName,
                'customNote' => $this->customNote,
                'interviewUrl' => $siteUrl.'/dashboard/vault-interviews',
            ]);
    }
}
