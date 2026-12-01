<?php

namespace App\Services;

use App\Jobs\SendMarketingCampaignEmail;
use App\Models\ActivityLog;
use App\Models\ContactRequest;
use App\Models\MarketingCampaign;
use App\Models\MarketingCampaignEvent;
use App\Models\MarketingCampaignLink;
use App\Models\MarketingCampaignRecipient;
use App\Models\MarketingSuppression;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Orchestrates AptRun Marketing bulk email campaigns: audience resolution (with strict
 * employee ownership + suppression hygiene), HTML sanitization, link rewriting for click
 * telemetry, 1x1 open pixel tracking, RFC 8058 unsubscribe handling, and Bus::batch sending.
 */
class MarketingCampaignService
{
    private const ALLOWED_HTML_TAGS = '<p><br><b><strong><i><em><u><s><ul><ol><li><a><h1><h2><h3><h4><blockquote><hr><span><div>';

    public function sanitizeBodyHtml(string $html): string
    {
        // Strip script/style/iframe/object/form blocks completely before tag stripping.
        $cleaned = preg_replace('/<(script|style|iframe|object|embed|form)[^>]*>.*?<\/\1>/is', '', $html) ?? $html;
        $cleaned = strip_tags($cleaned, self::ALLOWED_HTML_TAGS);

        // Remove inline event handlers (onclick=, onerror=, etc.) and javascript:/data: URIs.
        $cleaned = preg_replace('/\s+on[a-z]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/(href|src)\s*=\s*(["\'])\s*(?:javascript|vbscript|data):[^"\']*\2/i', '$1=$2#$2', $cleaned) ?? $cleaned;

        return trim($cleaned);
    }

