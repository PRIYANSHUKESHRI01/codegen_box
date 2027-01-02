<?php

namespace App\Services\Activity;

use App\Console\Commands\RemindPendingTpoPasswords;
use App\Models\ActivityPageView;
use App\Models\ActivityVisit;
use App\Models\AuthEvent;
use App\Models\College;
use App\Models\InterviewSession;
use App\Models\StudentImport;
use App\Models\Submission;
use App\Models\Subscription;
use App\Models\User;
use App\Models\UserActivityDay;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * "Did the college we gave a demo login to actually use it?" — answered per college, per account, and per person.
 *
 *   directory()   every college with where its TPO login stands (AccountStates), its students' funnel and who is online now
 *   college()     one college in full: each staff account's road from issued login to daily use, the student funnel, the screens
 *                 used, the daily curve and the latest things that happened
 *   person()      one account: its sign-ins and every visit with the pages opened, for how long, scrolled how far
 */
class CollegeAdoption
{
    public function __construct(private readonly AccountStates $states, private readonly ActivityAnalytics $analytics) {}

    /** The accounts that run a college's side of AptRun: its TPO(s) and section coordinators. */
    private const STAFF = [User::ROLE_ADMIN_TPO, User::ROLE_SECTION_COORDINATOR];

    // --------------------------------------------------------------- directory

