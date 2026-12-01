<?php

namespace App\Console\Commands;

use App\Models\MarketingCampaign;
use App\Services\MarketingCampaignService;
use Illuminate\Console\Command;

class ProcessScheduledMarketingCampaigns extends Command
{
    protected $signature = 'marketing:process-scheduled';

    protected $description = 'Dispatch due scheduled AptRun Marketing email campaigns';

    public function handle(MarketingCampaignService $service): int
    {
        $due = MarketingCampaign::query()
            ->where('status', MarketingCampaign::STATUS_SCHEDULED)
            ->whereNotNull('scheduled_at')
            ->where('scheduled_at', '<=', now())
            ->orderBy('scheduled_at')
            ->get();

        foreach ($due as $campaign) {
            $service->dispatchBatch($campaign);
        }

        $this->info("Dispatched {$due->count()} due marketing campaign(s).");

        return self::SUCCESS;
    }
}
