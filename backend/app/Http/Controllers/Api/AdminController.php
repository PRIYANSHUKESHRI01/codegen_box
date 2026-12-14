<?php

namespace App\Http\Controllers\Api;

use App\Console\Commands\RemindPendingTpoPasswords;
use App\Http\Controllers\Controller;
use App\Jobs\SendAccountCredentialsEmail;
use App\Services\IssuedCredentialVault;
use App\Models\ActivityLog;
use App\Models\Article;
use App\Models\College;
use App\Models\Company;
use App\Models\Contest;
use App\Models\Interview;
use App\Models\PlacementDrive;
use App\Models\Plan;
use App\Models\Problem;
use App\Models\Submission;
use App\Models\Subscription;
use App\Models\User;
use App\Services\CollegeDepartmentService;
use App\Services\SectionCoordinatorService;
use App\Support\BranchAudience;
use App\Services\SubscriptionService;
use App\Services\Vault\MellowVaultUserSyncService;
use App\Support\SingleMail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Mellow-internal-staff-only operations (role: admin_internal, superadmin).
 * A college_tpo account is blocked from every route here by the
 * role:admin_internal,superadmin middleware applied in routes/api.php —
 * that is what makes "TPOs can't see the Mellow dashboard" a server-enforced
 * fact rather than a UI convention.
 */
class AdminController extends Controller
{
    /**
     * Real, database-backed KPIs for the Mellow Ops "Overview" tab — every
     * figure is a live COUNT/SUM query, same convention as
     * SuperAdminController::overview(), just scoped to what admin_internal
     * actually manages (colleges, the individual-coder platform-user base,
     * the shared companies/contests/problems catalog) rather than the
     * superadmin-only staff/revenue breakdown. Colleges/TPOs is the only
     * segment admin_internal manages that superadmin's own overview also
     * happens to report, and deliberately reused rather than reimplemented.
     */
    public function overview()
    {
        return response()->json(Cache::remember('admin:overview:v1', 30, function () {
            $colleges = College::all(['id', 'name']);

            // One batched query for all college base subscriptions rather than N+1 per college.
            $activeBaseByCollege = Subscription::where('subscriber_type', College::class)
                ->where('status', Subscription::STATUS_ACTIVE)
                ->whereHas('plan', fn ($q) => $q->where('kind', Plan::KIND_BASE))
                ->orderByDesc('started_at')
                ->orderByDesc('id')
                ->get(['id', 'subscriber_id', 'status', 'current_period_end', 'started_at'])
                ->unique('subscriber_id')
                ->keyBy('subscriber_id');

            return [
                'segments' => [
                    'colleges' => $colleges->count(),
                    'platform_users' => User::where('role', User::ROLE_USER)->count(),
                    'companies' => Company::count(),
                    'contests' => Contest::count(),
                    'interviews' => Interview::excludingPractice()->count(),
                    'placement_drives' => PlacementDrive::count(),
                    'problems' => Problem::count(),
                    'articles' => Article::count(),
                ],
                'submissions_today' => Submission::where('submitted_on', now()->toDateString())->count(),
                'signups_last_7_days' => User::where('role', User::ROLE_USER)->where('created_at', '>=', now()->subDays(7))->count(),
                // Colleges whose institutional plan lapses within 2 weeks — a
                // real, actionable renewal-risk list, not a decorative count.
                'colleges_renewing_soon' => $colleges
                    ->map(function (College $college) use ($activeBaseByCollege) {
                        $subscription = $activeBaseByCollege->get($college->id);

                        return $subscription?->isActive()
                            ? ['id' => $college->id, 'name' => $college->name, 'days_remaining' => $subscription->daysRemaining()]
                            : null;
                    })
                    ->filter(fn (?array $c) => $c !== null && $c['days_remaining'] <= 14)
                    ->sortBy('days_remaining')
                    ->values(),
            ];
        }));
    }

