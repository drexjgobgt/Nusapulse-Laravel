<?php

namespace App\Services\Pipeline;

use App\Models\PriceMetric;
use App\Models\Watchlist;
use App\Notifications\PriceAlert;

/** Notifies each watch once per metric date when the latest weekly change crosses its threshold. */
class AlertEvaluator
{
    public function evaluate(): int
    {
        $sent = 0;
        Watchlist::with(['user', 'commodity', 'region'])->chunkById(200, function ($watches) use (&$sent) {
            foreach ($watches as $watch) {
                $latestDate = PriceMetric::where('commodity_id', $watch->commodity_id)
                    ->when($watch->region_id, fn ($q) => $q->where('region_id', $watch->region_id))
                    ->max('observed_on');
                if (! $latestDate) {
                    continue;
                }
                $latestDate = substr((string) $latestDate, 0, 10);
                if ($watch->last_notified_on?->toDateString() >= $latestDate) {
                    continue;
                }

                $hits = PriceMetric::with('region')
                    ->where('commodity_id', $watch->commodity_id)
                    ->when($watch->region_id, fn ($q) => $q->where('region_id', $watch->region_id))
                    ->whereDate('observed_on', $latestDate)
                    ->get()
                    ->filter(fn (PriceMetric $m) => $watch->isCrossedBy($m->wow_pct))
                    ->values();

                if ($hits->isEmpty()) {
                    continue;
                }

                $watch->user->notify(new PriceAlert($watch, $hits));
                $watch->forceFill(['last_notified_on' => $latestDate])->save();
                $sent++;
            }
        });

        return $sent;
    }
}
