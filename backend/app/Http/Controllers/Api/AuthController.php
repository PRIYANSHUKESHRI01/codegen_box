<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SendWelcomeEmail;
use App\Models\ActivityLog;
use App\Models\AuthEvent;
use App\Models\SuperadminLoginLog;
use App\Models\User;
use App\Services\Activity\AuthEventRecorder;
use App\Services\IssuedCredentialVault;
use App\Services\LifecycleMailService;
use App\Services\PasswordResetService;
use App\Services\Security\EmployeeNetworkPolicyService;
use App\Services\Security\SuperadminLoginTelemetryService;
use App\Services\Security\TwoFactorService;
use App\Services\Vault\MellowVaultUserSyncService;
use App\Support\SingleMail;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /** How stale users.last_seen_at may get before a session re-check refreshes it. */
    private const LAST_SEEN_THROTTLE_MINUTES = 10;

    /**
     * Public self-registration — always a personal, college-less ("Mellow
     * Direct") student account. Staff, TPO, and superadmin accounts are
     * provisioned by administrators (see AdminController) so a caller can
     * never grant themselves elevated access through this endpoint, and a
     * campus-affiliated college_id is only ever set by a TPO's roster
     * import or admin action — never by the registrant themselves, which
     * is why there's no college input accepted here at all.
     */
    public function register(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'handle' => ['nullable', 'string', 'max:64', 'alpha_dash', 'unique:users,handle'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'phone' => ['nullable', 'string', 'max:20'],
            'graduation_year' => ['nullable', 'integer', 'min:2000', 'max:2040'],
        ]);

        $handle = isset($validated['handle']) && trim((string) $validated['handle']) !== ''
            ? trim((string) $validated['handle'])
            : $this->generateUniqueHandle($validated['name']);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'handle' => $handle,
            'password' => Hash::make($validated['password']),
            'phone' => $validated['phone'] ?? null,
            'graduation_year' => $validated['graduation_year'] ?? null,
            'role' => User::ROLE_USER,
        ]);

        // Keep issued password copy so administrators can view it if needed
        app(IssuedCredentialVault::class)->keep($user, $validated['password'], 'created');

        // Automatically sync to Mellow Vault developer_details_tb
        try {
            app(MellowVaultUserSyncService::class)->syncUser($user, $validated['password'], [
                'phone' => $validated['phone'] ?? null,
            ]);
        } catch (\Throwable $e) {
            Log::warning('Mellow Vault auto-sync on registration failed: '.$e->getMessage());
        }

        SingleMail::afterResponse(new SendWelcomeEmail($user->id));

        $token = $user->createToken('auth')->plainTextToken;
        app(AuthEventRecorder::class)->recordSignInAndTouchUser($user, $request, 'register');

        return response()->json([
            'user' => $user->load(['college.collegeDepartments', 'company']),
            'token' => $token,
        ], 201);
    }

    private function generateUniqueHandle(string $name): string
    {
        $base = Str::slug($name, '_') ?: 'coder';
        $base = Str::limit($base, 54, '');

        do {
            $candidate = $base.'_'.Str::lower(Str::random(4));
        } while (User::where('handle', $candidate)->exists());

        return $candidate;
    }

    public function login(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            // Which tab of the sign-in page the visitor picked (see User::LOGIN_PORTALS). Optional so a caller that
            // doesn't have tabs keeps working; the page itself always sends it.
            'portal' => ['nullable', 'string', Rule::in(array_keys(User::LOGIN_PORTALS))],
            // Optional hardware/network telemetry from the browser (used for superadmin login security & laptop/IP binding).
            'device_telemetry' => ['nullable', 'array'],
        ]);

        $user = User::where('email', $validated['email'])->first();
        $portal = $validated['portal'] ?? null;
        $clientTelemetry = is_array($validated['device_telemetry'] ?? null) ? $validated['device_telemetry'] : [];
        $log = app(AuthEventRecorder::class);
        $saTelemetry = app(SuperadminLoginTelemetryService::class);
        $trackSuperadminSecurity = $user?->role === User::ROLE_SUPERADMIN || ($user === null && $portal === 'staff');

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            // Kept even when the address matched nobody, and when it matched somebody: a college that tried its demo login and
            // mistyped it is a very different story from one that never opened it.
            $log->record(AuthEvent::LOGIN_FAILED, $user, $request, $validated['email'], $user ? 'bad_password' : 'unknown_email', $portal);

            if ($trackSuperadminSecurity) {
                $saTelemetry->record(
                    SuperadminLoginLog::EVENT_LOGIN_FAILED,
                    $user,
                    $request,
                    $validated['email'],
                    $user ? 'bad_password' : 'unknown_email',
                    $portal,
                    null,
                    $clientTelemetry,
                );
            }

            throw ValidationException::withMessages([
                'email' => ['These credentials do not match our records.'],
            ]);
        }

        if ($user->is_blocked) {
            $log->record(AuthEvent::LOGIN_BLOCKED, $user, $request, null, 'blocked', $portal);

            if ($user->role === User::ROLE_SUPERADMIN) {
                $saTelemetry->record(
                    SuperadminLoginLog::EVENT_LOGIN_BLOCKED,
                    $user,
                    $request,
                    null,
                    'blocked',
                    $portal,
                    null,
                    $clientTelemetry,
                );
            }

            throw ValidationException::withMessages([
                'email' => ['This account has been blocked. Contact an administrator.'],
            ]);
        }

        // Only after the password is proven — telling a stranger which kind of account an address is would be a leak —
        // and before anything is issued: no token, and no one-time-password flow either, for the wrong tab.
        if ($portal !== null && ! $user->canSignInThrough($portal)) {
            $log->record(AuthEvent::LOGIN_FAILED, $user, $request, null, 'wrong_portal', $portal);

            throw ValidationException::withMessages(['email' => [$this->wrongPortalMessage($user, $portal)]]);
        }

        // Enforce Office WiFi vs Work-From-Home IP policy strictly for internal employees (admin_internal, admin_marketing).
        $networkEval = null;
        if ($user->isNetworkRestrictedEmployee()) {
            $networkPolicy = app(EmployeeNetworkPolicyService::class);
            $networkEval = $networkPolicy->evaluate($user, $request);

            if (! $networkEval['allowed']) {
                $networkPolicy->logEvent(
                    $user,
                    $networkEval['event'],
                    $request,
                    $networkEval['matched_network'],
                    $networkEval['reason']
                );
                $log->record(AuthEvent::LOGIN_BLOCKED, $user, $request, null, $networkEval['reason'], $portal);

                return response()->json([
                    'message' => $networkPolicy->denialMessage($networkEval['ip'], $networkEval['reason'], $user),
                    'code' => $networkEval['code'] ?? EmployeeNetworkPolicyService::CODE_OFFICE_WIFI_REQUIRED,
                ], 403);
            }
        }

        // Future-ready strict Laptop & IP allowlist enforcement for superadmin accounts (opt-in via enforce_trusted_login).
        if ($user->role === User::ROLE_SUPERADMIN && $user->enforce_trusted_login) {
            $matchedDevice = $saTelemetry->findMatchingTrustedDevice($user, $request, $clientTelemetry);

            if (! $matchedDevice) {
                $saTelemetry->record(
                    SuperadminLoginLog::EVENT_LOGIN_REJECTED_DEVICE_IP,
                    $user,
                    $request,
                    null,
                    'untrusted_device_or_ip',
                    $portal,
                    null,
                    $clientTelemetry,
                );

                throw ValidationException::withMessages([
                    'email' => ['Sign-in denied: this laptop or IP address is not authorized for this superadmin account.'],
                ]);
            }

            $matchedDevice->forceFill(['last_matched_at' => now()])->save();
        }

        // A password an admin generated on this account's behalf (manual
        // add, bulk import, TPO/staff/superadmin onboarding) is a one-time
        // credential proving "you received the welcome email," never a real
        // session key — no token is issued here. The frontend routes this
        // response into the same OTP-verified flow as Forgot Password (see
        // PasswordResetController/PasswordResetService, reused as-is) so the
        // account stays locked out of the dashboard until its owner proves
        // control of the inbox and sets their own permanent password.
        if ($user->must_change_password) {
            $log->record(AuthEvent::TEMP_PASSWORD, $user, $request, null, null, $portal);

            return response()->json([
                'must_change_password' => true,
                'email' => $user->email,
                'message' => 'This is a one-time password. Verify your email and set a new password to continue.',
            ]);
        }

        if ($user->requiresTwoFactor()) {
            $challenge = app(TwoFactorService::class)->issueChallenge($user, $request, $portal, $clientTelemetry);

            return response()->json([
                'two_factor_required' => true,
                'challenge_token' => $challenge['challenge_token'],
                'email' => $user->email,
                'masked_email' => $challenge['masked_email'],
                'expires_in_seconds' => $challenge['expires_in_seconds'],
                'message' => 'A 6-digit verification code has been sent to your email.',
            ]);
        }

        return $this->issueSessionForUser($user, $request, $portal, $networkEval, $clientTelemetry);
    }

    public function verifyTwoFactor(Request $request)
    {
        $validated = $request->validate([
            'challenge_token' => ['required', 'string', 'size:64'],
            'code' => ['required', 'string', 'regex:/^\d{6}$/'],
            'device_telemetry' => ['nullable', 'array'],
        ]);

        $challenge = app(TwoFactorService::class)->verifyChallenge($validated['challenge_token'], $validated['code']);
        $user = $challenge->user;

        if (! $user || $user->is_blocked) {
            throw ValidationException::withMessages([
                'code' => ['This account is no longer active. Contact an administrator.'],
            ]);
        }

        $networkEval = null;
        if ($user->isNetworkRestrictedEmployee()) {
            $networkPolicy = app(EmployeeNetworkPolicyService::class);
            $networkEval = $networkPolicy->evaluate($user, $request);

            if (! $networkEval['allowed']) {
                $networkPolicy->logEvent(
                    $user,
                    $networkEval['event'],
                    $request,
                    $networkEval['matched_network'],
                    $networkEval['reason']
                );
                app(AuthEventRecorder::class)->record(AuthEvent::LOGIN_BLOCKED, $user, $request, null, $networkEval['reason'], $challenge->portal);

                return response()->json([
                    'message' => $networkPolicy->denialMessage($networkEval['ip'], $networkEval['reason'], $user),
                    'code' => $networkEval['code'] ?? EmployeeNetworkPolicyService::CODE_OFFICE_WIFI_REQUIRED,
                ], 403);
            }
        }

        $clientTelemetry = is_array($validated['device_telemetry'] ?? null)
            ? $validated['device_telemetry']
            : (is_array($challenge->client_telemetry) ? $challenge->client_telemetry : []);

        return $this->issueSessionForUser($user, $request, $challenge->portal, $networkEval, $clientTelemetry);
    }

    public function resendTwoFactor(Request $request)
    {
        $validated = $request->validate([
            'challenge_token' => ['required', 'string', 'size:64'],
        ]);

        $result = app(TwoFactorService::class)->resendChallenge($validated['challenge_token'], $request);

        return response()->json([
            'masked_email' => $result['masked_email'],
            'expires_in_seconds' => $result['expires_in_seconds'],
            'message' => 'A fresh 6-digit verification code has been sent to your email.',
        ]);
    }

    public function toggleTwoFactor(Request $request)
    {
        $user = $request->user();

        if (! $user->isTwoFactorEligible()) {
            return response()->json([
                'message' => 'Two-factor authentication is currently available for internal employees (AptRun Staff) only.',
            ], 403);
        }

        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'current_password' => ['nullable', 'string'],
        ]);

        $enabled = (bool) $validated['enabled'];

        if (! $enabled) {
            if (empty($validated['current_password']) || ! Hash::check($validated['current_password'], $user->password)) {
                throw ValidationException::withMessages([
                    'current_password' => ['Enter your current password to disable two-factor authentication.'],
                ]);
            }
        }

        $user->forceFill([
            'two_factor_enabled' => $enabled,
            'two_factor_enabled_at' => $enabled ? now() : null,
        ])->save();

        ActivityLog::record(
            $user,
            $enabled ? 'Enabled two-factor authentication' : 'Disabled two-factor authentication',
            'User',
            $user->name
        );

        return response()->json([
            'user' => $this->hydrateAuthUser($user->fresh()),
            'two_factor_enabled' => (bool) $user->two_factor_enabled,
            'message' => $enabled
                ? 'Two-factor authentication is now enabled. You will be asked for a verification code at sign-in.'
                : 'Two-factor authentication has been disabled for your account.',
        ]);
    }

    /**
     * Finalize login after password (+ optional 2FA) succeeds: create token and log security events.
     *
     * @param  array<string, mixed>|null  $networkEval
     * @param  array<string, mixed>  $clientTelemetry
     */
    private function issueSessionForUser(User $user, Request $request, ?string $portal, ?array $networkEval, array $clientTelemetry)
    {
        $tokenModel = $user->createToken('auth');
        $token = $tokenModel->plainTextToken;

        $resolvedIp = app(EmployeeNetworkPolicyService::class)->resolveClientIp($request) ?? $request->ip();
        $this->touchLastSeen($user, force: true);
        $user->forceFill([
            'last_login_ip' => $resolvedIp,
            'last_login_at' => now(),
        ])->save();

        if ($user->isNetworkRestrictedEmployee() && $networkEval !== null) {
            app(EmployeeNetworkPolicyService::class)->logEvent(
                $user,
                $networkEval['event'],
                $request,
                $networkEval['matched_network'],
                'login_success'
            );
        }
        app(AuthEventRecorder::class)->record(AuthEvent::LOGIN, $user, $request, null, null, $portal);

        if ($user->role === User::ROLE_SUPERADMIN) {
            app(SuperadminLoginTelemetryService::class)->record(
                SuperadminLoginLog::EVENT_LOGIN,
                $user,
                $request,
                null,
                null,
                $portal,
                $tokenModel->accessToken->id,
                $clientTelemetry,
            );
        }

        return response()->json([
            'user' => $this->hydrateAuthUser($user),
            'token' => $token,
        ]);
    }

    /** Load college/company relations only when the user actually belongs to one. */
    private function hydrateAuthUser(User $user): User
    {
        $user->ensureAptrunId();

        $relations = [];
        if ($user->college_id !== null) {
            $relations[] = 'college.collegeDepartments';
        }
        if ($user->company_id !== null) {
            $relations[] = 'company';
        }

        return $relations === [] ? $user : $user->load($relations);
    }

    /** What to tell someone who signed in on the wrong tab: which tab is theirs, so they are one tap from success. */
    private function wrongPortalMessage(User $user, string $portal): string
    {
        $labels = ['user' => 'Student', 'admin_tpo' => 'College TPO', 'admin_company' => 'Hiring Partner'];
        $own = $user->ownLoginPortal();

        if ($portal === 'staff' || $own === null || ! isset($labels[$own])) {
            return 'This sign-in is for AptRun staff accounts only.';
        }

        return "This is a {$labels[$own]} account. Choose the {$labels[$own]} tab to sign in.";
    }

    public function logout(Request $request)
    {
        $user = $request->user();

        // Leaving a superadmin's "view as" is worth a line in their audit trail, just like entering it.
        if ($user->isBeingImpersonated() && ($superadmin = User::find($user->impersonatorId())) !== null) {
            ActivityLog::record($superadmin, 'Stopped viewing an account ("view as")', 'User', $user->name, ['user_id' => $user->id]);
        }

        if ($user->role === User::ROLE_SUPERADMIN) {
            app(SuperadminLoginTelemetryService::class)->record(
                SuperadminLoginLog::EVENT_LOGOUT,
                $user,
                $request,
                null,
                null,
                null,
                $user->currentAccessToken()?->id,
            );
        }

        $user->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out.']);
    }

    public function me(Request $request)
    {
        // A superadmin looking at the account ("view as") is not the owner being active, so it must
        // not move their "last seen" — a TPO would otherwise see a student online who never was.
        if (! $request->user()->isBeingImpersonated()) {
            $this->touchLastSeen($request->user());
        }

        return response()->json([
            'user' => $this->hydrateAuthUser($request->user()),
        ]);
    }

    /**
     * Stamps users.last_seen_at — what the TPO's cohort view shows as "last
     * seen". Always on login; otherwise at most once per throttle window, so
     * the value is accurate to a few minutes without a database write on every
     * session re-check (the app re-verifies on every tab focus). A raw update on
     * purpose: this is bookkeeping, not an edit, so it must not bump
     * users.updated_at.
     */
    private function touchLastSeen(User $user, bool $force = false): void
    {
        $this->stampFirstLogin($user);

        if (! $force
            && $user->last_seen_at !== null
            && $user->last_seen_at->gt(now()->subMinutes(self::LAST_SEEN_THROTTLE_MINUTES))) {
            return;
        }

        $now = now();

        try {
            DB::table('users')->where('id', $user->id)->update(['last_seen_at' => $now]);
        } catch (QueryException $e) {
            // Best-effort bookkeeping — it must never stand between someone and
            // their dashboard (e.g. this code reaching a database before the
            // migration that adds the column). Logged once an hour, not per request.
            if (Cache::add('last-seen-write-failed', true, 3600)) {
                Log::warning('Could not stamp users.last_seen_at: '.$e->getMessage());
            }

            return;
        }

        $user->setAttribute('last_seen_at', $now);
        $user->syncOriginalAttribute('last_seen_at');
    }

    /**
     * Stamps users.first_login_at the first time a student really uses their account - the moment the Vault AI Interview's wait
     * (45 / 90 days) starts. It is written once and never moved: the `whereNull` makes a second tab or a retry a no-op. Here rather
     * than in login() because a student's very first session starts at the end of the one-time-password flow, not at login(); every
     * session, whichever way it began, checks in through here.
     */
    private function stampFirstLogin(User $user): void
    {
        if ($user->role !== User::ROLE_USER || $user->first_login_at !== null || ! User::hasYearColumn()) {
            return;
        }

        $now = now();

        try {
            DB::table('users')->where('id', $user->id)->whereNull('first_login_at')->update(['first_login_at' => $now]);
        } catch (QueryException $e) {
            if (Cache::add('first-login-write-failed', true, 3600)) {
                Log::warning('Could not stamp users.first_login_at: '.$e->getMessage());
            }

            return;
        }

        $user->setAttribute('first_login_at', $now);
        $user->syncOriginalAttribute('first_login_at');
    }

    /**
     * Self-service identity update, shared by every role's Settings page.
     * Deliberately excludes college_id/roll_number/branch/cgpa/backlogs —
     * those are the placement cell's source of truth (set via TPO/staff
     * bulk import), so a student can't quietly edit their own CGPA here.
     */
    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'handle' => ['nullable', 'string', 'max:64', 'alpha_dash', Rule::unique('users', 'handle')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:20'],
        ]);

        // A verified phone (see PhoneVerificationController) can never be
        // changed through this generic endpoint — the frontend already
        // locks the field once verified, but this is the real enforcement.
        // A no-op resubmit of the same value (the normal case, since the
        // locked input still round-trips through this same form) is
        // silently dropped rather than rejected; only a genuine attempt to
        // change it is an error.
        if ($user->isPhoneVerified()) {
            if (array_key_exists('phone', $validated) && $validated['phone'] !== $user->phone) {
                return response()->json(['message' => 'Your phone number is verified and cannot be changed here. Contact support to update it.'], 422);
            }
            unset($validated['phone']);
        }

        $user->forceFill($validated)->save();

        // A listed student's name is part of what Mellow Vault shows — pass a change on. Fails soft.
        if ($user->isStudent() && $user->wasChanged('name')) {
            try {
                app(\App\Services\Vault\VaultService::class)->profileChanged($user);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return response()->json(['user' => $user->fresh()->load(['college.collegeDepartments', 'company'])]);
    }

    /**
     * Real profile-photo upload, shared by every role's Settings page — the
     * first file-serving feature in this app (every other avatar in the UI
     * is an initials+color placeholder, see frontend/src/lib/avatarColor.ts).
     * Stored on the `public` disk (requires `php artisan storage:link`) and
     * overwrites any previous photo rather than accumulating orphaned files.
     */
    public function updateAvatar(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpeg,png,webp', 'max:2048'],
        ]);

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $path = $validated['avatar']->storeAs('avatars', $user->id.'.'.$validated['avatar']->extension(), 'public');

        $user->forceFill(['avatar_path' => $path])->save();

        return response()->json(['user' => $user->fresh()->load(['college.collegeDepartments', 'company'])]);
    }

    public function deleteAvatar(Request $request)
    {
        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
            $user->forceFill(['avatar_path' => null])->save();
        }

        return response()->json(['user' => $user->fresh()->load(['college.collegeDepartments', 'company'])]);
    }

    public function updatePassword(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        if (! Hash::check($validated['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Your current password is incorrect.'],
            ]);
        }

        $firstActivation = $user->must_change_password && $user->role !== User::ROLE_SUPERADMIN;

        $user->forceFill([
            'password' => Hash::make($validated['password']),
            'must_change_password' => false,
        ])->save();

        // The owner now has their own password: whatever temporary one was kept for a superadmin to look up is obsolete.
        app(IssuedCredentialVault::class)->forget($user);

        // A reset code emailed earlier must not outlive the password they just chose.
        app(PasswordResetService::class)->expirePendingResets($user);

        app(LifecycleMailService::class)->passwordChanged($user, 'settings');
        app(AuthEventRecorder::class)->record(
            $firstActivation ? AuthEvent::PASSWORD_SET : AuthEvent::PASSWORD_CHANGED,
            $user,
            $request,
            null,
            $firstActivation ? 'activation' : 'settings'
        );

        if ($user->role === User::ROLE_SUPERADMIN) {
            app(SuperadminLoginTelemetryService::class)->record(
                SuperadminLoginLog::EVENT_PASSWORD_CHANGED,
                $user,
                $request,
                null,
                'settings',
            );
        }

        // Keep credentials in sync on Mellow Vault so user can log into Mellow Vault with the new password
        try {
            app(MellowVaultUserSyncService::class)->updateCredentials($user, $validated['password']);
        } catch (\Throwable $e) {
            Log::warning('Mellow Vault password sync failed: '.$e->getMessage());
        }

        return response()->json(['message' => 'Password updated.']);
    }

    /**
     * Real active-session list, sourced from the caller's own Sanctum
     * tokens — replaces a device list that used to be hardcoded UI mock.
     * No IP/geo/device-name capture exists yet, so we surface what's
     * actually real (issued/last-used times) rather than fabricate the rest.
     */
    public function sessions(Request $request)
    {
        $currentTokenId = $request->user()->currentAccessToken()?->id;

        $tokens = $request->user()->tokens()
            ->orderByDesc('last_used_at')
            ->get(['id', 'name', 'created_at', 'last_used_at']);

        return response()->json([
            'sessions' => $tokens->map(fn ($token) => [
                'id' => $token->id,
                'name' => $token->name,
                'created_at' => $token->created_at,
                'last_used_at' => $token->last_used_at,
                'is_current' => $token->id === $currentTokenId,
            ]),
        ]);
    }

    public function revokeSession(Request $request, int $tokenId)
    {
        $currentTokenId = $request->user()->currentAccessToken()?->id;

        if ($tokenId === $currentTokenId) {
            return response()->json(['message' => 'You cannot revoke your current session. Sign out instead.'], 422);
        }

        $deleted = $request->user()->tokens()->where('id', $tokenId)->delete();

        if (! $deleted) {
            return response()->json(['message' => 'Session not found.'], 404);
        }

        return response()->json(['message' => 'Session revoked.']);
    }
}