    /**
     * List every partner college together with its TPO account(s), for the
     * Mellow "Partner Universities" governance screen.
     */
    public function colleges()
    {
        $colleges = College::withCount(['users as active_students_count' => function ($query) {
            $query->where('role', User::ROLE_USER);
        }])
            ->with(['collegeDepartments', 'users' => function ($query) {
                $query->where('role', User::ROLE_ADMIN_TPO);
            }])
            ->latest()
            ->get();

        // Attach each college's current plan status so the "Partner
        // Universities" screen can show a countdown without a per-row
        // follow-up request — not a stored column, so this can't drift.
        $colleges->each(function (College $college) {
            $subscription = $college->activeSubscription();
            $college->subscription_id = $subscription?->id;
            $college->subscription_days_remaining = $subscription?->isActive() ? $subscription->daysRemaining() : null;
            $college->subscription_status = $subscription?->status;
            $college->subscription_is_trial = $subscription?->isActive() ? (bool) $subscription->is_trial : false;
            // Null legitimately means custom/Academic-Enterprise pricing with
            // no fixed number on file — never fabricated as a real figure.
            $college->plan_price = $subscription?->plan?->annual_price;
            // Null = unlimited (Academic Enterprise) — same convention as
            // College::studentLimit(), which every enforcement point reads.
            $college->plan_max_students = $subscription?->plan?->max_students;
            $college->project_lab_access = (bool) $subscription?->plan?->project_lab_access;
        });

        return response()->json([
            'colleges' => $colleges,
            'tpo_push_mail_global_enabled' => RemindPendingTpoPasswords::isGloballyEnabled(),
        ]);
    }

