<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gates read-only Superadmin insight endpoints (Overview KPIs, Platform Usage charts,
 * Live Activity, Billing/Audit/Infra views).
 *
 * - Superadmins ALWAYS pass for any method.
 * - AptRun Staff (`admin_internal`) may pass ONLY on safe read methods (`GET`/`HEAD`)
 *   when granted at least one listed insight permission — mutations on `/superadmin/*`
 *   remain strictly restricted to `role:superadmin`.
 */
class EnsureStaffViewPermission
{
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if ($user->isSuperAdmin()) {
            return $next($request);
        }

        if (
            $user->role === User::ROLE_ADMIN_INTERNAL
            && $request->isMethodSafe()
            && collect($permissions)->contains(fn (string $p) => $user->hasPermission($p))
        ) {
            return $next($request);
        }

        return response()->json([
            'message' => 'You do not have read-only insight permission for this view. Ask a superadmin to grant it.',
        ], 403);
    }
}
