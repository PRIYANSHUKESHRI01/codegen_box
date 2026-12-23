<?php

namespace App\Http\Middleware;

use App\Models\EmployeeAccessLog;
use App\Services\Security\EmployeeNetworkPolicyService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * Makes "Block account" AND Office-WiFi-Only enforcement take effect on the very next request.
 *
 * `is_blocked` and `allow_work_from_home` are checked on every authenticated API request so
 * an employee whose Work-From-Home pass was revoked, or who leaves Office WiFi mid-session,
 * is stopped immediately on their next API call rather than continuing with a stale token.
 *
 * Sign-out (`api/logout`) stays allowed so a browser can always discard its token cleanly.
 */
class EnsureAccountIsActive
{
    public const CODE = 'account_blocked';

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user !== null && $user->is_blocked && ! $request->is('api/logout')) {
            return response()->json([
                'message' => 'This account has been blocked. Contact an administrator.',
                'code' => self::CODE,
            ], 403);
        }

        if ($user !== null && $user->isNetworkRestrictedEmployee() && ! $request->is('api/logout')) {
            $policy = app(EmployeeNetworkPolicyService::class);
            $eval = $policy->evaluate($user, $request);

            if (! $eval['allowed']) {
                // Throttled audit log (max once per 5 mins per employee + IP) so parallel API calls don't spam the log table.
                $cacheKey = 'employee_ip_denied:'.$user->id.':'.md5((string) $eval['ip']);
                if (Cache::add($cacheKey, true, 300)) {
                    $policy->logEvent(
                        $user,
                        EmployeeAccessLog::EVENT_SESSION_REVOKED_IP,
                        $request,
                        $eval['matched_network'],
                        $eval['reason']
                    );
                }

                $token = $user->currentAccessToken();
                if ($token instanceof PersonalAccessToken) {
                    $token->delete();
                }

                return response()->json([
                    'message' => $policy->denialMessage($eval['ip'], $eval['reason'], $user),
                    'code' => $eval['code'] ?? EmployeeNetworkPolicyService::CODE_OFFICE_WIFI_REQUIRED,
                ], 403);
            }
        }

        return $next($request);
    }
}