    /**
     * Onboard a new partner college and provision its TPO account in one step.
     */
    public function storeCollege(Request $request, SubscriptionService $subscriptionService)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'short_code' => ['nullable', 'string', 'max:20', 'unique:colleges,short_code'],
            'city' => ['nullable', 'string', 'max:255'],
            'state' => ['nullable', 'string', 'max:255'],
            'tier' => ['required', Rule::in(['Academic Enterprise', 'Pro Campus', 'Standard', 'Custom'])],
            // Only meaningful (and required) when tier=Custom — a negotiated
            // seat count that doesn't match any catalog plan. See
            // SubscriptionService::assignCustomInstitutionPlan().
            'custom_max_students' => [Rule::requiredIf($request->input('tier') === 'Custom'), 'nullable', 'integer', 'min:1'],
            'custom_annual_price' => ['nullable', 'integer', 'min:0'],
            'tpo_name' => ['required', 'string', 'max:255'],
            'tpo_email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            // Demo onboarding — the chosen tier still governs WHAT the
            // college gets (feature set, seat cap), only HOW LONG is
            // overridden to this instead of the plan's normal 365-day
            // duration_days. Capped at 90 days as a guardrail against an
            // accidental unbounded "demo" (e.g. a typo'd day count).
            'is_demo' => ['nullable', 'boolean'],
            'demo_days' => [Rule::requiredIf($request->boolean('is_demo')), 'nullable', 'integer', 'min:1', 'max:90'],
            // The departments the college runs from day one (default: Engineering & Technology). Changeable later by the college and by staff.
            'departments' => ['nullable', 'array', 'min:1', 'max:20'],
            'departments.*' => ['string', Rule::exists('departments', 'code')],
        ], [
            // The default "The tpo email has already been taken." never said what to do.
            // Emails are unique across EVERY role, so a student/staff account (or a
            // previous test onboarding) using this address blocks it too.
            'tpo_email.unique' => 'That email already belongs to an existing AptRun account (a student, staff member or another TPO). Use a different email for this TPO.',
            'short_code.unique' => 'That short code is already used by another college. Pick a different one, or leave it blank to generate one.',
        ]);

        $trialDays = $request->boolean('is_demo') ? (int) $validated['demo_days'] : null;

        [$college, $tpo, $temporaryPassword] = DB::transaction(function () use ($validated, $request) {
            $college = College::create([
                'name' => $validated['name'],
                'short_code' => $validated['short_code'] ?? $this->uniqueShortCode($validated['name']),
                'city' => $validated['city'] ?? null,
                'state' => $validated['state'] ?? null,
                'tier' => $validated['tier'],
            ]);

            $temporaryPassword = Str::password(16);

            $tpo = User::create([
                'name' => $validated['tpo_name'],
                'email' => $validated['tpo_email'],
                'handle' => Str::slug($validated['tpo_name']).'-'.Str::lower(Str::random(4)),
                'password' => Hash::make($temporaryPassword),
                'must_change_password' => true,
                'role' => User::ROLE_ADMIN_TPO,
                'college_id' => $college->id,
            ]);

            app(IssuedCredentialVault::class)->keep($tpo, $temporaryPassword, 'created');

            app(CollegeDepartmentService::class)->initialise($college, $validated['departments'] ?? null, $request->user());

            return [$college, $tpo, $temporaryPassword];
        });

        // The tier chosen at onboarding IS the institution plan — activate
        // it immediately so the college is subscribed from day one, rather
        // than requiring a separate follow-up step.
        if ($validated['tier'] === 'Custom') {
            $subscriptionService->assignCustomInstitutionPlan(
                $college,
                (int) $validated['custom_max_students'],
                $validated['custom_annual_price'] ?? null,
                $request->user(),
                $trialDays
            );
        } else {
            $plan = Plan::where('audience', Plan::AUDIENCE_INSTITUTION)->where('name', $college->tier)->first();
            if ($plan !== null) {
                $subscriptionService->assignInstitutionPlan($college, $plan, $request->user(), $trialDays);
            }
        }

        ActivityLog::record(
            $request->user(),
            'Onboarded a new partner college',
            'College',
            $college->name,
            [
                'tier' => $college->tier,
                'tpo_email' => $tpo->email,
                ...($trialDays !== null ? ['is_demo' => true, 'demo_days' => $trialDays] : []),
            ]
        );

        // Sent right here, not queued: the college has to get its login even
        // on a server with no queue worker running. The response says whether
        // it went out so the admin knows to hand the password over themselves
        // when it didn't (it is returned below either way).
        $emailed = SingleMail::now(new SendAccountCredentialsEmail($tpo->id, $temporaryPassword));

        return response()->json([
            'college' => $college,
            'tpo' => $tpo,
            'temporary_password' => $temporaryPassword,
            'credentials_email_sent' => $emailed,
        ], 201);
    }

    /**
     * Derives a short code from the college name when the caller didn't
     * supply one, guaranteed unique by appending a numeric suffix on
     * collision — two colleges sharing the first few letters of their name
     * (e.g. two "Indian Institute of Technology..." campuses) would
     * otherwise both derive the same truncated code and the second
     * onboarding would fail with a raw, unhandled unique-constraint DB
     * error instead of just... picking a different code.
     */
    private function uniqueShortCode(string $name): string
    {
        $base = Str::upper(Str::substr(Str::slug($name, ''), 0, 6)) ?: 'COLLEGE';
        $code = $base;
        $suffix = 1;

        while (College::where('short_code', $code)->exists()) {
            $suffix++;
            $code = "{$base}{$suffix}";
        }

        return $code;
    }

    /**
     * List TPO (and other) accounts scoped to a specific college.
     */
    public function collegeTpos(College $college)
    {
        return response()->json([
            'college' => $college,
            'tpos' => $college->tpoAdmins()->get(),
        ]);
    }

    /**
     * Assign, change or renew a college's institutional plan. Always
     * admin-triggered — a college "buys the whole sandbox" through a sales
     * conversation, never a self-serve checkout — and covers every student
     * at that college for free (see User::effectiveSubscription()).
     */
    public function assignCollegeSubscription(Request $request, College $college, SubscriptionService $subscriptionService)
    {
        $validated = $request->validate([
            'plan_code' => ['nullable', 'string', 'exists:plans,code', 'required_without:max_students'],
            // The custom-seat-count path — an alternative to plan_code, not
            // a companion to it. See SubscriptionService::assignCustomInstitutionPlan().
            'max_students' => ['nullable', 'integer', 'min:1', 'required_without:plan_code'],
            'annual_price' => ['nullable', 'integer', 'min:0'],
            'project_lab_access' => ['nullable', 'boolean'],
        ]);

        $projectLabAccess = isset($validated['project_lab_access']) ? (bool) $validated['project_lab_access'] : null;

        if (! empty($validated['plan_code'])) {
            $plan = Plan::where('code', $validated['plan_code'])->first();

            if ($plan->audience !== Plan::AUDIENCE_INSTITUTION) {
                return response()->json(['message' => 'That plan is not an institution plan.'], 422);
            }

            if ($projectLabAccess !== null && (bool) $plan->project_lab_access !== $projectLabAccess) {
                $customPlan = Plan::updateOrCreate(
                    ['code' => "custom-college-{$college->id}"],
                    [
                        'name' => $plan->name,
                        'audience' => Plan::AUDIENCE_INSTITUTION,
                        'annual_price' => $plan->annual_price,
                        'duration_days' => $plan->duration_days ?? 365,
                        'is_active' => true,
                        'max_students' => $plan->max_students,
                        'drive_access' => $plan->drive_access,
                        'hackathon_access' => $plan->hackathon_access,
                        'vault_access' => $plan->vault_access,
                        'project_lab_access' => $projectLabAccess,
                        'max_workspace_hours_per_month' => $projectLabAccess ? 80 : null,
                        'max_active_projects' => $projectLabAccess ? 3 : null,
                    ]
                );
                $subscription = $subscriptionService->assignInstitutionPlan($college, $customPlan, $request->user());
            } else {
                $subscription = $subscriptionService->assignInstitutionPlan($college, $plan, $request->user());
            }
        } else {
            $subscription = $subscriptionService->assignCustomInstitutionPlan(
                $college,
                (int) $validated['max_students'],
                $validated['annual_price'] ?? null,
                $request->user(),
                projectLabAccess: $projectLabAccess ?? true
            );
        }

        $plan = $subscription->plan;

        return response()->json([
            'college' => $college->fresh(),
            'subscription' => [
                'id' => $subscription->id,
                'plan' => [
                    'code' => $plan->code,
                    'name' => $plan->name,
                    'max_students' => $plan->max_students,
                    'project_lab_access' => (bool) $plan->project_lab_access,
                ],
                'days_remaining' => $subscription->daysRemaining(),
                'started_at' => $subscription->started_at,
                'current_period_end' => $subscription->current_period_end,
            ],
        ]);
    }

    /**
     * End a college's subscription immediately.
     */
    public function cancelCollegeSubscription(Request $request, College $college, SubscriptionService $subscriptionService)
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:300'],
        ]);

        $subscription = $college->activeSubscription();

        if ($subscription === null || ! $subscription->isActive()) {
            return response()->json(['message' => "{$college->name} has no active plan to end."], 422);
        }

        $subscriptionService->cancel($subscription, $request->user(), $validated['reason']);

        return response()->json([
            'college' => $college->fresh(),
            'message' => "{$college->name}'s plan has been ended.",
        ]);
    }

    /**
     * Live seat-count adjustment — deliberately separate from
     * assignCollegeSubscription() above, which always cycles the whole
     * subscription (cancels + creates fresh, resetting the renewal date).
     * This only changes max_students, via
     * SubscriptionService::adjustSeatLimit(), so nudging a college's seat
     * cap up or down from the dashboard never resets a renewal date or a
     * running demo countdown. 0 is a valid value here (freezes new imports
     * without touching anyone already enrolled) — unlike every other
     * seat-count input in this controller, which requires at least 1.
     */
    public function adjustCollegeSeats(Request $request, College $college, SubscriptionService $subscriptionService)
    {
        $validated = $request->validate([
            'max_students' => ['required', 'integer', 'min:0'],
        ]);

        $subscription = $subscriptionService->adjustSeatLimit($college, $validated['max_students'], $request->user());

        return response()->json([
            'college' => $college->fresh(),
            'subscription' => [
                'plan' => [
                    'code' => $subscription->plan->code,
                    'name' => $subscription->plan->name,
                    'max_students' => $subscription->plan->max_students,
                ],
                'days_remaining' => $subscription->daysRemaining(),
                'is_trial' => $subscription->is_trial,
                'current_period_end' => $subscription->current_period_end,
            ],
        ]);
    }

    /**
     * Block or unblock a TPO account. Mellow staff manage TPOs; TPOs cannot
     * touch this endpoint (blocked by the role middleware) nor each other's
     * accounts (not exposed to them at all).
     */
    public function toggleTpoBlock(Request $request, User $user)
    {
        $result = $this->toggleBlock($request, $user, [User::ROLE_ADMIN_TPO], 'This endpoint only manages college TPO accounts.');

        return $result instanceof User ? response()->json(['tpo' => $result->fresh('college')]) : $result;
    }

    /**
     * Section Coordinator management, scoped to any college Ops/superadmin
     * chooses — the escape hatch for support/onboarding scenarios a TPO
     * can't or hasn't handled themselves (TpoCoordinatorController's own
     * routes are deliberately admin_tpo-only and scoped to
     * $user->college_id, which staff accounts don't have). Every method
     * here reuses SectionCoordinatorService — the exact same account-
     * creation/section-uniqueness logic as the TPO's own self-service path,
     * so the two can never drift apart.
     */
    public function collegeCoordinators(College $college, SectionCoordinatorService $coordinators)
    {
        $list = $coordinators->listFor($college->id);

        return response()->json([
            'coordinators' => $list->map(fn (User $c) => $coordinators->payload($c, $college->id))->all(),
            'sections' => $coordinators->sectionsFor($college->id),
        ]);
    }

    public function storeCoordinatorForCollege(Request $request, College $college, SectionCoordinatorService $coordinators)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'section' => ['required', 'string', 'max:20'],
            'phone' => ['nullable', 'string', 'max:20'],
            ...BranchAudience::rules('branch_scope'),
        ]);

        $coordinator = $coordinators->create($college->id, $validated, $request->user());

        return response()->json([
            'coordinator' => $coordinators->payload($coordinator, $college->id),
        ], 201);
    }

    /** Reassign which section a coordinator covers — same as the TPO's own update(), just reachable without being that coordinator's own TPO. */
    public function updateCoordinatorSection(Request $request, User $user, SectionCoordinatorService $coordinators)
    {
        abort_unless($user->role === User::ROLE_SECTION_COORDINATOR, 404);

        $validated = $request->validate([
            'section' => ['required', 'string', 'max:20'],
            'phone' => ['nullable', 'string', 'max:20'],
            ...BranchAudience::rules('branch_scope'),
        ]);

        $coordinator = $coordinators->updateSection($user, $validated, $request->user());

        return response()->json(['coordinator' => $coordinators->payload($coordinator, $coordinator->college_id)]);
    }

    public function toggleCoordinatorBlock(Request $request, User $user, SectionCoordinatorService $coordinators)
    {
        $result = $this->toggleBlock($request, $user, [User::ROLE_SECTION_COORDINATOR], 'This endpoint only manages Section Coordinator accounts.');

        return $result instanceof User
            ? response()->json(['coordinator' => $coordinators->payload($result->fresh(), $result->college_id)])
            : $result;
    }

    /**
     * List student/coder ("user" role) accounts, for the Mellow "Platform
     * Users" management screen — separate from TPO accounts, which are
     * managed only via the colleges endpoints above.
     */
    /**
     * Paginated (not a bare ->get()) — a single college's bulk-imported
     * roster alone can run into the thousands, and this list spans every
     * college combined, so an unpaginated response would ship the whole
     * students table on every page load.
     */
    public function users(Request $request)
    {
        $query = User::where('role', User::ROLE_USER)->with('college:id,name');

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('handle', 'like', "%{$search}%");
            });
        }

        // ?college= none|any|<id> — lets the Platform Users screen narrow
        // this combined-across-every-college list down to just individual
        // (no-college) coders, every college-affiliated student regardless
        // of which college, or one specific college's roster.
        if ($college = $request->query('college')) {
            if ($college === 'none') {
                $query->whereNull('college_id');
            } elseif ($college === 'any') {
                $query->whereNotNull('college_id');
            } elseif (is_numeric($college)) {
                $query->where('college_id', (int) $college);
            }
        }

        if ($mvSource = $request->query('mv_source')) {
            if ($mvSource === 'mellow_vault') {
                $query->where(fn ($q) => $q->whereNotNull('mv_profile_percentage')
                    ->orWhereNotNull('mv_skill')
                    ->orWhereNotNull('mellow_vault_dev_id')
                    ->orWhereNotNull('mellow_vault_profile_synced_at'));
            } elseif ($mvSource === 'aptrun_only') {
                $query->whereNull('mv_profile_percentage')
                    ->whereNull('mv_skill')
                    ->whereNull('mellow_vault_dev_id')
                    ->whereNull('mellow_vault_profile_synced_at');
            }
        }

        $page = $query->latest()->paginate(50);
        $page->getCollection()->transform(function (User $u) {
            $u->ensureAptrunId();

            return \App\Services\Vault\MellowVaultProfileSyncService::attachOriginAttributes($u);
        });

        return $page;
    }

    /**
     * Create a new student/coder account on a user's behalf (e.g. onboarding
     * someone without requiring them to self-register first, or adding a
     * single straggler to a college's roster without a full CSV re-upload).
     */
    public function storeUser(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'handle' => ['required', 'string', 'max:64', 'alpha_dash', 'unique:users,handle'],
            'college_id' => ['nullable', 'integer', 'exists:colleges,id'],
        ]);

        // Same seat cap every other student-creation path enforces (bulk
        // import, TPO's single-add) — a "strict" limit has no admin-tool
        // backdoor. If a college genuinely needs more room, the fix is
        // assigning it a bigger (or custom) plan, not bypassing the check.
        if (! empty($validated['college_id'])) {
            $college = College::find($validated['college_id']);

            // See StudentImportService::import() for why this must come
            // before the seat-cap check below — a null studentLimit() means
            // EITHER "active and unlimited" OR "no active subscription",
            // and those can't share one null check.
            if (! $college->hasActiveSubscription()) {
                throw ValidationException::withMessages([
                    'college_id' => ["{$college->name}'s subscription has expired. Assign a plan before adding more students."],
                ]);
            }

            $limit = $college->studentLimit();

            if ($limit !== null && $college->studentCount() >= $limit) {
                $planName = $college->activePlan()?->name ?? 'current';

                throw ValidationException::withMessages([
                    'college_id' => ["{$college->name} is already at its {$planName} plan's limit of {$limit} students. Assign a bigger plan to add more."],
                ]);
            }
        }

        $temporaryPassword = Str::password(16);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'handle' => $validated['handle'],
            'password' => Hash::make($temporaryPassword),
            'must_change_password' => true,
            'role' => User::ROLE_USER,
            'college_id' => $validated['college_id'] ?? null,
        ]);

        app(IssuedCredentialVault::class)->keep($user, $temporaryPassword, 'created', $request->user());

        // Automatically sync to Mellow Vault developer_details_tb
        try {
            app(MellowVaultUserSyncService::class)->syncUser($user, $temporaryPassword);
        } catch (\Throwable $e) {
            // Fail soft
        }

        ActivityLog::record($request->user(), 'Created a student account', 'User', $user->name, ['email' => $user->email]);

        $emailed = SingleMail::now(new SendAccountCredentialsEmail($user->id, $temporaryPassword));

        return response()->json([
            'user' => $user->load('college:id,name'),
            'temporary_password' => $temporaryPassword,
            'credentials_email_sent' => $emailed,
        ], 201);
    }

    /**
     * Block or unblock a student/coder account.
     */
    public function toggleUserBlock(Request $request, User $user)
    {
        $result = $this->toggleBlock($request, $user, [User::ROLE_USER], 'This endpoint only manages student/coder accounts.');

        return $result instanceof User ? response()->json(['user' => $result->fresh()]) : $result;
    }

    /**
     * Shared block/unblock logic, scoped to an allow-list of roles so Mellow
     * staff can only ever moderate TPOs and students — never other staff or
     * superadmin accounts.
     */
    private function toggleBlock(Request $request, User $user, array $allowedRoles, string $errorMessage)
    {
        if (! in_array($user->role, $allowedRoles, true)) {
            return response()->json(['message' => $errorMessage], 422);
        }

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $user->is_blocked = ! $user->is_blocked;
        $user->blocked_at = $user->is_blocked ? now() : null;
        $user->blocked_reason = $user->is_blocked ? ($validated['reason'] ?? null) : null;
        $user->blocked_by = $user->is_blocked ? $request->user()->id : null;
        $user->save();

        ActivityLog::record(
            $request->user(),
            $user->is_blocked ? 'Blocked an account' : 'Unblocked an account',
            'User',
            $user->name,
            array_filter(['role' => $user->role, 'reason' => $validated['reason'] ?? null])
        );

        return $user;
    }
}
