<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\ConfirmsSuperadminPassword;
use App\Console\Commands\RemindPendingTpoPasswords;
use App\Http\Controllers\Controller;
use App\Enums\NotificationType;
use App\Jobs\SendAccountCredentialsEmail;
use App\Models\ActivityLog;
use App\Models\ActivityPageView;
use App\Models\ActivityVisit;
use App\Models\AuthEvent;
use App\Models\College;
use App\Models\Company;
use App\Models\ContactRequest;
use App\Models\FeatureFlag;
use App\Models\IntegritySession;
use App\Models\InterviewProctoringSession;
use App\Models\InterviewSession;
use App\Models\NewsletterSubscriber;
use App\Models\Plan;
use App\Models\StaffRoleTemplate;
use App\Models\Submission;
use App\Models\Subscription;
use App\Models\User;
use App\Models\VaultInterviewQualification;
use App\Services\ClientReleaseService;
use App\Services\CollegePurgeService;
use App\Services\InfrastructureHealthService;
use App\Services\IssuedCredentialVault;
use App\Services\Judge\JudgeStatusService;
use App\Services\LeadAssignmentService;
use App\Services\NotificationService;
use App\Services\ReadinessScoreService;
use App\Services\ScoreLedger;
use App\Services\StudentStatsService;
use App\Services\Vault\MellowVaultUserSyncService;
use App\Support\SingleMail;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Superadmin-only operations that sit a trust tier above admin_internal:
 * managing accounts of EVERY role (including other Mellow staff, and other
 * superadmins), a real segmented platform overview, and the platform's real
 * audit trail. `AdminController` deliberately cannot touch staff/superadmin
 * accounts — this is where that ceiling is lifted, for the one role trusted
 * to hold it.
 */
class SuperAdminController extends Controller
{
    use ConfirmsSuperadminPassword;

