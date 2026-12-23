<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ConfirmsSuperadminPassword;
use App\Http\Controllers\Controller;
use App\Jobs\SendAccountCredentialsEmail;
use App\Models\ActivityLog;
use App\Models\EmployeeAccessLog;
use App\Models\OfficeNetwork;
use App\Models\StaffRoleTemplate;
use App\Models\User;
use App\Services\Integrity\NetworkIntel;
use App\Services\IssuedCredentialVault;
use App\Services\MarketingTeamService;
use App\Services\Security\EmployeeNetworkPolicyService;
use App\Support\SingleMail;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Unified Enterprise Employee Governance for Superadmins:
 * covers `superadmin`, `admin_internal` (AptRun Staff), and `admin_marketing`
 * (AptRun Marketing) — onboarding & direct password provisioning, HRIS org profile,
 * Office WiFi Only vs Work From Home IP policies, Shift Working-Hours locks,
 * per-session revocation, CSV directory export, IP audit logs, and safe offboarding.
 */
class SuperAdminEmployeeManagementController extends Controller
{
    use ConfirmsSuperadminPassword;

    public const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contractor', 'intern'];

    public const EMPLOYMENT_STATUSES = ['active', 'on_leave', 'suspended', 'terminated'];

    public function index(Request $request, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        $roleFilter = $request->query('role');
        $workModeFilter = $request->query('work_mode');
        $departmentFilter = trim((string) $request->query('department', ''));
        $search = trim((string) $request->query('search', ''));

        $base = User::query()
            ->whereIn('role', User::PLATFORM_STAFF_ROLES)
            ->with(['reportingManager:id,name,employee_code'])
            ->withCount(['tokens as active_sessions_count']);

        $allEmployees = (clone $base)->orderBy('id')->get();
        $onlineCutoff = now()->subMinutes(5);

        $summary = [
            'total_employees' => $allEmployees->count(),
            'superadmins_count' => $allEmployees->where('role', User::ROLE_SUPERADMIN)->count(),
            'staff_count' => $allEmployees->where('role', User::ROLE_ADMIN_INTERNAL)->count(),
            'marketing_count' => $allEmployees->where('role', User::ROLE_ADMIN_MARKETING)->count(),
            'office_only_count' => $allEmployees->filter(fn (User $u) => $u->effectiveWorkMode() === 'office_only')->count(),
            'wfh_count' => $allEmployees->filter(fn (User $u) => $u->effectiveWorkMode() === 'work_from_home')->count(),
            'temp_wfh_count' => $allEmployees->filter(fn (User $u) => $u->allow_work_from_home && $u->wfh_expires_at !== null && $u->wfh_expires_at->isFuture())->count(),
            'shift_locked_count' => $allEmployees->where('work_hours_restricted', true)->count(),
            'blocked_count' => $allEmployees->where('is_blocked', true)->count(),
            'online_now_count' => $allEmployees->filter(fn (User $u) => $u->last_seen_at !== null && $u->last_seen_at->gte($onlineCutoff))->count(),
            'denied_24h_count' => EmployeeAccessLog::whereIn('event', [
                EmployeeAccessLog::EVENT_LOGIN_DENIED_IP,
                EmployeeAccessLog::EVENT_SESSION_REVOKED_IP,
            ])->where('created_at', '>=', now()->subHours(24))->count(),
            'active_office_networks' => count($policy->activeOfficeNetworks()),
        ];

        $listQuery = (clone $base);
        if (is_string($roleFilter) && in_array($roleFilter, User::PLATFORM_STAFF_ROLES, true)) {
            $listQuery->where('role', $roleFilter);
        }
        if ($departmentFilter !== '' && $departmentFilter !== 'all') {
            $listQuery->where('staff_department', $departmentFilter);
        }

        if ($search !== '') {
            $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $search).'%';
            $listQuery->where(function (Builder $q) use ($like) {
                $q->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('handle', 'like', $like)
                    ->orWhere('employee_code', 'like', $like)
                    ->orWhere('designation', 'like', $like)
                    ->orWhere('staff_department', 'like', $like)
                    ->orWhere('last_login_ip', 'like', $like);
            });
        }

        $employees = $listQuery
            ->orderByRaw("CASE role WHEN 'superadmin' THEN 1 WHEN 'admin_internal' THEN 2 WHEN 'admin_marketing' THEN 3 ELSE 4 END")
            ->orderBy('name')
            ->get();

        if ($workModeFilter === 'office_only') {
            $employees = $employees->filter(fn (User $u) => $u->effectiveWorkMode() === 'office_only')->values();
        } elseif ($workModeFilter === 'work_from_home') {
            $employees = $employees->filter(fn (User $u) => $u->effectiveWorkMode() === 'work_from_home')->values();
        } elseif ($workModeFilter === 'temp_wfh') {
            $employees = $employees->filter(fn (User $u) => $u->allow_work_from_home && $u->wfh_expires_at !== null && $u->wfh_expires_at->isFuture())->values();
        } elseif ($workModeFilter === 'shift_locked') {
            $employees = $employees->where('work_hours_restricted', true)->values();
        } elseif ($workModeFilter === 'blocked') {
            $employees = $employees->where('is_blocked', true)->values();
        }

        $callerIp = $policy->resolveClientIp($request);
        $meId = $request->user()->id;

        $departments = $allEmployees->pluck('staff_department')->filter()->unique()->sort()->values();

        $templates = Schema::hasTable('staff_role_templates')
            ? StaffRoleTemplate::where('is_active', true)->orderBy('sort_order')->get(['id', 'slug', 'name', 'description', 'is_read_only', 'permissions'])
            : collect();

