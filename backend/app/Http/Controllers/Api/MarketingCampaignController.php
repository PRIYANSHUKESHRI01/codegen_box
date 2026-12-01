<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\MarketingCampaignMail;
use App\Models\ContactRequest;
use App\Models\MarketingCampaign;
use App\Models\MarketingCampaignEvent;
use App\Models\MarketingCampaignRecipient;
use App\Models\MarketingEmailTemplate;
use App\Models\MarketingSuppression;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use App\Services\MarketingCampaignService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Bulk email campaigns, reusable templates, audience segmentation, suppression hygiene,
 * and open/click/unsubscribe analytics for the AptRun Marketing portal.
 */
class MarketingCampaignController extends Controller
{
    public function analytics(Request $request)
    {
        $actor = $request->user();
        $isMarketing = $actor->role === User::ROLE_ADMIN_MARKETING;

        // 1. Direct leads funnel scoped to employee (or platform-wide for superadmin).
        $leadQuery = User::mellowDirectLeads();
        if ($isMarketing) {
            $leadQuery->where('assigned_marketing_id', $actor->id);
        }

        $leadCounts = (clone $leadQuery)
            ->selectRaw('lead_status, COUNT(*) as aggregate')
            ->groupBy('lead_status')
            ->pluck('aggregate', 'lead_status');

        $totalLeads = (int) $leadCounts->sum();
        $convertedLeads = (int) ($leadCounts[User::LEAD_STATUS_CONVERTED] ?? 0);
        $leadsByStatus = collect(User::LEAD_STATUSES)->mapWithKeys(fn (string $s) => [$s => (int) ($leadCounts[$s] ?? 0)]);

        // 2. Inquiries breakdown.
        $enquiryQuery = ContactRequest::query();
        if ($isMarketing) {
            $enquiryQuery->where('assigned_marketing_id', $actor->id);
        }

        $totalEnquiries = (clone $enquiryQuery)->count();
        $overdueEnquiries = (clone $enquiryQuery)
            ->where('status', User::LEAD_STATUS_NEW)
            ->where('created_at', '<', now()->subHours(24))
            ->count();

        $enquiriesByAudience = (clone $enquiryQuery)
            ->selectRaw('audience, COUNT(*) as aggregate')
            ->groupBy('audience')
            ->pluck('aggregate', 'audience');

        // 3. Campaign KPIs & Engagement trends (14-day window).
        $campaignScope = $this->scopedCampaigns($actor);
        $campaigns = (clone $campaignScope)->latest('id')->get();

        $totalSent = (int) $campaigns->sum('sent_count');
        $totalUniqueOpens = (int) $campaigns->sum('unique_opens_count');
        $totalUniqueClicks = (int) $campaigns->sum('unique_clicks_count');
        $totalUnsubscribes = (int) $campaigns->sum('unsubscribe_count');

        $since = now()->subDays(13)->startOfDay();
        $campaignIds = $campaigns->pluck('id')->all();

        $dailyRows = $campaignIds === []
            ? collect()
            : MarketingCampaignEvent::query()
                ->whereIn('campaign_id', $campaignIds)
                ->where('occurred_at', '>=', $since)
                ->whereIn('event_type', [
                    MarketingCampaignEvent::TYPE_SENT,
                    MarketingCampaignEvent::TYPE_OPEN,
                    MarketingCampaignEvent::TYPE_CLICK,
                ])
                ->selectRaw('DATE(occurred_at) as day, event_type, COUNT(*) as aggregate')
                ->groupBy('day', 'event_type')
                ->get();

        $timeline = [];
        for ($i = 13; $i >= 0; $i--) {
            $date = now()->subDays($i)->toDateString();
            $timeline[$date] = [
                'date' => $date,
                'sent' => 0,
                'opens' => 0,
                'clicks' => 0,
            ];
        }
        foreach ($dailyRows as $row) {
            $d = (string) $row->day;
            if (! isset($timeline[$d])) {
                continue;
            }
            if ($row->event_type === MarketingCampaignEvent::TYPE_SENT) {
                $timeline[$d]['sent'] = (int) $row->aggregate;
            } elseif ($row->event_type === MarketingCampaignEvent::TYPE_OPEN) {
                $timeline[$d]['opens'] = (int) $row->aggregate;
            } elseif ($row->event_type === MarketingCampaignEvent::TYPE_CLICK) {
                $timeline[$d]['clicks'] = (int) $row->aggregate;
            }
        }

        // 4. Recent engagement events feed (last 12 opens/clicks/unsubscribes).
        $recentEvents = $campaignIds === []
            ? []
            : MarketingCampaignEvent::query()
                ->with(['campaign:id,name', 'recipient:id,email,name', 'link:id,original_url,label'])
                ->whereIn('campaign_id', $campaignIds)
                ->whereIn('event_type', [
                    MarketingCampaignEvent::TYPE_OPEN,
                    MarketingCampaignEvent::TYPE_CLICK,
                    MarketingCampaignEvent::TYPE_UNSUBSCRIBE,
                ])
                ->orderByDesc('occurred_at')
                ->limit(12)
                ->get()
                ->map(fn (MarketingCampaignEvent $ev) => [
                    'id' => $ev->id,
                    'event_type' => $ev->event_type,
                    'campaign_id' => $ev->campaign_id,
                    'campaign_name' => $ev->campaign?->name ?? 'Campaign',
                    'recipient_email' => $ev->recipient?->email,
                    'recipient_name' => $ev->recipient?->name,
                    'link_url' => $ev->link?->original_url,
                    'occurred_at' => $ev->occurred_at,
                ])
                ->all();

        return response()->json([
            'leads' => [
                'total' => $totalLeads,
                'converted' => $convertedLeads,
                'conversion_rate' => $totalLeads > 0 ? round(($convertedLeads / $totalLeads) * 100, 1) : 0.0,
                'new_this_week' => (clone $leadQuery)->where('created_at', '>=', now()->subDays(7))->count(),
                'by_status' => $leadsByStatus,
            ],
            'enquiries' => [
                'total' => $totalEnquiries,
                'overdue' => $overdueEnquiries,
                'unassigned_queue' => ContactRequest::whereNull('assigned_marketing_id')->count(),
                'by_audience' => $enquiriesByAudience,
            ],
            'newsletter' => [
                'active_subscribers' => NewsletterSubscriber::whereNull('unsubscribed_at')->count(),
                'suppressed_emails' => MarketingSuppression::count(),
            ],
            'campaigns' => [
                'total_campaigns' => $campaigns->count(),
                'sent_emails' => $totalSent,
                'unique_opens' => $totalUniqueOpens,
                'unique_clicks' => $totalUniqueClicks,
                'unsubscribes' => $totalUnsubscribes,
                'open_rate' => $totalSent > 0 ? round(($totalUniqueOpens / $totalSent) * 100, 1) : 0.0,
                'click_rate' => $totalSent > 0 ? round(($totalUniqueClicks / $totalSent) * 100, 1) : 0.0,
                'click_to_open_rate' => $totalUniqueOpens > 0 ? round(($totalUniqueClicks / $totalUniqueOpens) * 100, 1) : 0.0,
                'top_campaigns' => $campaigns->where('sent_count', '>', 0)->sortByDesc('unique_opens_count')->take(5)->values()->map(fn (MarketingCampaign $c) => $this->campaignSummary($c)),
            ],
            'timeline' => array_values($timeline),
            'recent_events' => $recentEvents,
        ]);
    }

