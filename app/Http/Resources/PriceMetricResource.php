<?php

namespace App\Http\Resources;

use App\Models\PriceMetric;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin PriceMetric */
class PriceMetricResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'date' => $this->observed_on->toDateString(),
            'commodity' => ['id' => $this->commodity_id, 'name' => $this->commodity->name, 'unit' => $this->commodity->unit],
            'region' => ['id' => $this->region_id, 'name' => $this->region->name, 'bps_code' => $this->region->bps_code],
            'price_idr' => $this->price_idr,
            'day_change_pct' => $this->dod_pct,
            'week_change_pct' => $this->wow_pct,
            'z_score' => $this->z_score,
            'rainfall_14d_mm' => $this->rainfall_14d,
            'is_anomaly' => $this->is_anomaly,
            'source' => $this->source,
            'explanation' => $this->whenLoaded('event', fn () => $this->event ? [
                'category' => $this->event->root_cause_category,
                'confidence' => $this->event->confidence_score,
                'summary' => $this->event->summary,
                'provider' => $this->event->provider,
                'is_hypothesis' => true,
            ] : null),
        ];
    }
}