        $managerOptions = $allEmployees
            ->where('is_blocked', false)
            ->map(fn (User $m) => ['id' => $m->id, 'name' => $m->name, 'role' => $m->role, 'employee_code' => $m->employee_code])
            ->values();

        return response()->json([
            'employees' => $employees->map(fn (User $u) => $this->formatEmployee($u, $meId, $policy))->values(),
            'summary' => $summary,
            'departments' => $departments,
            'staff_role_templates' => $templates,
            'manager_options' => $managerOptions,
            'office_networks' => OfficeNetwork::with('addedBy:id,name')->orderByDesc('is_active')->orderByDesc('id')->get(),
            'caller_ip' => $callerIp,
            'caller_inside_office' => $policy->matchOfficeNetwork($callerIp) !== null,
        ]);
    }

    public function store(Request $request, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'handle' => ['nullable', 'string', 'max:64', 'alpha_dash', 'unique:users,handle'],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in(User::PLATFORM_STAFF_ROLES)],
            'password' => ['nullable', 'string', 'min:8', 'max:100'],
            'must_change_password' => ['nullable', 'boolean'],
            'send_email' => ['nullable', 'boolean'],
            'admin_password' => ['nullable', 'string'],

            // HRIS metadata
            'employee_code' => ['nullable', 'string', 'max:32', 'unique:users,employee_code'],
            'department' => ['nullable', 'string', 'max:80'],
            'designation' => ['nullable', 'string', 'max:120'],
            'reporting_manager_id' => ['nullable', 'integer', 'exists:users,id'],
            'employment_type' => ['nullable', Rule::in(self::EMPLOYMENT_TYPES)],
            'joined_at' => ['nullable', 'date'],

            // Permissions (for admin_internal / admin_marketing)
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
            'is_read_only_staff' => ['nullable', 'boolean'],
            'read_only_sections' => ['nullable', 'array'],
            'read_only_sections.*' => ['string'],
            'staff_access_preset' => ['nullable', 'string', 'max:64'],
            'two_factor_enabled' => ['nullable', 'boolean'],

            // Network & Shift rules
            'wfh_mode' => ['nullable', Rule::in(['office_only', 'wfh_permanent', 'wfh_24h', 'wfh_7d'])],
            'custom_allowed_ips' => ['nullable', 'array', 'max:25'],
            'custom_allowed_ips.*' => ['string', 'max:64'],
            'work_hours_restricted' => ['nullable', 'boolean'],
            'work_hours_start' => ['nullable', 'regex:/^\d{2}:\d{2}$/'],
            'work_hours_end' => ['nullable', 'regex:/^\d{2}:\d{2}$/'],
            'work_days' => ['nullable', 'array'],
            'work_days.*' => ['integer', 'between:1,7'],
            'work_timezone' => ['nullable', 'string', 'max:64'],
            'two_factor_enabled' => ['sometimes', 'boolean'],
        ]);

        if ($validated['role'] === User::ROLE_SUPERADMIN) {
            if (empty($validated['admin_password'])) {
                throw ValidationException::withMessages([
                    'admin_password' => ['Enter your own Superadmin password to create another Superadmin account.'],
                ]);
            }
            $this->confirmSuperadminPassword($request, $validated['admin_password']);
        }

        $wfhMode = $validated['wfh_mode'] ?? ($validated['role'] === User::ROLE_SUPERADMIN ? 'wfh_permanent' : 'office_only');
        $customIps = $this->parseValidatedCidrs($validated['custom_allowed_ips'] ?? [], 'custom_allowed_ips');

        [$allowWfh, $expiresAt] = $this->resolveModeFields($wfhMode, null);

        $explicitPassword = isset($validated['password']) && trim($validated['password']) !== ''
            ? $validated['password']
            : null;
        $plainPassword = $explicitPassword ?? Str::password(14);
        $mustChangePassword = array_key_exists('must_change_password', $validated)
            ? (bool) $validated['must_change_password']
            : ($validated['role'] !== User::ROLE_SUPERADMIN && $explicitPassword === null);

        if ($validated['role'] === User::ROLE_SUPERADMIN) {
            // Superadmins never go through self-service OTP forgot-password reset.
            $mustChangePassword = false;
        }

        $allowedPermissions = User::permissionCatalogForRole($validated['role']);
        $grantedPermissions = $allowedPermissions !== []
            ? array_values(array_intersect($validated['permissions'] ?? [], $allowedPermissions))
            : null;

        $handle = isset($validated['handle']) && trim($validated['handle']) !== ''
            ? trim($validated['handle'])
            : $this->generateUniqueHandle($validated['name']);

        $employeeCode = isset($validated['employee_code']) && trim($validated['employee_code']) !== ''
            ? strtoupper(trim($validated['employee_code']))
            : $this->generateNextEmployeeCode();

        $created = User::create([
            'name' => trim($validated['name']),
            'email' => mb_strtolower(trim($validated['email'])),
            'handle' => $handle,
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'password' => Hash::make($plainPassword),
            'must_change_password' => $mustChangePassword,
            'role' => $validated['role'],
            'permissions' => $grantedPermissions,
        ]);

        $twoFactorEnabled = $validated['role'] === User::ROLE_ADMIN_INTERNAL
            ? (array_key_exists('two_factor_enabled', $validated) ? (bool) $validated['two_factor_enabled'] : true)
            : false;

        $created->forceFill([
            'is_read_only_staff' => $validated['role'] === User::ROLE_ADMIN_INTERNAL ? (bool) ($validated['is_read_only_staff'] ?? false) : false,
            'read_only_sections' => $grantedPermissions !== null
                ? array_values(array_intersect($validated['read_only_sections'] ?? [], $grantedPermissions))
                : null,
            'staff_access_preset' => $validated['role'] === User::ROLE_ADMIN_INTERNAL ? ($validated['staff_access_preset'] ?? null) : null,
            'two_factor_enabled' => $twoFactorEnabled,
            'two_factor_enabled_at' => $twoFactorEnabled ? now() : null,
            'allow_work_from_home' => $allowWfh,
            'wfh_expires_at' => $expiresAt,
            'custom_allowed_ips' => $customIps !== [] ? $customIps : null,
            'employee_code' => $employeeCode,
            'staff_department' => isset($validated['department']) && trim($validated['department']) !== ''
                ? trim($validated['department'])
                : match ($validated['role']) {
                    User::ROLE_SUPERADMIN => 'Executive & Security',
                    User::ROLE_ADMIN_MARKETING => 'Growth & Marketing',
                    default => 'Operations & Partnerships',
                },
            'designation' => isset($validated['designation']) && trim($validated['designation']) !== ''
                ? trim($validated['designation'])
                : match ($validated['role']) {
                    User::ROLE_SUPERADMIN => 'Platform Superadmin',
                    User::ROLE_ADMIN_MARKETING => 'Growth Specialist',
                    default => 'Operations Staff',
                },
            'reporting_manager_id' => $validated['reporting_manager_id'] ?? null,
            'employment_type' => $validated['employment_type'] ?? 'full_time',
            'employment_status' => 'active',
            'joined_at' => $validated['joined_at'] ?? now()->toDateString(),
            'work_hours_restricted' => (bool) ($validated['work_hours_restricted'] ?? false),
            'work_hours_start' => $validated['work_hours_start'] ?? '09:00',
            'work_hours_end' => $validated['work_hours_end'] ?? '20:00',
            'work_days' => ! empty($validated['work_days']) ? array_values(array_map('intval', $validated['work_days'])) : [1, 2, 3, 4, 5, 6],
            'work_timezone' => $validated['work_timezone'] ?? 'Asia/Kolkata',
        ])->save();

        if ($created->role !== User::ROLE_SUPERADMIN) {
            app(IssuedCredentialVault::class)->keep($created, $plainPassword, 'created', $request->user());
        }

        $emailed = $request->boolean('send_email', false)
            ? SingleMail::now(new SendAccountCredentialsEmail($created->id, $plainPassword))
            : false;

        if ($emailed) {
            $created->forceFill(['credentials_email_sent_at' => now()])->save();
        }

        ActivityLog::record(
            $request->user(),
            "Created employee {$created->name} ({$created->role})",
            'User',
            $created->email,
            [
                'user_id' => $created->id,
                'employee_code' => $employeeCode,
                'wfh_mode' => $wfhMode,
                'emailed' => $emailed,
            ]
        );

        $policy->logEvent(
            $created,
            EmployeeAccessLog::EVENT_POLICY_CHANGED,
            $request,
            $wfhMode,
            "Employee provisioned by {$request->user()->email}",
            $request->user()
        );

        return response()->json([
            'employee' => $this->formatEmployee(
                $created->fresh(['reportingManager:id,name,employee_code'])->loadCount(['tokens as active_sessions_count']),
                $request->user()->id,
                $policy
            ),
            'initial_password' => $plainPassword,
            'credentials_email_sent' => $emailed,
        ], 201);
    }

    public function show(Request $request, User $user, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        abort_unless($user->isPlatformEmployee(), 404);

        $user->load(['reportingManager:id,name,employee_code'])->loadCount(['tokens as active_sessions_count', 'directReports']);
        $currentTokenId = $request->user()->currentAccessToken()?->id;

        $sessions = $user->tokens()
            ->orderByDesc('last_used_at')
            ->orderByDesc('id')
            ->get(['id', 'name', 'created_at', 'last_used_at'])
            ->map(fn ($token) => [
                'id' => $token->id,
                'name' => $token->name,
                'is_current' => $user->id === $request->user()->id && $token->id === $currentTokenId,
                'created_at' => $token->created_at,
                'last_used_at' => $token->last_used_at,
            ])
            ->values();

        $recentLogs = EmployeeAccessLog::where('user_id', $user->id)
            ->orderByDesc('id')
            ->limit(25)
            ->get();

        return response()->json([
            'employee' => $this->formatEmployee($user, $request->user()->id, $policy),
            'direct_reports_count' => (int) ($user->direct_reports_count ?? 0),
            'sessions' => $sessions,
            'access_logs' => $recentLogs,
        ]);
    }

    public function updateProfile(Request $request, User $user, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        abort_unless($user->isPlatformEmployee(), 404);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'employee_code' => ['nullable', 'string', 'max:32', Rule::unique('users', 'employee_code')->ignore($user->id)],
            'department' => ['nullable', 'string', 'max:80'],
            'designation' => ['nullable', 'string', 'max:120'],
            'reporting_manager_id' => ['nullable', 'integer', 'exists:users,id'],
            'employment_type' => ['sometimes', 'required', Rule::in(self::EMPLOYMENT_TYPES)],
            'employment_status' => ['sometimes', 'required', Rule::in(self::EMPLOYMENT_STATUSES)],
            'joined_at' => ['nullable', 'date'],
            'work_hours_restricted' => ['sometimes', 'boolean'],
            'work_hours_start' => ['sometimes', 'regex:/^\d{2}:\d{2}$/'],
            'work_hours_end' => ['sometimes', 'regex:/^\d{2}:\d{2}$/'],
            'work_days' => ['nullable', 'array'],
            'work_days.*' => ['integer', 'between:1,7'],
            'work_timezone' => ['nullable', 'string', 'max:64'],
            'two_factor_enabled' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['reporting_manager_id']) && (int) $validated['reporting_manager_id'] === $user->id) {
            throw ValidationException::withMessages([
                'reporting_manager_id' => ['An employee cannot report to themselves.'],
            ]);
        }

        if (isset($validated['employment_status']) && in_array($validated['employment_status'], ['suspended', 'terminated'], true)) {
            abort_if($user->id === $request->user()->id, 422, 'You cannot suspend or terminate your own active account.');
        }

        $updates = [];
        if (array_key_exists('name', $validated)) {
            $updates['name'] = trim($validated['name']);
        }
        if (array_key_exists('phone', $validated)) {
            $updates['phone'] = $validated['phone'] ? trim($validated['phone']) : null;
        }
        if (array_key_exists('employee_code', $validated)) {
            $updates['employee_code'] = $validated['employee_code'] ? strtoupper(trim($validated['employee_code'])) : null;
        }
        if (array_key_exists('department', $validated)) {
            $updates['staff_department'] = $validated['department'] ? trim($validated['department']) : null;
        }
        if (array_key_exists('designation', $validated)) {
            $updates['designation'] = $validated['designation'] ? trim($validated['designation']) : null;
        }
        if (array_key_exists('reporting_manager_id', $validated)) {
            $updates['reporting_manager_id'] = $validated['reporting_manager_id'];
        }
        if (array_key_exists('employment_type', $validated)) {
            $updates['employment_type'] = $validated['employment_type'];
        }
        if (array_key_exists('joined_at', $validated)) {
            $updates['joined_at'] = $validated['joined_at'];
        }
        if (array_key_exists('work_hours_restricted', $validated)) {
            $updates['work_hours_restricted'] = (bool) $validated['work_hours_restricted'];
        }
        if (array_key_exists('work_hours_start', $validated)) {
            $updates['work_hours_start'] = $validated['work_hours_start'];
        }
        if (array_key_exists('work_hours_end', $validated)) {
            $updates['work_hours_end'] = $validated['work_hours_end'];
        }
        if (array_key_exists('work_days', $validated)) {
            $updates['work_days'] = $validated['work_days'] ? array_values(array_map('intval', $validated['work_days'])) : null;
        }
        if (array_key_exists('work_timezone', $validated)) {
            $updates['work_timezone'] = $validated['work_timezone'] ?: 'Asia/Kolkata';
        }
        if (array_key_exists('two_factor_enabled', $validated) && $user->isTwoFactorEligible()) {
            $enabled = (bool) $validated['two_factor_enabled'];
            $updates['two_factor_enabled'] = $enabled;
            $updates['two_factor_enabled_at'] = $enabled ? ($user->two_factor_enabled_at ?? now()) : null;
        }
        if (array_key_exists('employment_status', $validated)) {
            $status = $validated['employment_status'];
            $updates['employment_status'] = $status;
            if (in_array($status, ['suspended', 'terminated'], true)) {
                $updates['is_blocked'] = true;
                $updates['blocked_at'] = $user->blocked_at ?? now();
                $updates['blocked_reason'] = $status === 'terminated' ? 'Employment terminated' : 'Account suspended';
                if ($status === 'terminated') {
                    $updates['offboarded_at'] = $user->offboarded_at ?? now();
                }
                $user->tokens()->delete();
            } elseif ($status === 'active' && $user->is_blocked) {
                $updates['is_blocked'] = false;
                $updates['blocked_at'] = null;
                $updates['blocked_reason'] = null;
            }
        }

        if ($updates !== []) {
            $user->forceFill($updates)->save();
        }

        ActivityLog::record($request->user(), "Updated employee profile & shift settings for {$user->email}", 'User', $user->email);

        return response()->json([
            'employee' => $this->formatEmployee(
                $user->fresh(['reportingManager:id,name,employee_code'])->loadCount(['tokens as active_sessions_count']),
                $request->user()->id,
                $policy
            ),
        ]);
    }

    public function setPassword(Request $request, User $user, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        abort_unless($user->isPlatformEmployee(), 404);

        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'max:100'],
            'must_change_password' => ['nullable', 'boolean'],
            'send_email' => ['nullable', 'boolean'],
            'revoke_sessions' => ['nullable', 'boolean'],
            'admin_password' => ['nullable', 'string'],
        ]);

        if ($user->role === User::ROLE_SUPERADMIN && $user->id !== $request->user()->id) {
            if (empty($validated['admin_password'])) {
                throw ValidationException::withMessages([
                    'admin_password' => ['Confirm your own Superadmin password to reset another Superadmin\'s password.'],
                ]);
            }
            $this->confirmSuperadminPassword($request, $validated['admin_password']);
        }

        $plainPassword = $validated['password'];
        $mustChange = $user->role === User::ROLE_SUPERADMIN
            ? false
            : (bool) ($validated['must_change_password'] ?? false);

        $user->forceFill([
            'password' => Hash::make($plainPassword),
            'must_change_password' => $mustChange,
        ])->save();

        if ($user->role !== User::ROLE_SUPERADMIN) {
            app(IssuedCredentialVault::class)->keep($user, $plainPassword, 'reset', $request->user());
        }

        $revoked = 0;
        if ($request->boolean('revoke_sessions', true) && $user->id !== $request->user()->id) {
            $revoked = $user->tokens()->delete();
        }

        $emailed = $request->boolean('send_email', false)
            ? SingleMail::now(new SendAccountCredentialsEmail($user->id, $plainPassword))
            : false;

        if ($emailed) {
            $user->forceFill(['credentials_email_sent_at' => now()])->save();
        }

        ActivityLog::record(
            $request->user(),
            "Set a new password for employee {$user->email}",
            'User',
            $user->email,
            ['must_change_password' => $mustChange, 'revoked_sessions' => $revoked, 'emailed' => $emailed]
        );

        $policy->logEvent(
            $user,
            EmployeeAccessLog::EVENT_POLICY_CHANGED,
            $request,
            'Password Updated',
            "Password reset by {$request->user()->email}",
            $request->user()
        );

        return response()->json([
            'message' => "Password updated for {$user->name}.",
            'revoked_sessions' => $revoked,
            'credentials_email_sent' => $emailed,
        ]);
    }

    public function revokeSingleSession(Request $request, User $user, int $tokenId, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        abort_unless($user->isPlatformEmployee(), 404);

        $currentTokenId = $request->user()->currentAccessToken()?->id;
        abort_if($user->id === $request->user()->id && $currentTokenId === $tokenId, 422, 'Use Sign Out to close your own current session.');

        $deleted = $user->tokens()->whereKey($tokenId)->delete();
        abort_if($deleted === 0, 404, 'Session token not found.');

        ActivityLog::record($request->user(), "Revoked session #{$tokenId} for {$user->email}", 'User', $user->email);
        $policy->logEvent($user, EmployeeAccessLog::EVENT_SESSIONS_REVOKED, $request, null, "Revoked single session #{$tokenId}", $request->user());

        return response()->json(['revoked' => true]);
    }

    public function offboard(
        Request $request,
        User $user,
        MarketingTeamService $marketingTeam,
        EmployeeNetworkPolicyService $policy,
    ): JsonResponse {
        abort_unless($user->isPlatformEmployee(), 404);
        abort_if($user->id === $request->user()->id, 422, 'You cannot offboard your own signed-in account.');

        if ($user->role === User::ROLE_SUPERADMIN) {
            $otherActiveSuperadmin = User::where('role', User::ROLE_SUPERADMIN)
                ->where('is_blocked', false)
                ->whereKeyNot($user->id)
                ->exists();
            abort_unless($otherActiveSuperadmin, 422, 'Cannot offboard the last active Superadmin account.');
        }

        $validated = $request->validate([
            'admin_password' => ['required', 'string'],
            'reason' => ['nullable', 'string', 'max:255'],
            'marketing_handover_mode' => ['nullable', Rule::in([MarketingTeamService::MODE_DISTRIBUTE, MarketingTeamService::MODE_TO, MarketingTeamService::MODE_LEAVE])],
            'marketing_handover_to_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $this->confirmSuperadminPassword($request, $validated['admin_password']);

        $handoverResult = null;
        if ($user->role === User::ROLE_ADMIN_MARKETING) {
            $mode = $validated['marketing_handover_mode'] ?? MarketingTeamService::MODE_LEAVE;
            $toUser = ! empty($validated['marketing_handover_to_id']) ? User::find($validated['marketing_handover_to_id']) : null;
            if ($mode === MarketingTeamService::MODE_DISTRIBUTE && $marketingTeam->activeColleagues($user)->isEmpty()) {
                $mode = MarketingTeamService::MODE_LEAVE;
            }
            $handoverResult = $marketingTeam->reassign($user, $mode, $toUser, includeClosed: false, actor: $request->user());
        }

        $revokedSessions = $user->tokens()->delete();
        $reason = isset($validated['reason']) && trim($validated['reason']) !== ''
            ? trim($validated['reason'])
            : 'Employee offboarded by Superadmin';

        $user->forceFill([
            'employment_status' => 'terminated',
            'offboarded_at' => now(),
            'is_blocked' => true,
            'blocked_at' => now(),
            'blocked_reason' => $reason,
            'allow_work_from_home' => false,
            'wfh_expires_at' => null,
            'custom_allowed_ips' => null,
            'permissions' => $user->role === User::ROLE_SUPERADMIN ? null : [],
            'is_read_only_staff' => false,
            'read_only_sections' => null,
        ])->save();

        ActivityLog::record(
            $request->user(),
            "Offboarded employee {$user->email}",
            'User',
            $user->email,
            [
                'reason' => $reason,
                'revoked_sessions' => $revokedSessions,
                'handover' => $handoverResult,
            ]
        );

        $policy->logEvent(
            $user,
            EmployeeAccessLog::EVENT_POLICY_CHANGED,
            $request,
            'Offboarded',
            $reason,
            $request->user()
        );

        return response()->json([
            'employee' => $this->formatEmployee($user->fresh(['reportingManager:id,name,employee_code'])->loadCount(['tokens as active_sessions_count']), $request->user()->id, $policy),
            'revoked_sessions' => $revokedSessions,
            'handover' => $handoverResult,
        ]);
    }

    public function exportCsv(Request $request, EmployeeNetworkPolicyService $policy): StreamedResponse
    {
        $employees = User::query()
            ->whereIn('role', User::PLATFORM_STAFF_ROLES)
            ->with(['reportingManager:id,name'])
            ->orderBy('id')
            ->get();

        $filename = 'aptrun-employees-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($employees, $policy) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Employee Code',
                'Name',
                'Email',
                'Role',
                'Department',
                'Designation',
                'Reporting Manager',
                'Employment Type',
                'Employment Status',
                'Work Mode',
                'Shift Lock',
                'Last Login IP',
                'Last Seen',
                'Joined Date',
            ]);

            foreach ($employees as $u) {
                fputcsv($out, [
                    $u->employee_code ?? '',
                    $u->name,
                    $u->email,
                    $u->role,
                    $u->staff_department ?? '',
                    $u->designation ?? '',
                    $u->reportingManager?->name ?? '',
                    $u->employment_type ?? 'full_time',
                    $u->employment_status ?? 'active',
                    $u->effectiveWorkMode(),
                    $u->work_hours_restricted ? "{$u->work_hours_start}-{$u->work_hours_end} {$u->work_timezone}" : '24x7',
                    $u->last_login_ip ?? '',
                    $u->last_seen_at?->toIso8601String() ?? '',
                    $u->joined_at?->toDateString() ?? '',
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function updateWorkMode(Request $request, User $user, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        abort_unless($user->isPlatformEmployee(), 404);

        $validated = $request->validate([
            'mode' => ['required', Rule::in(['office_only', 'wfh_permanent', 'wfh_24h', 'wfh_7d', 'wfh_until'])],
            'wfh_expires_at' => ['nullable', 'required_if:mode,wfh_until', 'date', 'after:now'],
            'custom_allowed_ips' => ['nullable', 'array', 'max:25'],
            'custom_allowed_ips.*' => ['string', 'max:64'],
            'revoke_sessions' => ['nullable', 'boolean'],
        ]);

        $customIps = array_key_exists('custom_allowed_ips', $validated)
            ? $this->parseValidatedCidrs($validated['custom_allowed_ips'] ?? [], 'custom_allowed_ips')
            : array_values(array_filter((array) ($user->custom_allowed_ips ?? [])));

        $mode = $validated['mode'];

        if ($mode === 'office_only') {
            if ($user->id === $request->user()->id) {
                $callerIp = $policy->resolveClientIp($request);
                $callerAllowed = $policy->matchOfficeNetwork($callerIp) !== null
                    || ($customIps !== [] && NetworkIntel::matchesAny($callerIp, $customIps));
                abort_unless(
                    $callerAllowed,
                    422,
                    "Safety lock: your current IP ({$callerIp}) is not inside any active Office WiFi network. Authorize this IP first so you do not lock yourself out."
                );
            }
        }

        [$allowWfh, $expiresAt] = $this->resolveModeFields($mode, $validated['wfh_expires_at'] ?? null);

        $user->forceFill([
            'allow_work_from_home' => $allowWfh,
            'wfh_expires_at' => $expiresAt,
            'custom_allowed_ips' => $customIps !== [] ? $customIps : null,
        ])->save();

        $revokedCount = 0;
        if ($mode === 'office_only' && $request->boolean('revoke_sessions', true) && $user->id !== $request->user()->id) {
            $revokedCount = $user->tokens()->delete();
        }

        $policyLabel = $allowWfh
            ? ($expiresAt ? "Temporary WFH until {$expiresAt->toDateTimeString()}" : 'Work From Home (Any IP)')
            : 'Office WiFi Only';

        ActivityLog::record(
            $request->user(),
            "Set employee access mode to {$policyLabel}",
            'User',
            $user->email,
            [
                'target_user_id' => $user->id,
                'role' => $user->role,
                'mode' => $mode,
                'revoked_sessions' => $revokedCount,
            ]
        );

        $policy->logEvent(
            $user,
            EmployeeAccessLog::EVENT_POLICY_CHANGED,
            $request,
            $policyLabel,
            "Policy updated by {$request->user()->email}",
            $request->user()
        );

        return response()->json([
            'employee' => $this->formatEmployee($user->fresh(['reportingManager:id,name,employee_code'])->loadCount(['tokens as active_sessions_count']), $request->user()->id, $policy),
            'revoked_sessions' => $revokedCount,
        ]);
    }

    public function bulkUpdateWorkMode(Request $request, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        $validated = $request->validate([
            'user_ids' => ['required', 'array', 'min:1', 'max:200'],
            'user_ids.*' => ['integer'],
            'mode' => ['required', Rule::in(['office_only', 'wfh_permanent', 'wfh_24h', 'wfh_7d'])],
            'revoke_sessions' => ['nullable', 'boolean'],
        ]);

        $mode = $validated['mode'];
        $targets = User::query()
            ->whereIn('role', User::PLATFORM_STAFF_ROLES)
            ->whereIn('id', $validated['user_ids'])
            ->get();

        if ($mode === 'office_only' && $policy->activeOfficeNetworks() === []) {
            $allHaveCustom = $targets->every(fn (User $u) => ! empty($u->custom_allowed_ips));
            abort_unless(
                $allHaveCustom,
                422,
                'Add and activate at least one Office WiFi IP before enforcing Office WiFi Only.'
            );
        }

        [$allowWfh, $expiresAt] = $this->resolveModeFields($mode, null);

        $meId = $request->user()->id;
        $callerIp = $policy->resolveClientIp($request);
        $callerInOffice = $policy->matchOfficeNetwork($callerIp) !== null;
        $updatedCount = 0;
        $skippedSelf = false;

        DB::transaction(function () use ($targets, $allowWfh, $expiresAt, $mode, $request, $policy, $meId, $callerInOffice, $callerIp, &$updatedCount, &$skippedSelf) {
            foreach ($targets as $target) {
                if ($mode === 'office_only' && $target->id === $meId && ! $callerInOffice && ! $policy->matchesCustomAllowlist($target, $callerIp)) {
                    $skippedSelf = true;

                    continue;
                }

                $target->forceFill([
                    'allow_work_from_home' => $allowWfh,
                    'wfh_expires_at' => $expiresAt,
                ])->save();

                if ($mode === 'office_only' && $request->boolean('revoke_sessions', true) && $target->id !== $meId) {
                    $target->tokens()->delete();
                }

                $updatedCount++;
            }
        });

        ActivityLog::record(
            $request->user(),
            "Bulk updated {$updatedCount} employee(s) to {$mode}",
            'User',
            null,
            ['user_ids' => $validated['user_ids'], 'mode' => $mode]
        );

        return response()->json([
            'updated_count' => $updatedCount,
            'skipped_self' => $skippedSelf,
        ]);
    }

    public function revokeSessions(Request $request, User $user, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        abort_unless($user->isPlatformEmployee(), 404);

        $currentTokenId = $request->user()->currentAccessToken()?->id;
        $query = $user->tokens();
        if ($user->id === $request->user()->id && $currentTokenId !== null) {
            $query->whereKeyNot($currentTokenId);
        }

        $revoked = $query->delete();

        ActivityLog::record($request->user(), "Force signed out {$revoked} session(s) for {$user->email}", 'User', $user->email);
        $policy->logEvent($user, EmployeeAccessLog::EVENT_SESSIONS_REVOKED, $request, null, "Revoked {$revoked} session(s)", $request->user());

        return response()->json(['revoked_count' => $revoked]);
    }

    public function officeNetworks(Request $request, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        $callerIp = $policy->resolveClientIp($request);

        return response()->json([
            'office_networks' => OfficeNetwork::with('addedBy:id,name')->orderByDesc('is_active')->orderByDesc('id')->get(),
            'caller_ip' => $callerIp,
            'caller_inside_office' => $policy->matchOfficeNetwork($callerIp) !== null,
        ]);
    }

    public function storeOfficeNetwork(Request $request, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'ip_or_cidr' => ['required', 'string', 'max:64'],
            'location' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:255'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $cleaned = $this->parseValidatedCidrs([$validated['ip_or_cidr']], 'ip_or_cidr')[0];

        abort_if(
            OfficeNetwork::where('ip_or_cidr', $cleaned)->exists(),
            422,
            "An office network rule for {$cleaned} already exists."
        );

        $network = OfficeNetwork::create([
            'name' => trim($validated['name']),
            'ip_or_cidr' => $cleaned,
            'location' => isset($validated['location']) ? trim($validated['location']) : null,
            'notes' => isset($validated['notes']) ? trim($validated['notes']) : null,
            'is_active' => $validated['is_active'] ?? true,
            'added_by' => $request->user()->id,
        ]);

        $policy->flushNetworkCache();
        ActivityLog::record($request->user(), "Added office network {$network->name} ({$network->ip_or_cidr})", 'OfficeNetwork', $network->ip_or_cidr);

        return response()->json(['office_network' => $network->load('addedBy:id,name')], 201);
    }

    public function updateOfficeNetwork(Request $request, OfficeNetwork $officeNetwork, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'ip_or_cidr' => ['sometimes', 'required', 'string', 'max:64'],
            'location' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $nextIp = $officeNetwork->ip_or_cidr;
        if (array_key_exists('ip_or_cidr', $validated)) {
            $nextIp = $this->parseValidatedCidrs([$validated['ip_or_cidr']], 'ip_or_cidr')[0];
            abort_if(
                OfficeNetwork::where('ip_or_cidr', $nextIp)->whereKeyNot($officeNetwork->id)->exists(),
                422,
                "Another office network already uses {$nextIp}."
            );
        }

        $nextActive = array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : $officeNetwork->is_active;
        if (! $nextActive && $officeNetwork->is_active) {
            $this->assertNotLastActiveNetworkIfOfficeOnlyUsersExist($officeNetwork->id);
        }

        $officeNetwork->update([
            'name' => array_key_exists('name', $validated) ? trim($validated['name']) : $officeNetwork->name,
            'ip_or_cidr' => $nextIp,
            'location' => array_key_exists('location', $validated) ? ($validated['location'] ? trim($validated['location']) : null) : $officeNetwork->location,
            'notes' => array_key_exists('notes', $validated) ? ($validated['notes'] ? trim($validated['notes']) : null) : $officeNetwork->notes,
            'is_active' => $nextActive,
        ]);

        $policy->flushNetworkCache();
        ActivityLog::record($request->user(), "Updated office network {$officeNetwork->name}", 'OfficeNetwork', $officeNetwork->ip_or_cidr);

        return response()->json(['office_network' => $officeNetwork->fresh()->load('addedBy:id,name')]);
    }

    public function destroyOfficeNetwork(Request $request, OfficeNetwork $officeNetwork, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        if ($officeNetwork->is_active) {
            $this->assertNotLastActiveNetworkIfOfficeOnlyUsersExist($officeNetwork->id);
        }

        $label = "{$officeNetwork->name} ({$officeNetwork->ip_or_cidr})";
        $officeNetwork->delete();
        $policy->flushNetworkCache();

        ActivityLog::record($request->user(), "Deleted office network {$label}", 'OfficeNetwork', $label);

        return response()->json(['deleted' => true]);
    }

    public function testIp(Request $request, EmployeeNetworkPolicyService $policy): JsonResponse
    {
        $validated = $request->validate([
            'ip' => ['required', 'ip'],
        ]);

        $ip = $validated['ip'];
        $match = $policy->matchOfficeNetwork($ip);

        return response()->json([
            'ip' => $ip,
            'classification' => NetworkIntel::classify($ip),
            'matches_office' => $match !== null,
            'matched_network' => $match,
        ]);
    }

    public function accessLogs(Request $request): JsonResponse
    {
        $event = $request->query('event');
        $role = $request->query('role');
        $search = trim((string) $request->query('search', ''));

        $query = EmployeeAccessLog::with(['user:id,name,email,role', 'actor:id,name']);

        if (is_string($event) && $event !== '' && $event !== 'all') {
            $query->where('event', $event);
        }

        if (is_string($role) && in_array($role, User::PLATFORM_STAFF_ROLES, true)) {
            $query->where('role', $role);
        }

        if ($search !== '') {
            $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $search).'%';
            $query->where(function (Builder $q) use ($like) {
                $q->where('email', 'like', $like)
                    ->orWhere('ip_address', 'like', $like)
                    ->orWhere('matched_network', 'like', $like)
                    ->orWhere('reason', 'like', $like);
            });
        }

        return response()->json([
            'logs' => $query->latest('id')->paginate(30),
        ]);
    }

    private function formatEmployee(User $u, int $meId, EmployeeNetworkPolicyService $policy): array
    {
        $mode = $u->effectiveWorkMode();

        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'handle' => $u->handle,
            'phone' => $u->phone,
            'role' => $u->role,
            'employee_code' => $u->employee_code,
            'department' => $u->staff_department,
            'designation' => $u->designation,
            'reporting_manager_id' => $u->reporting_manager_id,
            'reporting_manager_name' => $u->relationLoaded('reportingManager') ? $u->reportingManager?->name : null,
            'employment_type' => $u->employment_type ?? 'full_time',
            'employment_status' => $u->employment_status ?? 'active',
            'joined_at' => $u->joined_at?->toDateString(),
            'offboarded_at' => $u->offboarded_at,
            'must_change_password' => (bool) $u->must_change_password,
            'two_factor_enabled' => (bool) $u->two_factor_enabled,
            'two_factor_enabled_at' => $u->two_factor_enabled_at,
            'staff_access_preset' => $u->staff_access_preset,
            'is_read_only_staff' => (bool) $u->is_read_only_staff,
            'read_only_sections' => array_values(array_filter((array) ($u->read_only_sections ?? []))),
            'permissions' => $u->permissions ?? [],
            'allow_work_from_home' => (bool) ($u->allow_work_from_home ?? true),
            'effective_work_mode' => $mode,
            'wfh_expires_at' => $u->wfh_expires_at,
            'custom_allowed_ips' => array_values(array_filter((array) ($u->custom_allowed_ips ?? []))),
            'work_hours_restricted' => (bool) $u->work_hours_restricted,
            'work_hours_start' => $u->work_hours_start ?? '09:00',
            'work_hours_end' => $u->work_hours_end ?? '20:00',
            'work_days' => is_array($u->work_days) ? $u->work_days : [1, 2, 3, 4, 5, 6],
            'work_timezone' => $u->work_timezone ?? 'Asia/Kolkata',
            'is_blocked' => (bool) $u->is_blocked,
            'blocked_reason' => $u->blocked_reason,
            'last_login_ip' => $u->last_login_ip,
            'last_login_in_office' => $u->last_login_ip ? $policy->matchOfficeNetwork($u->last_login_ip) !== null : null,
            'last_login_at' => $u->last_login_at,
            'last_seen_at' => $u->last_seen_at,
            'active_sessions_count' => (int) ($u->active_sessions_count ?? 0),
            'is_self' => $u->id === $meId,
            'created_at' => $u->created_at,
        ];
    }

    private function generateUniqueHandle(string $name): string
    {
        $base = Str::slug($name) ?: 'employee';
        do {
            $candidate = Str::limit($base, 48, '').'-'.Str::lower(Str::random(5));
        } while (User::where('handle', $candidate)->exists());

        return $candidate;
    }

    private function generateNextEmployeeCode(): string
    {
        $num = User::whereIn('role', User::PLATFORM_STAFF_ROLES)->count() + 1;
        do {
            $code = 'APT-'.str_pad((string) $num, 4, '0', STR_PAD_LEFT);
            $num++;
        } while (User::where('employee_code', $code)->exists());

        return $code;
    }

    /**
     * @param  list<string>  $rawList
     * @return list<string>
     */
    private function parseValidatedCidrs(array $rawList, string $field): array
    {
        if ($rawList === []) {
            return [];
        }

        [$clean, $invalid] = NetworkIntel::parseRanges(implode("\n", $rawList));
        if ($invalid !== []) {
            throw ValidationException::withMessages([
                $field => ['Invalid IP or CIDR range(s): '.implode(', ', array_slice($invalid, 0, 5)).'. Use IPv4/IPv6 or CIDR like 203.0.113.0/24.'],
            ]);
        }

        return $clean;
    }

    private function resolveModeFields(string $mode, ?string $customUntil): array
    {
        return match ($mode) {
            'office_only' => [false, null],
            'wfh_permanent' => [true, null],
            'wfh_24h' => [true, now()->addHours(24)],
            'wfh_7d' => [true, now()->addDays(7)],
            'wfh_until' => [true, Carbon::parse((string) $customUntil)],
        };
    }

    /** @param list<string> $customIps */
    private function assertOfficeNetworkExistsForRestriction(EmployeeNetworkPolicyService $policy, array $customIps): void
    {
        if ($policy->activeOfficeNetworks() === [] && $customIps === []) {
            throw ValidationException::withMessages([
                'mode' => ['Add and activate at least one Office WiFi IP (or custom IP allowlist) before restricting an employee to Office WiFi Only.'],
            ]);
        }
    }

    private function assertNotLastActiveNetworkIfOfficeOnlyUsersExist(int $excludingNetworkId): void
    {
        $otherActiveExists = OfficeNetwork::where('is_active', true)->whereKeyNot($excludingNetworkId)->exists();
        if ($otherActiveExists) {
            return;
        }

        $officeOnlyEmployeesExist = User::query()
            ->whereIn('role', User::PLATFORM_STAFF_ROLES)
            ->get(['id', 'allow_work_from_home', 'wfh_expires_at', 'custom_allowed_ips'])
            ->contains(fn (User $u) => $u->effectiveWorkMode() === 'office_only' && empty($u->custom_allowed_ips));

        abort_if(
            $officeOnlyEmployeesExist,
            422,
            'Cannot disable or remove the last active Office WiFi network while employees are set to Office WiFi Only. Enable Work From Home or add another Office IP first.'
        );
    }
}
