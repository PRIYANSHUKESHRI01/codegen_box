<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class TwoFactorCodeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public string $code,
        public int $expiresMinutes = 10,
    ) {}

    public function build(): self
    {
        return $this->subject('Your AptRun Staff 2FA verification code')
            ->view('emails.two-factor-code');
    }
}
