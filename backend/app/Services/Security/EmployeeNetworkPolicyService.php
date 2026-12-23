<?php

namespace App\Services\Security;

use App\Models\EmployeeAccessLog;
use App\Models\OfficeNetwork;
use App\Models\User;
use App\Services\Integrity\NetworkIntel;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Evaluates and audits Office WiFi vs Work-From-Home network access AND shift working-hours
 * rules for all AptRun internal employees (`superadmin`, `admin_internal`, `admin_marketing`).
 */
class EmployeeNetworkPolicyService
{
    public const CODE_OFFICE_WIFI_REQUIRED = 'office_wifi_required';

    public const CODE_OUTSIDE_WORKING_HOURS = 'outside_working_hours';

    public const CODE_EMPLOYMENT_INACTIVE = 'account_blocked';

    private const CACHE_KEY_ACTIVE_NETWORKS = 'employee_security:active_office_networks';

    public function flushNetworkCache(): void
    {
        Cache::forget(self::CACHE_KEY_ACTIVE_NETWORKS);
    }

    /**
     * @return list<array{id: int, name: string, ip_or_cidr: string, location: ?string}>
     */
    public function activeOfficeNetworks(): array
    {
        if (! Schema::hasTable('office_networks')) {
            return [];
        }

        return Cache::remember(self::CACHE_KEY_ACTIVE_NETWORKS, 60, function () {
            return OfficeNetwork::query()
                ->where('is_active', true)
                ->orderBy('id')
                ->get(['id', 'name', 'ip_or_cidr', 'location'])
                ->map(fn (OfficeNetwork $n) => [
                    'id' => $n->id,
                    'name' => $n->name,
                    'ip_or_cidr' => $n->ip_or_cidr,
                    'location' => $n->location,
                ])
                ->all();
        });
    }

    public function matchOfficeNetwork(?string $ip): ?array
    {
        if ($ip === null || $ip === '') {
            return null;
        }

        foreach ($this->activeOfficeNetworks() as $network) {
            if (NetworkIntel::inCidr($ip, $network['ip_or_cidr'])) {
                return $network;
            }
        }

        return null;
    }

    public function matchesCustomAllowlist(User $user, ?string $ip): bool
    {
        if ($ip === null || $ip === '') {
            return false;
        }

        $custom = array_values(array_filter((array) ($user->custom_allowed_ips ?? [])));

        return $custom !== [] && NetworkIntel::matchesAny($ip, $custom);
    }

    public function isWithinWorkingHours(User $user, ?Carbon $now = null): bool
    {
        if (! (bool) ($user->work_hours_restricted ?? false)) {
            return true;
        }

        $tz = trim((string) ($user->work_timezone ?? 'Asia/Kolkata')) ?: 'Asia/Kolkata';
        try {
            $local = ($now ? $now->copy() : now())->timezone($tz);
        } catch (\Throwable) {
            $local = ($now ? $now->copy() : now())->timezone('Asia/Kolkata');
        }

        $allowedDays = is_array($user->work_days) && $user->work_days !== []
            ? array_map('intval', $user->work_days)
            : [1, 2, 3, 4, 5, 6];

        if (! in_array((int) $local->dayOfWeekIso, $allowedDays, true)) {
            return false;
        }

        $start = trim((string) ($user->work_hours_start ?? '09:00')) ?: '09:00';
        $end = trim((string) ($user->work_hours_end ?? '20:00')) ?: '20:00';
        $current = $local->format('H:i');

        if ($start <= $end) {
            return $current >= $start && $current <= $end;
        }

        // Overnight shift support (e.g., 21:00 -> 06:00).
        return $current >= $start || $current <= $end;
    }