    /**
     * @param  array{q?: ?string, status?: ?string, sort?: ?string}  $filters
     * @return array{total: int, page: int, per_page: int, counts: array<string, int>, rows: list<array<string, mixed>>}
     */
    public function directory(array $filters = [], int $page = 1, int $perPage = 25): array
    {
        $search = trim((string) ($filters['q'] ?? ''));
        $colleges = College::query()
            ->when($search !== '', function ($q) use ($search) {
                $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $search).'%';
                $q->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('city', 'like', $like)->orWhere('short_code', 'like', $like));
            })
            ->orderBy('name')
            ->get(['id', 'name', 'short_code', 'city', 'state', 'is_active', 'tpo_push_mail_enabled']);

        $ids = $colleges->pluck('id')->all();
        $tpos = $this->staffByCollege($ids, [User::ROLE_ADMIN_TPO]);
        $stateOf = $this->states->resolve($tpos->flatten(1));
        $students = $this->studentFunnel($ids);
        $imports = $this->importsByCollege($ids);
        $online = $this->onlineByCollege($ids);
        $plans = $this->plansByCollege($ids);
        $lastActivity = $this->lastActivityByCollege($ids);

        $rows = $colleges->map(function (College $college) use ($tpos, $stateOf, $students, $imports, $online, $plans, $lastActivity) {
            $accounts = $tpos->get($college->id, collect());
            $best = AccountStates::best($accounts->map(fn (User $u) => $stateOf[$u->id]['state']));

            return [
                'id' => $college->id,
                'name' => $college->name,
                'code' => $college->short_code,
                'city' => $college->city,
                'is_active' => (bool) $college->is_active,
                'push_mail_enabled' => (bool) ($college->tpo_push_mail_enabled ?? true),
                'status' => $best ?? 'no_tpo',
                'status_label' => $best ? AccountStates::LABELS[$best] : 'No TPO account yet',
                'plan' => $plans[$college->id] ?? null,
                'tpos' => $accounts->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'state' => $stateOf[$u->id]['state'],
                    'state_label' => $stateOf[$u->id]['state_label'],
                    'has_set_password' => $stateOf[$u->id]['has_set_password'],
                    'has_logged_in' => $stateOf[$u->id]['has_logged_in'],
                    'must_change_password' => (bool) $u->must_change_password,
                    'password_set_at' => $stateOf[$u->id]['password_set_at'],
                    'first_signin_at' => $stateOf[$u->id]['first_signin_at'],
                    'last_signin_at' => $stateOf[$u->id]['last_signin_at'],
                    'sign_ins' => $stateOf[$u->id]['sign_ins'],
                    'reminder_count' => (int) ($u->tpo_password_reminder_count ?? 0),
                    'reminded_at' => $u->tpo_password_reminded_at,
                    'reminder_window_expired' => $this->isReminderWindowExpired($u),
                    'issued_at' => $u->credentials_email_sent_at ?? $u->created_at,
                    'last_seen_at' => $stateOf[$u->id]['last_seen_at'],
                ])->values()->all(),
                'students' => $students[$college->id] ?? ['total' => 0, 'activated' => 0, 'ever_seen' => 0, 'active_7d' => 0],
                'imports' => $imports[$college->id] ?? ['batches' => 0, 'successful_rows' => 0, 'failed_rows' => 0, 'latest_at' => null, 'latest_status' => null, 'latest_filename' => null],
                'online_now' => $online[$college->id] ?? 0,
                'last_activity_at' => $lastActivity[$college->id] ?? null,
            ];
        });

        $counts = $rows->countBy('status')->all();

        if (($filters['status'] ?? '') !== '' && $filters['status'] !== 'all') {
            $rows = $rows->where('status', $filters['status']);
        }

        $rows = match ($filters['sort'] ?? 'attention') {
            'name' => $rows->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE),
            'recent' => $rows->sortByDesc(fn ($r) => $r['last_activity_at']?->timestamp ?? 0),
            'students' => $rows->sortByDesc(fn ($r) => $r['students']['total']),
            'imports' => $rows->sortByDesc(fn ($r) => [$r['imports']['batches'], $r['students']['total']]),
            // Needs-a-call first: logins nobody has opened, then those stuck half-way, then the quiet ones; the active last.
            default => $rows->sortBy(fn ($r) => [array_search($r['status'], ['not_opened', 'tried', 'password_set', 'dormant', 'active', 'no_tpo'], true), $r['name']]),
        };

        $perPage = max(10, min($perPage, 100));

        return [
            'total' => $rows->count(),
            'page' => max(1, $page),
            'per_page' => $perPage,
            'counts' => $counts,
            'push_mail_global_enabled' => RemindPendingTpoPasswords::isGloballyEnabled(),
            'rows' => $rows->forPage(max(1, $page), $perPage)->values()->all(),
        ];
    }

    // ----------------------------------------------------------------- college

    /** @return array<string, mixed> */
    public function college(College $college, ?string $role = null, int $days = 30): array
    {
        $staff = User::query()->where('college_id', $college->id)->whereIn('role', self::STAFF)->orderBy('role')->orderBy('name')->get();
        $facts = $this->states->resolve($staff);
        $lastVisit = $this->lastVisitByUser($staff->pluck('id')->all());

        $accounts = $staff->map(fn (User $u) => ['user' => $this->userRow($u)] + $facts[$u->id] + [
            'device' => $lastVisit[$u->id]['device'] ?? null,
            'browser' => $lastVisit[$u->id]['browser'] ?? null,
            'os' => $lastVisit[$u->id]['os'] ?? null,
            'reminder_count' => (int) ($u->tpo_password_reminder_count ?? 0),
            'reminded_at' => $u->tpo_password_reminded_at,
            'reminder_window_expired' => $this->isReminderWindowExpired($u),
        ])->values();

        $tpoStates = $accounts->where('user.role', User::ROLE_ADMIN_TPO)->pluck('state');
        $best = AccountStates::best($tpoStates);

        return [
            'college' => [
                'id' => $college->id,
                'name' => $college->name,
                'code' => $college->short_code,
                'city' => $college->city,
                'state' => $college->state,
                'is_active' => (bool) $college->is_active,
                'push_mail_enabled' => (bool) ($college->tpo_push_mail_enabled ?? true),
                'plan' => $this->plansByCollege([$college->id])[$college->id] ?? null,
            ],
            'push_mail_global_enabled' => RemindPendingTpoPasswords::isGloballyEnabled(),
            'status' => $best ?? 'no_tpo',
            'status_label' => $best ? AccountStates::LABELS[$best] : 'No TPO account yet',
            'accounts' => $accounts->all(),
            'students' => $this->studentFunnel([$college->id])[$college->id] ?? ['total' => 0, 'activated' => 0, 'ever_seen' => 0, 'active_7d' => 0],
            'imports' => $this->collegeImportHistory($college->id),
            'online_now' => $this->onlineByCollege([$college->id])[$college->id] ?? 0,
            'daily' => $this->analytics->daily($days, $role, $college->id),
            'sections' => $this->analytics->sections($days, $role, $college->id),
            'recent' => $this->recent($college->id),
            'days' => $days,
        ];
    }

    /**
     * The people of a college (staff and students) with where each stands and individual academic/activity data, for the drill-down list.
     *
     * @return array{total: int, page: int, per_page: int, rows: list<array<string, mixed>>}
     */
    public function people(College $college, ?string $role = null, ?string $search = null, ?string $state = null, int $page = 1, int $perPage = 25): array
    {
        $cutoff = Carbon::now()->subDays(max(1, (int) config('activity.dormant_after_days', 7)));
        $onlineCutoff = Carbon::now()->subSeconds(max(30, (int) config('activity.online_window_seconds', 150)));
        $triedEvents = [AuthEvent::TEMP_PASSWORD, AuthEvent::OTP_REQUESTED];

        $query = User::query()->where('college_id', $college->id)
            ->when($role !== null && $role !== '' && $role !== 'all', fn ($q) => $q->where('role', $role))
            ->when($search !== null && $search !== '', function ($q) use ($search) {
                $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $search).'%';
                $q->where(fn ($w) => $w->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('roll_number', 'like', $like)
                    ->orWhere('branch', 'like', $like)
                    ->orWhere('department', 'like', $like));
            })
            ->when($state !== null && $state !== '' && $state !== 'all', function ($q) use ($state, $cutoff, $onlineCutoff, $triedEvents) {
                if ($state === 'online') {
                    $q->whereExists(fn ($sub) => $sub->selectRaw('1')
                        ->from('activity_visits')
                        ->whereColumn('activity_visits.user_id', 'users.id')
                        ->where('activity_visits.last_seen_at', '>=', $onlineCutoff));
                } elseif ($state === AccountStates::NOT_OPENED) {
                    $q->where('must_change_password', true)
                        ->whereNotExists(fn ($sub) => $sub->selectRaw('1')->from('auth_events')->whereColumn('auth_events.user_id', 'users.id')->whereIn('auth_events.event', $triedEvents));
                } elseif ($state === AccountStates::TRIED) {
                    $q->where('must_change_password', true)
                        ->whereExists(fn ($sub) => $sub->selectRaw('1')->from('auth_events')->whereColumn('auth_events.user_id', 'users.id')->whereIn('auth_events.event', $triedEvents));
                } elseif ($state === AccountStates::PASSWORD_SET) {
                    $q->where('must_change_password', false)->whereNull('last_seen_at')->whereNull('last_login_at')
                        ->whereNotExists(fn ($sub) => $sub->selectRaw('1')->from('auth_events')->whereColumn('auth_events.user_id', 'users.id')->where('auth_events.event', AuthEvent::LOGIN));
                } elseif ($state === AccountStates::ACTIVE) {
                    $q->where('must_change_password', false)->where(fn ($w) => $w->where('last_seen_at', '>=', $cutoff)->orWhere('last_login_at', '>=', $cutoff));
                } elseif ($state === AccountStates::DORMANT) {
                    $q->where('must_change_password', false)
                        ->where(fn ($w) => $w->whereNotNull('last_seen_at')->orWhereNotNull('last_login_at'))
                        ->where(fn ($w) => $w->whereNull('last_seen_at')->orWhere('last_seen_at', '<', $cutoff))
                        ->where(fn ($w) => $w->whereNull('last_login_at')->orWhere('last_login_at', '<', $cutoff));
                }
            })
            // Staff first, then whoever was seen most recently.
            ->orderByRaw("CASE role WHEN 'admin_tpo' THEN 0 WHEN 'section_coordinator' THEN 1 ELSE 2 END")
            ->orderByRaw('last_seen_at IS NULL')
            ->orderByDesc('last_seen_at')
            ->orderBy('name');

        $perPage = max(10, min($perPage, 100));
        $total = (clone $query)->count();
        $users = $query->forPage(max(1, $page), $perPage)->get();
        $facts = $this->states->resolve($users);
        $userIds = $users->pluck('id')->all();
        $interviewsByUser = $userIds === [] ? collect() : InterviewSession::whereIn('user_id', $userIds)->selectRaw('user_id, COUNT(*) as n')->groupBy('user_id')->pluck('n', 'user_id');
        $submissionsByUser = $userIds === [] ? collect() : Submission::whereIn('user_id', $userIds)->selectRaw('user_id, COUNT(*) as n')->groupBy('user_id')->pluck('n', 'user_id');
        $liveVisitsByUser = $userIds === []
            ? collect()
            : ActivityVisit::query()
                ->whereIn('user_id', $userIds)
                ->where('last_seen_at', '>=', $onlineCutoff)
                ->orderByDesc('last_seen_at')
                ->get(['user_id', 'current_section', 'current_path', 'last_seen_at'])
                ->unique('user_id')
                ->keyBy('user_id');

        return [
            'total' => $total,
            'page' => max(1, $page),
            'per_page' => $perPage,
            'rows' => $users->map(function (User $u) use ($facts, $interviewsByUser, $submissionsByUser, $liveVisitsByUser) {
                $liveVisit = $liveVisitsByUser->get($u->id);

                return [
                    'user' => $this->userRow($u),
                    'interviews_count' => (int) ($interviewsByUser[$u->id] ?? 0),
                    'submissions_count' => (int) ($submissionsByUser[$u->id] ?? 0),
                    'is_online' => $liveVisit !== null,
                    'current_section' => $liveVisit?->current_section,
                    'current_path' => $liveVisit?->current_path,
                ] + $facts[$u->id];
            })->all(),
        ];
    }

    // ------------------------------------------------------------------ person

    /** @return array<string, mixed> */
    public function person(User $user): array
    {
        $facts = $this->states->resolve(collect([$user]))[$user->id];

        $events = AuthEvent::where('user_id', $user->id)->orderByDesc('id')->limit(40)->get()->map(fn (AuthEvent $e) => [
            'event' => $e->event,
            'reason' => $e->reason,
            'portal' => $e->portal,
            'device' => $e->device,
            'browser' => $e->browser,
            'os' => $e->os,
            'ip' => $e->ip,
            'at' => $e->created_at,
        ])->all();

        $visits = $this->analytics->visitsOf($user)->map(fn ($v) => [
            'id' => $v->id,
            'started_at' => $v->started_at,
            'last_seen_at' => $v->last_seen_at,
            'active_minutes' => (int) round($v->active_seconds / 60),
            'pages' => $v->pages,
            'device' => $v->device,
            'browser' => $v->browser,
            'os' => $v->os,
            'ip' => $v->ip,
            'views' => $v->pageViews->map(fn ($p) => [
                'section' => $p->section,
                'path' => $p->path,
                'at' => $p->entered_at,
                'seconds' => $p->active_seconds,
                'scroll' => $p->max_scroll,
            ])->all(),
        ])->all();

        $sections = ActivityPageView::where('user_id', $user->id)
            ->selectRaw('section, COUNT(*) as views, SUM(active_seconds) as seconds, AVG(max_scroll) as avg_scroll, MAX(entered_at) as last_at')
            ->groupBy('section')->orderByDesc('views')->limit(20)->get()
            ->map(fn ($r) => [
                'section' => $r->section,
                'views' => (int) $r->views,
                'seconds' => (int) $r->seconds,
                'avg_scroll' => (int) round((float) $r->avg_scroll),
                'last_at' => Carbon::parse($r->last_at),
            ])->all();

        $user->loadMissing('college:id,name');

        $interviewSummary = null;
        if ($user->role === User::ROLE_USER) {
            $sessions = InterviewSession::where('user_id', $user->id)
                ->with('interview:id,title,round_name,interview_type')
                ->orderByDesc('id')
                ->limit(25)
                ->get();

            $totalSeconds = 0;
            foreach ($sessions as $s) {
                if ($s->started_at && $s->completed_at) {
                    $totalSeconds += max(0, $s->started_at->diffInSeconds($s->completed_at));
                } else {
                    $totalSeconds += (int) $s->responses()->sum('audio_duration_seconds');
                }
            }

            $interviewSummary = [
                'total_sessions' => $sessions->count(),
                'completed_sessions' => $sessions->where('status', InterviewSession::STATUS_COMPLETED)->count(),
                'total_practice_minutes' => (int) round($totalSeconds / 60),
                'average_score' => round((float) ($sessions->whereNotNull('composite_score_percent')->avg('composite_score_percent') ?? 0), 1),
                'sessions' => $sessions->map(fn ($s) => [
                    'id' => $s->id,
                    'title' => $s->interview?->title ?? 'AI Mock Interview',
                    'round_name' => $s->interview?->round_name,
                    'type' => $s->interview?->interview_type,
                    'status' => $s->status,
                    'composite_score_percent' => $s->composite_score_percent !== null ? (float) $s->composite_score_percent : null,
                    'started_at' => $s->started_at,
                    'completed_at' => $s->completed_at,
                    'duration_minutes' => $s->started_at && $s->completed_at ? (int) round(max(0, $s->started_at->diffInSeconds($s->completed_at)) / 60) : null,
                ])->all(),
            ];
        }

        $platformSummary = [
            'devices' => collect($visits)->pluck('device')->filter()->unique()->values()->all(),
            'browsers' => collect($visits)->pluck('browser')->filter()->unique()->values()->all(),
            'os_list' => collect($visits)->pluck('os')->filter()->unique()->values()->all(),
            'primary_device' => collect($visits)->pluck('device')->filter()->first(),
            'last_ip' => $visits[0]['ip'] ?? ($events[0]['ip'] ?? null),
        ];

        return [
            'user' => $this->userRow($user) + ['college' => $user->college?->name, 'is_blocked' => (bool) $user->is_blocked, 'is_independent' => $user->role === User::ROLE_USER && $user->college_id === null],
            'facts' => $facts,
            'online_now' => $this->analytics->isOnline($user),
            'interviews' => $interviewSummary,
            'platforms' => $platformSummary,
            'events' => $events,
            'visits' => $visits,
            'sections' => $sections,
        ];
    }

    // ----------------------------------------------------------------- helpers

    private function userRow(User $u): array
    {
        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'role' => $u->role,
            'roll_number' => $u->roll_number,
            'phone' => $u->phone,
            'branch' => $u->branch,
            'department' => $u->department,
            'section' => $u->section,
            'study_year' => $u->study_year,
            'graduation_year' => $u->graduation_year,
            'cgpa' => $u->cgpa !== null ? (float) $u->cgpa : null,
            'tenth_percentage' => $u->tenth_percentage !== null ? (float) $u->tenth_percentage : null,
            'twelfth_percentage' => $u->twelfth_percentage !== null ? (float) $u->twelfth_percentage : null,
            'backlogs' => $u->backlogs,
            'placement_status' => $u->placement_status,
            'readiness_score' => $u->readiness_score,
            'vault_ai_score' => $u->vault_ai_score !== null ? (float) $u->vault_ai_score : null,
            'must_change_password' => (bool) $u->must_change_password,
            'created_at' => $u->created_at,
        ];
    }

    /** @return array<int, array<string, mixed>> */
    private function importsByCollege(array $collegeIds): array
    {
        if ($collegeIds === []) {
            return [];
        }

        $out = [];
        foreach (array_chunk($collegeIds, 500) as $chunk) {
            StudentImport::query()
                ->whereIn('college_id', $chunk)
                ->selectRaw('college_id, COUNT(*) as batches, SUM(COALESCE(successful_rows, 0)) as successful_rows, SUM(COALESCE(failed_rows, 0)) as failed_rows, MAX(created_at) as latest_at')
                ->groupBy('college_id')
                ->get()
                ->each(function ($r) use (&$out) {
                    $out[(int) $r->college_id] = [
                        'batches' => (int) $r->batches,
                        'successful_rows' => (int) $r->successful_rows,
                        'failed_rows' => (int) $r->failed_rows,
                        'latest_at' => $r->latest_at ? Carbon::parse($r->latest_at) : null,
                        'latest_status' => null,
                        'latest_filename' => null,
                    ];
                });

            $latestIds = StudentImport::query()
                ->whereIn('college_id', $chunk)
                ->selectRaw('MAX(id) as max_id')
                ->groupBy('college_id')
                ->pluck('max_id')
                ->all();

            if ($latestIds !== []) {
                StudentImport::whereIn('id', $latestIds)
                    ->get(['college_id', 'status', 'original_filename'])
                    ->each(function (StudentImport $imp) use (&$out) {
                        if (isset($out[$imp->college_id])) {
                            $out[$imp->college_id]['latest_status'] = $imp->status;
                            $out[$imp->college_id]['latest_filename'] = $imp->original_filename;
                        }
                    });
            }
        }

        return $out;
    }

    /** @return list<array<string, mixed>> */
    private function collegeImportHistory(int $collegeId, int $limit = 20): array
    {
        return StudentImport::query()
            ->where('college_id', $collegeId)
            ->with('uploadedBy:id,name,email')
            ->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(fn (StudentImport $imp) => [
                'id' => $imp->id,
                'original_filename' => $imp->original_filename,
                'department_code' => $imp->department_code,
                'study_year' => $imp->study_year,
                'branch_code' => $imp->branch_code,
                'status' => $imp->status,
                'total_rows' => (int) $imp->total_rows,
                'processed_rows' => (int) $imp->processed_rows,
                'successful_rows' => (int) $imp->successful_rows,
                'failed_rows' => (int) $imp->failed_rows,
                'uploaded_by_name' => $imp->uploadedBy?->name ?? 'TPO / Admin',
                'created_at' => $imp->created_at,
                'completed_at' => $imp->completed_at,
            ])
            ->all();
    }

    /** @return Collection<int, Collection<int, User>> college id => accounts */
    private function staffByCollege(array $collegeIds, array $roles): Collection
    {
        if ($collegeIds === []) {
            return collect();
        }

        return collect(array_chunk($collegeIds, 500))->flatMap(
            fn (array $chunk) => User::query()->whereIn('college_id', $chunk)->whereIn('role', $roles)->get([
                'id', 'name', 'email', 'role', 'college_id', 'must_change_password',
                'created_at', 'credentials_email_sent_at', 'last_seen_at', 'last_login_at',
                'tpo_password_reminder_count', 'tpo_password_reminded_at',
            ])
        )->groupBy('college_id');
    }

    /**
     * Each college's students: how many, how many chose their password, how many ever came in, how many came in the last 7 days.
     *
     * @return array<int, array{total: int, activated: int, ever_seen: int, active_7d: int}>
     */
    private function studentFunnel(array $collegeIds): array
    {
        if ($collegeIds === []) {
            return [];
        }

        $since = Carbon::now($this->analytics->timezone())->subDays(6)->toDateString();
        $out = [];

        foreach (array_chunk($collegeIds, 500) as $chunk) {
            User::query()->where('role', User::ROLE_USER)->whereIn('college_id', $chunk)
                ->selectRaw('college_id, COUNT(*) as total, SUM(CASE WHEN must_change_password = 0 THEN 1 ELSE 0 END) as activated, SUM(CASE WHEN last_seen_at IS NOT NULL THEN 1 ELSE 0 END) as ever_seen')
                ->groupBy('college_id')->get()
                ->each(function ($r) use (&$out) {
                    $out[(int) $r->college_id] = ['total' => (int) $r->total, 'activated' => (int) $r->activated, 'ever_seen' => (int) $r->ever_seen, 'active_7d' => 0];
                });

            UserActivityDay::query()->where('role', User::ROLE_USER)->whereIn('college_id', $chunk)->where('day', '>=', $since)
                ->selectRaw('college_id, COUNT(DISTINCT user_id) as n')->groupBy('college_id')->get()
                ->each(function ($r) use (&$out) {
                    if (isset($out[(int) $r->college_id])) {
                        $out[(int) $r->college_id]['active_7d'] = (int) $r->n;
                    }
                });
        }

        return $out;
    }

    /** @return array<int, int> college id => people online now */
    private function onlineByCollege(array $collegeIds): array
    {
        if ($collegeIds === []) {
            return [];
        }

        $since = Carbon::now()->subSeconds(max(30, (int) config('activity.online_window_seconds', 150)));
        $out = [];

        foreach (array_chunk($collegeIds, 500) as $chunk) {
            \App\Models\ActivityVisit::query()->whereIn('college_id', $chunk)->where('last_seen_at', '>=', $since)
                ->selectRaw('college_id, COUNT(DISTINCT user_id) as n')->groupBy('college_id')->get()
                ->each(function ($r) use (&$out) {
                    $out[(int) $r->college_id] = (int) $r->n;
                });
        }

        return $out;
    }

    /** @return array<int, Carbon> college id => when anyone from it was last seen */
    private function lastActivityByCollege(array $collegeIds): array
    {
        if ($collegeIds === []) {
            return [];
        }

        $out = [];

        foreach (array_chunk($collegeIds, 500) as $chunk) {
            User::query()->whereIn('college_id', $chunk)->whereNotNull('last_seen_at')
                ->selectRaw('college_id, MAX(last_seen_at) as last_at')->groupBy('college_id')->get()
                ->each(function ($r) use (&$out) {
                    $out[(int) $r->college_id] = Carbon::parse($r->last_at);
                });
        }

        return $out;
    }

    /**
     * The plan each college is on, and whether it is a demo and when it ends.
     *
     * @return array<int, array{name: string, is_demo: bool, ends_at: ?Carbon, days_left: ?int}>
     */
    private function plansByCollege(array $collegeIds): array
    {
        if ($collegeIds === []) {
            return [];
        }

        $out = [];

        Subscription::query()
            ->where('subscriber_type', College::class)
            ->whereIn('subscriber_id', $collegeIds)
            ->where('status', Subscription::STATUS_ACTIVE)
            ->with('plan:id,name')
            ->orderBy('id')
            ->get()
            ->each(function (Subscription $s) use (&$out) {
                $ends = $s->current_period_end;
                $out[(int) $s->subscriber_id] = [
                    'name' => $s->plan?->name ?? 'Plan',
                    'is_demo' => (bool) ($s->is_trial || ! empty($s->meta['is_demo'])),
                    'ends_at' => $ends,
                    'days_left' => $ends ? (int) ceil(Carbon::now()->floatDiffInDays($ends, false)) : null,
                ];
            });

        return $out;
    }

    /** @return array<int, array{device: ?string, browser: ?string, os: ?string}> user id => their latest visit's device */
    private function lastVisitByUser(array $userIds): array
    {
        $out = [];

        foreach (array_chunk($userIds, 500) as $chunk) {
            \App\Models\ActivityVisit::query()->whereIn('user_id', $chunk)->orderByDesc('id')->get(['user_id', 'device', 'browser', 'os'])
                ->unique('user_id')->each(function ($v) use (&$out) {
                    $out[$v->user_id] = ['device' => $v->device, 'browser' => $v->browser, 'os' => $v->os];
                });
        }

        return $out;
    }

    /**
     * The latest things that happened at a college: pages opened and sign-ins, newest first, in one list.
     *
     * @return list<array<string, mixed>>
     */
    private function recent(int $collegeId, int $limit = 40): array
    {
        $views = ActivityPageView::query()
            ->join('users as u', 'u.id', '=', 'activity_page_views.user_id')
            ->where('activity_page_views.college_id', $collegeId)
            ->orderByDesc('activity_page_views.id')->limit($limit)
            ->get(['activity_page_views.section', 'activity_page_views.entered_at', 'activity_page_views.active_seconds', 'activity_page_views.max_scroll', 'u.id as user_id', 'u.name', 'u.role'])
            ->map(fn ($v) => ['kind' => 'page', 'user_id' => $v->user_id, 'name' => $v->name, 'role' => $v->role, 'what' => $v->section, 'seconds' => $v->active_seconds, 'scroll' => $v->max_scroll, 'at' => $v->entered_at]);

        $events = AuthEvent::query()
            ->leftJoin('users as u', 'u.id', '=', 'auth_events.user_id')
            ->where('auth_events.college_id', $collegeId)
            ->orderByDesc('auth_events.id')->limit($limit)
            ->get(['auth_events.event', 'auth_events.reason', 'auth_events.created_at', 'u.id as user_id', 'u.name', 'u.role'])
            ->map(fn ($e) => ['kind' => 'auth', 'user_id' => $e->user_id, 'name' => $e->name, 'role' => $e->role, 'what' => $e->event, 'reason' => $e->reason, 'at' => $e->created_at]);

        return $views->concat($events)->sortByDesc(fn ($r) => $r['at']->timestamp)->take($limit)->values()->all();
    }

    private function isReminderWindowExpired(User $u): bool
    {
        if ($u->role !== User::ROLE_ADMIN_TPO || ! $u->must_change_password) {
            return false;
        }

        if ((int) ($u->tpo_password_reminder_count ?? 0) >= RemindPendingTpoPasswords::MAX_REMINDERS) {
            return true;
        }

        $issuedAt = $u->credentials_email_sent_at ?? $u->created_at;

        return $issuedAt !== null && $issuedAt->lt(Carbon::now()->subDays(RemindPendingTpoPasswords::WINDOW_DAYS));
    }
}