    public function templates(Request $request)
    {
        $actor = $request->user();

        $templates = MarketingEmailTemplate::query()
            ->when(
                $actor->role !== User::ROLE_SUPERADMIN,
                fn (Builder $q) => $q->where('is_system', true)->orWhere('created_by', $actor->id)
            )
            ->orderByDesc('is_system')
            ->orderBy('name')
            ->get();

        return response()->json(['templates' => $templates]);
    }

    public function storeTemplate(Request $request, MarketingCampaignService $service)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'category' => ['required', Rule::in(MarketingEmailTemplate::CATEGORIES)],
            'subject' => ['required', 'string', 'max:200'],
            'preview_text' => ['nullable', 'string', 'max:255'],
            'body_html' => ['required', 'string', 'max:50000'],
            'cta_label' => ['nullable', 'string', 'max:80'],
            'cta_url' => ['nullable', 'string', 'max:1024', 'url:http,https'],
        ]);

        $template = MarketingEmailTemplate::create([
            'created_by' => $request->user()->id,
            'name' => trim($validated['name']),
            'slug' => Str::slug($validated['name']).'-'.Str::lower(Str::random(6)),
            'category' => $validated['category'],
            'subject' => trim($validated['subject']),
            'preview_text' => isset($validated['preview_text']) ? trim($validated['preview_text']) : null,
            'body_html' => $service->sanitizeBodyHtml($validated['body_html']),
            'cta_label' => isset($validated['cta_label']) ? trim($validated['cta_label']) : null,
            'cta_url' => $service->sanitizeHttpUrl($validated['cta_url'] ?? null),
            'is_system' => false,
        ]);

        return response()->json(['template' => $template], 201);
    }

    public function destroyTemplate(Request $request, MarketingEmailTemplate $template)
    {
        abort_if($template->is_system && $request->user()->role !== User::ROLE_SUPERADMIN, 403, 'Built-in system templates cannot be deleted.');
        if ($request->user()->role !== User::ROLE_SUPERADMIN) {
            abort_unless($template->created_by === $request->user()->id, 404);
        }

        $template->delete();

        return response()->json(['deleted' => true]);
    }

    public function previewAudience(Request $request, MarketingCampaignService $service)
    {
        $validated = $request->validate([
            'audience_type' => ['required', Rule::in(MarketingCampaign::AUDIENCE_TYPES)],
            'audience_filters' => ['nullable', 'array'],
            'manual_recipients' => ['nullable', 'array', 'max:5000'],
            'manual_recipients.*.email' => ['required_with:manual_recipients', 'email', 'max:255'],
            'manual_recipients.*.name' => ['nullable', 'string', 'max:120'],
        ]);

        $resolved = $service->resolveAudience(
            $validated['audience_type'],
            $validated['audience_filters'] ?? [],
            $request->user(),
            $validated['manual_recipients'] ?? []
        );

        return response()->json([
            'eligible_count' => count($resolved['eligible']),
            'total_matched' => $resolved['total_matched'],
            'suppressed_count' => $resolved['suppressed_count'],
            'sample' => $resolved['sample'],
        ]);
    }

    public function newsletterSubscribers(Request $request)
    {
        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'active');

        $query = NewsletterSubscriber::query();
        if ($status === 'active') {
            $query->whereNull('unsubscribed_at');
        } elseif ($status === 'unsubscribed') {
            $query->whereNotNull('unsubscribed_at');
        }

        if ($search !== '') {
            $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $search).'%';
            $query->where('email', 'like', $like);
        }

        $subscribers = $query->orderByDesc('subscribed_at')->paginate(30);

        return response()->json([
            'subscribers' => $subscribers,
            'counts' => [
                'active' => NewsletterSubscriber::whereNull('unsubscribed_at')->count(),
                'unsubscribed' => NewsletterSubscriber::whereNotNull('unsubscribed_at')->count(),
            ],
        ]);
    }

    public function suppressions(Request $request)
    {
        $search = trim((string) $request->query('search', ''));
        $query = MarketingSuppression::with('campaign:id,name');

        if ($search !== '') {
            $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $search).'%';
            $query->where('email', 'like', $like);
        }

        return response()->json([
            'suppressions' => $query->latest('id')->paginate(30),
        ]);
    }

    public function storeSuppression(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'reason' => ['nullable', 'string', 'max:80'],
        ]);

        $suppression = MarketingSuppression::firstOrCreate(
            ['email' => strtolower(trim($validated['email']))],
            [
                'reason' => trim((string) ($validated['reason'] ?? 'manual_opt_out')) ?: 'manual_opt_out',
                'added_by' => $request->user()->id,
            ]
        );

        return response()->json(['suppression' => $suppression], 201);
    }

    public function destroySuppression(MarketingSuppression $suppression)
    {
        $suppression->delete();

        return response()->json(['deleted' => true]);
    }

    public function index(Request $request)
    {
        $actor = $request->user();
        $status = $request->query('status');
        $search = trim((string) $request->query('search', ''));

        $baseQuery = $this->scopedCampaigns($actor);

        $allForKpis = (clone $baseQuery)->get([
            'id', 'status', 'sent_count', 'unique_opens_count', 'unique_clicks_count', 'unsubscribe_count',
        ]);

        $totalSent = (int) $allForKpis->sum('sent_count');
        $totalUniqueOpens = (int) $allForKpis->sum('unique_opens_count');
        $totalUniqueClicks = (int) $allForKpis->sum('unique_clicks_count');

        $listQuery = (clone $baseQuery)->with('creator:id,name')->withCount('links');

        if (is_string($status) && in_array($status, MarketingCampaign::STATUSES, true)) {
            $listQuery->where('status', $status);
        }

        if ($search !== '') {
            $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $search).'%';
            $listQuery->where(fn (Builder $q) => $q->where('name', 'like', $like)->orWhere('subject', 'like', $like));
        }

        $campaigns = $listQuery->latest('id')->paginate(20);
        $campaigns->getCollection()->transform(fn (MarketingCampaign $c) => $this->campaignSummary($c));

        return response()->json([
            'campaigns' => $campaigns,
            'kpis' => [
                'total_campaigns' => $allForKpis->count(),
                'active_or_scheduled' => $allForKpis->whereIn('status', [MarketingCampaign::STATUS_SENDING, MarketingCampaign::STATUS_SCHEDULED])->count(),
                'total_sent' => $totalSent,
                'avg_open_rate' => $totalSent > 0 ? round(($totalUniqueOpens / $totalSent) * 100, 1) : 0.0,
                'avg_click_rate' => $totalSent > 0 ? round(($totalUniqueClicks / $totalSent) * 100, 1) : 0.0,
                'total_unsubscribes' => (int) $allForKpis->sum('unsubscribe_count'),
            ],
        ]);
    }

    public function store(Request $request, MarketingCampaignService $service)
    {
        $validated = $this->validateCampaignPayload($request);
        $actor = $request->user();

        $filters = $validated['audience_filters'] ?? [];
        if (($validated['audience_type'] === MarketingCampaign::AUDIENCE_MANUAL_LIST) && ! empty($validated['manual_recipients'])) {
            $filters['manual_recipients'] = $validated['manual_recipients'];
        }

        $campaign = MarketingCampaign::create([
            'created_by' => $actor->id,
            'template_id' => $validated['template_id'] ?? null,
            'name' => trim($validated['name']),
            'subject' => trim($validated['subject']),
            'preview_text' => isset($validated['preview_text']) ? trim($validated['preview_text']) : null,
            'from_name' => isset($validated['from_name']) ? trim($validated['from_name']) : null,
            'reply_to' => isset($validated['reply_to']) ? trim($validated['reply_to']) : null,
            'body_html' => $service->sanitizeBodyHtml($validated['body_html']),
            'cta_label' => isset($validated['cta_label']) ? trim($validated['cta_label']) : null,
            'cta_url' => $service->sanitizeHttpUrl($validated['cta_url'] ?? null),
            'audience_type' => $validated['audience_type'],
            'audience_filters' => $filters !== [] ? $filters : null,
            'status' => MarketingCampaign::STATUS_DRAFT,
        ]);

        $action = $validated['action'] ?? 'draft';
        if ($action === 'send') {
            $campaign = $service->launch($campaign, $actor, scheduleLater: false);
        } elseif ($action === 'schedule' && ! empty($validated['scheduled_at'])) {
            $campaign = $service->launch($campaign, $actor, scheduleLater: true, scheduledAt: Carbon::parse($validated['scheduled_at']));
        } else {
            $service->syncTrackedLinks($campaign);
        }

        return response()->json([
            'campaign' => $this->campaignSummary($campaign->fresh()->load('creator:id,name')),
        ], 201);
    }

    public function show(Request $request, MarketingCampaign $campaign)
    {
        $this->authorizeCampaignAccess($campaign, $request->user());

        $recipientStatus = $request->query('recipient_status');
        $recipientSearch = trim((string) $request->query('recipient_search', ''));

        $recQuery = $campaign->recipients();

        if ($recipientStatus === 'opened') {
            $recQuery->whereNotNull('first_opened_at');
        } elseif ($recipientStatus === 'clicked') {
            $recQuery->whereNotNull('first_clicked_at');
        } elseif ($recipientStatus === 'unsubscribed') {
            $recQuery->whereNotNull('unsubscribed_at');
        } elseif (is_string($recipientStatus) && in_array($recipientStatus, [
            MarketingCampaignRecipient::STATUS_PENDING,
            MarketingCampaignRecipient::STATUS_QUEUED,
            MarketingCampaignRecipient::STATUS_SENT,
            MarketingCampaignRecipient::STATUS_FAILED,
            MarketingCampaignRecipient::STATUS_SKIPPED_UNSUBSCRIBED,
        ], true)) {
            $recQuery->where('status', $recipientStatus);
        }

        if ($recipientSearch !== '') {
            $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $recipientSearch).'%';
            $recQuery->where(fn (Builder $q) => $q->where('email', 'like', $like)->orWhere('name', 'like', $like));
        }

        $recipients = $recQuery->orderByDesc('last_clicked_at')->orderByDesc('last_opened_at')->orderBy('id')->paginate(30);

        $links = $campaign->links()->orderByDesc('total_clicks')->get();

        // Hourly/daily engagement breakdown since campaign start (last 24 events per day).
        $eventTimeline = $campaign->events()
            ->whereIn('event_type', [
                MarketingCampaignEvent::TYPE_SENT,
                MarketingCampaignEvent::TYPE_OPEN,
                MarketingCampaignEvent::TYPE_CLICK,
                MarketingCampaignEvent::TYPE_UNSUBSCRIBE,
            ])
            ->selectRaw('DATE(occurred_at) as bucket, event_type, COUNT(*) as aggregate')
            ->groupBy('bucket', 'event_type')
            ->orderBy('bucket')
            ->get()
            ->groupBy('bucket')
            ->map(function ($rows, $bucket) {
                $byType = $rows->pluck('aggregate', 'event_type');

                return [
                    'date' => (string) $bucket,
                    'sent' => (int) ($byType[MarketingCampaignEvent::TYPE_SENT] ?? 0),
                    'opens' => (int) ($byType[MarketingCampaignEvent::TYPE_OPEN] ?? 0),
                    'clicks' => (int) ($byType[MarketingCampaignEvent::TYPE_CLICK] ?? 0),
                    'unsubscribes' => (int) ($byType[MarketingCampaignEvent::TYPE_UNSUBSCRIBE] ?? 0),
                ];
            })
            ->values()
            ->all();

        $recentEvents = $campaign->events()
            ->with(['recipient:id,email,name', 'link:id,original_url,label'])
            ->orderByDesc('occurred_at')
            ->limit(25)
            ->get()
            ->map(fn (MarketingCampaignEvent $ev) => [
                'id' => $ev->id,
                'event_type' => $ev->event_type,
                'recipient_email' => $ev->recipient?->email,
                'recipient_name' => $ev->recipient?->name,
                'link_url' => $ev->link?->original_url,
                'user_agent' => $ev->user_agent,
                'occurred_at' => $ev->occurred_at,
            ])
            ->all();

        $campaign->load('creator:id,name');

        return response()->json([
            'campaign' => [
                ...$this->campaignSummary($campaign),
                'preview_text' => $campaign->preview_text,
                'from_name' => $campaign->from_name,
                'reply_to' => $campaign->reply_to,
                'body_html' => $campaign->body_html,
                'cta_label' => $campaign->cta_label,
                'cta_url' => $campaign->cta_url,
                'audience_filters' => $campaign->audience_filters,
            ],
            'links' => $links,
            'timeline' => $eventTimeline,
            'recent_events' => $recentEvents,
            'recipients' => $recipients,
        ]);
    }

    public function update(Request $request, MarketingCampaign $campaign, MarketingCampaignService $service)
    {
        $this->authorizeCampaignAccess($campaign, $request->user());
        abort_unless(
            in_array($campaign->status, [MarketingCampaign::STATUS_DRAFT, MarketingCampaign::STATUS_SCHEDULED], true),
            422,
            'Only draft or scheduled campaigns can be edited.'
        );

        $validated = $this->validateCampaignPayload($request);
        $filters = $validated['audience_filters'] ?? [];
        if (($validated['audience_type'] === MarketingCampaign::AUDIENCE_MANUAL_LIST) && ! empty($validated['manual_recipients'])) {
            $filters['manual_recipients'] = $validated['manual_recipients'];
        }

        $campaign->forceFill([
            'template_id' => $validated['template_id'] ?? $campaign->template_id,
            'name' => trim($validated['name']),
            'subject' => trim($validated['subject']),
            'preview_text' => isset($validated['preview_text']) ? trim($validated['preview_text']) : null,
            'from_name' => isset($validated['from_name']) ? trim($validated['from_name']) : null,
            'reply_to' => isset($validated['reply_to']) ? trim($validated['reply_to']) : null,
            'body_html' => $service->sanitizeBodyHtml($validated['body_html']),
            'cta_label' => isset($validated['cta_label']) ? trim($validated['cta_label']) : null,
            'cta_url' => $service->sanitizeHttpUrl($validated['cta_url'] ?? null),
            'audience_type' => $validated['audience_type'],
            'audience_filters' => $filters !== [] ? $filters : null,
        ])->save();

        $service->syncTrackedLinks($campaign);

        return response()->json([
            'campaign' => $this->campaignSummary($campaign->fresh()->load('creator:id,name')),
        ]);
    }

    public function destroy(Request $request, MarketingCampaign $campaign)
    {
        $this->authorizeCampaignAccess($campaign, $request->user());
        abort_if($campaign->status === MarketingCampaign::STATUS_SENDING, 422, 'Pause the campaign before deleting it.');

        $campaign->delete();

        return response()->json(['deleted' => true]);
    }

    public function send(Request $request, MarketingCampaign $campaign, MarketingCampaignService $service)
    {
        $this->authorizeCampaignAccess($campaign, $request->user());
        abort_unless(
            in_array($campaign->status, [MarketingCampaign::STATUS_DRAFT, MarketingCampaign::STATUS_SCHEDULED], true),
            422,
            'This campaign has already been launched.'
        );

        $validated = $request->validate([
            'scheduled_at' => ['nullable', 'date', 'after:now'],
        ]);

        $scheduleLater = ! empty($validated['scheduled_at']);
        $updated = $service->launch(
            $campaign,
            $request->user(),
            scheduleLater: $scheduleLater,
            scheduledAt: $scheduleLater ? Carbon::parse($validated['scheduled_at']) : null
        );

        return response()->json([
            'campaign' => $this->campaignSummary($updated->load('creator:id,name')),
        ]);
    }

    public function pause(Request $request, MarketingCampaign $campaign)
    {
        $this->authorizeCampaignAccess($campaign, $request->user());
        abort_unless(
            in_array($campaign->status, [MarketingCampaign::STATUS_SENDING, MarketingCampaign::STATUS_SCHEDULED], true),
            422,
            'Only sending or scheduled campaigns can be paused.'
        );

        $campaign->forceFill(['status' => MarketingCampaign::STATUS_PAUSED])->save();

        return response()->json([
            'campaign' => $this->campaignSummary($campaign->fresh()->load('creator:id,name')),
        ]);
    }

    public function resume(Request $request, MarketingCampaign $campaign, MarketingCampaignService $service)
    {
        $this->authorizeCampaignAccess($campaign, $request->user());
        abort_unless($campaign->status === MarketingCampaign::STATUS_PAUSED, 422, 'Only paused campaigns can be resumed.');

        $queued = $service->dispatchBatch($campaign);

        return response()->json([
            'resumed_count' => $queued,
            'campaign' => $this->campaignSummary($campaign->fresh()->load('creator:id,name')),
        ]);
    }

    public function retryFailed(Request $request, MarketingCampaign $campaign, MarketingCampaignService $service)
    {
        $this->authorizeCampaignAccess($campaign, $request->user());
        $retried = $service->retryFailed($campaign);

        return response()->json([
            'retried_count' => $retried,
            'campaign' => $this->campaignSummary($campaign->fresh()->load('creator:id,name')),
        ]);
    }

    public function sendTest(Request $request, MarketingCampaign $campaign, MarketingCampaignService $service)
    {
        $this->authorizeCampaignAccess($campaign, $request->user());

        $validated = $request->validate([
            'email' => ['nullable', 'email', 'max:255'],
        ]);

        $toEmail = strtolower(trim((string) ($validated['email'] ?? $request->user()->email)));
        $rendered = $service->renderForRecipient($campaign, $toEmail, $request->user()->name);

        Mail::to($toEmail)->send(new MarketingCampaignMail(
            renderedSubject: '[TEST] '.$rendered['subject'],
            renderedPreviewText: $rendered['preview_text'],
            renderedBodyHtml: $rendered['body_html'],
            ctaLabel: $campaign->cta_label,
            trackedCtaUrl: $rendered['cta_url'],
            openPixelUrl: null,
            unsubscribeUrl: null,
            fromName: $campaign->from_name,
            replyToAddress: $campaign->reply_to,
        ));

        return response()->json(['message' => "Test email sent to {$toEmail}."]);
    }

    private function validateCampaignPayload(Request $request): array
    {
        return $request->validate([
            'template_id' => ['nullable', 'integer', 'exists:marketing_email_templates,id'],
            'name' => ['required', 'string', 'max:150'],
            'subject' => ['required', 'string', 'max:200'],
            'preview_text' => ['nullable', 'string', 'max:255'],
            'from_name' => ['nullable', 'string', 'max:100'],
            'reply_to' => ['nullable', 'email', 'max:150'],
            'body_html' => ['required', 'string', 'max:50000'],
            'cta_label' => ['nullable', 'string', 'max:80'],
            'cta_url' => ['nullable', 'string', 'max:1024', 'url:http,https'],
            'audience_type' => ['required', Rule::in(MarketingCampaign::AUDIENCE_TYPES)],
            'audience_filters' => ['nullable', 'array'],
            'manual_recipients' => ['nullable', 'array', 'max:5000'],
            'manual_recipients.*.email' => ['required_with:manual_recipients', 'email', 'max:255'],
            'manual_recipients.*.name' => ['nullable', 'string', 'max:120'],
            'action' => ['nullable', Rule::in(['draft', 'send', 'schedule'])],
            'scheduled_at' => ['nullable', 'date', 'after:now'],
        ]);
    }

    private function scopedCampaigns(User $actor): Builder
    {
        $query = MarketingCampaign::query();
        if ($actor->role === User::ROLE_ADMIN_MARKETING) {
            $query->where('created_by', $actor->id);
        }

        return $query;
    }

    private function authorizeCampaignAccess(MarketingCampaign $campaign, User $actor): void
    {
        if ($actor->role === User::ROLE_ADMIN_MARKETING) {
            abort_unless($campaign->created_by === $actor->id, 404);
        }
    }

    private function campaignSummary(MarketingCampaign $c): array
    {
        return [
            'id' => $c->id,
            'public_uid' => $c->public_uid,
            'name' => $c->name,
            'subject' => $c->subject,
            'audience_type' => $c->audience_type,
            'status' => $c->status,
            'creator_name' => $c->relationLoaded('creator') ? ($c->creator?->name ?? 'Unknown') : null,
            'scheduled_at' => $c->scheduled_at,
            'started_at' => $c->started_at,
            'completed_at' => $c->completed_at,
            'total_recipients' => $c->total_recipients,
            'sent_count' => $c->sent_count,
            'failed_count' => $c->failed_count,
            'skipped_opt_out_count' => $c->skipped_opt_out_count,
            'unique_opens_count' => $c->unique_opens_count,
            'total_opens_count' => $c->total_opens_count,
            'unique_clicks_count' => $c->unique_clicks_count,
            'total_clicks_count' => $c->total_clicks_count,
            'unsubscribe_count' => $c->unsubscribe_count,
            'open_rate' => $c->openRate(),
            'click_rate' => $c->clickRate(),
            'click_to_open_rate' => $c->clickToOpenRate(),
            'last_event_at' => $c->last_event_at,
            'created_at' => $c->created_at,
        ];
    }
}