    /**
     * Evaluate whether `$user` may access AptRun from `$request`'s IP and shift window right now.
     *
     * @return array{
     *   allowed: bool,
     *   mode: string,
     *   ip: ?string,
     *   matched_network: ?string,
     *   reason: ?string,
     *   event: string,
     *   code: ?string,
     * }
     */
    public function resolveClientIp(Request $request): ?string
    {
        $normalize = static function (?string $raw): ?string {
            if ($raw === null) {
                return null;
            }
            $ip = trim($raw);
            if ($ip === '') {
                return null;
            }
            if (str_starts_with(strtolower($ip), '::ffff:')) {
                $v4 = substr($ip, 7);
                if (filter_var($v4, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
                    $ip = $v4;
                }
            }

            return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : null;
        };

        $ip = $normalize($request->ip());
        $remote = $normalize($request->server('REMOTE_ADDR'));
        $remoteClass = NetworkIntel::classify($remote);
        $behindLocalProxy = $remote === null || in_array($remoteClass, ['loopback', 'private', 'cgnat', 'link_local'], true);

        if ($ip !== null && NetworkIntel::classify($ip) === 'public' && ! $request->headers->has('cf-connecting-ip')) {
            return $ip;
        }

        if ($behindLocalProxy || $request->headers->has('cf-ray')) {
            $cfIp = $normalize($request->headers->get('cf-connecting-ip'))
                ?? $normalize($request->headers->get('true-client-ip'));
            if ($cfIp !== null && NetworkIntel::classify($cfIp) === 'public') {
                return $cfIp;
            }

            $realIp = $normalize($request->headers->get('x-real-ip'));
            if ($realIp !== null && NetworkIntel::classify($realIp) === 'public') {
                return $realIp;
            }

            $xff = (string) ($request->headers->get('x-forwarded-for') ?? '');
            if ($xff !== '') {
                foreach (explode(',', $xff) as $part) {
                    $candidate = $normalize($part);
                    if ($candidate !== null && NetworkIntel::classify($candidate) === 'public') {
                        return $candidate;
                    }
                }
            }
        }

        return $ip ?? $remote;
    }

    public function evaluate(User $user, Request $request): array
    {
        $ip = $this->resolveClientIp($request);

        if (! $user->isNetworkRestrictedEmployee()) {
            return [
                'allowed' => true,
                'mode' => 'non_restricted',
                'ip' => $ip,
                'matched_network' => null,
                'reason' => null,
                'event' => 'non_restricted',
                'code' => null,
            ];
        }

        if (in_array($user->employment_status ?? 'active', ['suspended', 'terminated'], true)) {
            return [
                'allowed' => false,
                'mode' => 'inactive',
                'ip' => $ip,
                'matched_network' => null,
                'reason' => 'employment_'.$user->employment_status,
                'event' => EmployeeAccessLog::EVENT_LOGIN_DENIED_IP,
                'code' => self::CODE_EMPLOYMENT_INACTIVE,
            ];
        }

        if (! $this->isWithinWorkingHours($user)) {
            return [
                'allowed' => false,
                'mode' => 'shift_locked',
                'ip' => $ip,
                'matched_network' => null,
                'reason' => 'outside_working_hours',
                'event' => EmployeeAccessLog::EVENT_LOGIN_DENIED_IP,
                'code' => self::CODE_OUTSIDE_WORKING_HOURS,
            ];
        }

        $officeMatch = $this->matchOfficeNetwork($ip);
        $customMatch = $this->matchesCustomAllowlist($user, $ip);

        if ($user->hasActiveWorkFromHome()) {
            return [
                'allowed' => true,
                'mode' => $officeMatch ? 'office_wifi' : 'wfh',
                'ip' => $ip,
                'matched_network' => $officeMatch['name'] ?? ($customMatch ? 'Personal Allowlist' : 'Work From Home'),
                'reason' => null,
                'event' => $officeMatch
                    ? EmployeeAccessLog::EVENT_LOGIN_ALLOWED_OFFICE
                    : EmployeeAccessLog::EVENT_LOGIN_ALLOWED_WFH,
                'code' => null,
            ];
        }

        if ($officeMatch !== null) {
            return [
                'allowed' => true,
                'mode' => 'office_wifi',
                'ip' => $ip,
                'matched_network' => $officeMatch['name'],
                'reason' => null,
                'event' => EmployeeAccessLog::EVENT_LOGIN_ALLOWED_OFFICE,
                'code' => null,
            ];
        }

        if ($customMatch) {
            return [
                'allowed' => true,
                'mode' => 'custom_ip',
                'ip' => $ip,
                'matched_network' => 'Personal IP Allowlist',
                'reason' => null,
                'event' => EmployeeAccessLog::EVENT_LOGIN_ALLOWED_CUSTOM_IP,
                'code' => null,
            ];
        }

        $hasAnyRule = $this->activeOfficeNetworks() !== [] || ! empty($user->custom_allowed_ips);

        return [
            'allowed' => false,
            'mode' => 'office_only',
            'ip' => $ip,
            'matched_network' => null,
            'reason' => $hasAnyRule ? 'outside_office_wifi' : 'no_office_network_configured',
            'event' => EmployeeAccessLog::EVENT_LOGIN_DENIED_IP,
            'code' => self::CODE_OFFICE_WIFI_REQUIRED,
        ];
    }

    public function denialMessage(?string $ip, ?string $reason, ?User $user = null): string
    {
        $ipText = $ip ? " ({$ip})" : '';

        if ($reason === 'outside_working_hours') {
            $start = $user?->work_hours_start ?? '09:00';
            $end = $user?->work_hours_end ?? '20:00';
            $tz = $user?->work_timezone ?? 'Asia/Kolkata';

            return "Access paused: your account is restricted to shift hours ({$start}–{$end} {$tz}). Contact a Superadmin if you need after-hours access.";
        }

        if (str_starts_with((string) $reason, 'employment_')) {
            return 'This employee account is suspended or offboarded. Contact a Superadmin.';
        }

        if ($reason === 'no_office_network_configured' || $reason === 'outside_office_wifi') {
            return "You can only access this inside office. Your current IP{$ipText} is not authorized on AptRun Office WiFi. Ask a Superadmin for Work From Home (WFH) permission.";
        }

        return "You can only access this inside office. Your current IP{$ipText} is not authorized on AptRun Office WiFi. Ask a Superadmin for Work From Home (WFH) permission.";
    }

    public function logEvent(
        ?User $user,
        string $event,
        Request $request,
        ?string $matchedNetwork = null,
        ?string $reason = null,
        ?User $actor = null,
    ): void {
        if (! Schema::hasTable('employee_access_logs')) {
            return;
        }

        $clientIp = $this->resolveClientIp($request);

        EmployeeAccessLog::create([
            'user_id' => $user?->id,
            'email' => $user?->email,
            'role' => $user?->role,
            'event' => Str::limit($event, 40, ''),
            'ip_address' => $clientIp ? Str::limit((string) $clientIp, 45, '') : null,
            'matched_network' => $matchedNetwork ? Str::limit($matchedNetwork, 120, '') : null,
            'reason' => $reason ? Str::limit($reason, 255, '') : null,
            'user_agent' => $request->userAgent() ? Str::limit((string) $request->userAgent(), 250, '') : null,
            'actor_id' => $actor?->id,
            'created_at' => now(),
        ]);
    }
}
