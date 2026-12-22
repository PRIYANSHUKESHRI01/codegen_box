<?php

namespace App\Support;

use App\Models\User;
use App\Services\IssuedCredentialVault;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Prepares (or reuses) a student's temporary login password before dispatching
 * or sending their credentials email.
 */
class CredentialPasswordPreparer
{
    public static function prepare(User $student, ?User $actor = null): string
    {
        $vault = app(IssuedCredentialVault::class);

        if ($student->must_change_password) {
            $peek = $vault->peek($student, recordReveal: false);
            if ($peek['state'] === IssuedCredentialVault::STATE_VIEWABLE && is_string($peek['password']) && $peek['password'] !== '') {
                $updates = [];
                if ($student->credentials_email_sent_at !== null) {
                    $updates['credentials_email_sent_at'] = null;
                }
                if (User::hasImportTrackingColumns() && $student->credentials_email_error !== null) {
                    $updates['credentials_email_error'] = null;
                }
                if ($updates !== []) {
                    $student->forceFill($updates)->save();
                }

                return $peek['password'];
            }
        }

        $plain = Str::password(12);

        DB::transaction(function () use ($student, $plain, $actor, $vault) {
            $updates = [
                'password' => Hash::make($plain),
                'must_change_password' => true,
                'credentials_email_sent_at' => null,
            ];
            if (User::hasImportTrackingColumns()) {
                $updates['credentials_email_error'] = null;
            }
            $student->forceFill($updates)->save();
            $student->tokens()->delete();
            $vault->keep($student, $plain, 'reset', $actor);
        });

        return $plain;
    }
}
