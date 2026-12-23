<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasPermission
{
    public const CODE_SECTION_READ_ONLY = 'section_read_only';

    /**
     * Restrict a route to one or more granular permissions, e.g.
     * ->middleware('permission:colleges'). Stacks on top of (never
     * replaces) the existing `role:` middleware on the same route — this
     * only narrows an admin_internal/admin_marketing account down further,
     * it never widens access for a role that shouldn't be on the route at
     * all. A caller passes if they hold ANY of the listed permissions.
     * On unsafe write methods (POST/PUT/PATCH/DELETE), the caller must
     * also hold edit access (not section-level read-only) for at least one
     * of the listed permissions. Superadmin always passes (see User::hasPermission()).
     */
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user();

        if (! $user || ! collect($permissions)->contains(fn (string $permission) => $user->hasPermission($permission))) {
            return response()->json([
                'message' => 'You do not have access to this section. Ask your superadmin to grant it.',
            ], 403);
        }

        if (! $request->isMethodSafe() && ! collect($permissions)->contains(fn (string $permission) => $user->canEditPermission($permission))) {
            return response()->json([
                'message' => 'You only have Read-Only access to this section. Creating, editing, or deleting records is disabled.',
                'code' => self::CODE_SECTION_READ_ONLY,
            ], 403);
        }

        return $next($request);
    }
}