    public function sanitizeHttpUrl(?string $url): ?string
    {
        if ($url === null) {
            return null;
        }

        $trimmed = trim($url);
        if ($trimmed === '' || ! filter_var($trimmed, FILTER_VALIDATE_URL)) {
            return null;
        }

        $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));

        return in_array($scheme, ['http', 'https'], true) ? $trimmed : null;
    }

    /**
     * Resolve eligible recipients for the chosen audience, excluding opted-out and
     * globally suppressed addresses. Marketing employees are strictly scoped to their
     * own Direct Leads and Inquiries; Newsletter Subscribers and Manual CSV lists are
     * available to any marketing employee holding PERM_LEAD_OUTREACH.
     *
     * @param  array<string, mixed>  $filters
     * @param  list<array{email: string, name?: ?string}>  $manualRecipients
     * @return array{
     *     eligible: list<array{recipient_type: string, recipient_id: ?int, email: string, name: ?string}>,
     *     total_matched: int,
     *     suppressed_count: int,
     *     sample: list<array{email: string, name: ?string, recipient_type: string}>,
     * }
     */
    public function resolveAudience(
        string $audienceType,
        array $filters,
        User $actor,
        array $manualRecipients = [],
    ): array {
        $suppressed = MarketingSuppression::pluck('email')
            ->map(fn (string $e) => strtolower($e))
            ->flip()
            ->all();

        $candidates = [];

        if ($audienceType === MarketingCampaign::AUDIENCE_DIRECT_LEADS) {
            $query = User::mellowDirectLeads()
                ->whereNull('email_nudges_opt_out_at');

            if ($actor->role === User::ROLE_ADMIN_MARKETING) {
                $query->where('assigned_marketing_id', $actor->id);
            }

            if (! empty($filters['lead_ids']) && is_array($filters['lead_ids'])) {
                $ids = array_values(array_filter(array_map('intval', $filters['lead_ids'])));
                if ($ids !== []) {
                    $query->whereIn('id', $ids);
                }
            }

            if (! empty($filters['statuses']) && is_array($filters['statuses'])) {
                $statuses = array_values(array_intersect($filters['statuses'], User::LEAD_STATUSES));
                if ($statuses !== []) {
                    $query->whereIn('lead_status', $statuses);
                }
            } elseif (! empty($filters['exclude_converted'])) {
                $query->where('lead_status', '!=', User::LEAD_STATUS_CONVERTED);
            }

            foreach ($query->orderByDesc('id')->limit(5000)->get(['id', 'name', 'email']) as $user) {
                $candidates[] = [
                    'recipient_type' => 'user',
                    'recipient_id' => $user->id,
                    'email' => strtolower(trim($user->email)),
                    'name' => $user->name,
                ];
            }
        } elseif ($audienceType === MarketingCampaign::AUDIENCE_ENQUIRIES) {
            $query = ContactRequest::query();

            if ($actor->role === User::ROLE_ADMIN_MARKETING) {
                $query->where('assigned_marketing_id', $actor->id);
            }

            if (! empty($filters['audiences']) && is_array($filters['audiences'])) {
                $allowedAudiences = [
                    ContactRequest::AUDIENCE_INSTITUTION,
                    ContactRequest::AUDIENCE_COMPANY,
                    ContactRequest::AUDIENCE_ACADEMY,
                ];
                $audiences = array_values(array_intersect($filters['audiences'], $allowedAudiences));
                if ($audiences !== []) {
                    $query->whereIn('audience', $audiences);
                }
            }

            if (! empty($filters['statuses']) && is_array($filters['statuses'])) {
                $statuses = array_values(array_intersect($filters['statuses'], User::LEAD_STATUSES));
                if ($statuses !== []) {
                    $query->whereIn('status', $statuses);
                }
            }

            foreach ($query->orderByDesc('id')->limit(5000)->get(['id', 'name', 'email']) as $enquiry) {
                $candidates[] = [
                    'recipient_type' => 'contact_request',
                    'recipient_id' => $enquiry->id,
                    'email' => strtolower(trim($enquiry->email)),
                    'name' => $enquiry->name,
                ];
            }
        } elseif ($audienceType === MarketingCampaign::AUDIENCE_NEWSLETTER) {
            $subscribers = NewsletterSubscriber::query()
                ->whereNull('unsubscribed_at')
                ->orderByDesc('id')
                ->limit(5000)
                ->get(['id', 'email']);

            foreach ($subscribers as $sub) {
                $candidates[] = [
                    'recipient_type' => 'newsletter_subscriber',
                    'recipient_id' => $sub->id,
                    'email' => strtolower(trim($sub->email)),
                    'name' => null,
                ];
            }
        } elseif ($audienceType === MarketingCampaign::AUDIENCE_MANUAL_LIST) {
            $rows = $manualRecipients !== []
                ? $manualRecipients
                : (is_array($filters['manual_recipients'] ?? null) ? $filters['manual_recipients'] : []);

            foreach (array_slice($rows, 0, 5000) as $row) {
                $email = strtolower(trim((string) ($row['email'] ?? '')));
                if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    continue;
                }
                $name = isset($row['name']) ? trim((string) $row['name']) : null;
                $candidates[] = [
                    'recipient_type' => 'external',
                    'recipient_id' => null,
                    'email' => $email,
                    'name' => $name !== '' ? Str::limit($name, 120, '') : null,
                ];
            }
        }

        // Deduplicate by lowercase email and exclude suppressed addresses.
        $seen = [];
        $eligible = [];
        $suppressedCount = 0;

        foreach ($candidates as $item) {
            $email = $item['email'];
            if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL) || isset($seen[$email])) {
                continue;
            }
            $seen[$email] = true;

            if (isset($suppressed[$email])) {
                $suppressedCount++;

                continue;
            }

            $eligible[] = $item;
        }

        $sample = array_map(
            fn (array $item) => [
                'email' => $item['email'],
                'name' => $item['name'],
                'recipient_type' => $item['recipient_type'],
            ],
            array_slice($eligible, 0, 10)
        );

        return [
            'eligible' => $eligible,
            'total_matched' => count($seen),
            'suppressed_count' => $suppressedCount,
            'sample' => $sample,
        ];
    }

    /**
     * Extract all http(s) links from the campaign's sanitized body + optional CTA button
     * and persist MarketingCampaignLink rows for unique destination URLs.
     *
     * @return array<string, MarketingCampaignLink> keyed by original_url
     */
    public function syncTrackedLinks(MarketingCampaign $campaign): array
    {
        $urls = [];

        if ($cta = $this->sanitizeHttpUrl($campaign->cta_url)) {
            $urls[$cta] = $campaign->cta_label ?: 'Primary CTA';
        }

        if (preg_match_all('/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|\'([^\']*)\')[^>]*>(.*?)<\/a>/is', $campaign->body_html, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $m) {
                $rawHref = html_entity_decode($m[1] !== '' ? $m[1] : ($m[2] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
                $safeHref = $this->sanitizeHttpUrl($rawHref);
                if ($safeHref !== null && ! isset($urls[$safeHref])) {
                    $label = trim(strip_tags($m[3] ?? ''));
                    $urls[$safeHref] = $label !== '' ? Str::limit($label, 120, '') : Str::limit($safeHref, 120, '');
                }
            }
        }

        $map = [];
        foreach ($urls as $url => $label) {
            $link = MarketingCampaignLink::firstOrCreate(
                ['campaign_id' => $campaign->id, 'original_url' => $url],
                ['label' => $label, 'link_token' => Str::random(24)]
            );
            $map[$url] = $link;
        }

        return $map;
    }

    /**
     * Populate recipient rows, sync tracked links, and either schedule or queue the batch send.
     *
     * @param  array<string, mixed>  $filters
     */
    public function launch(
        MarketingCampaign $campaign,
        User $actor,
        bool $scheduleLater = false,
        ?Carbon $scheduledAt = null,
    ): MarketingCampaign {
        $filters = is_array($campaign->audience_filters) ? $campaign->audience_filters : [];
        $resolved = $this->resolveAudience($campaign->audience_type, $filters, $actor);

        $this->syncTrackedLinks($campaign);

        // Rebuild recipient snapshot when launching from draft/scheduled.
        $campaign->recipients()->delete();

        $now = now();
        $rows = [];
        foreach ($resolved['eligible'] as $item) {
            $rows[] = [
                'campaign_id' => $campaign->id,
                'recipient_type' => $item['recipient_type'],
                'recipient_id' => $item['recipient_id'],
                'email' => $item['email'],
                'name' => $item['name'],
                'tracking_token' => Str::random(40),
                'status' => $scheduleLater ? MarketingCampaignRecipient::STATUS_PENDING : MarketingCampaignRecipient::STATUS_QUEUED,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        foreach (array_chunk($rows, 500) as $chunk) {
            MarketingCampaignRecipient::insert($chunk);
        }

        $totalRecipients = count($rows);

        $campaign->forceFill([
            'total_recipients' => $totalRecipients,
            'skipped_opt_out_count' => $resolved['suppressed_count'],
            'sent_count' => 0,
            'failed_count' => 0,
            'status' => $scheduleLater
                ? MarketingCampaign::STATUS_SCHEDULED
                : ($totalRecipients === 0 ? MarketingCampaign::STATUS_SENT : MarketingCampaign::STATUS_SENDING),
            'scheduled_at' => $scheduleLater ? $scheduledAt : null,
            'started_at' => $scheduleLater ? null : $now,
            'completed_at' => (! $scheduleLater && $totalRecipients === 0) ? $now : null,
        ])->save();

        if (! $scheduleLater && $totalRecipients > 0) {
            $this->dispatchBatch($campaign);
        }

        ActivityLog::record(
            $actor,
            $scheduleLater ? 'Scheduled marketing email campaign' : 'Launched marketing email campaign',
            'MarketingCampaign',
            $campaign->name,
            [
                'campaign_id' => $campaign->id,
                'audience_type' => $campaign->audience_type,
                'total_recipients' => $totalRecipients,
            ]
        );

        return $campaign->fresh();
    }

    public function dispatchBatch(MarketingCampaign $campaign): int
    {
        $recipientIds = $campaign->recipients()
            ->whereIn('status', [MarketingCampaignRecipient::STATUS_PENDING, MarketingCampaignRecipient::STATUS_QUEUED])
            ->pluck('id')
            ->all();

        if ($recipientIds === []) {
            $this->finalizeCampaignIfFinished($campaign->id);

            return 0;
        }

        MarketingCampaignRecipient::whereIn('id', $recipientIds)
            ->update(['status' => MarketingCampaignRecipient::STATUS_QUEUED]);

        $campaign->forceFill([
            'status' => MarketingCampaign::STATUS_SENDING,
            'started_at' => $campaign->started_at ?? now(),
            'completed_at' => null,
        ])->save();

        $jobs = array_map(
            fn (int $recipientId) => new SendMarketingCampaignEmail($campaign->id, $recipientId),
            $recipientIds
        );

        Bus::batch($jobs)
            ->name('marketing-campaign-'.$campaign->id.'-'.now()->timestamp)
            ->allowFailures()
            ->dispatch();

        return count($recipientIds);
    }

    public function retryFailed(MarketingCampaign $campaign): int
    {
        $failedIds = $campaign->recipients()
            ->where('status', MarketingCampaignRecipient::STATUS_FAILED)
            ->pluck('id')
            ->all();

        if ($failedIds === []) {
            return 0;
        }

        MarketingCampaignRecipient::whereIn('id', $failedIds)->update([
            'status' => MarketingCampaignRecipient::STATUS_QUEUED,
            'failed_at' => null,
            'error_message' => null,
        ]);

        // Recompute failed_count cleanly before re-dispatching.
        $campaign->forceFill([
            'failed_count' => 0,
            'status' => MarketingCampaign::STATUS_SENDING,
            'completed_at' => null,
        ])->save();

        $jobs = array_map(
            fn (int $recipientId) => new SendMarketingCampaignEmail($campaign->id, $recipientId),
            $failedIds
        );

        Bus::batch($jobs)
            ->name('marketing-campaign-retry-'.$campaign->id.'-'.now()->timestamp)
            ->allowFailures()
            ->dispatch();

        return count($failedIds);
    }

    public function finalizeCampaignIfFinished(int $campaignId): void
    {
        $remaining = MarketingCampaignRecipient::where('campaign_id', $campaignId)
            ->whereIn('status', [MarketingCampaignRecipient::STATUS_PENDING, MarketingCampaignRecipient::STATUS_QUEUED])
            ->exists();

        if ($remaining) {
            return;
        }

        $campaign = MarketingCampaign::find($campaignId);
        if (! $campaign || $campaign->status === MarketingCampaign::STATUS_PAUSED) {
            return;
        }

        $campaign->forceFill([
            'status' => ($campaign->sent_count === 0 && $campaign->failed_count > 0)
                ? MarketingCampaign::STATUS_FAILED
                : MarketingCampaign::STATUS_SENT,
            'completed_at' => now(),
        ])->save();
    }

    /**
     * Render personalized email subject/HTML with optional click-redirect link wrapping.
     *
     * @param  array<string, MarketingCampaignLink>  $linkMap
     * @return array{subject: string, preview_text: string, body_html: string, cta_url: ?string}
     */
    public function renderForRecipient(
        MarketingCampaign $campaign,
        string $recipientEmail,
        ?string $recipientName,
        ?string $trackingToken = null,
        array $linkMap = [],
    ): array {
        $displayName = trim((string) ($recipientName ?? '')) ?: 'there';
        $firstName = trim(explode(' ', $displayName)[0] ?? '') ?: 'there';
        $safeCtaUrl = $this->sanitizeHttpUrl($campaign->cta_url);

        $replaceTokens = function (string $input, bool $escape) use ($displayName, $firstName, $recipientEmail, $safeCtaUrl): string {
            $replacements = [
                '{{name}}' => $escape ? e($displayName) : $displayName,
                '{{first_name}}' => $escape ? e($firstName) : $firstName,
                '{{email}}' => $escape ? e($recipientEmail) : $recipientEmail,
                '{{cta_url}}' => $safeCtaUrl ? ($escape ? e($safeCtaUrl) : $safeCtaUrl) : '',
            ];

            return strtr($input, $replacements);
        };

        $subject = $replaceTokens($campaign->subject, false);
        $previewText = $replaceTokens((string) ($campaign->preview_text ?? ''), false);
        $bodyHtml = $replaceTokens($this->sanitizeBodyHtml($campaign->body_html), true);

        $appBase = rtrim((string) config('app.url'), '/');
        $trackedCtaUrl = $safeCtaUrl;

        if ($trackingToken !== null && $trackingToken !== '' && $linkMap !== []) {
            if ($safeCtaUrl !== null && isset($linkMap[$safeCtaUrl])) {
                $trackedCtaUrl = "{$appBase}/api/t/m/c/{$linkMap[$safeCtaUrl]->link_token}/{$trackingToken}";
            }

            $bodyHtml = preg_replace_callback(
                '/(<a\b[^>]*\bhref\s*=\s*)(?:"([^"]*)"|\'([^\']*)\')([^>]*>)/is',
                function (array $m) use ($linkMap, $trackingToken, $appBase) {
                    $raw = html_entity_decode($m[2] !== '' ? $m[2] : ($m[3] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
                    $safe = $this->sanitizeHttpUrl($raw);
                    if ($safe !== null && isset($linkMap[$safe])) {
                        $tracked = "{$appBase}/api/t/m/c/{$linkMap[$safe]->link_token}/{$trackingToken}";

                        return $m[1].'"'.e($tracked).'"'.$m[4];
                    }

                    return $m[0];
                },
                $bodyHtml
            ) ?? $bodyHtml;
        }

        return [
            'subject' => $subject,
            'preview_text' => $previewText,
            'body_html' => $bodyHtml,
            'cta_url' => $trackedCtaUrl,
        ];
    }

    public function recordOpen(string $trackingToken, ?string $ip, ?string $userAgent, array $meta = []): void
    {
        $recipient = MarketingCampaignRecipient::where('tracking_token', $trackingToken)->first();
        if (! $recipient) {
            return;
        }

        $now = now();
        $ua = $userAgent !== null ? Str::limit($userAgent, 250, '') : null;

        DB::transaction(function () use ($recipient, $now, $ip, $ua, $meta) {
            // Atomic first-open guard prevents concurrent pixel loads from double-counting unique opens.
            $firstOpenClaimed = MarketingCampaignRecipient::whereKey($recipient->id)
                ->whereNull('first_opened_at')
                ->update(['first_opened_at' => $now]);

            MarketingCampaignRecipient::whereKey($recipient->id)->update([
                'open_count' => DB::raw('open_count + 1'),
                'last_opened_at' => $now,
                'last_ip' => $ip,
                'user_agent' => $ua ?? $recipient->user_agent,
                'updated_at' => $now,
            ]);

            MarketingCampaign::whereKey($recipient->campaign_id)->update([
                'total_opens_count' => DB::raw('total_opens_count + 1'),
                'unique_opens_count' => DB::raw('unique_opens_count + '.($firstOpenClaimed ? 1 : 0)),
                'last_event_at' => $now,
                'updated_at' => $now,
            ]);

            MarketingCampaignEvent::create([
                'campaign_id' => $recipient->campaign_id,
                'recipient_id' => $recipient->id,
                'event_type' => MarketingCampaignEvent::TYPE_OPEN,
                'ip_address' => $ip,
                'user_agent' => $ua,
                'meta' => $meta !== [] ? $meta : null,
                'occurred_at' => $now,
            ]);
        });
    }

    /**
     * Record a link click and return the verified destination URL (or null if invalid).
     */
    public function recordClick(string $linkToken, string $trackingToken, ?string $ip, ?string $userAgent): ?string
    {
        $link = MarketingCampaignLink::where('link_token', $linkToken)->first();
        if (! $link) {
            return null;
        }

        $safeDestination = $this->sanitizeHttpUrl($link->original_url);
        if ($safeDestination === null) {
            return null;
        }

        $recipient = MarketingCampaignRecipient::where('tracking_token', $trackingToken)
            ->where('campaign_id', $link->campaign_id)
            ->first();

        if (! $recipient) {
            return $safeDestination;
        }

        $now = now();
        $ua = $userAgent !== null ? Str::limit($userAgent, 250, '') : null;

        DB::transaction(function () use ($link, $recipient, $now, $ip, $ua) {
            $firstCampaignClick = MarketingCampaignRecipient::whereKey($recipient->id)
                ->whereNull('first_clicked_at')
                ->update(['first_clicked_at' => $now]);

            $firstLinkClick = ! MarketingCampaignEvent::where('campaign_id', $link->campaign_id)
                ->where('recipient_id', $recipient->id)
                ->where('link_id', $link->id)
                ->where('event_type', MarketingCampaignEvent::TYPE_CLICK)
                ->exists();

            MarketingCampaignRecipient::whereKey($recipient->id)->update([
                'click_count' => DB::raw('click_count + 1'),
                'last_clicked_at' => $now,
                'last_ip' => $ip,
                'user_agent' => $ua ?? $recipient->user_agent,
                'updated_at' => $now,
            ]);

            MarketingCampaignLink::whereKey($link->id)->update([
                'total_clicks' => DB::raw('total_clicks + 1'),
                'unique_clicks' => DB::raw('unique_clicks + '.($firstLinkClick ? 1 : 0)),
                'updated_at' => $now,
            ]);

            MarketingCampaign::whereKey($recipient->campaign_id)->update([
                'total_clicks_count' => DB::raw('total_clicks_count + 1'),
                'unique_clicks_count' => DB::raw('unique_clicks_count + '.($firstCampaignClick ? 1 : 0)),
                'last_event_at' => $now,
                'updated_at' => $now,
            ]);

            MarketingCampaignEvent::create([
                'campaign_id' => $recipient->campaign_id,
                'recipient_id' => $recipient->id,
                'link_id' => $link->id,
                'event_type' => MarketingCampaignEvent::TYPE_CLICK,
                'ip_address' => $ip,
                'user_agent' => $ua,
                'occurred_at' => $now,
            ]);
        });

        // If recipient blocked tracking pixels and clicked a CTA directly, infer an open once.
        if ($recipient->fresh()?->first_opened_at === null) {
            $this->recordOpen($trackingToken, $ip, $userAgent, ['via' => 'click_inferred']);
        }

        return $safeDestination;
    }

    public function recordUnsubscribe(string $trackingToken, ?string $ip, ?string $userAgent): ?MarketingCampaignRecipient
    {
        $recipient = MarketingCampaignRecipient::where('tracking_token', $trackingToken)->first();
        if (! $recipient) {
            return null;
        }

        $now = now();
        $ua = $userAgent !== null ? Str::limit($userAgent, 250, '') : null;

        DB::transaction(function () use ($recipient, $now, $ip, $ua) {
            $newlyUnsubscribed = MarketingCampaignRecipient::whereKey($recipient->id)
                ->whereNull('unsubscribed_at')
                ->update(['unsubscribed_at' => $now]);

            MarketingSuppression::firstOrCreate(
                ['email' => strtolower($recipient->email)],
                [
                    'reason' => 'unsubscribed',
                    'campaign_id' => $recipient->campaign_id,
                ]
            );

            NewsletterSubscriber::where('email', strtolower($recipient->email))
                ->whereNull('unsubscribed_at')
                ->update(['unsubscribed_at' => $now]);

            User::where('email', strtolower($recipient->email))
                ->whereNull('email_nudges_opt_out_at')
                ->update(['email_nudges_opt_out_at' => $now]);

            if ($newlyUnsubscribed) {
                MarketingCampaign::whereKey($recipient->campaign_id)->update([
                    'unsubscribe_count' => DB::raw('unsubscribe_count + 1'),
                    'last_event_at' => $now,
                    'updated_at' => $now,
                ]);

                MarketingCampaignEvent::create([
                    'campaign_id' => $recipient->campaign_id,
                    'recipient_id' => $recipient->id,
                    'event_type' => MarketingCampaignEvent::TYPE_UNSUBSCRIBE,
                    'ip_address' => $ip,
                    'user_agent' => $ua,
                    'occurred_at' => $now,
                ]);
            }
        });

        return $recipient->fresh();
    }
}
