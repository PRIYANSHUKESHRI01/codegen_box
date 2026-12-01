<?php

namespace App\Jobs;

use App\Mail\MarketingCampaignMail;
use App\Models\MarketingCampaign;
use App\Models\MarketingCampaignEvent;
use App\Models\MarketingCampaignRecipient;
use App\Models\MarketingSuppression;
use App\Services\MarketingCampaignService;
use Illuminate\Bus\Batchable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\Middleware\RateLimited;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

class SendMarketingCampaignEmail implements ShouldQueue
{
    use Batchable, Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(
        public int $campaignId,
        public int $recipientId,
    ) {}

    public function backoff(): array
    {
        return [15, 45, 120];
    }

    public function middleware(): array
    {
        return [new RateLimited('transactional-emails')];
    }

    public function handle(MarketingCampaignService $service): void
    {
        if ($this->batch()?->cancelled()) {
            return;
        }

        $campaign = MarketingCampaign::find($this->campaignId);
        $recipient = MarketingCampaignRecipient::find($this->recipientId);

        if (! $campaign || ! $recipient || $recipient->campaign_id !== $campaign->id) {
            return;
        }

        if ($campaign->status === MarketingCampaign::STATUS_PAUSED) {
            return;
        }

        if (in_array($recipient->status, [MarketingCampaignRecipient::STATUS_SENT, MarketingCampaignRecipient::STATUS_SKIPPED_UNSUBSCRIBED], true)) {
            $service->finalizeCampaignIfFinished($campaign->id);

            return;
        }

        $isSuppressed = MarketingSuppression::where('email', strtolower($recipient->email))->exists();
        if ($isSuppressed) {
            $recipient->forceFill([
                'status' => MarketingCampaignRecipient::STATUS_SKIPPED_UNSUBSCRIBED,
                'unsubscribed_at' => $recipient->unsubscribed_at ?? now(),
            ])->save();

            MarketingCampaign::whereKey($campaign->id)->update([
                'skipped_opt_out_count' => DB::raw('skipped_opt_out_count + 1'),
            ]);

            $service->finalizeCampaignIfFinished($campaign->id);

            return;
        }

        $linkMap = $service->syncTrackedLinks($campaign);
        $rendered = $service->renderForRecipient(
            $campaign,
            $recipient->email,
            $recipient->name,
            $recipient->tracking_token,
            $linkMap
        );

        $appBase = rtrim((string) config('app.url'), '/');
        $openPixelUrl = "{$appBase}/api/t/m/o/{$recipient->tracking_token}";
        $unsubscribeUrl = "{$appBase}/api/t/m/u/{$recipient->tracking_token}";

        $mailable = new MarketingCampaignMail(
            renderedSubject: $rendered['subject'],
            renderedPreviewText: $rendered['preview_text'],
            renderedBodyHtml: $rendered['body_html'],
            ctaLabel: $campaign->cta_label,
            trackedCtaUrl: $rendered['cta_url'],
            openPixelUrl: $openPixelUrl,
            unsubscribeUrl: $unsubscribeUrl,
            fromName: $campaign->from_name,
            replyToAddress: $campaign->reply_to,
        );

        Mail::to($recipient->email)->send($mailable);

        $now = now();
        DB::transaction(function () use ($campaign, $recipient, $now) {
            $recipient->forceFill([
                'status' => MarketingCampaignRecipient::STATUS_SENT,
                'sent_at' => $now,
                'failed_at' => null,
                'error_message' => null,
            ])->save();

            MarketingCampaign::whereKey($campaign->id)->update([
                'sent_count' => DB::raw('sent_count + 1'),
                'last_event_at' => $now,
                'updated_at' => $now,
            ]);

            MarketingCampaignEvent::create([
                'campaign_id' => $campaign->id,
                'recipient_id' => $recipient->id,
                'event_type' => MarketingCampaignEvent::TYPE_SENT,
                'occurred_at' => $now,
            ]);
        });

        $service->finalizeCampaignIfFinished($campaign->id);
    }

    public function failed(Throwable $exception): void
    {
        $recipient = MarketingCampaignRecipient::find($this->recipientId);
        if (! $recipient || $recipient->status === MarketingCampaignRecipient::STATUS_SENT) {
            return;
        }

        $now = now();
        DB::transaction(function () use ($recipient, $exception, $now) {
            $wasAlreadyFailed = $recipient->status === MarketingCampaignRecipient::STATUS_FAILED;

            $recipient->forceFill([
                'status' => MarketingCampaignRecipient::STATUS_FAILED,
                'failed_at' => $now,
                'error_message' => Str::limit($exception->getMessage(), 450, ''),
            ])->save();

            if (! $wasAlreadyFailed) {
                MarketingCampaign::whereKey($recipient->campaign_id)->update([
                    'failed_count' => DB::raw('failed_count + 1'),
                    'last_event_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            MarketingCampaignEvent::create([
                'campaign_id' => $recipient->campaign_id,
                'recipient_id' => $recipient->id,
                'event_type' => MarketingCampaignEvent::TYPE_FAILED,
                'meta' => ['error' => Str::limit($exception->getMessage(), 200, '')],
                'occurred_at' => $now,
            ]);
        });

        app(MarketingCampaignService::class)->finalizeCampaignIfFinished($recipient->campaign_id);
    }
}