    /**
     * Every account on the platform, any role — admin_internal's own user
     * list is student-only by design, so this is the only real cross-role
     * directory. Paginated for the same reason AdminController::users() is:
     * a bulk-imported college alone can put thousands of rows in `users`.
     *
     * `roles` (comma-separated) lets a caller fetch several roles in one
     * request (e.g. the Mellow Staff tab wants admin_internal+
     * admin_marketing+superadmin at once) and takes priority over the
     * single `role` param, kept for backward compatibility. `has_college`
     * (0|1) is only meaningful for role=user — it splits Students (have a
     * college) from Mellow Direct leads (don't), see
     * User::isMellowDirectLead(). `college_id` narrows further to one
     * specific college's roster (Students tab's college filter).
     */
    public function users(Request $request)
    {
        $query = User::query()->with('college:id,name');

        $this->applySearch($query, $request);
        $this->applyRoles($query, $request);

        if ($request->has('has_college')) {
            $request->boolean('has_college')
                ? $query->whereNotNull('college_id')
                : $query->whereNull('college_id');
        }

        if ($status = $request->query('status')) {
            if ($status === 'blocked') {
                $query->where('is_blocked', true);
            } elseif ($status === 'active') {
                $query->where('is_blocked', false);
            }
        } elseif ($request->has('is_blocked')) {
            $query->where('is_blocked', $request->boolean('is_blocked'));
        }

        // Login/password setup state filter for CSV-imported & provisioned students
        if ($activationStatus = $request->query('activation_status')) {
            match ($activationStatus) {
                'pending' => $query->where('must_change_password', true),
                'not_received' => $query->where('must_change_password', true)->whereNull('credentials_email_sent_at'),
                'sent_pending' => $query->where('must_change_password', true)->whereNotNull('credentials_email_sent_at'),
                'activated' => $query->where('must_change_password', false),
                default => null,
            };
        }

        // Narrow to one university's roster (every role that belongs to one: students, TPOs, coordinators), or `none` for the
        // accounts that belong to no university (Mellow staff, hiring companies, individual coders).
        $this->applyCollege($query, $request);

        // One department's students (Engineering, Management, Commerce, Arts …); a student never classified counts as engineering.
        if (($department = $request->query('department')) && is_string($department)) {
            $this->applyDepartment($query, $department);
        }

        // Narrow to one canonical branch (or `none` for unassigned/unmapped students).
        if (($branchCode = $request->query('branch_code')) && is_string($branchCode)) {
            $query->where('role', User::ROLE_USER);
            $branchCode === 'none'
                ? $query->whereNull('users.branch_code')
                : $query->where('users.branch_code', $branchCode);
        }

        // The plan a student holds THEMSELVES (not their college's): a plan code, `paid` for any
        // paid one, `free` for Coder, or `none` for no running plan at all. This is the filter the
        // "who is on what" question needs — a college-covered student's own plan is what lapses
        // if the college does.
        $this->applyPlan($query, $request->query('plan'));

        // Readiness & Vault AI score filtering
        if ($request->filled('min_readiness')) {
            $min = (int) $request->query('min_readiness');
            $query->where('users.readiness_score', '>=', $min);
        }

        if ($request->filled('max_readiness')) {
            $max = (int) $request->query('max_readiness');
            $query->where(fn ($q) => $q->whereNull('users.readiness_score')->orWhere('users.readiness_score', '<=', $max));
        }

        if ($request->filled('min_vault_ai')) {
            $minVault = (float) $request->query('min_vault_ai');
            $query->where('users.vault_ai_score', '>=', $minVault);
        }

        if ($request->filled('readiness_tier')) {
            $tier = $request->query('readiness_tier');
            if ($tier === 'Placement Ready') {
                $query->where('users.readiness_score', '>=', (int) config('readiness.tiers.placement_ready', 75));
            } elseif ($tier === 'In Progress') {
                $query->where('users.readiness_score', '>=', (int) config('readiness.tiers.in_progress', 45))
                      ->where('users.readiness_score', '<', (int) config('readiness.tiers.placement_ready', 75));
            } elseif ($tier === 'Needs Training') {
                $query->where(fn ($q) => $q->whereNull('users.readiness_score')->orWhere('users.readiness_score', '<', (int) config('readiness.tiers.in_progress', 45)));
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

        $sort = $request->query('sort');
        match ($sort) {
            'readiness_desc' => $query->orderByRaw('users.readiness_score is null')->orderByDesc('users.readiness_score')->latest('users.id'),
            'readiness_asc' => $query->orderByRaw('users.readiness_score is null')->orderBy('users.readiness_score')->latest('users.id'),
            'vault_ai_desc' => $query->orderByRaw('users.vault_ai_score is null')->orderByDesc('users.vault_ai_score')->latest('users.id'),
            'vault_ai_asc' => $query->orderByRaw('users.vault_ai_score is null')->orderBy('users.vault_ai_score')->latest('users.id'),
            default => $query->latest(),
        };

        $page = $query->paginate(50);

        // Whether a superadmin could look up the temporary password this account was issued — a presence check on one
        // page of ids, never the password and never a hash comparison (see IssuedCredentialVault::statesFor()).
        $credentialStates = app(IssuedCredentialVault::class)->statesFor($page->getCollection());

        // The readiness tier on each student row is the expensive part of this list: scored one student at a time it is
        // a dozen queries and a pile of PHP per row, which made a 50-row page take several seconds (and, on the
        // single-threaded dev server, held every other request up behind it). Scored for the whole page at once it is
        // a handful of queries — the same bulk pass the TPO roster and the placement reports use.
        app(ReadinessScoreService::class)->prime($page->getCollection()->filter(fn (User $u) => $u->role === User::ROLE_USER));

        // Real, cheap-per-row enrichment bounded to this one page (≤50 rows)
        // — same bounded-loop precedent as AdminController::colleges() and
        // MarketingLeadController::leadSummary(), never run across the whole
        // unfiltered table.
        $page->getCollection()->transform(function (User $user) use ($credentialStates) {
            $user->ensureAptrunId();
            $user->credential_state = $credentialStates[$user->id] ?? IssuedCredentialVault::STATE_NOT_RECORDED;
            $coverage = $user->subscriptionCoverage();
            $user->subscription_plan_name = $coverage['plan']?->name;
            $user->subscription = $coverage['plan'] ? [
                'plan_code' => $coverage['plan']->code,
                'plan_name' => $coverage['plan']->name,
                'source' => $coverage['source'],
                'days_remaining' => $coverage['days_remaining'],
                'is_trial' => $coverage['is_trial'],
                'ends_at' => $coverage['subscription']?->current_period_end,
            ] : null;
            if ($user->role === User::ROLE_USER) {
                $user->readiness_tier = $user->readinessTier();
                $user->readiness_score = $user->readinessScore();
                app(ScoreLedger::class)->readiness($user->id, $user->readiness_score);
                \App\Services\Vault\MellowVaultProfileSyncService::attachOriginAttributes($user);
            } else {
                $user->setAttribute('is_mellow_vault_user', false);
                $user->setAttribute('account_origin', 'aptrun');
                $user->setAttribute('mellow_vault_profile_percent', 0);
            }

            return $user;
        });

        return $page;
    }

    private function applySearch(Builder $query, Request $request): void
    {
        if ($search = trim((string) $request->query('search'))) {
            $hasAptrunId = User::hasAptrunIdColumn();
            $query->where(function ($q) use ($search, $hasAptrunId) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('handle', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('roll_number', 'like', "%{$search}%");
                if ($hasAptrunId) {
                    $q->orWhere('aptrun_id', 'like', "%{$search}%");
                }
            });
        }
    }

    /** `roles` (comma-separated) wins over the single `role`; unknown values are dropped rather than rejected. */
    private function applyRoles(Builder $query, Request $request): void
    {
        if ($excludeRole = $request->query('exclude_role')) {
            $query->where('role', '!=', $excludeRole);
        }
        if ($excludeRoles = $request->query('exclude_roles')) {
            $query->whereNotIn('role', explode(',', (string) $excludeRoles));
        }

        if ($roles = $request->query('roles')) {
            $validRoles = array_intersect(explode(',', (string) $roles), User::ROLES);
            if ($validRoles !== []) {
                $query->whereIn('role', $validRoles);
            }
        } elseif ($role = $request->query('role')) {
            $query->where('role', $role);
        }
    }

    private function applyCollege(Builder $query, Request $request): void
    {
        $collegeId = $request->query('college_id');

        if ($collegeId === 'none') {
            $query->whereNull('college_id');
        } elseif ($collegeId !== null && $collegeId !== '' && ctype_digit((string) $collegeId)) {
            $query->where('college_id', (int) $collegeId);
        }
    }

    /**
     * What the directory's filter bar needs to be honest: how many accounts of each ROLE the current university + search
     * leaves (so picking a university shows "TPOs 1 · Coordinators 4 · Students 230" before you click anything), how
     * many accounts each UNIVERSITY has for the current role + search (so the list can say which universities have any),
     * and — for the Students tab — how many students each DEPARTMENT has under the current university + search.
     * Grouped counts only, never row data, so it stays cheap on a table of thousands.
     *
     * Every filter the list itself understands narrows these numbers the same way it narrows the list, so a count on a
     * chip or in the university picker is exactly what clicking it will show: `department` narrows the university
     * counts (students of that department only), `has_college` narrows the department counts.
     */
    public function directoryFacets(Request $request)
    {
        $department = $request->query('department');
        $department = is_string($department) && $department !== '' ? $department : null;
        // A plan only exists for students: choosing one narrows the students, the university counts and the "All" total to them.
        $plan = $request->query('plan');
        $plan = is_string($plan) && $plan !== '' ? $plan : null;

        $byRole = User::query();
        if ($excludeRole = $request->query('exclude_role')) {
            $byRole->where('role', '!=', $excludeRole);
        }
        if ($excludeRoles = $request->query('exclude_roles')) {
            $byRole->whereNotIn('role', explode(',', (string) $excludeRoles));
        }
        if ($status = $request->query('status')) {
            if ($status === 'blocked') {
                $byRole->where('is_blocked', true);
            } elseif ($status === 'active') {
                $byRole->where('is_blocked', false);
            }
        }
        $this->applySearch($byRole, $request);
        $this->applyCollege($byRole, $request);
        $roles = $byRole->selectRaw('role, COUNT(*) as accounts')->groupBy('role')->pluck('accounts', 'role');

        // What the "All" chip would list: every account — or, with a plan chosen, only the students on it.
        $total = (int) $roles->sum();
        if ($plan !== null) {
            $students = User::query()->where('role', User::ROLE_USER);
            if ($excludeRole = $request->query('exclude_role')) {
                $students->where('role', '!=', $excludeRole);
            }
            if ($status = $request->query('status')) {
                if ($status === 'blocked') {
                    $students->where('is_blocked', true);
                } elseif ($status === 'active') {
                    $students->where('is_blocked', false);
                }
            }
            $this->applySearch($students, $request);
            $this->applyCollege($students, $request);
            $this->applyPlan($students, $plan);
            $total = $students->count();
            $roles = $roles->put(User::ROLE_USER, $total);
        }

        $byCollege = User::query()->whereNotNull('college_id');
        $this->applySearch($byCollege, $request);
        $this->applyRoles($byCollege, $request);
        $this->applyDepartment($byCollege, $department);
        $this->applyPlanToStudents($byCollege, $plan);
        if ($status = $request->query('status')) {
            if ($status === 'blocked') {
                $byCollege->where('is_blocked', true);
            } elseif ($status === 'active') {
                $byCollege->where('is_blocked', false);
            }
        }
        $perCollege = $byCollege->selectRaw('college_id, COUNT(*) as accounts')->groupBy('college_id')->pluck('accounts', 'college_id');

        $noCollege = User::query()->whereNull('college_id');
        $this->applySearch($noCollege, $request);
        $this->applyRoles($noCollege, $request);
        $this->applyDepartment($noCollege, $department);
        $this->applyPlanToStudents($noCollege, $plan);
        if ($status = $request->query('status')) {
            if ($status === 'blocked') {
                $noCollege->where('is_blocked', true);
            } elseif ($status === 'active') {
                $noCollege->where('is_blocked', false);
            }
        }

        // Students per department under the chosen university (and search). A student never classified counts under the
        // fallback department, exactly as User::scopeInDepartment() treats them, so these add up to the student total.
        $byDepartment = User::query()->where('role', User::ROLE_USER);
        $this->applySearch($byDepartment, $request);
        $this->applyCollege($byDepartment, $request);
        if ($request->has('has_college')) {
            $request->boolean('has_college')
                ? $byDepartment->whereNotNull('college_id')
                : $byDepartment->whereNull('college_id');
        }
        $fallback = (string) config('departments.fallback', 'engineering');
        $departments = [];
        foreach ($byDepartment->selectRaw('department, COUNT(*) as accounts')->groupBy('department')->get() as $row) {
            $code = $row->department ?: $fallback;
            $departments[$code] = ($departments[$code] ?? 0) + (int) $row->accounts;
        }

        return response()->json([
            'roles' => $roles,
            'total' => $total,
            'departments' => (object) $departments,
            'colleges' => College::query()
                ->orderBy('name')
                ->get(['id', 'name', 'short_code', 'city'])
                ->map(fn (College $c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'short_code' => $c->short_code,
                    'city' => $c->city,
                    'accounts' => (int) ($perCollege[$c->id] ?? 0),
                ])
                ->values(),
            'without_college' => $noCollege->count(),
        ]);
    }

    /**
     * The plan a student holds THEMSELVES (not their college's): a plan code, `paid` for any paid one, `free` for Coder, or
     * `none` for no running plan at all. One definition, used by the list and by the counts beside its filters.
     */
    private function applyPlan(Builder $query, mixed $plan): void
    {
        if (! is_string($plan) || $plan === '') {
            return;
        }

        $running = fn ($s) => $s->where('status', Subscription::STATUS_ACTIVE)
            ->where(fn ($q) => $q->whereNull('current_period_end')->orWhere('current_period_end', '>', now()))
            ->whereHas('plan', fn ($p) => $p->where('kind', Plan::KIND_BASE));

        match ($plan) {
            'none' => $query->whereDoesntHave('subscriptions', $running),
            'paid' => $query->whereHas('subscriptions', fn ($s) => $running($s)->whereHas('plan', fn ($p) => $p->paidTier())),
            'free' => $query->whereHas('subscriptions', fn ($s) => $running($s)->whereHas('plan', fn ($p) => $p->where('list_price', 0))),
            default => $query->whereHas('subscriptions', fn ($s) => $running($s)->whereHas('plan', fn ($p) => $p->where('code', $plan))),
        };
    }

    /** A chosen plan narrows a count to the students on it (staff and companies have no plan of their own). */
    private function applyPlanToStudents(Builder $query, ?string $plan): void
    {
        if ($plan !== null) {
            $query->where('role', User::ROLE_USER);
            $this->applyPlan($query, $plan);
        }
    }

    /** One department's students — the same narrowing the list applies, kept in one place so counts and rows cannot disagree. */
    private function applyDepartment(Builder $query, ?string $department): void
    {
        if ($department !== null) {
            $query->where('role', User::ROLE_USER)->inDepartment($department);
        }
    }

    /**
     * Full drill-in detail for any single account, any role — the
     * "God mode" list at users() must always have a working drill-in to
     * back it, so this used to abort_unless(role === user) and 404 for
     * every TPO/company admin/coordinator/staff/superadmin row, which
     * contradicted that promise. role=user (student or lead) keeps its
     * original rich payload (academic profile, subscription coverage, real
     * StudentStatsService output) unchanged — every other role gets a
     * smaller but real payload built from whatever fields actually apply to
     * it. Only ever called for one record at a time from a detail drawer,
     * never per-row across a list.
     */
    public function showUser(User $user, StudentStatsService $stats)
    {
        if ($user->role !== User::ROLE_USER) {
            return response()->json([
                'user' => $this->staffOrTenantPayload($user),
                'platform_activity' => $this->buildPlatformActivity($user),
            ]);
        }

        $coverage = $user->subscriptionCoverage();

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'handle' => $user->handle,
                'phone' => $user->phone,
                'college' => $user->college ? ['id' => $user->college->id, 'name' => $user->college->name] : null,
                'is_independent' => $user->college_id === null,
                'roll_number' => $user->roll_number,
                'branch' => $user->branch,
                'cgpa' => $user->cgpa,
                'backlogs' => $user->backlogs,
                'is_blocked' => $user->is_blocked,
                'blocked_reason' => $user->blocked_reason,
                'created_at' => $user->created_at,
                'readiness_score' => $user->readinessScore(),
                'readiness_tier' => $user->readinessTier(),
                // Set by hand from the Manage drawer (see ReadinessOverrideService): the score above is then that number.
                'readiness_overridden' => isset($user->readinessBreakdown()['override']),
                'subscription' => $coverage['plan'] ? [
                    'plan_name' => $coverage['plan']->name,
                    'source' => $coverage['source'],
                    'days_remaining' => $coverage['days_remaining'],
                ] : null,
                ...\App\Services\Vault\MellowVaultProfileSyncService::decorateOriginFields($user),
            ],
            'stats' => [
                'solved_by_difficulty' => $stats->solvedByDifficulty($user),
                'solved_score' => $stats->solvedScore($user),
                'streak' => $stats->streak($user),
                'activity' => $stats->activityHeatmap($user),
                'recent_submissions' => $stats->recentSubmissions($user, 10),
            ],
            'interview_stats' => $this->buildInterviewStats($user),
            'platform_activity' => $this->buildPlatformActivity($user),
        ]);
    }

    private function buildInterviewStats(User $user): array
    {
        $sessions = InterviewSession::where('user_id', $user->id)
            ->with([
                'interview:id,title,slug,interview_type,round_name,company_id',
                'interview.company:id,name',
            ])
            ->withCount('responses')
            ->orderByDesc('id')
            ->get();

        $totalSeconds = 0;
        foreach ($sessions as $s) {
            if ($s->started_at && $s->completed_at) {
                $totalSeconds += max(0, $s->started_at->diffInSeconds($s->completed_at));
            } else {
                $totalSeconds += (int) $s->responses()->sum('audio_duration_seconds');
            }
        }
        $totalMinutes = (int) round($totalSeconds / 60);

        $completedCount = $sessions->where('status', InterviewSession::STATUS_COMPLETED)->count();
        $scored = $sessions->whereNotNull('composite_score_percent');
        $avgScore = $scored->count() > 0 ? round((float) $scored->avg('composite_score_percent'), 1) : null;

        return [
            'total_sessions' => $sessions->count(),
            'completed_sessions' => $completedCount,
            'total_practice_minutes' => $totalMinutes,
            'average_score_percent' => $avgScore,
            'sessions' => $sessions->map(fn ($s) => [
                'id' => $s->id,
                'title' => $s->interview?->title ?? 'AI Mock Interview',
                'round_name' => $s->interview?->round_name,
                'company_name' => $s->interview?->company?->name,
                'interview_type' => $s->interview?->interview_type,
                'status' => $s->status,
                'composite_score_percent' => $s->composite_score_percent !== null ? (float) $s->composite_score_percent : null,
                'has_score' => $s->hasScoreAvailable(),
                'started_at' => $s->started_at,
                'completed_at' => $s->completed_at,
                'duration_minutes' => $s->started_at && $s->completed_at ? (int) round(max(0, $s->started_at->diffInSeconds($s->completed_at)) / 60) : (int) round(((int) $s->responses()->sum('audio_duration_seconds')) / 60),
                'responses_count' => $s->responses_count,
            ])->values()->all(),
        ];
    }

    private function buildPlatformActivity(User $user): array
    {
        $visits = ActivityVisit::where('user_id', $user->id)->latest('last_seen_at')->limit(50)->get();
        $authEvents = AuthEvent::where('user_id', $user->id)->latest('id')->limit(20)->get();

        $devices = $visits->pluck('device')->merge($authEvents->pluck('device'))->filter()->unique()->values()->all();
        $browsers = $visits->pluck('browser')->merge($authEvents->pluck('browser'))->filter()->unique()->values()->all();
        $osList = $visits->pluck('os')->merge($authEvents->pluck('os'))->filter()->unique()->values()->all();
        $lastIp = $visits->first()?->ip ?? $authEvents->first()?->ip;

        $totalSeconds = (int) ActivityVisit::where('user_id', $user->id)->sum('active_seconds');
        $totalMinutes = (int) round($totalSeconds / 60);

        $topSections = ActivityPageView::where('user_id', $user->id)
            ->selectRaw('section, COUNT(*) as views, SUM(active_seconds) as seconds, MAX(entered_at) as last_at')
            ->groupBy('section')
            ->orderByDesc('seconds')
            ->limit(10)
            ->get()
            ->map(fn ($r) => [
                'section' => $r->section ?: 'General',
                'views' => (int) $r->views,
                'minutes' => (int) round($r->seconds / 60),
                'seconds' => (int) $r->seconds,
                'last_at' => $r->last_at,
            ])->all();

        return [
            'devices' => $devices,
            'browsers' => $browsers,
            'os_list' => $osList,
            'primary_device' => $devices[0] ?? null,
            'last_ip' => $lastIp,
            'total_active_minutes' => $totalMinutes,
            'total_visits' => $visits->count(),
            'top_sections' => $topSections,
        ];
    }

    public function exportUsers(Request $request): Response
    {
        $query = User::query()->with('college:id,name');

        $this->applySearch($query, $request);
        $this->applyRoles($query, $request);

        if ($request->has('has_college')) {
            $request->boolean('has_college')
                ? $query->whereNotNull('college_id')
                : $query->whereNull('college_id');
        }

        if ($status = $request->query('status')) {
            if ($status === 'blocked') {
                $query->where('is_blocked', true);
            } elseif ($status === 'active') {
                $query->where('is_blocked', false);
            }
        } elseif ($request->has('is_blocked')) {
            $query->where('is_blocked', $request->boolean('is_blocked'));
        }

        // Login/password setup state filter for CSV-imported & provisioned students
        if ($activationStatus = $request->query('activation_status')) {
            match ($activationStatus) {
                'pending' => $query->where('must_change_password', true),
                'not_received' => $query->where('must_change_password', true)->whereNull('credentials_email_sent_at'),
                'sent_pending' => $query->where('must_change_password', true)->whereNotNull('credentials_email_sent_at'),
                'activated' => $query->where('must_change_password', false),
                default => null,
            };
        }

        $this->applyCollege($query, $request);

        if (($department = $request->query('department')) && is_string($department)) {
            $this->applyDepartment($query, $department);
        }

        $this->applyPlan($query, $request->query('plan'));

        if ($request->filled('min_readiness')) {
            $query->where('users.readiness_score', '>=', (int) $request->query('min_readiness'));
        }
        if ($request->filled('max_readiness')) {
            $query->where(fn ($q) => $q->whereNull('users.readiness_score')->orWhere('users.readiness_score', '<=', (int) $request->query('max_readiness')));
        }
        if ($request->filled('min_vault_ai')) {
            $query->where('users.vault_ai_score', '>=', (float) $request->query('min_vault_ai'));
        }
        if ($request->filled('readiness_tier')) {
            $tier = $request->query('readiness_tier');
            if ($tier === 'Placement Ready') {
                $query->where('users.readiness_score', '>=', (int) config('readiness.tiers.placement_ready', 75));
            } elseif ($tier === 'In Progress') {
                $query->where('users.readiness_score', '>=', (int) config('readiness.tiers.in_progress', 45))
                      ->where('users.readiness_score', '<', (int) config('readiness.tiers.placement_ready', 75));
            } elseif ($tier === 'Needs Training') {
                $query->where(fn ($q) => $q->whereNull('users.readiness_score')->orWhere('users.readiness_score', '<', (int) config('readiness.tiers.in_progress', 45)));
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

        $users = $query->latest()->limit(5000)->get();

        $students = $users->filter(fn (User $u) => $u->role === User::ROLE_USER);
        if ($students->isNotEmpty()) {
            app(ReadinessScoreService::class)->prime($students);
        }

        $userIds = $users->pluck('id')->all();

        $interviewAggregates = InterviewSession::whereIn('user_id', $userIds)
            ->selectRaw('
                user_id,
                COUNT(id) as total_interviews,
                SUM(CASE WHEN status = "completed" THEN 1 ELSE 0 END) as completed_interviews,
                AVG(composite_score_percent) as avg_score,
                SUM(CASE 
                    WHEN started_at IS NOT NULL AND completed_at IS NOT NULL 
                    THEN TIMESTAMPDIFF(SECOND, started_at, completed_at) 
                    ELSE 0 END
                ) as interview_seconds
            ')
            ->groupBy('user_id')
            ->get()
            ->keyBy('user_id');

        $activityAggregates = ActivityVisit::whereIn('user_id', $userIds)
            ->selectRaw('
                user_id,
                SUM(active_seconds) as total_seconds,
                COUNT(id) as total_visits,
                MAX(device) as device,
                MAX(browser) as browser,
                MAX(os) as os,
                MAX(ip) as ip,
                MAX(last_seen_at) as last_seen
            ')
            ->groupBy('user_id')
            ->get()
            ->keyBy('user_id');

        $problemCounts = Submission::whereIn('user_id', $userIds)
            ->where('status', Submission::STATUS_ACCEPTED)
            ->selectRaw('user_id, COUNT(DISTINCT problem_id) as solved_count')
            ->groupBy('user_id')
            ->pluck('solved_count', 'user_id');

        $csv = [];
        $csv[] = [
            'User ID',
            'Name',
            'Email',
            'Phone',
            'Role',
            'Affiliation',
            'College Name',
            'Department',
            'Branch',
            'Section',
            'Roll Number',
            'CGPA',
            'Backlogs',
            'Status',
            'Readiness Score',
            'Readiness Tier',
            'Subscription Plan',
            'Subscription Source',
            'Coding Problems Solved',
            'Mock AI Interviews Count',
            'AI Interview Practice Time (Mins)',
            'Avg Interview Score %',
            'Total Platform Active Time (Mins)',
            'Platform Device',
            'Browser & OS',
            'Last IP',
            'Last Active At',
            'Account Created At',
        ];

        foreach ($users as $user) {
            $coverage = $user->subscriptionCoverage();
            $intAgg = $interviewAggregates->get($user->id);
            $actAgg = $activityAggregates->get($user->id);

            $intMins = $intAgg ? (int) round($intAgg->interview_seconds / 60) : 0;
            $actMins = $actAgg ? (int) round($actAgg->total_seconds / 60) : 0;
            $affiliation = $user->college_id ? 'College Affiliated' : ($user->role === User::ROLE_USER ? 'Direct / Independent' : 'Staff / Other');

            $csv[] = [
                $user->id,
                $user->name,
                $user->email,
                $user->phone ?? '',
                $user->role,
                $affiliation,
                $user->college?->name ?? 'None (Independent)',
                $user->department ?? '',
                $user->branch ?? '',
                $user->section ?? '',
                $user->roll_number ?? '',
                $user->cgpa ?? '',
                $user->backlogs ?? '0',
                $user->is_blocked ? 'Blocked' : 'Active',
                $user->role === User::ROLE_USER ? $user->readinessScore() : 'N/A',
                $user->role === User::ROLE_USER ? $user->readinessTier() : 'N/A',
                $coverage['plan']?->name ?? 'Free / None',
                $coverage['source'] ?? 'N/A',
                (int) ($problemCounts[$user->id] ?? 0),
                (int) ($intAgg?->total_interviews ?? 0),
                $intMins,
                $intAgg && $intAgg->avg_score !== null ? round((float) $intAgg->avg_score, 1).'%' : 'N/A',
                $actMins,
                $actAgg?->device ?? 'N/A',
                ($actAgg?->browser ?? '').($actAgg?->os ? ' on '.$actAgg->os : ''),
                $actAgg?->ip ?? '',
                $user->last_seen_at?->toIso8601String() ?? ($actAgg?->last_seen ?? ''),
                $user->created_at?->toIso8601String() ?? '',
            ];
        }

        $output = fopen('php://temp', 'r+');
        foreach ($csv as $row) {
            fputcsv($output, $row);
        }
        rewind($output);
        $content = stream_get_contents($output);
        fclose($output);

        $isIndependent = $request->query('has_college') === '0' || $request->query('college_id') === 'none';
        $filename = 'aptrun-'.($isIndependent ? 'independent-students' : 'students-report').'-'.Carbon::now()->toDateString().'.csv';

        return response($content, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
        ]);
    }

    /**
     * Dedicated export for Student Placement Readiness Reports.
     * Supports filtering by minimum readiness score (e.g. min_score=50 for users above 50% readiness),
     * maximum score, readiness tier (Placement Ready, In Progress, Needs Training),
     * college, department, affiliation, and search query.
     */
    public function exportReadinessReport(Request $request): Response
    {
        $query = User::query()
            ->where('role', User::ROLE_USER)
            ->with(['college:id,name']);

        $this->applySearch($query, $request);
        $this->applyCollege($query, $request);

        if (($department = $request->query('department')) && is_string($department)) {
            $this->applyDepartment($query, $department);
        }

        if ($request->has('has_college')) {
            $request->boolean('has_college')
                ? $query->whereNotNull('college_id')
                : $query->whereNull('college_id');
        }

        if ($status = $request->query('status')) {
            if ($status === 'blocked') {
                $query->where('is_blocked', true);
            } elseif ($status === 'active') {
                $query->where('is_blocked', false);
            }
        } elseif ($request->has('is_blocked')) {
            $query->where('is_blocked', $request->boolean('is_blocked'));
        }

        // Login/password setup state filter for CSV-imported & provisioned students
        if ($activationStatus = $request->query('activation_status')) {
            match ($activationStatus) {
                'pending' => $query->where('must_change_password', true),
                'not_received' => $query->where('must_change_password', true)->whereNull('credentials_email_sent_at'),
                'sent_pending' => $query->where('must_change_password', true)->whereNotNull('credentials_email_sent_at'),
                'activated' => $query->where('must_change_password', false),
                default => null,
            };
        }

        $students = $query->latest()->limit(10000)->get();

        if ($students->isNotEmpty()) {
            app(ReadinessScoreService::class)->prime($students);
        }

        $minScore = $request->filled('min_score') ? (int) $request->query('min_score') : null;
        $maxScore = $request->filled('max_score') ? (int) $request->query('max_score') : null;
        $tier = $request->query('tier');

        $filtered = $students->filter(function (User $user) use ($minScore, $maxScore, $tier) {
            $score = $user->readinessScore();
            $userTier = $user->readinessTier();

            if ($minScore !== null && $score < $minScore) {
                return false;
            }
            if ($maxScore !== null && $score > $maxScore) {
                return false;
            }
            if (!empty($tier) && $tier !== 'all' && strtolower($userTier) !== strtolower($tier)) {
                return false;
            }

            return true;
        })->sortByDesc(fn (User $u) => $u->readinessScore())->values();

        $csv = [];
        $csv[] = [
            'Rank',
            'Student ID',
            'Student Name',
            'Email',
            'Phone',
            'College / University',
            'Affiliation',
            'Department',
            'Branch',
            'Section',
            'Roll Number',
            'CGPA',
            'Backlogs',
            'Readiness Score (%)',
            'Readiness Tier',
            'AI Mock Interview Score (%)',
            'Core Technical Score (%)',
            'Coding Practice Score (%)',
            'Learning Centre Score (%)',
            'Soft Skills Score (%)',
            'Contests Score (%)',
            'Consistency Score (%)',
            'Readiness Overridden',
            'Vault Qualified',
            'Account Status',
            'Joined At',
        ];

        $rank = 1;
        foreach ($filtered as $user) {
            $breakdown = $user->readinessBreakdown();
            $comps = collect($breakdown['components'] ?? [])->keyBy('key');

            $aiInterview = $comps->get('ai_interview')['score'] ?? 0;
            $coreTech = $comps->get('core_technical')['score'] ?? 0;
            $coding = $comps->get('coding_practice')['score'] ?? 0;
            $learning = $comps->get('learning_centre')['score'] ?? 0;
            $softSkills = $comps->get('soft_skills')['score'] ?? 0;
            $contests = $comps->get('contests')['score'] ?? 0;
            $consistency = $comps->get('consistency')['score'] ?? 0;

            $affiliation = $user->college_id ? 'College Affiliated' : 'Direct / Independent';
            $overridden = isset($breakdown['override']) ? 'Yes (Manual Set)' : 'No (Calculated)';
            $vaultQual = !empty($breakdown['vault']['qualifies']) ? 'Qualified' : 'Pending';

            $csv[] = [
                $rank++,
                $user->id,
                $user->name,
                $user->email,
                $user->phone ?? '',
                $user->college?->name ?? 'Independent / Direct',
                $affiliation,
                $user->department ?? '',
                $user->branch ?? '',
                $user->section ?? '',
                $user->roll_number ?? '',
                $user->cgpa ?? '',
                $user->backlogs ?? '0',
                $user->readinessScore(),
                $user->readinessTier(),
                $aiInterview,
                $coreTech,
                $coding,
                $learning,
                $softSkills,
                $contests,
                $consistency,
                $overridden,
                $vaultQual,
                $user->is_blocked ? 'Blocked' : 'Active',
                $user->created_at?->toIso8601String() ?? '',
            ];
        }

        $output = fopen('php://temp', 'r+');
        foreach ($csv as $row) {
            fputcsv($output, $row);
        }
        rewind($output);
        $content = stream_get_contents($output);
        fclose($output);

        $slug = 'all-students';
        if ($minScore !== null && $minScore > 0) {
            $slug = "above-{$minScore}-percent";
        } elseif (!empty($tier) && $tier !== 'all') {
            $slug = strtolower(str_replace(' ', '-', $tier));
        }

        $filename = "aptrun-students-readiness-{$slug}-" . Carbon::now()->toDateString() . ".csv";

        return response($content, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
        ]);
    }

    /**
     * Live summary counts of students across readiness score bands.
     */
    public function readinessSummary(Request $request): JsonResponse
    {
        $query = User::query()
            ->where('role', User::ROLE_USER);

        $this->applySearch($query, $request);
        $this->applyCollege($query, $request);

        if (($department = $request->query('department')) && is_string($department)) {
            $this->applyDepartment($query, $department);
        }

        if ($request->has('has_college')) {
            $request->boolean('has_college')
                ? $query->whereNotNull('college_id')
                : $query->whereNull('college_id');
        }

        $students = $query->limit(5000)->get();
        if ($students->isNotEmpty()) {
            app(ReadinessScoreService::class)->prime($students);
        }

        $total = $students->count();
        $above50 = 0;
        $placementReady = 0;
        $inProgress = 0;
        $needsTraining = 0;
        $sum = 0;

        foreach ($students as $s) {
            $score = $s->readinessScore();
            $tier = $s->readinessTier();
            $sum += $score;
            if ($score >= 50) {
                $above50++;
            }
            if ($tier === 'Placement Ready') {
                $placementReady++;
            } elseif ($tier === 'In Progress') {
                $inProgress++;
            } else {
                $needsTraining++;
            }
        }

        return response()->json([
            'total' => $total,
            'above_50_count' => $above50,
            'placement_ready_count' => $placementReady,
            'in_progress_count' => $inProgress,
            'needs_training_count' => $needsTraining,
            'average_score' => $total > 0 ? round($sum / $total, 1) : 0,
        ]);
    }

    public function exportUserReport(Request $request, User $user): Response
    {
        $actor = $request->user();
        if (
            $actor
            && $actor->role === User::ROLE_ADMIN_INTERNAL
            && ! $actor->hasPermission(User::PERM_SA_USERS_DIR)
        ) {
            abort_unless(
                $actor->hasPermission(User::PERM_COLLEGES)
                    && ($user->college_id !== null || in_array($user->role, [User::ROLE_ADMIN_TPO, User::ROLE_SECTION_COORDINATOR], true)),
                403,
                'Scoped to college accounts only.'
            );
        }

        $coverage = $user->subscriptionCoverage();

        $interviewSessions = InterviewSession::where('user_id', $user->id)
            ->with('interview:id,title,interview_type,round_name')
            ->orderByDesc('id')
            ->get();

        $totalInterviewSeconds = 0;
        foreach ($interviewSessions as $sess) {
            if ($sess->started_at && $sess->completed_at) {
                $totalInterviewSeconds += max(0, $sess->started_at->diffInSeconds($sess->completed_at));
            } else {
                $totalInterviewSeconds += (int) $sess->responses()->sum('audio_duration_seconds');
            }
        }
        $totalInterviewMinutes = (int) round($totalInterviewSeconds / 60);

        $visits = ActivityVisit::where('user_id', $user->id)->latest('last_seen_at')->limit(50)->get();
        $sections = ActivityPageView::where('user_id', $user->id)
            ->selectRaw('section, COUNT(*) as views, SUM(active_seconds) as seconds, MAX(entered_at) as last_at')
            ->groupBy('section')
            ->orderByDesc('seconds')
            ->get();

        $csv = [];
        $csv[] = ['APTRUN USER REPORT'];
        $csv[] = ['Generated At', Carbon::now()->toIso8601String()];
        $csv[] = [];
        $csv[] = ['=== PROFILE ==='];
        $csv[] = ['User ID', $user->id];
        $csv[] = ['Name', $user->name];
        $csv[] = ['Email', $user->email];
        $csv[] = ['Phone', $user->phone ?? 'N/A'];
        $csv[] = ['Role', $user->role];
        $csv[] = ['Affiliation', $user->college_id ? $user->college?->name : 'Direct / Independent (No College)'];
        $csv[] = ['Department', $user->department ?? 'N/A'];
        $csv[] = ['Branch', $user->branch ?? 'N/A'];
        $csv[] = ['Section', $user->section ?? 'N/A'];
        $csv[] = ['Roll Number', $user->roll_number ?? 'N/A'];
        $csv[] = ['CGPA', $user->cgpa ?? 'N/A'];
        $csv[] = ['Active Backlogs', $user->backlogs ?? '0'];
        $csv[] = ['Account Created', $user->created_at?->toIso8601String() ?? 'N/A'];
        $csv[] = ['Last Seen', $user->last_seen_at?->toIso8601String() ?? 'N/A'];
        $csv[] = [];

        if ($user->role === User::ROLE_USER) {
            $csv[] = ['=== PLACEMENT READINESS & PERFORMANCE ==='];
            $csv[] = ['Readiness Score', $user->readinessScore().'/100'];
            $csv[] = ['Readiness Tier', $user->readinessTier()];
            $csv[] = ['Current Rating', $user->displayRating()];
            $csv[] = ['Plan', $coverage['plan']?->name ?? 'Free / None'];
            $csv[] = ['Total AI Interview Practice Time', $totalInterviewMinutes.' minutes'];
            $csv[] = ['Total AI Interviews Taken', $interviewSessions->count()];
            $csv[] = [];

            $csv[] = ['=== AI MOCK INTERVIEW SESSIONS ==='];
            $csv[] = ['Session ID', 'Interview Title', 'Round', 'Type', 'Status', 'Composite Score %', 'Duration (Mins)', 'Started At', 'Completed At'];
            foreach ($interviewSessions as $sess) {
                $dur = $sess->started_at && $sess->completed_at ? (int) round(max(0, $sess->started_at->diffInSeconds($sess->completed_at)) / 60) : 0;
                $csv[] = [
                    $sess->id,
                    $sess->interview?->title ?? 'AI Mock Interview',
                    $sess->interview?->round_name ?? 'N/A',
                    $sess->interview?->interview_type ?? 'N/A',
                    $sess->status,
                    $sess->composite_score_percent !== null ? $sess->composite_score_percent.'%' : 'Awaiting Score',
                    $dur,
                    $sess->started_at?->toIso8601String() ?? 'N/A',
                    $sess->completed_at?->toIso8601String() ?? 'N/A',
                ];
            }
            $csv[] = [];
        }

        $csv[] = ['=== PLATFORM USAGE & SECTIONS ==='];
        $csv[] = ['Section', 'Screens Opened', 'Time Spent (Mins)', 'Last Visited At'];
        foreach ($sections as $sec) {
            $csv[] = [
                $sec->section ?: 'General',
                $sec->views,
                round($sec->seconds / 60, 1),
                $sec->last_at,
            ];
        }
        $csv[] = [];

        $csv[] = ['=== DEVICES & PLATFORMS USED ==='];
        $csv[] = ['Visit ID', 'Device', 'Browser', 'OS', 'IP Address', 'Active Minutes', 'Started At', 'Last Seen At'];
        foreach ($visits as $v) {
            $csv[] = [
                $v->id,
                $v->device ?? 'N/A',
                $v->browser ?? 'N/A',
                $v->os ?? 'N/A',
                $v->ip ?? 'N/A',
                round($v->active_seconds / 60, 1),
                $v->started_at?->toIso8601String() ?? 'N/A',
                $v->last_seen_at?->toIso8601String() ?? 'N/A',
            ];
        }

        $output = fopen('php://temp', 'r+');
        foreach ($csv as $row) {
            fputcsv($output, $row);
        }
        rewind($output);
        $content = stream_get_contents($output);
        fclose($output);

        $safeName = preg_replace('/[^A-Za-z0-9_-]/', '_', $user->name ?: 'student');
        $filename = "aptrun-user-report-{$user->id}-{$safeName}.csv";

        return response($content, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
        ]);
    }

    /**
     * Every non-student role's drill-in shape: TPO/section_coordinator get
     * their college, admin_company gets its company, admin_internal/
     * admin_marketing get their granted permissions — each field is simply
     * omitted (stays null) when it doesn't apply to this account's role,
     * rather than every role needing its own endpoint.
     */
    private function staffOrTenantPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'handle' => $user->handle,
            'phone' => $user->phone,
            'role' => $user->role,
            'college' => $user->college ? ['id' => $user->college->id, 'name' => $user->college->name] : null,
            'section' => $user->section,
            'company' => $user->company ? ['id' => $user->company->id, 'name' => $user->company->name] : null,
            'permissions' => $user->permissions,
            'is_read_only_staff' => (bool) $user->is_read_only_staff,
            'read_only_sections' => array_values(array_filter((array) ($user->read_only_sections ?? []))),
            'staff_access_preset' => $user->staff_access_preset,
            'allow_work_from_home' => (bool) $user->allow_work_from_home,
            'effective_work_mode' => $user->effectiveWorkMode(),
            'two_factor_enabled' => (bool) $user->two_factor_enabled,
            'two_factor_enabled_at' => $user->two_factor_enabled_at,
            'is_blocked' => $user->is_blocked,
            'blocked_reason' => $user->blocked_reason,
            'created_at' => $user->created_at,
        ];
    }

    /**
     * Create an account of any role except superadmin — minting a new
     * superadmin is deliberately kept off this self-service endpoint (not
     * just a frontend choice) so a compromised or careless superadmin
     * session can't silently mint peers; that stays a direct-database
     * bootstrap action.
     *
     * For admin_internal/admin_marketing hires, the caller picks exactly
     * which sections of that role's dashboard this one employee can reach
     * (see User::PERMISSIONS_INTERNAL/PERMISSIONS_MARKETING) — invalid or
     * cross-role values are silently dropped rather than rejected (same
     * lenient-filter convention as users()'s `roles` param below), and
     * anything not applicable to the chosen role is simply empty. Nothing
     * is granted by default: a superadmin must explicitly opt a new hire
     * into each capability.
     */
    public function storeUser(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'handle' => ['nullable', 'string', 'max:64', 'alpha_dash', 'unique:users,handle'],
            'password' => ['nullable', 'string', 'min:8', 'max:128'],
            'must_change_password' => ['nullable', 'boolean'],
            'role' => [
                'required',
                Rule::in([
                    User::ROLE_ADMIN_INTERNAL,
                    User::ROLE_ADMIN_MARKETING,
                    User::ROLE_ADMIN_TPO,
                    User::ROLE_SECTION_COORDINATOR,
                    User::ROLE_USER,
                ]),
            ],
            'college_id' => [
                Rule::requiredIf(fn () => in_array($request->input('role'), [User::ROLE_ADMIN_TPO, User::ROLE_SECTION_COORDINATOR], true)),
                'nullable',
                'integer',
                'exists:colleges,id',
            ],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
            'is_read_only_staff' => ['nullable', 'boolean'],
            'read_only_sections' => ['nullable', 'array'],
            'read_only_sections.*' => ['string'],
            'staff_access_preset' => ['nullable', 'string', 'max:64'],
            'allow_work_from_home' => ['nullable', 'boolean'],
            'two_factor_enabled' => ['nullable', 'boolean'],
        ]);

        // Same seat cap every other student-creation path enforces — a
        // "strict" limit has no admin-tool backdoor. Only meaningful for a
        // student account; a TPO/staff account created against a college_id
        // isn't consuming a student seat.
        if ($validated['role'] === User::ROLE_USER && ! empty($validated['college_id'])) {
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

        $chosenPassword = isset($validated['password']) && trim($validated['password']) !== ''
            ? $validated['password']
            : null;
        $temporaryPassword = $chosenPassword ?? Str::password(16);
        $requireChange = array_key_exists('must_change_password', $validated)
            ? (bool) $validated['must_change_password']
            : ($chosenPassword === null);
        $allowedPermissions = User::permissionCatalogForRole($validated['role']);
        $grantedPermissions = array_values(array_intersect($validated['permissions'] ?? [], $allowedPermissions));

        $isStaffRole = in_array($validated['role'], [User::ROLE_ADMIN_INTERNAL, User::ROLE_ADMIN_MARKETING], true);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'handle' => ! empty($validated['handle'])
                ? $validated['handle']
                : Str::slug($validated['name']).'-'.Str::lower(Str::random(4)),
            'password' => Hash::make($temporaryPassword),
            'must_change_password' => $requireChange,
            'role' => $validated['role'],
            'college_id' => $validated['college_id'] ?? null,
            'permissions' => $allowedPermissions !== [] ? $grantedPermissions : null,
        ]);

        if ($isStaffRole) {
            $readOnlySections = array_values(array_intersect(
                $validated['read_only_sections'] ?? [],
                $grantedPermissions
            ));
            $twoFactorEnabled = $user->role === User::ROLE_ADMIN_INTERNAL
                ? (array_key_exists('two_factor_enabled', $validated) ? (bool) $validated['two_factor_enabled'] : true)
                : false;
            $user->forceFill([
                'is_read_only_staff' => (bool) ($validated['is_read_only_staff'] ?? false),
                'read_only_sections' => $readOnlySections,
                'staff_access_preset' => $validated['staff_access_preset'] ?? null,
                'allow_work_from_home' => (bool) ($validated['allow_work_from_home'] ?? false),
                'wfh_expires_at' => null,
                'two_factor_enabled' => $twoFactorEnabled,
                'two_factor_enabled_at' => $twoFactorEnabled ? now() : null,
            ])->save();
        }

        Cache::forget('superadmin:overview:v1');

        app(IssuedCredentialVault::class)->keep($user, $temporaryPassword, 'created', $request->user());

        // Automatically sync to Mellow Vault developer_details_tb if student or learner
        if ($user->role === User::ROLE_USER) {
            try {
                app(MellowVaultUserSyncService::class)->syncUser($user, $temporaryPassword);
            } catch (\Throwable $e) {
                // Fail soft: logged but does not break user creation
            }
        }

        ActivityLog::record(
            $request->user(),
            "Created account (role: {$user->role})",
            'User',
            $user->name,
            ['email' => $user->email]
        );

        // Onboarding a new marketing hire is exactly when any backlog of
        // unassigned leads (e.g. signups from before any marketing employee
        // existed) should get swept in, so the new hire starts with a fair
        // share rather than zero. Never touches already-assigned leads.
        if ($user->role === User::ROLE_ADMIN_MARKETING) {
            $sweptCount = app(LeadAssignmentService::class)->assignUnassignedLeads();

            if ($sweptCount > 0) {
                ActivityLog::record(
                    $request->user(),
                    "Auto-assigned {$sweptCount} backlog lead(s) to a new marketing hire",
                    'User',
                    $user->name
                );
            }

            // Same backlog sweep, for "Talk to Our Team" contact requests —
            // its own independent queue (see LeadAssignmentService::assignContactRequest()).
            $sweptContactRequests = app(LeadAssignmentService::class)->assignUnassignedContactRequests();

            if ($sweptContactRequests > 0) {
                ActivityLog::record(
                    $request->user(),
                    "Auto-assigned {$sweptContactRequests} backlog contact request(s) to a new marketing hire",
                    'User',
                    $user->name
                );
            }
        }

        // Same backlog sweep, for converted customers waiting on an
        // internal owner — see LeadAssignmentService::assignUnassignedCustomers().
        if ($user->role === User::ROLE_ADMIN_INTERNAL) {
            $sweptCount = app(LeadAssignmentService::class)->assignUnassignedCustomers();

            if ($sweptCount > 0) {
                ActivityLog::record(
                    $request->user(),
                    "Auto-assigned {$sweptCount} backlog customer(s) to a new internal hire",
                    'User',
                    $user->name
                );
            }
        }

        $emailed = SingleMail::now(new SendAccountCredentialsEmail($user->id, $temporaryPassword));

        return response()->json([
            'user' => $user->load('college:id,name'),
            'temporary_password' => $temporaryPassword,
            'credentials_email_sent' => $emailed,
        ], 201);
    }

    /**
     * Block/unblock any account, including other staff. Guarded against
     * locking yourself out and against blocking away the platform's last
     * active superadmin — either would leave nobody able to reverse it.
     */
    public function toggleBlock(Request $request, User $user)
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot block your own account.'], 422);
        }

        if ($user->role === User::ROLE_SUPERADMIN && ! $user->is_blocked) {
            $anotherActiveSuperadminExists = User::where('role', User::ROLE_SUPERADMIN)
                ->where('id', '!=', $user->id)
                ->where('is_blocked', false)
                ->exists();

            if (! $anotherActiveSuperadminExists) {
                return response()->json(['message' => 'Cannot block the last active superadmin account.'], 422);
            }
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

        // A marketing employee coming back is the same moment a new hire is: whatever piled up while nobody could take it gets dealt out.
        if ($user->role === User::ROLE_ADMIN_MARKETING && ! $user->is_blocked) {
            app(LeadAssignmentService::class)->assignUnassignedLeads();
            app(LeadAssignmentService::class)->assignUnassignedContactRequests();
        }

        return response()->json(['user' => $user->fresh(['college:id,name'])]);
    }

    /**
     * Reinstates a user's proctoring access: unblocks account, resets locked proctoring and integrity
     * sessions to active, clears cooldown on qualifications, logs the action, and notifies the user.
     */
    public function reinstateProctoring(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:300'],
        ]);

        $admin = $request->user();
        $reason = $validated['reason'];

        DB::transaction(function () use ($user, $admin, $reason) {
            if ($user->is_blocked) {
                $user->forceFill([
                    'is_blocked' => false,
                    'blocked_at' => null,
                    'blocked_by' => null,
                    'blocked_reason' => null,
                ])->save();
            }

            $interviewSessions = InterviewSession::where('user_id', $user->id)->get();
            foreach ($interviewSessions as $sess) {
                $ps = $sess->proctoringSession;
                if ($ps && $ps->isLocked()) {
                    $ps->update([
                        'status' => InterviewProctoringSession::STATUS_ACTIVE,
                        'locked_at' => null,
                        'violation_count' => 0,
                    ]);
                }
            }

            IntegritySession::where('user_id', $user->id)
                ->where('status', IntegritySession::STATUS_LOCKED)
                ->update([
                    'status' => IntegritySession::STATUS_ACTIVE,
                    'last_incident_at' => null,
                ]);

            if ($user->voiceVerificationProfile && ($user->voiceVerificationProfile->isBlocked() || $user->voiceVerificationProfile->isProctoringLocked())) {
                app(\App\Services\Voice\VoiceVerificationService::class)->unblockUser($user, $admin);
            }

            $qualifications = VaultInterviewQualification::where('user_id', $user->id)->get();
            foreach ($qualifications as $qual) {
                if ($qual->status === VaultInterviewQualification::STATUS_COOLING_DOWN || $qual->cooldown_until !== null) {
                    $qual->status = VaultInterviewQualification::STATUS_IN_PROGRESS;
                    $qual->cooldown_until = null;
                    $log = $qual->admin_log ?? [];
                    $log[] = [
                        'action' => 'reinstate_proctoring',
                        'by' => $admin->name,
                        'at' => now()->toIso8601String(),
                        'reason' => $reason,
                    ];
                    $qual->admin_log = $log;
                    $qual->save();
                }
            }

            ActivityLog::record(
                $admin,
                'Reinstated proctoring & re-granted access for user',
                'User',
                $user->name,
                ['user_id' => $user->id, 'reason' => $reason]
            );

            try {
                app(NotificationService::class)->notify(
                    $user,
                    NotificationType::VaultActivity,
                    'Access Reinstated',
                    'Your interview session has been reviewed and your access has been reinstated by an administrator. You may now continue or re-attempt your interview.',
                    [
                        'url' => '/dashboard/vault-interviews',
                        'severity' => 'success',
                        'group_key' => 'vault.proctoring_reinstated:'.$user->id.':'.now()->timestamp,
                    ]
                );
            } catch (\Throwable $e) {
                // Ignore notification failure
            }
        });

        return response()->json(['user' => $user->fresh(['college:id,name'])]);
    }

    /**
     * Give an account a new password — generated here, or typed by the superadmin
     * in `new_password` — and show it to them. Passwords are stored as one-way
     * hashes, so this (and the credential lookup in SuperAdminCredentialController,
     * which covers the temporary password an account was issued) is how a superadmin
     * gets a login they can read.
     *
     * By default the new password is temporary: the owner must replace it at next
     * sign-in, and until they do the superadmin can look it up again (it is kept
     * encrypted, see IssuedCredentialVault). With `require_change` off the superadmin
     * is setting the owner's permanent password: nothing is kept, because there is no
     * "issued, not yet replaced" state to look up.
     *
     * The old password stops working immediately and every session the account
     * has open is signed out; the user must choose their own password at next
     * login. Superadmin accounts are excluded on purpose: they never get a
     * self-service reset (see PasswordResetService::requestOtp()), so letting
     * one superadmin mint and read another's password would hand out a
     * takeover of the platform's top role. The caller must re-enter their own
     * password — a stolen session token alone must not be enough to take over
     * every account on the platform.
     */
    public function resetPassword(Request $request, User $user)
    {
        $validated = $request->validate([
            'password' => ['required', 'string'],
            'send_email' => ['sometimes', 'boolean'],
            // bcrypt only reads the first 72 bytes — a longer password would silently ignore the tail.
            'new_password' => ['sometimes', 'nullable', 'string', 'min:8', 'max:72'],
            'require_change' => ['sometimes', 'boolean'],
        ]);

        $this->confirmSuperadminPassword($request, $validated['password']);

        if ($user->role === User::ROLE_SUPERADMIN) {
            return response()->json([
                'message' => 'Superadmin passwords cannot be reset or viewed here. A superadmin changes their own from Settings.',
            ], 422);
        }

        $chosen = isset($validated['new_password']) && $validated['new_password'] !== '';
        $requireChange = $request->boolean('require_change', true);

        if ($chosen && strcasecmp($validated['new_password'], $user->email) === 0) {
            throw ValidationException::withMessages(['new_password' => ['The password cannot be the same as the login email.']]);
        }

        $temporaryPassword = $chosen ? $validated['new_password'] : Str::password(16);

        DB::transaction(function () use ($user, $temporaryPassword, $requireChange, $request, $chosen) {
            $user->forceFill([
                'password' => Hash::make($temporaryPassword),
                'must_change_password' => $requireChange,
                // The credentials-email job refuses to send twice to one account; this is a new password, so it must be allowed to.
                'credentials_email_sent_at' => null,
                ...($requireChange ? ['tpo_password_reminder_count' => 0, 'tpo_password_reminded_at' => null] : []),
            ])->save();

            // Sign the account out everywhere: the old password may be the very reason it is being reset.
            $user->tokens()->delete();

            $vault = app(IssuedCredentialVault::class);
            $requireChange
                ? $vault->keep($user, $temporaryPassword, $chosen ? 'set_by_superadmin' : 'reset', $request->user())
                : $vault->forget($user);

            // Keep credentials in sync on Mellow Vault
            try {
                app(MellowVaultUserSyncService::class)->updateCredentials($user, $temporaryPassword);
            } catch (\Throwable $e) {
                // Fail soft
            }
        });

        $emailed = $request->boolean('send_email')
            ? SingleMail::now(new SendAccountCredentialsEmail($user->id, $temporaryPassword))
            : null;

        if ($emailed === true && \Illuminate\Support\Facades\Schema::hasColumn('users', 'last_password_reset_mail_at')) {
            $user->forceFill(['last_password_reset_mail_at' => now()])->save();
        }

        // Whoever's account it is should find out an administrator changed their password — the bell is the first place they'll look.
        app(\App\Services\NotificationService::class)->notify($user, \App\Enums\NotificationType::PasswordChanged, 'An administrator changed your password', 'The AptRun team '.($chosen ? 'set a new' : 'reset your').' password for your account'.($requireChange ? ', and you will be asked to choose your own at next sign-in' : '').'. If you were not expecting this, contact support.', [
            'url' => '/settings?tab=security',
            'group_key' => 'password.admin:'.$user->id.':'.now()->format('YmdHis'),
            'actor' => $request->user(),
        ]);

        // Never the password itself — the audit trail is readable by other staff.
        ActivityLog::record(
            $request->user(),
            $chosen ? 'Set an account password' : 'Reset an account password and viewed the temporary password',
            'User',
            $user->name,
            ['role' => $user->role, 'emailed_to_user' => $emailed, 'must_change_at_next_login' => $requireChange]
        );

        return response()->json([
            'user' => $user->fresh(['college:id,name']),
            'temporary_password' => $temporaryPassword,
            'must_change_password' => $requireChange,
            // null = the superadmin chose not to email it; true/false = it was attempted.
            'credentials_email_sent' => $emailed,
        ]);
    }

    /**
     * What permanently deleting a university would remove — shown in the
     * confirmation dialog before anything is touched.
     */
    public function collegeDeletionPreview(College $college, CollegePurgeService $purge)
    {
        return response()->json([
            'college' => $college->only(['id', 'name', 'short_code']),
            'impact' => $purge->preview($college),
        ]);
    }

    /**
     * Permanently delete a university, its TPO/coordinator/student accounts and
     * everything it owns. Irreversible, so it takes THREE deliberate things: the
     * superadmin role (this route group), their own password, and the
     * university's exact name typed out. See CollegePurgeService for exactly
     * what goes and what stays. All-or-nothing: on any database refusal nothing
     * has been deleted.
     */
    public function destroyCollege(Request $request, College $college, CollegePurgeService $purge)
    {
        $validated = $request->validate([
            'password' => ['required', 'string'],
            'confirm_name' => ['required', 'string'],
        ]);

        $this->confirmSuperadminPassword($request, $validated['password']);

        if (! hash_equals($college->name, trim($validated['confirm_name']))) {
            throw ValidationException::withMessages([
                'confirm_name' => ['The name you typed does not match this university. Type it exactly, including capitals.'],
            ]);
        }

        // A large campus is a long delete (every student's data cascades). Don't let a closed tab or the
        // default time limit stop it half-way — it is one transaction, so it would roll back, but only after wasting the work.
        ignore_user_abort(true);
        @set_time_limit(0);

        $name = $college->name;

        try {
            $removed = $purge->purge($college);
        } catch (QueryException $e) {
            report($e);

            return response()->json(['message' => $this->collegePurgeFailureMessage($e)], 409);
        }

        ActivityLog::record($request->user(), 'Permanently deleted a partner university', 'College', $name, $removed);

        return response()->json(['deleted' => true, 'removed' => $removed]);
    }

    /**
     * Why a university delete was refused, in words a superadmin can act on. This endpoint is superadmin-only, so
     * naming the blocking table is fine — "still in use elsewhere" alone gave no way to tell a record that needs
     * clearing from a database that was merely busy. The full error is already in the log (report($e) above).
     */
    private function collegePurgeFailureMessage(QueryException $e): string
    {
        $driverCode = (int) ($e->errorInfo[1] ?? 0);

        // 1205 lock wait timeout, 1213 deadlock: another request held the same rows.
        if (in_array($driverCode, [1205, 1213], true)) {
            return 'The database was busy with other work on the same records. Nothing was deleted — wait a minute and try again.';
        }

        // 1451: a foreign key from a child table still points at a row being deleted.
        if ($driverCode === 1451 && preg_match('/fails \(`[^`]+`\.`([^`]+)`/', $e->getMessage(), $m) === 1) {
            return "The university could not be deleted because records in \"{$m[1]}\" still depend on it. Nothing was deleted.";
        }

        return 'The university could not be deleted because the database refused part of it (error '.($driverCode ?: 'unknown').'). Nothing was deleted; the details are in the server log.';
    }

    /**
     * Change an existing admin_internal/admin_marketing employee's granted
     * sections after the fact — access needs change as people are trusted
     * with more (or less), not just once at hire time. Only ever meaningful
     * for those two roles; any other target 422s, same pattern
     * toggleBlock()'s role allow-list already uses elsewhere in this
     * codebase. Replaces the whole set rather than patching it — the
     * frontend always sends the complete intended list, so there's no
     * ambiguity about "did they mean to remove this one".
     */
    /** Preset RBAC templates shown in Superadmin → AptRun Staff when onboarding/editing employees. */
    public function staffRoleTemplates(): JsonResponse
    {
        return response()->json([
            'templates' => StaffRoleTemplate::where('is_active', true)->orderBy('sort_order')->get(),
        ]);
    }

    /**
     * Adjust an admin_internal/admin_marketing employee's granted access
     * sections and optional strict read-only observer lock — replacing the list atomically.
     */
    public function updatePermissions(Request $request, User $user)
    {
        $allowedPermissions = User::permissionCatalogForRole($user->role);

        if ($allowedPermissions === []) {
            return response()->json(['message' => 'This account\'s role has no granular permissions to manage.'], 422);
        }

        $validated = $request->validate([
            'permissions' => ['required', 'array'],
            'permissions.*' => ['string'],
            'is_read_only_staff' => ['sometimes', 'boolean'],
            'read_only_sections' => ['sometimes', 'array'],
            'read_only_sections.*' => ['string'],
            'staff_access_preset' => ['sometimes', 'nullable', 'string', 'max:64'],
            'two_factor_enabled' => ['sometimes', 'boolean'],
        ]);

        $granted = array_values(array_intersect($validated['permissions'], $allowedPermissions));
        $user->permissions = $granted;
        $extra = [];
        if (array_key_exists('is_read_only_staff', $validated)) {
            $extra['is_read_only_staff'] = (bool) $validated['is_read_only_staff'];
        }
        if (array_key_exists('read_only_sections', $validated)) {
            $extra['read_only_sections'] = array_values(array_intersect($validated['read_only_sections'], $granted));
        } elseif (is_array($user->read_only_sections)) {
            $extra['read_only_sections'] = array_values(array_intersect($user->read_only_sections, $granted));
        }
        if (array_key_exists('staff_access_preset', $validated)) {
            $extra['staff_access_preset'] = $validated['staff_access_preset'];
        }
        if (array_key_exists('two_factor_enabled', $validated) && $user->isTwoFactorEligible()) {
            $enabled = (bool) $validated['two_factor_enabled'];
            $extra['two_factor_enabled'] = $enabled;
            $extra['two_factor_enabled_at'] = $enabled ? ($user->two_factor_enabled_at ?? now()) : null;
        }
        if ($extra !== []) {
            $user->forceFill($extra);
        }
        $user->save();

        ActivityLog::record(
            $request->user(),
            'Updated an employee\'s granted access',
            'User',
            $user->name,
            [
                'permissions' => $user->permissions,
                'is_read_only_staff' => (bool) $user->is_read_only_staff,
                'read_only_sections' => $user->read_only_sections ?? [],
                'staff_access_preset' => $user->staff_access_preset,
            ]
        );

        return response()->json(['user' => $user->fresh()]);
    }

    /**
     * Real, segmented platform counts for the Overview tab — every figure
     * is a separate, unfiltered COUNT/SUM query (same pattern
     * MarketingLeadController::index() already uses for its KPIs), never
     * derived from a paginated page's data.
     */
    public function overview()
    {
        if (app()->runningUnitTests()) {
            return response()->json($this->buildOverviewPayload());
        }

        $payload = Cache::remember('superadmin:overview:v1', now()->addSeconds(5), fn () => $this->buildOverviewPayload());

        return response()->json($payload);
    }

    private function buildOverviewPayload(): array
    {
        $sevenDaysAgo = now()->subDays(7)->toDateTimeString();
        $userStats = DB::table('users')
            ->selectRaw('SUM(CASE WHEN role = ? AND college_id IS NOT NULL THEN 1 ELSE 0 END) as students', [User::ROLE_USER])
            ->selectRaw('SUM(CASE WHEN role = ? AND college_id IS NULL AND invited_by_company_id IS NULL THEN 1 ELSE 0 END) as leads', [User::ROLE_USER])
            ->selectRaw('SUM(CASE WHEN role = ? AND invited_by_company_id IS NOT NULL THEN 1 ELSE 0 END) as candidates', [User::ROLE_USER])
            ->selectRaw('SUM(CASE WHEN role = ? THEN 1 ELSE 0 END) as admin_tpo', [User::ROLE_ADMIN_TPO])
            ->selectRaw('SUM(CASE WHEN role = ? THEN 1 ELSE 0 END) as admin_internal', [User::ROLE_ADMIN_INTERNAL])
            ->selectRaw('SUM(CASE WHEN role = ? THEN 1 ELSE 0 END) as admin_marketing', [User::ROLE_ADMIN_MARKETING])
            ->selectRaw('SUM(CASE WHEN role = ? THEN 1 ELSE 0 END) as admin_company', [User::ROLE_ADMIN_COMPANY])
            ->selectRaw('SUM(CASE WHEN role = ? THEN 1 ELSE 0 END) as superadmin', [User::ROLE_SUPERADMIN])
            ->selectRaw('SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) as signups_last_7_days', [$sevenDaysAgo])
            ->first();

        $contactStats = DB::table('contact_requests')
            ->selectRaw('COUNT(*) as total')
            ->selectRaw('SUM(CASE WHEN assigned_marketing_id IS NULL THEN 1 ELSE 0 END) as unassigned')
            ->first();

        $segments = [
            'students' => (int) ($userStats->students ?? 0),
            'leads' => (int) ($userStats->leads ?? 0),
            // "Talk to Our Team" contact requests — a different lead type
            // from the Mellow Direct leads above (never a User row, see
            // ContactRequest's own docblock), so its own segment.
            'contact_requests' => (int) ($contactStats->total ?? 0),
            'unassigned_contact_requests' => (int) ($contactStats->unassigned ?? 0),
            'newsletter_subscribers' => NewsletterSubscriber::whereNull('unsubscribed_at')->count(),
            // A company-invited candidate is neither a student (no college)
            // nor a Mellow Direct lead (see scopeMellowDirectLeads) — its
            // own segment, rather than silently missing from this breakdown.
            'candidates' => (int) ($userStats->candidates ?? 0),
            'colleges' => College::count(),
            'companies' => Company::where('account_type', Company::ACCOUNT_TYPE_HIRING_TENANT)->count(),
            'admin_tpo' => (int) ($userStats->admin_tpo ?? 0),
            'admin_internal' => (int) ($userStats->admin_internal ?? 0),
            'admin_marketing' => (int) ($userStats->admin_marketing ?? 0),
            'admin_company' => (int) ($userStats->admin_company ?? 0),
            'superadmin' => (int) ($userStats->superadmin ?? 0),
        ];

        $activeSubs = Subscription::where('status', Subscription::STATUS_ACTIVE)
            ->whereIn('subscriber_type', [User::class, College::class])
            ->with('plan')
            ->get()
            ->groupBy('subscriber_type');

        $individualSubs = $activeSubs->get(User::class, collect());
        $institutionalSubs = $activeSubs->get(College::class, collect());

        // Add-on rows (Project Lab) sit in the same table as plans. They are
        // revenue, but not additional "subscribers" — one student on Expert +
        // Project Lab is one paying student with two lines — so they are kept
        // out of `count` and reported separately.
        $baseSubs = $individualSubs->reject(fn (Subscription $s) => $s->plan?->isAddon());
        $addonSubs = $individualSubs->filter(fn (Subscription $s) => $s->plan?->isAddon());

        // What the student was actually charged for the line (a bundled add-on
        // is discounted), falling back to list price for rows from before
        // purchases recorded it.
        $linePrice = fn (Subscription $s): int => (int) ($s->meta['price_paid'] ?? $s->plan?->salePrice() ?? 0);

        // Individual plans are billed per term — a 30-day add-on or legacy plan, a
        // 365-day Expert, a three-year Grandmaster — so a flat sum of what was paid is NOT a
        // monthly figure. Each line is spread over its own term and expressed per
        // 30 days; a plan that never expires (free Coder) contributes nothing.
        // A plan given by hand for a custom term (SubscriptionService::grantIndividualPlan) records that
        // term, and it — not the plan's usual length — is what the money was paid for.
        $monthlyEquivalent = function (Subscription $s) use ($linePrice): float {
            $termDays = (int) ($s->meta['term_days'] ?? $s->plan?->duration_days ?? 0);

            return $termDays > 0 ? $linePrice($s) * 30 / $termDays : 0.0;
        };

        $institutionalPriced = $institutionalSubs->filter(fn (Subscription $s) => $s->plan?->annual_price !== null);

        return [
            'segments' => $segments,
            'submissions_today' => Submission::where('submitted_on', now()->toDateString())->count(),
            'signups_last_7_days' => (int) ($userStats->signups_last_7_days ?? 0),
            // Each individual subscription's price (what the student was charged,
            // else the plan's sale price) spread over its own billing term and
            // expressed per 30 days — so a ₹1,199 yearly plan counts as about ₹98
            // a month and a legacy ₹399 30-day plan as ₹399. Not fabricated, but
            // explicitly the price on file, not collected cash (no payment
            // gateway exists yet).
            'individual_recurring' => [
                'count' => $baseSubs->count(),
                'monthly_total' => (int) round($individualSubs->sum($monthlyEquivalent)),
                'addon_count' => $addonSubs->count(),
                'addon_monthly_total' => (int) round($addonSubs->sum($monthlyEquivalent)),
            ],
            // Institutional subs bill annually. Academic Enterprise has no
            // fixed annual_price on file (custom/enterprise sales) — those
            // are counted separately and never assigned a fabricated number.
            'institutional_recurring' => [
                'count' => $institutionalPriced->count(),
                'annual_total' => $institutionalPriced->sum(fn (Subscription $s) => $s->plan->annual_price),
                'custom_priced_count' => $institutionalSubs->count() - $institutionalPriced->count(),
            ],
            'recent_activity' => ActivityLog::with('actor:id,name')->latest()->limit(6)->get(),
        ];
    }

    /**
     * Per-marketing-employee performance for the superadmin "Marketing
     * Performance" tab: how many leads each one was actually assigned
     * (least-loaded auto-assignment, see LeadAssignmentService), how many
     * they converted, and their conversion rate — the drill-down
     * OverviewPanel's platform-wide `segments.leads`/`admin_marketing`
     * counts can't answer on their own. Every count is a real, scoped
     * withCount() query, same bounded-per-row precedent as
     * MarketingLeadController::index()'s KPIs.
     */
    public function marketingPerformance()
    {
        $employees = User::where('role', User::ROLE_ADMIN_MARKETING)
            ->withCount([
                'assignedLeads',
                'assignedLeads as converted_leads_count' => fn ($q) => $q->where('lead_status', User::LEAD_STATUS_CONVERTED),
                'assignedLeads as new_leads_count' => fn ($q) => $q->where('lead_status', User::LEAD_STATUS_NEW),
                'assignedLeads as leads_this_week_count' => fn ($q) => $q->where('created_at', '>=', now()->subDays(7)),
            ])
            ->orderByDesc('assigned_leads_count')
            ->get();

        $totalAssigned = $employees->sum('assigned_leads_count');
        $totalConverted = $employees->sum('converted_leads_count');

        return response()->json([
            'employees' => $employees->map(fn (User $e) => [
                'id' => $e->id,
                'name' => $e->name,
                'email' => $e->email,
                'is_blocked' => $e->is_blocked,
                'assigned_count' => $e->assigned_leads_count,
                'new_count' => $e->new_leads_count,
                'converted_count' => $e->converted_leads_count,
                'assigned_this_week' => $e->leads_this_week_count,
                'conversion_rate' => $e->assigned_leads_count > 0
                    ? round(($e->converted_leads_count / $e->assigned_leads_count) * 100, 1)
                    : 0,
            ]),
            'totals' => [
                'employee_count' => $employees->count(),
                'total_assigned' => $totalAssigned,
                'total_converted' => $totalConverted,
                'overall_conversion_rate' => $totalAssigned > 0 ? round(($totalConverted / $totalAssigned) * 100, 1) : 0,
                'unassigned_leads' => User::mellowDirectLeads()
                    ->whereNull('assigned_marketing_id')
                    ->count(),
            ],
        ]);
    }

    /**
     * The platform's real admin-action trail. Every write here comes from
     * ActivityLog::record() calls placed at the actual sensitive actions
     * (college onboarding, account creation, block/unblock, flag toggles) —
     * nothing is synthesized for display. Filterable/paginated instead of a
     * hard-capped 50 rows with no way to see further back.
     */
    public function auditLogs(Request $request)
    {
        $query = ActivityLog::with('actor:id,name');

        if ($actorRole = $request->query('actor_role')) {
            $query->where('actor_role', $actorRole);
        }

        if ($targetType = $request->query('target_type')) {
            $query->where('target_type', $targetType);
        }

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('action', 'like', "%{$search}%")
                    ->orWhere('target_label', 'like', "%{$search}%")
                    ->orWhere('actor_name', 'like', "%{$search}%");
            });
        }

        if ($from = $request->query('from')) {
            $query->whereDate('created_at', '>=', $from);
        }

        if ($to = $request->query('to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        return response()->json(['logs' => $query->latest()->paginate(30)]);
    }

    /**
     * Live judge telemetry: every configured Piston node probed right now,
     * per-priority queue depths, throughput and estimated wait. Measured,
     * never stored — see JudgeStatusService.
     */
    public function judgeNodes(JudgeStatusService $status)
    {
        return response()->json($status->snapshot());
    }

    /**
     * Full platform infrastructure probe: MySQL, Redis/Cache, Scheduler heartbeat,
     * Queue workers & failed jobs, Piston pool, SQL sandbox, Gemini keys, Storage/Mail, Workspaces.
     */
    public function infrastructureHealth(InfrastructureHealthService $health)
    {
        return response()->json($health->snapshot());
    }

    /**
     * Run a safe self-healing / remediation action for an infrastructure component.
     */
    public function fixInfrastructure(Request $request, InfrastructureHealthService $health)
    {
        $validated = $request->validate([
            'action' => ['required', 'string', Rule::in(InfrastructureHealthService::ALLOWED_FIXES)],
        ]);

        return response()->json($health->runFix($validated['action'], $request->user()));
    }

    /**
     * Live browser release / cache epoch status and active token count.
     */
    public function clientReleaseState(ClientReleaseService $release)
    {
        return response()->json($release->adminSummary());
    }

    /**
     * Clear browser UI caches across all active users (without logging them out).
     */
    public function clearAllClientCaches(Request $request, ClientReleaseService $release)
    {
        $validated = $request->validate([
            'notice' => ['nullable', 'string', 'max:250'],
        ]);

        $summary = $release->bumpCacheEpoch($request->user(), $validated['notice'] ?? null);

        return response()->json([
            'message' => "Browser cache epoch bumped to v{$summary['cache_epoch']}. All active clients will refresh cleanly.",
            'release' => $summary,
        ]);
    }

    /**
     * Revoke all active sessions (except the acting SuperAdmin's current token),
     * clear browser caches globally, and force everyone onto fresh code on next request.
     */
    public function forceLogoutAllClients(Request $request, ClientReleaseService $release)
    {
        $validated = $request->validate([
            'notice' => ['nullable', 'string', 'max:250'],
        ]);

        $result = $release->forceLogoutAndClearCache($request->user(), $validated['notice'] ?? null);
        $summary = $result['summary'];

        return response()->json([
            'message' => "Global cache cleared (v{$summary['cache_epoch']}) and {$result['revoked_tokens']} active session(s) signed out.",
            'revoked_tokens' => $result['revoked_tokens'],
            'release' => $summary,
        ]);
    }

    /**
     * Update Project Lab Cloud Workspace launch toggle and target launch date.
     */
    public function updateWorkspaceLaunch(Request $request, ClientReleaseService $release)
    {
        $validated = $request->validate([
            'workspace_live' => ['required', 'boolean'],
            'workspace_launch_date' => ['required', 'date_format:Y-m-d'],
        ]);

        $summary = $release->updateWorkspaceLaunch(
            (bool) $validated['workspace_live'],
            (string) $validated['workspace_launch_date'],
            $request->user()
        );

        return response()->json([
            'message' => $summary['workspace_live']
                ? 'Project Lab Workspace is now LIVE for enrolled students.'
                : 'Workspace Coming Soon page updated (Launch target: ' . \Illuminate\Support\Carbon::parse($summary['workspace_launch_date'])->format('d M Y') . ').',
            'release' => $summary,
        ]);
    }

    /**
     * Real, persisted platform config toggles. See FeatureFlag/the
     * create_feature_flags_table migration for what "real" does and
     * doesn't mean here — persistence yes, runtime gating not yet.
     */
    public function featureFlags()
    {
        $flags = FeatureFlag::with('updatedBy:id,name')->orderBy('category')->orderBy('name')->get();

        return response()->json(['flags' => $flags->map(fn (FeatureFlag $f) => $this->flagSummary($f))]);
    }

    public function toggleFeatureFlag(Request $request, FeatureFlag $flag)
    {
        $flag->enabled = ! $flag->enabled;
        $flag->updated_by = $request->user()->id;
        $flag->save();

        ActivityLog::record(
            $request->user(),
            $flag->enabled ? 'Enabled a feature flag' : 'Disabled a feature flag',
            'FeatureFlag',
            $flag->name
        );

        return response()->json(['flag' => $this->flagSummary($flag->fresh(['updatedBy:id,name']))]);
    }

    /**
     * Global Superadmin kill-switch for the 24-hour (up to 7 days) auto push
     * reminder emails sent to onboarded college TPOs who have not logged in yet.
     */
    public function toggleTpoPushMail(Request $request)
    {
        $flag = RemindPendingTpoPasswords::ensureGlobalFlag();
        $flag->enabled = ! $flag->enabled;
        $flag->updated_by = $request->user()->id;
        $flag->save();

        ActivityLog::record(
            $request->user(),
            $flag->enabled ? 'Activated automatic TPO login push mail' : 'Deactivated automatic TPO login push mail',
            'FeatureFlag',
            $flag->name
        );

        return response()->json([
            'enabled' => (bool) $flag->enabled,
            'flag' => $this->flagSummary($flag->fresh(['updatedBy:id,name'])),
        ]);
    }

    /**
     * Named `updated_by_name` rather than relying on the `updatedBy` relation
     * serializing under the `updated_by` key — that would silently collide
     * with (and shadow) the real `updated_by` FK column of the same name.
     */
    private function flagSummary(FeatureFlag $flag): array
    {
        return [
            'id' => $flag->id,
            'key' => $flag->key,
            'name' => $flag->name,
            'description' => $flag->description,
            'category' => $flag->category,
            'enabled' => $flag->enabled,
            'updated_by_name' => $flag->updatedBy?->name,
            'updated_at' => $flag->updated_at,
        ];
    }

    /**
     * GET /api/superadmin/traffic-pulse
     * Real-time traffic, concurrency (2k-3k scale), queue pressure, and system health.
     */
    public function trafficPulse(Request $request)
    {
        $now = now();
        $fiveMinutesAgo = $now->copy()->subMinutes(5);
        $oneHourAgo = $now->copy()->subHour();

        $concurrentUsers = User::where('last_seen_at', '>=', $fiveMinutesAgo)->count();

        $activeInterviews = InterviewSession::where('status', InterviewSession::STATUS_IN_PROGRESS)
            ->where('updated_at', '>=', $fiveMinutesAgo)
            ->count();

        $pendingScoring = InterviewSession::where('status', InterviewSession::STATUS_COMPLETED)
            ->whereNull('score')
            ->count();

        $submissionsLastHour = Submission::where('created_at', '>=', $oneHourAgo)->count();

        $rotationService = app(\App\Services\GeminiKeyRotationService::class);
        $activeKeyInfo = $rotationService->peekActiveKey();

        $transfersToday = \App\Models\VaultScoreTransfer::where('created_at', '>=', $now->copy()->startOfDay())->count();
        $transfersDelivered = \App\Models\VaultScoreTransfer::where('created_at', '>=', $now->copy()->startOfDay())
            ->where('delivery_status', 'delivered')->count();
        $transfersFailed = \App\Models\VaultScoreTransfer::where('created_at', '>=', $now->copy()->startOfDay())
            ->where('delivery_status', 'failed')->count();

        return response()->json([
            'concurrent_online' => $concurrentUsers,
            'active_ai_interviews' => $activeInterviews,
            'pending_ai_scoring' => $pendingScoring,
            'submissions_last_hour' => $submissionsLastHour,
            'gemini_key' => [
                'index' => $activeKeyInfo?->order_index ?? 1,
                'name' => $activeKeyInfo?->label ?? 'GEMINI_API_KEY_1',
                'hour_slot' => sprintf('%02d:00 - %02d:00', ((max(1, (int) ($activeKeyInfo?->order_index ?? 1)) - 1) * 4) % 24, (max(1, (int) ($activeKeyInfo?->order_index ?? 1)) * 4) % 24),
            ],
            'mellow_vault_transfers_today' => [
                'total' => $transfersToday,
                'delivered' => $transfersDelivered,
                'failed' => $transfersFailed,
            ],
            'server_timestamp' => $now->toIso8601String(),
        ]);
    }

    /**
     * POST /api/superadmin/users/bulk-action
     * Bulk operations across selected users at scale (sessions, blocks, credentials, plans).
     */
    public function bulkAction(Request $request)
    {
        $validated = $request->validate([
            'user_ids' => ['required', 'array', 'min:1', 'max:500'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'action' => ['required', 'string', 'in:revoke_sessions,toggle_block,send_credentials,grant_plan,delete_users,assign_marketing,shift_cohort'],
            'reason' => ['nullable', 'string', 'max:255'],
            'plan_id' => ['nullable', 'integer', 'exists:plans,id'],
            'duration_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
            'marketing_id' => ['nullable', 'integer', 'exists:users,id'],
            'department' => ['nullable', 'string', 'max:30'],
            'branch_code' => ['nullable', 'string', 'max:40'],
            'branch' => ['nullable', 'string', 'max:255'],
            'branch_mode' => ['nullable', 'string', 'in:keep,set,clear'],
        ]);

        $caller = $request->user();
        $userIds = $validated['user_ids'];
        $action = $validated['action'];
        $reason = $validated['reason'] ?? null;

        $targetUsers = User::whereIn('id', $userIds)->get();
        $processedCount = 0;
        $skippedCount = 0;

        switch ($action) {
            case 'revoke_sessions':
                foreach ($targetUsers as $user) {
                    $user->tokens()->delete();
                    $processedCount++;
                }
                ActivityLog::record($caller, "Bulk revoked sessions for {$processedCount} users", 'User', "Bulk: {$processedCount} users");
                break;

            case 'toggle_block':
                foreach ($targetUsers as $user) {
                    if ($user->id === $caller->id || ($user->role === User::ROLE_SUPERADMIN && ! $user->is_blocked)) {
                        $skippedCount++;
                        continue;
                    }
                    $user->is_blocked = ! $user->is_blocked;
                    $user->blocked_at = $user->is_blocked ? now() : null;
                    $user->blocked_reason = $user->is_blocked ? ($reason ?? 'Bulk block action by SuperAdmin') : null;
                    $user->blocked_by = $user->is_blocked ? $caller->id : null;
                    $user->save();
                    $processedCount++;
                }
                ActivityLog::record($caller, "Bulk toggled block status for {$processedCount} users", 'User', "Bulk: {$processedCount} users");
                break;

            case 'send_credentials':
                foreach ($targetUsers as $user) {
                    if ($user->role === User::ROLE_SUPERADMIN) {
                        $skippedCount++;
                        continue;
                    }
                    try {
                        $tempPassword = Str::password(12);
                        $user->password = Hash::make($tempPassword);
                        $user->must_change_password = true;
                        $user->save();
                        app(IssuedCredentialVault::class)->keep($user, $tempPassword, 'bulk_reset');
                        app(SingleMail::class)->send(
                            $user->email,
                            new \App\Mail\AccountCredentialsMail($user, $tempPassword, isNewUser: false)
                        );
                        $processedCount++;
                    } catch (\Throwable $e) {
                        $skippedCount++;
                    }
                }
                ActivityLog::record($caller, "Bulk dispatched credentials for {$processedCount} users", 'User', "Bulk: {$processedCount} users");
                break;

            case 'grant_plan':
                $plan = Plan::find($validated['plan_id'] ?? null);
                if (! $plan) {
                    return response()->json(['message' => 'Valid Plan is required for bulk grant.'], 422);
                }
                $days = $validated['duration_days'] ?? 365;
                $subscriptionService = app(\App\Services\SubscriptionService::class);
                foreach ($targetUsers as $user) {
                    try {
                        $subscriptionService->grantPurchase($user, $plan, $days);
                        $processedCount++;
                    } catch (\Throwable $e) {
                        $skippedCount++;
                    }
                }
                ActivityLog::record($caller, "Bulk granted plan {$plan->name} to {$processedCount} users", 'User', "Bulk: {$processedCount} users");
                break;

            case 'delete_users':
                foreach ($targetUsers as $user) {
                    if ($user->id === $caller->id || $user->role === User::ROLE_SUPERADMIN) {
                        $skippedCount++;
                        continue;
                    }
                    $user->delete();
                    $processedCount++;
                }
                ActivityLog::record($caller, "Bulk deleted {$processedCount} users", 'User', "Bulk: {$processedCount} users");
                break;

            case 'assign_marketing':
                $marketingId = $validated['marketing_id'] ?? null;
                $employee = $marketingId
                    ? User::where('id', $marketingId)->where('role', User::ROLE_ADMIN_MARKETING)->where('is_blocked', false)->first()
                    : null;
                if (! $employee) {
                    return response()->json(['message' => 'Active Marketing Employee is required for assignment.'], 422);
                }
                foreach ($targetUsers as $user) {
                    $user->assigned_marketing_id = $employee->id;
                    $user->save();
                    $processedCount++;
                }
                app(\App\Services\NotificationService::class)->notify(
                    $employee,
                    \App\Enums\NotificationType::LeadNew,
                    'New lead(s) assigned to you',
                    "SuperAdmin assigned {$processedCount} user(s) to you.",
                    ['url' => '/marketing', 'actor' => $caller]
                );
                ActivityLog::record($caller, "Bulk assigned {$processedCount} users to marketing employee {$employee->name}", 'User', $employee->name);
                break;

            case 'shift_cohort':
                $hasDept = array_key_exists('department', $validated) && $validated['department'] !== null && trim((string) $validated['department']) !== '';
                $branchMode = $validated['branch_mode'] ?? 'keep';
                $branchCode = $validated['branch_code'] ?? null;
                $branchLabel = $validated['branch'] ?? null;
                $hasBranchCode = $branchMode === 'set' && is_string($branchCode) && trim($branchCode) !== '';
                $hasBranchLabel = $branchMode === 'set' && ! $hasBranchCode && is_string($branchLabel) && trim($branchLabel) !== '';

                if (! $hasDept && $branchMode === 'keep') {
                    throw ValidationException::withMessages(['department' => ['Choose a target department or branch to shift students into.']]);
                }
                if ($branchMode === 'set' && ! $hasBranchCode && ! $hasBranchLabel) {
                    throw ValidationException::withMessages(['branch_code' => ['Choose a target branch or enter a custom branch label.']]);
                }

                $assignments = app(\App\Services\BranchAssignmentService::class);

                DB::transaction(function () use ($targetUsers, $assignments, $validated, $hasDept, $branchCode, $hasBranchCode, $branchLabel, $hasBranchLabel, $branchMode, $caller, &$processedCount, &$skippedCount) {
                    foreach ($targetUsers as $user) {
                        if ($user->role !== User::ROLE_USER) {
                            $skippedCount++;
                            continue;
                        }

                        $assignments->shiftDepartmentAndBranch(
                            student: $user,
                            department: $validated['department'] ?? null,
                            departmentExplicit: $hasDept,
                            branchCode: $branchCode,
                            branchCodeExplicit: $hasBranchCode,
                            branchLabel: $branchLabel,
                            branchLabelExplicit: $hasBranchLabel,
                            actor: $caller,
                            branchMode: $branchMode,
                        );
                        $processedCount++;
                    }
                });

                ActivityLog::record($caller, "Bulk shifted {$processedCount} student(s) department/branch", 'User', "Bulk: {$processedCount} students", [
                    'department' => $validated['department'] ?? null,
                    'branch_code' => $hasBranchCode ? $branchCode : null,
                    'branch' => $hasBranchLabel ? $branchLabel : null,
                    'branch_mode' => $branchMode,
                ]);
                break;
        }

        return response()->json([
            'success' => true,
            'action' => $action,
            'processed_count' => $processedCount,
            'skipped_count' => $skippedCount,
            'message' => "Successfully processed {$processedCount} users" . ($skippedCount > 0 ? " ({$skippedCount} skipped)." : "."),
        ]);
    }
}
