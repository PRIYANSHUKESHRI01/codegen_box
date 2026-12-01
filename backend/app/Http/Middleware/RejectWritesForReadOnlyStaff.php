<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Enforces `users.is_read_only_staff` server-side across staff operational routes so
 * data visualizers and read-only observers can inspect dashboards without mutating data.
 */
class RejectWritesForReadOnlyStaff
{
    public const CODE = 'staff_read_only';

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (
            $user !== null
            && $user->isReadOnlyStaff()
            && ! $request->isMethodSafe()
        ) {
            return response()->json([
                'message' => 'This staff account is configured as Read-Only Observer. Creating, editing, or deleting records is disabled.',
                'code' => self::CODE,
            ], 403);
        }

        return $next($request);
    }
}
